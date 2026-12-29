import { HOME_CONTENT_HREF } from "@/config/navigation";
import type { Difficulty } from "@/lib/games/types";

const SAFE_BASE_ORIGIN = "https://pp-baseball.invalid";
const UNSAFE_PATH_CHARS = /[\u0000-\u001f\u007f\\]/;

function isSafeInternalPath(path: string): boolean {
  if (!path.startsWith("/") || /^\/[/\\]/.test(path) || UNSAFE_PATH_CHARS.test(path)) {
    return false;
  }

  try {
    return new URL(path, SAFE_BASE_ORIGIN).origin === SAFE_BASE_ORIGIN;
  } catch {
    return false;
  }
}

/**
 * Resolves the back-navigation target for mini-games:
 * 1) Uses the `from` query parameter when it is a safe internal path (starts with `/`, no `//`, `\`, or ASCII control characters, and resolves to the same origin).
 * 2) Falls back to the games lobby (`/games`, preserving `game` and `difficulty` when available).
 */
export function resolveGameBackHref(
  fromParam: string | null | undefined,
  gameId?: string,
  difficulty?: Difficulty
): string {
  const normalizedFrom = fromParam?.trim();
  if (normalizedFrom && isSafeInternalPath(normalizedFrom)) {
    return normalizedFrom;
  }

  if (gameId === "umpire" || gameId === "batting" || gameId === "pitching") {
    const difficultyQuery = difficulty ? `&difficulty=${difficulty}` : "";
    return `/games?game=${gameId}${difficultyQuery}`;
  }

  return "/games";
}

/**
 * Resolves the back-navigation target for the games lobby itself.
 * Prevents history ping-pong loops between `/games` and `/games/*` by never using `router.back()`
 * and rejecting any `/games` target in `from`.
 */
export function resolveLobbyBackHref(fromParam?: string | null): string {
  const normalizedFrom = fromParam?.trim();
  if (!normalizedFrom || !isSafeInternalPath(normalizedFrom)) {
    return HOME_CONTENT_HREF;
  }

  try {
    const parsed = new URL(normalizedFrom, SAFE_BASE_ORIGIN);
    if (
      parsed.pathname === "/" &&
      !parsed.search &&
      !parsed.hash
    ) {
      return HOME_CONTENT_HREF;
    }
    if (parsed.pathname === "/games" || parsed.pathname.startsWith("/games/")) {
      return HOME_CONTENT_HREF;
    }
    return normalizedFrom;
  } catch {
    return HOME_CONTENT_HREF;
  }
}
