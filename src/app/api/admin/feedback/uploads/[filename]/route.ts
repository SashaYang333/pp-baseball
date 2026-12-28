import { connection, type NextRequest } from "next/server";
import { isValidAdminRequest } from "@/lib/env";
import {
  isValidFeedbackFilename,
  readFeedbackImage,
} from "@/lib/uploads/feedbackImages";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ filename: string }> }
) {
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

  await connection();
  const { filename } = await context.params;
  if (!isValidFeedbackFilename(filename)) {
    return Response.json({ error: "Invalid filename" }, { status: 400 });
  }

  const file = await readFeedbackImage(filename);
  if (!file) {
    return Response.json({ error: "Not found" }, { status: 404 });
  }

  return new Response(new Uint8Array(file.buffer), {
    status: 200,
    headers: {
      "Content-Type": file.mimeType,
      "Content-Length": String(file.buffer.byteLength),
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, max-age=3600",
    },
  });
}
