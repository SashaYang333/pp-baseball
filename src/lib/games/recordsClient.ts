import type { GameRecordSubmissionInput } from "@/lib/validation/gameRecords";

/**
 * Best-effort anonymous game round reporting.
 * Uses `keepalive: true` so closing/navigating away right after winning still delivers.
 */
export function submitGameRecord(payload: GameRecordSubmissionInput): void {
  if (typeof window === "undefined") return;

  try {
    void fetch("/api/games/records", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
      keepalive: true,
    }).catch(() => {
      // Non-blocking telemetry/record persistence must never break gameplay
    });
  } catch {
    // Ignore network or serialization failures
  }
}
