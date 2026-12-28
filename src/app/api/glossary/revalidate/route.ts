import { createHash, timingSafeEqual } from "node:crypto";
import { revalidateTag } from "next/cache";
import type { NextRequest } from "next/server";
import { GLOSSARY_CACHE_TAG, getGlossaryTermTag } from "@/lib/glossary/service";

const TERM_ID_PATTERN = /^[a-z0-9-]{1,100}$/i;

function extractBearerToken(headerValue: string | null): string | null {
  if (!headerValue) return null;
  const match = /^Bearer\s+(.+)$/i.exec(headerValue.trim());
  return match ? match[1].trim() || null : null;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return (
    value !== null &&
    typeof value === "object" &&
    !Array.isArray(value) &&
    Object.getPrototypeOf(value) === Object.prototype
  );
}

function secretsMatch(provided: string, expected: string): boolean {
  const providedDigest = createHash("sha256").update(provided, "utf8").digest();
  const expectedDigest = createHash("sha256").update(expected, "utf8").digest();
  return timingSafeEqual(providedDigest, expectedDigest);
}

export async function POST(request: NextRequest) {
  if (request.nextUrl.searchParams.has("secret")) {
    return Response.json(
      { revalidated: false, error: "Query-string secret is not allowed" },
      { status: 400 }
    );
  }

  let body: Record<string, unknown> = {};
  try {
    const text = await request.text();
    if (text.trim()) {
      const parsed: unknown = JSON.parse(text);
      if (!isPlainObject(parsed)) {
        return Response.json(
          { revalidated: false, error: "Request body must be a JSON object" },
          { status: 400 }
        );
      }
      body = parsed;
    }
  } catch {
    return Response.json({ revalidated: false, error: "Invalid JSON body" }, { status: 400 });
  }

  if ("secret" in body) {
    return Response.json(
      { revalidated: false, error: "Body secret is not allowed; use request headers" },
      { status: 400 }
    );
  }

  const configuredSecret = process.env.GLOSSARY_REVALIDATE_SECRET?.trim();
  const providedSecret =
    request.headers.get("x-revalidate-secret")?.trim() ||
    extractBearerToken(request.headers.get("authorization")) ||
    null;

  if (configuredSecret) {
    if (!providedSecret || !secretsMatch(providedSecret, configuredSecret)) {
      return Response.json({ revalidated: false, error: "Unauthorized" }, { status: 401 });
    }
  } else if (process.env.NODE_ENV === "production") {
    return Response.json(
      {
        revalidated: false,
        error: "GLOSSARY_REVALIDATE_SECRET is not configured in production",
      },
      { status: 503 }
    );
  }

  if (body.immediate !== undefined && typeof body.immediate !== "boolean") {
    return Response.json(
      { revalidated: false, error: "Invalid immediate parameter; expected boolean" },
      { status: 400 }
    );
  }

  const immediateParam = request.nextUrl.searchParams.get("immediate");
  if (immediateParam !== null && immediateParam !== "true" && immediateParam !== "false") {
    return Response.json(
      { revalidated: false, error: "Invalid immediate query parameter; expected true or false" },
      { status: 400 }
    );
  }

  let termId = "";
  if (body.termId !== undefined) {
    if (typeof body.termId !== "string") {
      return Response.json(
        { revalidated: false, error: "Invalid termId; expected string" },
        { status: 400 }
      );
    }
    const trimmed = body.termId.trim();
    if (!TERM_ID_PATTERN.test(trimmed)) {
      return Response.json(
        { revalidated: false, error: "Invalid termId format" },
        { status: 400 }
      );
    }
    termId = trimmed;
  } else if (request.nextUrl.searchParams.has("termId")) {
    const queryTermId = request.nextUrl.searchParams.get("termId") ?? "";
    const trimmed = queryTermId.trim();
    if (!TERM_ID_PATTERN.test(trimmed)) {
      return Response.json(
        { revalidated: false, error: "Invalid termId format" },
        { status: 400 }
      );
    }
    termId = trimmed;
  }

  const immediate =
    typeof body.immediate === "boolean" ? body.immediate : immediateParam === "true";
  const profile = immediate ? { expire: 0 } : "max";

  const tags = [GLOSSARY_CACHE_TAG];
  revalidateTag(GLOSSARY_CACHE_TAG, profile);

  if (termId) {
    const termTag = getGlossaryTermTag(termId);
    tags.push(termTag);
    revalidateTag(termTag, profile);
  }

  return Response.json({
    revalidated: true,
    tags,
    mode: immediate ? "immediate" : "swr",
    revalidatedAt: new Date().toISOString(),
  });
}
