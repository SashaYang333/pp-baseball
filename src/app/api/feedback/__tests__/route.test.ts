import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { NextRequest } from "next/server";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { resetUploadDirUsageCache } from "@/lib/uploads/feedbackImages";

const mockCreateFeedback = vi.fn();

vi.mock("@/lib/db/prisma", () => ({
  getPrismaClient: () => ({
    feedbackMessage: {
      create: (...args: unknown[]) => mockCreateFeedback(...args),
    },
  }),
}));

import { POST } from "../route";

// Minimal valid 24-byte PNG header with 100x100 IHDR dimensions
function makeValidPngBytes(width = 100, height = 100): Uint8Array {
  const bytes = new Uint8Array(24);
  bytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 0);
  bytes.set([0x00, 0x00, 0x00, 0x0d], 8);
  bytes.set([0x49, 0x48, 0x44, 0x52], 12);
  const view = new DataView(bytes.buffer);
  view.setUint32(16, width, false);
  view.setUint32(20, height, false);
  return bytes;
}

const VALID_PNG_BYTES = makeValidPngBytes();

function makeJsonFeedbackRequest(body: unknown, ip = "203.0.113.10"): NextRequest {
  return new NextRequest("http://localhost:3000/api/feedback", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-real-ip": ip,
      "user-agent": "vitest-agent",
    },
    body: JSON.stringify(body),
  });
}

function makeMultipartFeedbackRequest(
  fields: Record<string, string>,
  files: File[],
  ip: string
): NextRequest {
  const form = new FormData();
  for (const [k, v] of Object.entries(fields)) {
    form.append(k, v);
  }
  for (const file of files) {
    form.append("images", file, file.name);
  }

  return new NextRequest("http://localhost:3000/api/feedback", {
    method: "POST",
    headers: {
      "x-real-ip": ip,
      "user-agent": "vitest-agent",
    },
    body: form,
  });
}

