"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import {
  COMIC_CHAPTERS,
  type ComicChapter,
  type ComicChapterId,
  type ComicSlide,
} from "@/data/rules";
import { trackUmamiEvent } from "@/lib/analytics/umami";
import type { CameraPoseSnapshot } from "./Rules3DCanvas";

export interface RulesHudViewProps {
  chapter: ComicChapter;
  chapterIndex: number;
  slides: ComicSlide[];
  slide: ComicSlide;
  slideIndex: number;
  stepLabel: string;
  chapterName: string;
  isFirst: boolean;
  isLast: boolean;
  prevChapter: ComicChapter | null;
  nextChapter: ComicChapter | null;
  isHudCollapsed: boolean;
  onToggleCollapse: () => void;
  onPrev: () => void;
  onNext: () => void;
  onReplay: () => void;
  onSelectChapter: (nextId: ComicChapterId) => void;
}

const subscribePopState = (onStoreChange: () => void) => {
  window.addEventListener("popstate", onStoreChange);
  return () => window.removeEventListener("popstate", onStoreChange);
};

function resolveRuleLocation(
  slideParam?: string | null,
  stepParam?: string | null
): { chapterId: ComicChapterId; slideIndex: number } {
  if (slideParam) {
    for (const ch of COMIC_CHAPTERS) {
      const idx = ch.slides.findIndex((s) => s.id === slideParam);
      if (idx !== -1) return { chapterId: ch.id, slideIndex: idx };
    }
  }
  if (stepParam) {
    const match = /^(\d+)-(\d+)$/.exec(stepParam.trim());
    if (match) {
      const chIdx = Number(match[1]) - 1;
      const slIdx = Number(match[2]) - 1;
      const ch = COMIC_CHAPTERS[chIdx];
      if (ch && ch.slides[slIdx]) {
        return { chapterId: ch.id, slideIndex: slIdx };
      }
    }
  }
  return { chapterId: COMIC_CHAPTERS[0].id, slideIndex: 0 };
}

export function useRulesHudController({
  initialSlideId,
  initialStep,
  disableKeyboardNav = false,
}: {
  initialSlideId?: string;
  initialStep?: string;
  disableKeyboardNav?: boolean;
}) {
  const initialLoc = resolveRuleLocation(initialSlideId, initialStep);
  const [chapterId, setChapterId] = useState<ComicChapterId>(initialLoc.chapterId);
  const [slideIndex, setSlideIndex] = useState(initialLoc.slideIndex);
  const [replayTrigger, setReplayTrigger] = useState(0);
  const [celebrateSignal, setCelebrateSignal] = useState(0);
  const [isHudCollapsed, setIsHudCollapsed] = useState(false);

  const cameraReaderRef = useRef<(() => CameraPoseSnapshot | null) | null>(null);
  const lastTrackedSlideRef = useRef<string | null>(null);
  const isDebugMode = useSyncExternalStore(
    subscribePopState,
    () => {
      if (process.env.NODE_ENV === "production") return false;
      return new URLSearchParams(window.location.search).get("debug") === "1";
    },
    () => false
  );

  const chapterIndex = COMIC_CHAPTERS.findIndex((c) => c.id === chapterId);
  const chapter = COMIC_CHAPTERS[chapterIndex] ?? COMIC_CHAPTERS[0];
  const slides = chapter.slides;
  const slide = slides[slideIndex] ?? slides[0];

  const isFirst = slideIndex === 0;
  const isLast = slideIndex === slides.length - 1;
  const prevChapter = COMIC_CHAPTERS[chapterIndex - 1] ?? null;
  const nextChapter = COMIC_CHAPTERS[chapterIndex + 1] ?? null;

  const handleSelectChapter = useCallback(
    (nextId: ComicChapterId) => {
      if (nextId === chapterId) return;
      trackUmamiEvent("rules_chapter_select", { chapterId: nextId });
      setChapterId(nextId);
      setSlideIndex(0);
      setReplayTrigger((n) => n + 1);
    },
    [chapterId]
  );

  const handlePrev = useCallback(() => {
    setSlideIndex((i) => Math.max(0, i - 1));
  }, []);

  const handleNext = useCallback(() => {
    setSlideIndex((i) => {
      const nextIdx = Math.min(slides.length - 1, i + 1);
      if (nextIdx === slides.length - 1 && i !== nextIdx) {
        setCelebrateSignal((n) => n + 1);
      }
      return nextIdx;
    });
  }, [slides.length]);

  const handleReplay = useCallback(() => {
    setReplayTrigger((n) => n + 1);
    if (isLast) {
      setCelebrateSignal((n) => n + 1);
    }
  }, [isLast]);

  const handleToggleCollapse = useCallback(() => {
    setIsHudCollapsed((prev) => !prev);
  }, []);

  const expandHud = useCallback(() => {
    setIsHudCollapsed(false);
  }, []);

  useEffect(() => {
    const key = `${chapter.id}:${slide.id}`;
    if (lastTrackedSlideRef.current === key) return;
    lastTrackedSlideRef.current = key;
    trackUmamiEvent("rules_slide_view", {
      chapterId: chapter.id,
      slideId: slide.id,
      slideIndex,
      totalSlides: slides.length,
    });
  }, [chapter.id, slide.id, slideIndex, slides.length]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("s") === slide.id && !params.has("p")) return;
    const hadSearch = Boolean(window.location.search);
    params.set("s", slide.id);
    params.delete("p");
    const nextUrl = `${window.location.pathname}?${params.toString()}`;
    if (!hadSearch) {
      window.history.replaceState(null, "", nextUrl);
    } else {
      window.history.pushState(null, "", nextUrl);
    }
  }, [slide.id]);

  useEffect(() => {
    const onPopState = () => {
      const params = new URLSearchParams(window.location.search);
      const loc = resolveRuleLocation(params.get("s"), params.get("p"));
      setChapterId(loc.chapterId);
      setSlideIndex(loc.slideIndex);
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  useEffect(() => {
    if (disableKeyboardNav) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (
        el &&
        (el.tagName === "INPUT" ||
          el.tagName === "TEXTAREA" ||
          el.tagName === "SELECT" ||
          el.isContentEditable)
      ) {
        return;
      }
      if (e.key === "ArrowLeft") handlePrev();
      if (e.key === "ArrowRight") handleNext();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [disableKeyboardNav, handlePrev, handleNext]);

  const stepLabel = `${slideIndex + 1}/${slides.length}`;
  const chapterName = `${chapterIndex + 1}. ${chapter.shortTitle.replace(/^\d+\s+/, "")}`;

  const hudProps: RulesHudViewProps = {
    chapter,
    chapterIndex,
    slides,
    slide,
    slideIndex,
    stepLabel,
    chapterName,
    isFirst,
    isLast,
    prevChapter,
    nextChapter,
    isHudCollapsed,
    onToggleCollapse: handleToggleCollapse,
    onPrev: handlePrev,
    onNext: handleNext,
    onReplay: handleReplay,
    onSelectChapter: handleSelectChapter,
  };

  return {
    hudProps,
    replayTrigger,
    celebrateSignal,
    cameraReaderRef,
    isDebugMode,
    expandHud,
  };
}
