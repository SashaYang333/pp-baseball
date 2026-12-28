import { beforeEach, describe, expect, it, vi } from "vitest";

const mockCheckDatabaseHealth = vi.fn();

vi.mock("next/server", () => ({
  connection: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("@/lib/db/prisma", () => ({
  checkDatabaseHealth: () => mockCheckDatabaseHealth(),
}));

import { GET } from "../route";

describe("GET /api/health", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns 200 when PostgreSQL is reachable", async () => {
    mockCheckDatabaseHealth.mockResolvedValueOnce(undefined);
    const res = await GET();
    expect(res.status).toBe(200);
    const body = (await res.json()) as { status: string; db: string };
    expect(body.status).toBe("ok");
    expect(body.db).toBe("up");
  });

  it("returns 503 when PostgreSQL is unreachable or DATABASE_URL is invalid", async () => {
    mockCheckDatabaseHealth.mockRejectedValueOnce(new Error("ECONNREFUSED"));
    const res = await GET();
    expect(res.status).toBe(503);
    const body = (await res.json()) as { status: string; db: string };
    expect(body.status).toBe("error");
    expect(body.db).toBe("down");
  });
});
