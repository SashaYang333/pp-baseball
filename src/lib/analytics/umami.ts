import type { Difficulty, GameId } from "@/lib/games/types";

export type FeedbackTopic = "bug" | "rule_correction" | "roast" | "suggestion";

export interface UmamiEventMap {
  rules_chapter_select: {
    chapterId: string;
  };
  rules_slide_view: {
    chapterId: string;
    slideId: string;
    slideIndex: number;
    totalSlides: number;
  };
  rules_tour_action: {
    action: "complete" | "skip";
  };
  game_lobby_click: {
    gameId: GameId;
    difficulty: Difficulty;
  };
  game_start: {
    gameId: GameId;
    difficulty: Difficulty;
  };
  game_finish: {
    gameId: GameId;
    difficulty: Difficulty;
    outcome: "won" | "lost";
    durationSec: number;
  };
  game_retry: {
    gameId: GameId;
    difficulty: Difficulty;
  };
  glossary_search: {
    query: string;
    resultCount: number;
  };
  glossary_filter: {
    category: string;
    level: string;
  };
  glossary_term_view: {
    termId: string;
    category: string;
    hasStage: boolean;
  };
  glossary_stage_play: {
    termId: string;
  };
  contact_email_copy: Record<string, never>;
  contact_feedback_submit: {
    topic: FeedbackTopic;
  };
}

export type UmamiEventName = keyof UmamiEventMap;

interface UmamiTrackerWindow {
  umami?: {
    track: (
      eventName: string,
      eventData?: Record<string, string | number | boolean>
    ) => void;
  };
}

/**
 * Type-safe, SSR-safe wrapper around Umami's global `window.umami.track`.
 * Fails silently when Umami script is disabled, blocked, or not yet loaded.
 */
export function trackUmamiEvent<E extends UmamiEventName>(
  eventName: E,
  ...args: UmamiEventMap[E] extends Record<string, never> ? [] : [payload: UmamiEventMap[E]]
): void {
  if (typeof window === "undefined") return;
  const tracker = (window as unknown as UmamiTrackerWindow).umami;
  if (!tracker || typeof tracker.track !== "function") return;

  try {
    const payload = args[0] as Record<string, string | number | boolean> | undefined;
    if (payload && Object.keys(payload).length > 0) {
      tracker.track(eventName, payload);
    } else {
      tracker.track(eventName);
    }
  } catch {
    // Analytics must never interrupt user experience
  }
}
