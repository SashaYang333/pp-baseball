import { createHash, timingSafeEqual } from "node:crypto";

/**
 * Environment and runtime boundary helpers.
 *
 * Hard invariant:
 * - Only explicit `SKIP_DB_PREBUILD === "true"` enables build-time seed fallback.
 * - Missing `DATABASE_URL` at runtime MUST NEVER silently fall back to mock data.
 */
export function isBuildTimeDbSkipEnabled(): boolean {
  return process.env.SKIP_DB_PREBUILD === "true";
}

export function getRequiredDatabaseUrl(): string {
  const url = process.env.DATABASE_URL?.trim();
  if (!url) {
    throw new Error(
      "DATABASE_URL is required at runtime when SKIP_DB_PREBUILD is not enabled."
    );
  }
  return url;
}

export function extractBearerToken(headerValue: string | null): string | null {
  if (!headerValue) return null;
  const match = /^Bearer\s+(.+)$/i.exec(headerValue.trim());
  return match ? match[1].trim() || null : null;
}

function secretsMatch(provided: string, expected: string): boolean {
  const providedDigest = createHash("sha256").update(provided, "utf8").digest();
  const expectedDigest = createHash("sha256").update(expected, "utf8").digest();
  return timingSafeEqual(providedDigest, expectedDigest);
}

export function isValidAdminRequest(headers: Headers): {
  authorized: boolean;
  misconfigured: boolean;
} {
  const configuredSecret = process.env.ADMIN_API_SECRET?.trim();
  if (!configuredSecret) {
    return {
      authorized: false,
      misconfigured: true,
    };
  }

  const provided =
    headers.get("x-admin-secret")?.trim() ||
    extractBearerToken(headers.get("authorization")) ||
    null;

  return {
    authorized: Boolean(provided && secretsMatch(provided, configuredSecret)),
    misconfigured: false,
  };
}
