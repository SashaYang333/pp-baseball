"use client";

import { useEffect, useSyncExternalStore } from "react";
import { hasInlineGlossaryToken } from "@/components/shared/InlineGlossaryText";
import type { ComicSlide, RuleRichContent } from "@/data/rules/types";

export const RULES_GLOSSARY_HINT_STORAGE_KEY = "pp-baseball:rules-glossary-hint-v1-done";

let dismissedInMemory = false;
const listeners = new Set<() => void>();

function subscribeGlossaryHint(callback: () => void): () => void {
  listeners.add(callback);
  return () => {
    listeners.delete(callback);
  };
}

function getGlossaryHintDismissedSnapshot(): boolean {
  if (typeof window === "undefined") return true;
  if (dismissedInMemory) return true;
  try {
    return window.localStorage.getItem(RULES_GLOSSARY_HINT_STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

function getGlossaryHintServerSnapshot(): boolean {
  return true;
}

function markGlossaryHintDismissed(): void {
  if (typeof window === "undefined") return;
  dismissedInMemory = true;
  try {
    window.localStorage.setItem(RULES_GLOSSARY_HINT_STORAGE_KEY, "1");
  } catch {
    // Ignore storage errors
  }
  listeners.forEach((cb) => cb());
}

function contentHasInlineTerm(content?: RuleRichContent): boolean {
  if (!content) return false;
  if (typeof content === "string") {
    return hasInlineGlossaryToken(content);
  }
  return content.some((part) =>
    typeof part === "string"
      ? hasInlineGlossaryToken(part)
      : hasInlineGlossaryToken(part.text)
  );
}

export function slideHasInlineGlossaryTerm(slide: ComicSlide): boolean {
  return contentHasInlineTerm(slide.narration) || contentHasInlineTerm(slide.highlight);
}

/**
 * Quiet one-time footnote shown inside the `/rules` HUD card only on slides
 * containing red-dashed glossary terms, until the user clicks any term once.
 */
export function RulesGlossaryFootnote({
  slide,
  className = "",
}: {
  slide: ComicSlide;
  className?: string;
}) {
  const dismissed = useSyncExternalStore(
    subscribeGlossaryHint,
    getGlossaryHintDismissedSnapshot,
    getGlossaryHintServerSnapshot
  );

  const visible = !dismissed && slideHasInlineGlossaryTerm(slide);

  useEffect(() => {
    if (!visible) return;

    const handleClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('[data-inline-glossary-term="true"]')) {
        markGlossaryHintDismissed();
      }
    };

    window.addEventListener("click", handleClick, true);
    return () => window.removeEventListener("click", handleClick, true);
  }, [visible]);

  if (!visible) return null;

  return (
    <p className={`text-[11px] leading-snug text-slate-400 ${className}`}>
      提示：点击带
      <span className="mx-0.5 border-b border-dashed border-[#C81E1E]/55 text-slate-500">
        红虚线
      </span>
      的术语可看白话解释
    </p>
  );
}
