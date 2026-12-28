import { connection, type NextRequest } from "next/server";
import { z } from "zod";
import { getPrismaClient } from "@/lib/db/prisma";
import { isValidAdminRequest } from "@/lib/env";
import { parseFeedbackAttachments } from "@/lib/uploads/feedbackImages";
import { FEEDBACK_STATUSES, type FeedbackStatus } from "@/lib/validation/feedback";

const VALID_STATUS_SET = new Set<FeedbackStatus>(FEEDBACK_STATUSES);

const updateStatusSchema = z.object({
  id: z.string().regex(/^\d+$/, "Invalid feedback id"),
  status: z.enum(FEEDBACK_STATUSES),
});

function checkAdminAuth(request: NextRequest): Response | null {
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
  return null;
}

export async function GET(request: NextRequest) {
  const authError = checkAdminAuth(request);
  if (authError) return authError;
  await connection();

  const statusParam = request.nextUrl.searchParams.get("status")?.trim();
  const statusFilter =
    statusParam && VALID_STATUS_SET.has(statusParam as FeedbackStatus)
      ? (statusParam as FeedbackStatus)
      : undefined;

  const rawLimit = Number(request.nextUrl.searchParams.get("limit") ?? 50);
  const limit = Number.isFinite(rawLimit)
    ? Math.max(1, Math.min(200, Math.floor(rawLimit)))
    : 50;

  try {
    const prisma = getPrismaClient();
    const rows = await prisma.feedbackMessage.findMany({
      where: statusFilter ? { status: statusFilter } : undefined,
      orderBy: { createdAt: "desc" },
      take: limit,
    });

    return Response.json(
      {
        count: rows.length,
        items: rows.map((row) => ({
          id: row.id.toString(),
          topic: row.topic,
          message: row.message,
          pagePath: row.pagePath,
          contact: row.contact,
          attachments: parseFeedbackAttachments(row.attachments).map((att) => ({
            ...att,
            url: `/api/admin/feedback/uploads/${att.filename}`,
          })),
          status: row.status,
          userAgent: row.userAgent,
          createdAt: row.createdAt.toISOString(),
          updatedAt: row.updatedAt.toISOString(),
        })),
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("[GET /api/admin/feedback] Query failed:", error);
    return Response.json(
      { error: "Failed to load feedback messages" },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  const authError = checkAdminAuth(request);
  if (authError) return authError;

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = updateStatusSchema.safeParse(rawBody);
  if (!parsed.success) {
    return Response.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid request body" },
      { status: 400 }
    );
  }

  try {
    const prisma = getPrismaClient();
    const updated = await prisma.feedbackMessage.update({
      where: { id: BigInt(parsed.data.id) },
      data: { status: parsed.data.status },
      select: { id: true, status: true, updatedAt: true },
    });

    return Response.json(
      {
        ok: true,
        id: updated.id.toString(),
        status: updated.status,
        updatedAt: updated.updatedAt.toISOString(),
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("[PATCH /api/admin/feedback] Update failed:", error);
    return Response.json(
      { error: "Failed to update feedback status" },
      { status: 500 }
    );
  }
}
