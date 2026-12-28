import type { NextRequest } from "next/server";
import { Prisma } from "@/generated/prisma/client";
import { getPrismaClient } from "@/lib/db/prisma";
import { createRateLimiter, getClientIp } from "@/lib/security/rateLimit";
import { gameRecordSubmissionSchema } from "@/lib/validation/gameRecords";

const gameRecordLimiter = createRateLimiter({
  windowMs: 60_000,
  maxRequests: 20,
});

export async function POST(request: NextRequest) {
  const clientIp = getClientIp(request.headers);
  const limit = gameRecordLimiter.check(`game-record:${clientIp}`);
  if (!limit.allowed) {
    return Response.json(
      { ok: false, error: "Too many requests" },
      {
        status: 429,
        headers: {
          "Retry-After": String(limit.retryAfterSec),
          "Cache-Control": "no-store",
        },
      }
    );
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return Response.json(
      { ok: false, error: "Invalid JSON body" },
      { status: 400 }
    );
  }

  const parsed = gameRecordSubmissionSchema.safeParse(rawBody);
  if (!parsed.success) {
    return Response.json(
      {
        ok: false,
        error: parsed.error.issues[0]?.message ?? "Invalid game record payload",
      },
      { status: 400 }
    );
  }

  try {
    const prisma = getPrismaClient();
    const created = await prisma.gameRecord.create({
      data: {
        gameId: parsed.data.gameId,
        difficulty: parsed.data.difficulty,
        outcome: parsed.data.outcome,
        score: parsed.data.score ?? null,
        attempts: parsed.data.attempts ?? null,
        durationMs: parsed.data.durationMs,
        metadata: parsed.data.metadata
          ? (parsed.data.metadata as Prisma.InputJsonValue)
          : Prisma.JsonNull,
      },
      select: { id: true },
    });

    return Response.json(
      { ok: true, id: created.id.toString() },
      {
        status: 201,
        headers: { "Cache-Control": "no-store" },
      }
    );
  } catch (error) {
    console.error("[POST /api/games/records] Failed to persist game record:", error);
    return Response.json(
      { ok: false, error: "Failed to save game record" },
      { status: 500 }
    );
  }
}
