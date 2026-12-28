import { connection } from "next/server";
import { getPrismaClient } from "@/lib/db/prisma";

interface GameDifficultySummary {
  gameId: string;
  difficulty: string;
  totalPlays: number;
  wins: number;
  losses: number;
  winRate: number;
  avgDurationMs: number;
}

export async function GET() {
  await connection();

  try {
    const prisma = getPrismaClient();
    const grouped = await prisma.gameRecord.groupBy({
      by: ["gameId", "difficulty", "outcome"],
      _count: { _all: true },
      _avg: { durationMs: true },
    });

    const map = new Map<
      string,
      {
        gameId: string;
        difficulty: string;
        wins: number;
        losses: number;
        weightedDurationSum: number;
      }
    >();

    for (const row of grouped) {
      const key = `${row.gameId}:${row.difficulty}`;
      const count = row._count._all;
      const avgDuration = row._avg.durationMs ?? 0;
      const entry = map.get(key) ?? {
        gameId: row.gameId,
        difficulty: row.difficulty,
        wins: 0,
        losses: 0,
        weightedDurationSum: 0,
      };
      if (row.outcome === "won") {
        entry.wins += count;
      } else {
        entry.losses += count;
      }
      entry.weightedDurationSum += avgDuration * count;
      map.set(key, entry);
    }

    const byGame: GameDifficultySummary[] = Array.from(map.values())
      .map((entry) => {
        const totalPlays = entry.wins + entry.losses;
        return {
          gameId: entry.gameId,
          difficulty: entry.difficulty,
          totalPlays,
          wins: entry.wins,
          losses: entry.losses,
          winRate: totalPlays > 0 ? Number((entry.wins / totalPlays).toFixed(4)) : 0,
          avgDurationMs:
            totalPlays > 0 ? Math.round(entry.weightedDurationSum / totalPlays) : 0,
        };
      })
      .sort((a, b) =>
        `${a.gameId}:${a.difficulty}`.localeCompare(`${b.gameId}:${b.difficulty}`)
      );

    let totalPlays = 0;
    let totalWins = 0;
    for (const item of byGame) {
      totalPlays += item.totalPlays;
      totalWins += item.wins;
    }

    return Response.json(
      {
        updatedAt: new Date().toISOString(),
        totals: {
          plays: totalPlays,
          wins: totalWins,
          winRate: totalPlays > 0 ? Number((totalWins / totalPlays).toFixed(4)) : 0,
        },
        byGame,
      },
      {
        headers: {
          "Cache-Control": "public, max-age=30, stale-while-revalidate=120",
        },
      }
    );
  } catch (error) {
    console.error("[GET /api/games/stats] Failed to aggregate game stats:", error);
    return Response.json(
      { error: "Failed to load game statistics" },
      { status: 500 }
    );
  }
}
