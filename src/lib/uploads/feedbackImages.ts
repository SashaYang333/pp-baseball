import { randomUUID } from "node:crypto";
import { mkdir, readdir, readFile, stat, unlink, writeFile } from "node:fs/promises";
import path from "node:path";

export const MAX_FEEDBACK_IMAGES = 9;
export const MAX_FEEDBACK_IMAGE_BYTES = 2 * 1024 * 1024; // 2 MB per compressed image
export const MAX_FEEDBACK_TOTAL_BYTES = 10 * 1024 * 1024; // 10 MB total per submission
export const MAX_FEEDBACK_IMAGE_DIMENSION = 8192; // Max width or height in px
export const MAX_FEEDBACK_IMAGE_PIXELS = 36_000_000; // 36 MP anti pixel-bomb limit
export const DEFAULT_FEEDBACK_QUOTA_BYTES = 2 * 1024 * 1024 * 1024; // 2 GB hard disk cap

export type AllowedFeedbackImageMime =
  | "image/png"
  | "image/jpeg"
  | "image/webp"
  | "image/gif";

export interface FeedbackAttachmentMeta {
  filename: string;
  mimeType: AllowedFeedbackImageMime;
  size: number;
}

export interface ImageDimensions {
  width: number;
  height: number;
}

interface DetectedImageType {
  mimeType: AllowedFeedbackImageMime;
  ext: "png" | "jpg" | "webp" | "gif";
}

const SAFE_FILENAME_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(png|jpg|webp|gif)$/;

const EXT_TO_MIME: Record<string, AllowedFeedbackImageMime> = {
  png: "image/png",
  jpg: "image/jpeg",
  webp: "image/webp",
  gif: "image/gif",
};

const USAGE_CACHE_TTL_MS = 5 * 60 * 1000;
let cachedDirPath: string | null = null;
let cachedDirBytes: number | null = null;
let cachedDirExpiresAt = 0;

/**
 * Inspects file header magic bytes so spoofed extensions/MIME types and active
 * formats like SVG are strictly rejected.
 */
export function detectImageType(bytes: Uint8Array): DetectedImageType | null {
  if (bytes.length < 12) return null;

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return { mimeType: "image/png", ext: "png" };
  }

  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { mimeType: "image/jpeg", ext: "jpg" };
  }

  // WebP: RIFF....WEBP
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return { mimeType: "image/webp", ext: "webp" };
  }

  // GIF87a / GIF89a
  if (
    bytes[0] === 0x47 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x38 &&
    (bytes[4] === 0x37 || bytes[4] === 0x39) &&
    bytes[5] === 0x61
  ) {
    return { mimeType: "image/gif", ext: "gif" };
  }

  return null;
}

function readUint16BE(bytes: Uint8Array, offset: number): number {
  return (bytes[offset] << 8) | bytes[offset + 1];
}

function readUint16LE(bytes: Uint8Array, offset: number): number {
  return bytes[offset] | (bytes[offset + 1] << 8);
}

function readUint24LE(bytes: Uint8Array, offset: number): number {
  return bytes[offset] | (bytes[offset + 1] << 8) | (bytes[offset + 2] << 16);
}

function readUint32BE(bytes: Uint8Array, offset: number): number {
  return (
    ((bytes[offset] << 24) >>> 0) |
    (bytes[offset + 1] << 16) |
    (bytes[offset + 2] << 8) |
    bytes[offset + 3]
  );
}

/**
 * Zero-dependency header dimension parser for PNG, GIF, JPEG, and WebP.
 * Blocks decompression/pixel bombs without decoding the entire bitmap into RAM.
 */
