import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  detectImageType,
  FeedbackImageValidationError,
  FeedbackStorageQuotaError,
  isValidFeedbackFilename,
  parseImageDimensions,
  resetUploadDirUsageCache,
  saveFeedbackImages,
} from "../feedbackImages";

function makePngHeader(width: number, height: number): Uint8Array {
  const bytes = new Uint8Array(24);
  bytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 0);
  bytes.set([0x00, 0x00, 0x00, 0x0d], 8);
  bytes.set([0x49, 0x48, 0x44, 0x52], 12); // "IHDR"
  const view = new DataView(bytes.buffer);
  view.setUint32(16, width, false);
  view.setUint32(20, height, false);
  return bytes;
}

describe("feedbackImages security helpers", () => {
  const originalDir = process.env.FEEDBACK_UPLOAD_DIR;
  const originalQuota = process.env.FEEDBACK_UPLOAD_QUOTA_BYTES;

  afterEach(() => {
    resetUploadDirUsageCache();
    if (originalDir === undefined) {
      delete process.env.FEEDBACK_UPLOAD_DIR;
    } else {
      process.env.FEEDBACK_UPLOAD_DIR = originalDir;
    }
    if (originalQuota === undefined) {
      delete process.env.FEEDBACK_UPLOAD_QUOTA_BYTES;
    } else {
      process.env.FEEDBACK_UPLOAD_QUOTA_BYTES = originalQuota;
    }
  });

  it("detects valid PNG, JPEG, WebP, and GIF magic bytes and dimensions", () => {
    const png = makePngHeader(1280, 720);
    const gif = new Uint8Array([
      0x47, 0x49, 0x46, 0x38, 0x39, 0x61, 0x40, 0x01, 0xf0, 0x00, 0x00, 0x00,
    ]); // 320 x 240
    const jpg = new Uint8Array([
      0xff, 0xd8, 0xff, 0xc0, 0x00, 0x0b, 0x08, 0x01, 0xe0, 0x02, 0x80, 0x01,
      0x01, 0x11, 0x00,
    ]); // 640 x 480
    const webp = new Uint8Array(30);
    webp.set([0x52, 0x49, 0x46, 0x46], 0); // RIFF
    webp.set([0x57, 0x45, 0x42, 0x50], 8); // WEBP
    webp.set([0x56, 0x50, 0x38, 0x58], 12); // VP8X
    // width - 1 = 799 (0x031f), height - 1 = 599 (0x0257)
    webp.set([0x1f, 0x03, 0x00], 24);
    webp.set([0x57, 0x02, 0x00], 27);

    expect(detectImageType(png)).toEqual({ mimeType: "image/png", ext: "png" });
    expect(parseImageDimensions(png, "image/png")).toEqual({ width: 1280, height: 720 });
    expect(detectImageType(gif)).toEqual({ mimeType: "image/gif", ext: "gif" });
    expect(parseImageDimensions(gif, "image/gif")).toEqual({ width: 320, height: 240 });
    expect(detectImageType(jpg)).toEqual({ mimeType: "image/jpeg", ext: "jpg" });
    expect(parseImageDimensions(jpg, "image/jpeg")).toEqual({ width: 640, height: 480 });
    expect(detectImageType(webp)).toEqual({ mimeType: "image/webp", ext: "webp" });
    expect(parseImageDimensions(webp, "image/webp")).toEqual({ width: 800, height: 600 });
  });

  it("rejects SVG, HTML, and pixel-bomb dimensions", async () => {
    const svg = new TextEncoder().encode("<svg xmlns='http://www.w3.org/2000/svg'/>");
    expect(detectImageType(svg)).toBeNull();
    expect(detectImageType(new Uint8Array([0x89, 0x50]))).toBeNull();

    const tempDir = await mkdtemp(path.join(os.tmpdir(), "pp-img-bomb-"));
    try {
      process.env.FEEDBACK_UPLOAD_DIR = tempDir;
      const bombPng = new File([makePngHeader(20000, 20000)], "bomb.png", {
        type: "image/png",
      });
      await expect(saveFeedbackImages([bombPng])).rejects.toBeInstanceOf(
        FeedbackImageValidationError
      );
    } finally {
      await rm(tempDir, { recursive: true, force: true });
    }
  });

  it("enforces hard upload directory disk quota", async () => {
    const tempDir = await mkdtemp(path.join(os.tmpdir(), "pp-img-quota-"));
    try {
      process.env.FEEDBACK_UPLOAD_DIR = tempDir;
      process.env.FEEDBACK_UPLOAD_QUOTA_BYTES = "30"; // 30 bytes quota
      resetUploadDirUsageCache();

      const png1 = new File([makePngHeader(100, 100)], "a.png", { type: "image/png" });
      const saved = await saveFeedbackImages([png1]);
      expect(saved).toHaveLength(1);

      // Second 24-byte file pushes usage to 48 > 30 bytes -> must throw quota error
      const png2 = new File([makePngHeader(100, 100)], "b.png", { type: "image/png" });
      await expect(saveFeedbackImages([png2])).rejects.toBeInstanceOf(
        FeedbackStorageQuotaError
      );
    } finally {
      await rm(tempDir, { recursive: true, force: true });
    }
  });

  it("strictly validates UUID feedback filenames against traversal", () => {
    expect(
      isValidFeedbackFilename("550e8400-e29b-41d4-a716-446655440000.png")
    ).toBe(true);
    expect(isValidFeedbackFilename("../secret.png")).toBe(false);
    expect(
      isValidFeedbackFilename("550e8400-e29b-41d4-a716-446655440000.svg")
    ).toBe(false);
  });
});
