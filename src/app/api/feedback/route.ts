import type { NextRequest } from "next/server";
import { Prisma } from "@/generated/prisma/client";
import { getPrismaClient } from "@/lib/db/prisma";
import { createRateLimiter, getClientIp } from "@/lib/security/rateLimit";
import {
  cleanupFeedbackImages,
  FeedbackImageValidationError,
  FeedbackStorageQuotaError,
  saveFeedbackImages,
  type FeedbackAttachmentMeta,
} from "@/lib/uploads/feedbackImages";
import { feedbackSubmissionSchema } from "@/lib/validation/feedback";

// Layer 1: Per-IP rate limit (8 submissions / hour)
const perIpFeedbackLimiter = createRateLimiter({
  windowMs: 60 * 60 * 1000,
  maxRequests: 8,
});

// Layer 2: Global site-wide image upload limiter (60 image submissions / hour)
// Protects the 40G ECS disk even against distributed multi-IP proxy floods
const globalImageUploadLimiter = createRateLimiter({
  windowMs: 60 * 60 * 1000,
  maxRequests: 60,
});

function readFormText(formData: FormData, key: string): string | undefined {
  const value = formData.get(key);
  return typeof value === "string" ? value : undefined;
}

async function parseFeedbackRequest(request: NextRequest): Promise<{
  fields: unknown;
  files: File[];
}> {
  const contentType = request.headers.get("content-type")?.toLowerCase() ?? "";

  if (contentType.includes("multipart/form-data")) {
    const formData = await request.formData();
    const files: File[] = [];
    for (const entry of formData.getAll("images")) {
      if (entry instanceof File && entry.size > 0) {
        files.push(entry);
      }
    }

    return {
      fields: {
        topic: readFormText(formData, "topic"),
        message: readFormText(formData, "message"),
        pagePath: readFormText(formData, "pagePath"),
        contact: readFormText(formData, "contact"),
        website: readFormText(formData, "website"),
      },
      files,
    };
  }

  const rawBody: unknown = await request.json();
  return { fields: rawBody, files: [] };
}

export async function POST(request: NextRequest) {
  const clientIp = getClientIp(request.headers);
  const ipLimit = perIpFeedbackLimiter.check(`feedback:${clientIp}`);
  if (!ipLimit.allowed) {
    return Response.json(
      { ok: false, error: "提交过于频繁，请稍后再试" },
      {
        status: 429,
        headers: {
          "Retry-After": String(ipLimit.retryAfterSec),
          "Cache-Control": "no-store",
        },
      }
    );
  }

  let fields: unknown;
  let files: File[];
  try {
    const parsedReq = await parseFeedbackRequest(request);
    fields = parsedReq.fields;
    files = parsedReq.files;
  } catch {
    return Response.json(
      { ok: false, error: "请求格式有误，请刷新页面后重试" },
      { status: 400 }
    );
  }

  const parsed = feedbackSubmissionSchema.safeParse(fields);
  if (!parsed.success) {
    return Response.json(
      {
        ok: false,
        error: parsed.error.issues[0]?.message ?? "请检查填写内容",
      },
      { status: 400 }
    );
  }

  // Honeypot triggered by automated bot: drop BEFORE writing any uploaded files to disk
  if (parsed.data.website && parsed.data.website.trim().length > 0) {
    return Response.json(
      { ok: true, attachmentCount: 0 },
      { status: 201, headers: { "Cache-Control": "no-store" } }
    );
  }

  let savedAttachments: FeedbackAttachmentMeta[] = [];
  if (files.length > 0) {
    const globalLimit = globalImageUploadLimiter.check("global:feedback-images");
    if (!globalLimit.allowed) {
      return Response.json(
        {
          ok: false,
          code: "UPLOAD_RATE_LIMITED",
          error: "当前图片上传较繁忙，请先移除图片提交文字反馈，或稍后再试",
        },
        {
          status: 429,
          headers: {
            "Retry-After": String(globalLimit.retryAfterSec),
            "Cache-Control": "no-store",
          },
        }
      );
    }

    try {
      savedAttachments = await saveFeedbackImages(files);
    } catch (error) {
      if (error instanceof FeedbackStorageQuotaError) {
        return Response.json(
          {
            ok: false,
            code: "IMAGE_UPLOAD_UNAVAILABLE",
            error: error.message,
          },
          { status: 503, headers: { "Cache-Control": "no-store" } }
        );
      }
      if (error instanceof FeedbackImageValidationError) {
        return Response.json(
          { ok: false, error: error.message },
          { status: 400 }
        );
      }
      console.error("[POST /api/feedback] Failed to store images:", error);
      return Response.json(
        { ok: false, error: "图片保存失败，请稍后重试" },
        { status: 500 }
      );
    }
  }

  const userAgent = request.headers.get("user-agent")?.slice(0, 256) ?? null;

  try {
    const prisma = getPrismaClient();
    const created = await prisma.feedbackMessage.create({
      data: {
        topic: parsed.data.topic,
        message: parsed.data.message,
        pagePath: parsed.data.pagePath ?? null,
        contact: parsed.data.contact ?? null,
        attachments:
          savedAttachments.length > 0
            ? (savedAttachments as unknown as Prisma.InputJsonValue)
            : Prisma.JsonNull,
        userAgent,
      },
      select: { id: true },
    });

    return Response.json(
      {
        ok: true,
        id: created.id.toString(),
        attachmentCount: savedAttachments.length,
      },
      {
        status: 201,
        headers: { "Cache-Control": "no-store" },
      }
    );
  } catch (error) {
    await cleanupFeedbackImages(savedAttachments);
    console.error("[POST /api/feedback] Failed to save feedback:", error);
    return Response.json(
      { ok: false, error: "保存失败，请稍后重试" },
      { status: 500 }
    );
  }
}
