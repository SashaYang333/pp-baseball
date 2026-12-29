import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mockFindManyFeedback = vi.fn();
const mockUpdateFeedback = vi.fn();

vi.mock("next/server", async (importOriginal) => {
  const actual = await importOriginal<typeof import("next/server")>();
  return {
    ...actual,
    connection: vi.fn().mockResolvedValue(undefined),
  };
});

vi.mock("@/lib/db/prisma", () => ({
  getPrismaClient: () => ({
    feedbackMessage: {
      findMany: (...args: unknown[]) => mockFindManyFeedback(...args),
      update: (...args: unknown[]) => mockUpdateFeedback(...args),
    },
  }),
}));

import { GET, PATCH } from "../route";

const TEST_ADMIN_SECRET = "admin-secret-for-unit-tests";

describe("/api/admin/feedback", () => {
  const originalSecret = process.env.ADMIN_API_SECRET;

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.ADMIN_API_SECRET = TEST_ADMIN_SECRET;
  });

  afterEach(() => {
    if (originalSecret === undefined) {
      delete process.env.ADMIN_API_SECRET;
    } else {
      process.env.ADMIN_API_SECRET = originalSecret;
    }
  });

  it("returns 503 when ADMIN_API_SECRET is not configured", async () => {
    delete process.env.ADMIN_API_SECRET;
    const req = new NextRequest("http://localhost:3000/api/admin/feedback");
    const res = await GET(req);
    expect(res.status).toBe(503);
  });

  it("returns 401 when secret header is missing or wrong", async () => {
    const missing = await GET(
      new NextRequest("http://localhost:3000/api/admin/feedback")
    );
    expect(missing.status).toBe(401);

    const wrong = await GET(
      new NextRequest("http://localhost:3000/api/admin/feedback", {
        headers: { authorization: "Bearer wrong-secret" },
      })
    );
    expect(wrong.status).toBe(401);
  });

  it("returns feedback list for valid Bearer or x-admin-secret header", async () => {
    const sampleId = "550e8400-e29b-41d4-a716-446655440010";
    mockFindManyFeedback.mockResolvedValueOnce([
      {
        id: sampleId,
        topic: "bug",
        message: "3D canvas issue",
        pagePath: "/rules",
        contact: null,
        attachments: [
          {
            filename: "550e8400-e29b-41d4-a716-446655440000.png",
            mimeType: "image/png",
            size: 1234,
          },
        ],
        status: "new",
        userAgent: "Mozilla/5.0",
        createdAt: new Date("2026-12-27T01:00:00.000Z"),
        updatedAt: new Date("2026-12-27T01:00:00.000Z"),
      },
    ]);

    const req = new NextRequest("http://localhost:3000/api/admin/feedback?status=new", {
      headers: { "x-admin-secret": TEST_ADMIN_SECRET },
    });
    const res = await GET(req);
    expect(res.status).toBe(200);
    const data = (await res.json()) as {
      count: number;
      items: Array<{ id: string; attachments: Array<{ url: string }> }>;
    };
    expect(data.count).toBe(1);
    expect(data.items[0].id).toBe(sampleId);
    expect(data.items[0].attachments[0]?.url).toBe(
      "/api/admin/feedback/uploads/550e8400-e29b-41d4-a716-446655440000.png"
    );
  });

  it("updates feedback status on valid PATCH", async () => {
    const sampleId = "550e8400-e29b-41d4-a716-446655440010";
    mockUpdateFeedback.mockResolvedValueOnce({
      id: sampleId,
      status: "resolved",
      updatedAt: new Date("2026-12-27T02:00:00.000Z"),
    });

    const req = new NextRequest("http://localhost:3000/api/admin/feedback", {
      method: "PATCH",
      headers: {
        authorization: `Bearer ${TEST_ADMIN_SECRET}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({ id: sampleId, status: "resolved" }),
    });

    const res = await PATCH(req);
    expect(res.status).toBe(200);
    const data = (await res.json()) as { ok: boolean; status: string };
    expect(data.ok).toBe(true);
    expect(data.status).toBe("resolved");
  });
});