describe("POST /api/feedback", () => {
  let tempUploadDir = "";
  const originalUploadDir = process.env.FEEDBACK_UPLOAD_DIR;
  const originalQuota = process.env.FEEDBACK_UPLOAD_QUOTA_BYTES;

  beforeAll(async () => {
    tempUploadDir = await mkdtemp(path.join(os.tmpdir(), "pp-feedback-test-"));
    process.env.FEEDBACK_UPLOAD_DIR = tempUploadDir;
  });

  afterAll(async () => {
    if (originalUploadDir === undefined) {
      delete process.env.FEEDBACK_UPLOAD_DIR;
    } else {
      process.env.FEEDBACK_UPLOAD_DIR = originalUploadDir;
    }
    if (tempUploadDir) {
      await rm(tempUploadDir, { recursive: true, force: true });
    }
  });

  beforeEach(() => {
    vi.clearAllMocks();
    resetUploadDirUsageCache();
  });

  afterEach(() => {
    if (originalQuota === undefined) {
      delete process.env.FEEDBACK_UPLOAD_QUOTA_BYTES;
    } else {
      process.env.FEEDBACK_UPLOAD_QUOTA_BYTES = originalQuota;
    }
  });

  it("rejects short messages or invalid topics with 400", async () => {
    const res = await POST(
      makeJsonFeedbackRequest({ topic: "bug", message: "太短" }, "203.0.113.11")
    );
    expect(res.status).toBe(400);
    expect(mockCreateFeedback).not.toHaveBeenCalled();
  });

  it("silently drops honeypot spam without writing to DB", async () => {
    const res = await POST(
      makeJsonFeedbackRequest(
        {
          topic: "suggestion",
          message: "Buy cheap baseball gear now at spam link!",
          website: "https://spam.example.com",
        },
        "203.0.113.12"
      )
    );
    expect(res.status).toBe(201);
    expect(mockCreateFeedback).not.toHaveBeenCalled();
  });

  it("persists valid JSON feedback to PostgreSQL and returns 201 without exposing internal id", async () => {
    mockCreateFeedback.mockResolvedValueOnce({
      id: "550e8400-e29b-41d4-a716-446655440001",
    });

    const res = await POST(
      makeJsonFeedbackRequest(
        {
          topic: "rule_correction",
          message: "不死三振的规则解释很清晰，建议再补充一垒有人时的区别。",
          pagePath: "术语-不死三振",
          contact: "fan@example.com",
        },
        "203.0.113.13"
      )
    );

    expect(res.status).toBe(201);
    const json = (await res.json()) as Record<string, unknown>;
    expect(json).toEqual({ ok: true, attachmentCount: 0 });
    expect("id" in json).toBe(false);
    expect(mockCreateFeedback).toHaveBeenCalledTimes(1);
  });

  it("accepts multipart feedback with valid screenshot images (up to 9)", async () => {
    mockCreateFeedback.mockResolvedValueOnce({
      id: "550e8400-e29b-41d4-a716-446655440002",
    });
    const img1 = new File([VALID_PNG_BYTES], "shot1.png", { type: "image/png" });
    const img2 = new File([VALID_PNG_BYTES], "shot2.png", { type: "image/png" });

    const res = await POST(
      makeMultipartFeedbackRequest(
        {
          topic: "bug",
          message: "主审游戏在手机横屏时按钮有点遮挡，附了两张截图。",
          pagePath: "/games/umpire",
        },
        [img1, img2],
        "203.0.113.14"
      )
    );

    expect(res.status).toBe(201);
    const json = (await res.json()) as Record<string, unknown>;
    expect(json).toEqual({ ok: true, attachmentCount: 2 });
    expect("id" in json).toBe(false);
    expect(mockCreateFeedback).toHaveBeenCalledTimes(1);
  });

  it("rejects more than 9 images or spoofed non-image files with 400", async () => {
    const tenFiles = Array.from(
      { length: 10 },
      (_, idx) => new File([VALID_PNG_BYTES], `shot-${idx}.png`, { type: "image/png" })
    );
    const tooManyRes = await POST(
      makeMultipartFeedbackRequest(
        { topic: "bug", message: "上传十张截图应当被后端拦截返回 400。" },
        tenFiles,
        "203.0.113.15"
      )
    );
    expect(tooManyRes.status).toBe(400);
    expect(mockCreateFeedback).not.toHaveBeenCalled();

    const fakeSvg = new File(
      ['<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'],
      "evil.png",
      { type: "image/png" }
    );
    const fakeRes = await POST(
      makeMultipartFeedbackRequest(
        { topic: "bug", message: "伪造后缀的 SVG 文件应当被魔数校验拒绝。" },
        [fakeSvg],
        "203.0.113.16"
      )
    );
    expect(fakeRes.status).toBe(400);
    expect(mockCreateFeedback).not.toHaveBeenCalled();
  });

  it("returns 503 IMAGE_UPLOAD_UNAVAILABLE when disk quota is reached", async () => {
    process.env.FEEDBACK_UPLOAD_QUOTA_BYTES = "10"; // Smaller than 24-byte PNG
    resetUploadDirUsageCache();

    const img = new File([VALID_PNG_BYTES], "quota.png", { type: "image/png" });
    const res = await POST(
      makeMultipartFeedbackRequest(
        { topic: "bug", message: "当磁盘硬配额达到上限时应当返回 503 且不暴露内部容量信息。" },
        [img],
        "203.0.113.17"
      )
    );
    expect(res.status).toBe(503);
    const json = (await res.json()) as { ok: boolean; code: string };
    expect(json.ok).toBe(false);
    expect(json.code).toBe("IMAGE_UPLOAD_UNAVAILABLE");
    expect(mockCreateFeedback).not.toHaveBeenCalled();
  });

  it("rate limits excessive feedback requests from the same IP", async () => {
    mockCreateFeedback.mockResolvedValue({
      id: "550e8400-e29b-41d4-a716-446655440003",
    });
    const ip = "203.0.113.99";

    for (let i = 0; i < 8; i += 1) {
      const res = await POST(
        makeJsonFeedbackRequest(
          { topic: "roast", message: `第 ${i + 1} 条测试反馈内容，长度足够。` },
          ip
        )
      );
      expect(res.status).toBe(201);
    }

    const blocked = await POST(
      makeJsonFeedbackRequest(
        { topic: "roast", message: "超出限流后的反馈内容，应当返回 429。" },
        ip
      )
    );
    expect(blocked.status).toBe(429);
  });
});