export function parseImageDimensions(
  bytes: Uint8Array,
  mimeType: AllowedFeedbackImageMime
): ImageDimensions | null {
  if (mimeType === "image/png") {
    // IHDR chunk starts at byte 12 ("IHDR"), width at 16..19, height at 20..23
    if (bytes.length < 24) return null;
    if (
      bytes[12] !== 0x49 ||
      bytes[13] !== 0x48 ||
      bytes[14] !== 0x44 ||
      bytes[15] !== 0x52
    ) {
      return null;
    }
    const width = readUint32BE(bytes, 16);
    const height = readUint32BE(bytes, 20);
    return width > 0 && height > 0 ? { width, height } : null;
  }

  if (mimeType === "image/gif") {
    if (bytes.length < 10) return null;
    const width = readUint16LE(bytes, 6);
    const height = readUint16LE(bytes, 8);
    return width > 0 && height > 0 ? { width, height } : null;
  }

  if (mimeType === "image/jpeg") {
    let offset = 2;
    while (offset + 4 <= bytes.length) {
      if (bytes[offset] !== 0xff) return null;
      while (offset < bytes.length && bytes[offset] === 0xff) {
        offset += 1;
      }
      if (offset >= bytes.length) return null;
      const marker = bytes[offset];
      offset += 1;

      // Standalone markers without length
      if (marker === 0xd8 || marker === 0xd9 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
        continue;
      }
      if (offset + 2 > bytes.length) return null;
      const segmentLength = readUint16BE(bytes, offset);
      if (segmentLength < 2 || offset + segmentLength > bytes.length) {
        return null;
      }

      // SOF0..SOF3, SOF5..SOF7, SOF9..SOF11, SOF13..SOF15
      const isSof =
        (marker >= 0xc0 && marker <= 0xc3) ||
        (marker >= 0xc5 && marker <= 0xc7) ||
        (marker >= 0xc9 && marker <= 0xcb) ||
        (marker >= 0xcd && marker <= 0xcf);
      if (isSof) {
        if (segmentLength < 7) return null;
        const height = readUint16BE(bytes, offset + 3);
        const width = readUint16BE(bytes, offset + 5);
        return width > 0 && height > 0 ? { width, height } : null;
      }

      offset += segmentLength;
    }
    return null;
  }

  if (mimeType === "image/webp") {
    if (bytes.length < 30) return null;
    const chunkTag = String.fromCharCode(
      bytes[12],
      bytes[13],
      bytes[14],
      bytes[15]
    );

    if (chunkTag === "VP8X") {
      const width = readUint24LE(bytes, 24) + 1;
      const height = readUint24LE(bytes, 27) + 1;
      return width > 0 && height > 0 ? { width, height } : null;
    }

    if (chunkTag === "VP8 " && bytes.length >= 30) {
      // Keyframe start code 9D 01 2A at offset 23..25
      if (bytes[23] === 0x9d && bytes[24] === 0x01 && bytes[25] === 0x2a) {
        const width = readUint16LE(bytes, 26) & 0x3fff;
        const height = readUint16LE(bytes, 28) & 0x3fff;
        return width > 0 && height > 0 ? { width, height } : null;
      }
    }

    if (chunkTag === "VP8L" && bytes.length >= 25) {
      if (bytes[20] === 0x2f) {
        const bits =
          bytes[21] |
          (bytes[22] << 8) |
          (bytes[23] << 16) |
          (bytes[24] << 24);
        const width = (bits & 0x3fff) + 1;
        const height = ((bits >> 14) & 0x3fff) + 1;
        return width > 0 && height > 0 ? { width, height } : null;
      }
    }
    return null;
  }

  return null;
}

export function getFeedbackUploadDir(): string {
  const configured = process.env.FEEDBACK_UPLOAD_DIR?.trim();
  if (configured) return configured;
  return path.join(/*turbopackIgnore: true*/ process.cwd(), "uploads", "feedback");
}

export function getFeedbackUploadQuotaBytes(): number {
  const raw = process.env.FEEDBACK_UPLOAD_QUOTA_BYTES?.trim();
  if (!raw) return DEFAULT_FEEDBACK_QUOTA_BYTES;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return DEFAULT_FEEDBACK_QUOTA_BYTES;
  }
  return Math.floor(parsed);
}

export function resetUploadDirUsageCache(): void {
  cachedDirPath = null;
  cachedDirBytes = null;
  cachedDirExpiresAt = 0;
}

export async function getFeedbackUploadUsageBytes(): Promise<number> {
  const uploadDir = getFeedbackUploadDir();
  const now = Date.now();
  if (
    cachedDirPath === uploadDir &&
    cachedDirBytes !== null &&
    now < cachedDirExpiresAt
  ) {
    return cachedDirBytes;
  }

  let total = 0;
  try {
    const entries = await readdir(/*turbopackIgnore: true*/ uploadDir);
    const stats = await Promise.allSettled(
      entries.map((name) =>
        stat(path.join(/*turbopackIgnore: true*/ uploadDir, name))
      )
    );
    for (const res of stats) {
      if (res.status === "fulfilled" && res.value.isFile()) {
        total += res.value.size;
      }
    }
  } catch {
    total = 0;
  }

  cachedDirPath = uploadDir;
  cachedDirBytes = total;
  cachedDirExpiresAt = now + USAGE_CACHE_TTL_MS;
  return total;
}

function adjustUploadUsageCache(uploadDir: string, deltaBytes: number): void {
  if (cachedDirPath === uploadDir && cachedDirBytes !== null) {
    cachedDirBytes = Math.max(0, cachedDirBytes + deltaBytes);
  }
}

export function isValidFeedbackFilename(filename: string): boolean {
  return SAFE_FILENAME_PATTERN.test(filename);
}

export function getMimeTypeForFilename(
  filename: string
): AllowedFeedbackImageMime | null {
  if (!isValidFeedbackFilename(filename)) return null;
  const ext = filename.split(".").pop() ?? "";
  return EXT_TO_MIME[ext] ?? null;
}

export class FeedbackImageValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "FeedbackImageValidationError";
  }
}

export class FeedbackStorageQuotaError extends Error {
  constructor(
    message = "图片暂无法上传，可先提交文字，或发邮件附截图"
  ) {
    super(message);
    this.name = "FeedbackStorageQuotaError";
  }
}

/**
 * Validates every uploaded file up front (count, size, magic bytes, pixel bounds,
 * and total disk quota) before writing anything to disk.
 */
