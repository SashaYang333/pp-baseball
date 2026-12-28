interface RateLimitBucket {
  count: number;
  resetAt: number;
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSec: number;
}

const MAX_BUCKETS = 5_000;

/**
 * Lightweight in-memory fixed-window rate limiter intended as a defense-in-depth
 * complement to Caddy/Nginx reverse-proxy rate limiting on a single-instance ECS.
 */
export function createRateLimiter(options: {
  windowMs: number;
  maxRequests: number;
}) {
  const buckets = new Map<string, RateLimitBucket>();

  function pruneExpired(now: number): void {
    if (buckets.size < MAX_BUCKETS) return;
    for (const [key, bucket] of buckets) {
      if (bucket.resetAt <= now) {
        buckets.delete(key);
      }
    }
  }

  return {
    check(key: string, now = Date.now()): RateLimitResult {
      pruneExpired(now);
      const existing = buckets.get(key);

      if (!existing || existing.resetAt <= now) {
        buckets.set(key, {
          count: 1,
          resetAt: now + options.windowMs,
        });
        return {
          allowed: true,
          remaining: Math.max(0, options.maxRequests - 1),
          retryAfterSec: Math.ceil(options.windowMs / 1000),
        };
      }

      if (existing.count >= options.maxRequests) {
        return {
          allowed: false,
          remaining: 0,
          retryAfterSec: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
        };
      }

      existing.count += 1;
      return {
        allowed: true,
        remaining: Math.max(0, options.maxRequests - existing.count),
        retryAfterSec: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
      };
    },
    reset(): void {
      buckets.clear();
    },
  };
}

/**
 * Extracts best-effort client IP from reverse proxy headers (Caddy / Nginx).
 * Used strictly in memory for rate limiting; never persisted in plaintext.
 */
export function getClientIp(headers: Headers): string {
  const cfIp = headers.get("cf-connecting-ip")?.trim();
  if (cfIp) return cfIp;

  const realIp = headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;

  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }

  return "unknown";
}
