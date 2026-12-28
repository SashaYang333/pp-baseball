const PASS_1_MAX_EDGE_PX = 1600;
const PASS_1_QUALITY = 0.82;
const PASS_2_MAX_EDGE_PX = 1280;
const PASS_2_QUALITY = 0.68;
const TARGET_MAX_BYTES = 2 * 1024 * 1024; // 2 MB server per-file ceiling
const SKIP_COMPRESS_UNDER_BYTES = 250 * 1024; // 250 KB

function encodeCanvas(
  img: HTMLImageElement,
  maxEdgePx: number,
  quality: number
): Promise<Blob | null> {
  const { naturalWidth: w, naturalHeight: h } = img;
  if (!w || !h) return Promise.resolve(null);

  const scale = Math.min(1, maxEdgePx / Math.max(w, h));
  const targetW = Math.max(1, Math.round(w * scale));
  const targetH = Math.max(1, Math.round(h * scale));

  const canvas = document.createElement("canvas");
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext("2d");
  if (!ctx) return Promise.resolve(null);

  ctx.drawImage(img, 0, 0, targetW, targetH);

  return new Promise<Blob | null>((resolve) => {
    canvas.toBlob(
      (webpBlob) => {
        if (webpBlob && webpBlob.type === "image/webp") {
          resolve(webpBlob);
          return;
        }
        // Fallback to JPEG: fill white background first so transparent PNGs never turn black
        ctx.save();
        ctx.globalCompositeOperation = "destination-over";
        ctx.fillStyle = "#FFFFFF";
        ctx.fillRect(0, 0, targetW, targetH);
        ctx.restore();
        canvas.toBlob(resolve, "image/jpeg", quality);
      },
      "image/webp",
      quality
    );
  });
}

/**
 * Compresses large screenshots/photos on the client via <canvas> before upload:
 * - Pass 1: resize long edge <= 1600px, WebP/JPEG quality 0.82 (strips EXIF GPS/device metadata)
 * - Pass 2 (only if still > 2 MB): resize long edge <= 1280px, quality 0.68
 * Falls back gracefully to the original file if smaller or unsupported.
 */
export async function compressFeedbackImage(file: File): Promise<File> {
  if (typeof window === "undefined") return file;
  if (file.type === "image/gif" || file.size <= SKIP_COMPRESS_UNDER_BYTES) {
    return file;
  }

  let objectUrl: string | null = null;
  try {
    objectUrl = URL.createObjectURL(file);
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Image decode failed"));
      el.src = objectUrl as string;
    });

    let bestBlob = await encodeCanvas(img, PASS_1_MAX_EDGE_PX, PASS_1_QUALITY);
    if (bestBlob && bestBlob.size > TARGET_MAX_BYTES) {
      const tighter = await encodeCanvas(img, PASS_2_MAX_EDGE_PX, PASS_2_QUALITY);
      if (tighter && tighter.size < bestBlob.size) {
        bestBlob = tighter;
      }
    }

    if (!bestBlob || bestBlob.size >= file.size) {
      return file;
    }

    const ext = bestBlob.type === "image/webp" ? "webp" : "jpg";
    const baseName = file.name.replace(/\.[^.]+$/, "") || "screenshot";
    return new File([bestBlob], `${baseName}.${ext}`, {
      type: bestBlob.type,
      lastModified: file.lastModified,
    });
  } catch {
    return file;
  } finally {
    if (objectUrl) {
      URL.revokeObjectURL(objectUrl);
    }
  }
}