export async function saveFeedbackImages(
  files: File[]
): Promise<FeedbackAttachmentMeta[]> {
  if (files.length === 0) return [];

  if (files.length > MAX_FEEDBACK_IMAGES) {
    throw new FeedbackImageValidationError(
      `最多只能上传 ${MAX_FEEDBACK_IMAGES} 张图片`
    );
  }

  const prepared: Array<{
    buffer: Buffer;
    filename: string;
    mimeType: AllowedFeedbackImageMime;
    size: number;
  }> = [];

  let totalBytes = 0;

  for (const file of files) {
    if (file.size <= 0) {
      throw new FeedbackImageValidationError("不能上传空图片文件");
    }
    if (file.size > MAX_FEEDBACK_IMAGE_BYTES) {
      throw new FeedbackImageValidationError("单张图片不能超过 2 MB");
    }
    totalBytes += file.size;
    if (totalBytes > MAX_FEEDBACK_TOTAL_BYTES) {
      throw new FeedbackImageValidationError("所有图片总大小不能超过 10 MB");
    }

    const arrayBuffer = await file.arrayBuffer();
    const bytes = new Uint8Array(arrayBuffer);
    const detected = detectImageType(bytes);
    if (!detected) {
      throw new FeedbackImageValidationError(
        "仅支持 PNG、JPG、WebP、GIF 格式图片"
      );
    }

    const dims = parseImageDimensions(bytes, detected.mimeType);
    if (!dims) {
      throw new FeedbackImageValidationError("图片文件损坏或无法识别尺寸");
    }
    if (
      dims.width > MAX_FEEDBACK_IMAGE_DIMENSION ||
      dims.height > MAX_FEEDBACK_IMAGE_DIMENSION ||
      dims.width * dims.height > MAX_FEEDBACK_IMAGE_PIXELS
    ) {
      throw new FeedbackImageValidationError("图片分辨率过高，请压缩后再上传");
    }

    prepared.push({
      buffer: Buffer.from(arrayBuffer),
      filename: `${randomUUID()}.${detected.ext}`,
      mimeType: detected.mimeType,
      size: bytes.byteLength,
    });
  }

  // Enforce hard disk quota to protect the 40G ECS disk
  const currentUsage = await getFeedbackUploadUsageBytes();
  const quotaBytes = getFeedbackUploadQuotaBytes();
  if (currentUsage + totalBytes > quotaBytes) {
    throw new FeedbackStorageQuotaError();
  }

  const uploadDir = getFeedbackUploadDir();
  await mkdir(/*turbopackIgnore: true*/ uploadDir, { recursive: true });

  const written: FeedbackAttachmentMeta[] = [];
  try {
    for (const item of prepared) {
      const targetPath = path.join(/*turbopackIgnore: true*/ uploadDir, item.filename);
      await writeFile(/*turbopackIgnore: true*/ targetPath, item.buffer);
      written.push({
        filename: item.filename,
        mimeType: item.mimeType,
        size: item.size,
      });
      adjustUploadUsageCache(uploadDir, item.size);
    }
  } catch (error) {
    await cleanupFeedbackImages(written);
    throw error;
  }

  return written;
}

export async function cleanupFeedbackImages(
  attachments: FeedbackAttachmentMeta[]
): Promise<{ deletedCount: number; freedBytes: number }> {
  if (attachments.length === 0) return { deletedCount: 0, freedBytes: 0 };
  const uploadDir = getFeedbackUploadDir();
  let deletedCount = 0;
  let freedBytes = 0;

  await Promise.allSettled(
    attachments.map(async (item) => {
      if (!isValidFeedbackFilename(item.filename)) return;
      try {
        await unlink(path.join(/*turbopackIgnore: true*/ uploadDir, item.filename));
        deletedCount += 1;
        freedBytes += item.size;
      } catch {
        // Ignore already-deleted files
      }
    })
  );

  if (freedBytes > 0) {
    adjustUploadUsageCache(uploadDir, -freedBytes);
  }
  return { deletedCount, freedBytes };
}

export async function readFeedbackImage(
  filename: string
): Promise<{ buffer: Buffer; mimeType: AllowedFeedbackImageMime } | null> {
  const mimeType = getMimeTypeForFilename(filename);
  if (!mimeType) return null;

  const filePath = path.join(/*turbopackIgnore: true*/ getFeedbackUploadDir(), filename);
  try {
    const buffer = await readFile(/*turbopackIgnore: true*/ filePath);
    return { buffer, mimeType };
  } catch {
    return null;
  }
}

export function parseFeedbackAttachments(
  raw: unknown
): FeedbackAttachmentMeta[] {
  if (!Array.isArray(raw)) return [];
  const items: FeedbackAttachmentMeta[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== "object") continue;
    const candidate = entry as Record<string, unknown>;
    if (
      typeof candidate.filename === "string" &&
      isValidFeedbackFilename(candidate.filename) &&
      typeof candidate.size === "number"
    ) {
      const mimeType = getMimeTypeForFilename(candidate.filename);
      if (mimeType) {
        items.push({
          filename: candidate.filename,
          mimeType,
          size: candidate.size,
        });
      }
    }
  }
  return items;
}
