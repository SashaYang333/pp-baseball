import type { NextRequest } from "next/server";
import { z } from "zod";
import { Prisma } from "@/generated/prisma/client";
import { getPrismaClient } from "@/lib/db/prisma";
import { isValidAdminRequest } from "@/lib/env";
import {
  cleanupFeedbackImages,
  getFeedbackUploadQuotaBytes,
  getFeedbackUploadUsageBytes,
  parseFeedbackAttachments,
  resetUploadDirUsageCache,
} from "@/lib/uploads/feedbackImages";

const cleanupRequestSchema = z.object({
  olderThanDays: z.number().int().min(1).max(3650).default(90),
  statuses: z
    .array(z.enum(["resolved", "archived"]))
    .min(1)
    .default(["resolved", "archived"]),
  dryRun: z.boolean().default(false),
});

export async function POST(request: NextRequest) {
  const auth = isValidAdminRequest(request.headers);
  if (auth.misconfigured) {
    return Response.json(
      { error: "ADMIN_API_SECRET is not configured" },
      { status: 503, headers: { "Cache-Control": "no-store" } }
    );
  }
  if (!auth.authorized) {
    return Response.json(
      { error: "Unauthorized" },
      { status: 401, headers: { "Cache-Control": "no-store" } }
    );
  }

  let rawBody: unknown = {};
  try {
    const text = await request.text();
    if (text.trim()) {
      rawBody = JSON.parse(text);
    }
  } catch {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = cleanupRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    return Response.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid request parameters" },
      { status: 400 }
    );
  }

  const cutoff = new Date(
    Date.now() - parsed.data.olderThanDays * 24 * 60 * 60 * 1000
  );

  try {
    const prisma = getPrismaClient();
    const candidates = await prisma.feedbackMessage.findMany({
      where: {
        status: { in: parsed.data.statuses },
        updatedAt: { lt: cutoff },
        NOT: { attachments: { equals: Prisma.DbNull } },
      },
      select: {
        id: true,
        attachments: true,
      },
    });

    const targetRecords: Array<{
      id: string;
      attachments: ReturnType<typeof parseFeedbackAttachments>;
    }> = [];
    let totalFiles = 0;
    let estimatedBytes = 0;

    for (const row of candidates) {
      const attachments = parseFeedbackAttachments(row.attachments);
      if (attachments.length === 0) continue;
      targetRecords.push({ id: row.id, attachments });
      totalFiles += attachments.length;
      for (const att of attachments) {
        estimatedBytes += att.size;
      }
    }

    if (parsed.data.dryRun) {
      const currentUsageBytes = await getFeedbackUploadUsageBytes();
      return Response.json(
        {
          dryRun: true,
          matchedMessages: targetRecords.length,
          matchedFiles: totalFiles,
          estimatedFreedBytes: estimatedBytes,
          currentUsageBytes,
          quotaBytes: getFeedbackUploadQuotaBytes(),
        },
        { headers: { "Cache-Control": "no-store" } }
      );
    }

    let deletedFiles = 0;
    let freedBytes = 0;

    for (const record of targetRecords) {
      const res = await cleanupFeedbackImages(record.attachments);
      deletedFiles += res.deletedCount;
      freedBytes += res.freedBytes;
      await prisma.feedbackMessage.update({
        where: { id: record.id },
        data: { attachments: Prisma.JsonNull },
      });
    }

    resetUploadDirUsageCache();
    const currentUsageBytes = await getFeedbackUploadUsageBytes();

    return Response.json(
      {
        dryRun: false,
        cleanedMessages: targetRecords.length,
        deletedFiles,
        freedBytes,
        currentUsageBytes,
        quotaBytes: getFeedbackUploadQuotaBytes(),
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("[POST /api/admin/feedback/cleanup] Failed:", error);
    return Response.json(
      { error: "Failed to clean up feedback attachments" },
      { status: 500 }
    );
  }
}
