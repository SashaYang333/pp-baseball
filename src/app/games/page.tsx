import { Suspense } from "react";
import type { Metadata } from "next";
import { GamesLobby } from "@/components/games/lobby/GamesLobby";
import { BaseballLoading } from "@/components/ui/BaseballLoading";
import { GAME_VIEWPORT_BOUNDS_CLASS, GAMES_CATALOG } from "@/config/games";
import type { Difficulty, GameId } from "@/lib/games/types";

export const metadata: Metadata = {
  title: "小游戏实验室 | PP棒球",
  description: "PS5 风格 3D 棒球互动小游戏大厅：主审好坏球、模拟打击笼、王牌投球对决。",
};

async function GamesLobbyContent({
  searchParams,
}: {
  searchParams: Promise<{ game?: string; difficulty?: string }>;
}) {
  const params = await searchParams;
  const matched = GAMES_CATALOG.find((g) => g.id === params.game);
  const initialGameId: GameId = matched ? matched.id : GAMES_CATALOG[0].id;
  const initialDifficulty: Difficulty = params.difficulty === "hard" ? "hard" : "easy";
  return <GamesLobby initialGameId={initialGameId} initialDifficulty={initialDifficulty} />;
}

export default function GamesLobbyPage({
  searchParams,
}: {
  searchParams: Promise<{ game?: string; difficulty?: string }>;
}) {
  return (
    <div className={`relative ${GAME_VIEWPORT_BOUNDS_CLASS}`}>
      <Suspense fallback={<BaseballLoading visible />}>
        <GamesLobbyContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
