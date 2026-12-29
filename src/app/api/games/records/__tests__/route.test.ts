import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mockCreateGameRecord = vi.fn();

vi.mock("@/lib/db/prisma", () => ({
  getPrismaClient: () => ({
    gameRecord: {
      create: (...args: unknown[]) => mockCreateGameRecord(...args),
    },
  }),
}));

import { POST } from "../route";

function makeRecordRequest(body: unknown, ip = "198.51.100.10"): NextRequest {
  return new NextRequest("http://localhost:3000/api/games/records", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-real-ip": ip,
    },
    body: JSON.stringify(body),
  });
}

describe("POST /api/games/records", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("rejects invalid game payloads with 400", async () => {
    const res = await POST(
      makeRecordRequest(
        {
          gameId: "unknown-game",
          difficulty: "easy",
          outcome: "won",
          durationMs: 12000,
        },
        "198.51.100.11"
      )
    );
    expect(res.status).toBe(400);
    expect(mockCreateGameRecord).not.toHaveBeenCalled();
  });

  it("persists valid anonymous game records and returns 201", async () => {
    mockCreateGameRecord.mockResolvedValueOnce({ id: BigInt(7) });

    const res = await POST(
      makeRecordRequest(
        {
          gameId: "umpire",
          difficulty: "hard",
          outcome: "won",
          score: 10,
          attempts: 11,
          durationMs: 38500,
          metadata: { mistakes: 1 },
        },
        "198.51.100.12"
      )
    );

    expect(res.status).toBe(201);
    const json = (await res.json()) as Record<string, unknown>;
    expect(json).toEqual({ ok: true });
    expect("id" in json).toBe(false);
    expect(mockCreateGameRecord).toHaveBeenCalledTimes(1);
  });
});
