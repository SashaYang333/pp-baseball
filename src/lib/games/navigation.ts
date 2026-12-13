import type { Difficulty } from "@/lib/games/types";

/**
 * Resolves the back-navigation target for mini-games:
 * 1) Uses the `from` query parameter when it is a safe internal path (starts with `/`, not `//`).
 * 2) Falls back to the games lobby (`/games`, preserving `game` and `difficulty` when available).
 */
export function resolveGameBackHref(
  fromParam: string | null | undefined,
  gameId?: string,
  difficulty?: Difficulty
): string {
  if (fromParam && fromParam.startsWith("/") && !fromParam.startsWith("//")) {
    return fromParam;
  }

  if (gameId === "umpire" || gameId === "batting" || gameId === "pitching") {
    const difficultyQuery = difficulty ? `&difficulty=${difficulty}` : "";
    return `/games?game=${gameId}${difficultyQuery}`;
  }

  return "/games";
}
