"use client";

import { useCallback } from "react";
import {
  DEFAULT_TOUR_TTL_MS,
  SpotlightTour,
  createTourStorage,
  measureFirstVisibleRect,
  type SpotlightLayout,
  type SpotlightTourStep,
} from "@/components/shared/SpotlightTour";

export const QUIZ_TOUR_STORAGE_KEY = "pp-baseball:quiz-tour-v1-done";
export const QUIZ_TOUR_TTL_MS = DEFAULT_TOUR_TTL_MS;

const quizTourStorage = createTourStorage(QUIZ_TOUR_STORAGE_KEY, QUIZ_TOUR_TTL_MS);

export function hasSeenQuizTour(): boolean {
  return quizTourStorage.hasSeen();
}

export function markQuizTourSeen(): void {
  quizTourStorage.markSeen();
}

type QuizTourTargetId = "situation-hud" | "quiz-stadium-3d" | "quiz-options";

interface QuizTourStep extends SpotlightTourStep {
  targetId: QuizTourTargetId;
  padding: number;
  radius: number;
}

const QUIZ_TOUR_STEPS: QuizTourStep[] = [
  {
    id: "situation-hud",
    targetId: "situation-hud",
    padding: 6,
    radius: 16,
    title: "先读场上局势",
    description:
      "左上角同步展示当前的局数、比分、好坏球、出局数和垒上跑者。同样一颗球，不同局势和出局数下的正确选择可能完全相反！",
  },
  {
    id: "quiz-stadium-3d",
    targetId: "quiz-stadium-3d",
    padding: 0,
    radius: 18,
    title: "3D 沙盘前戏定格",
    description:
      "出题时会先演到关键一瞬间定格，虚线标出球的路线。你可以自由拖拽旋转或缩放换个角度观察，随时点「重播」再看一遍。",
    highlightTip: "手机端答完题点击底部「收起」，还能全屏看 3D 正解动画！",
  },
  {
    id: "quiz-options",
    targetId: "quiz-options",
    padding: 8,
    radius: 16,
    title: "作答与分步 3D 复盘",
    description:
      "题干里带虚线的专业术语都可以点击弹出白话小卡片；选完答案后会直接播放完整 3D 正解，点击拆解步骤还能让球场逐拍复盘！",
  },
];

function computeQuizSpotlight(step: QuizTourStep): SpotlightLayout | null {
  if (typeof window === "undefined") return null;
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const raw = measureFirstVisibleRect(`[data-quiz-tour-id="${step.targetId}"]`);
  if (!raw) {
    return {
      spotlights: [],
      viewport: { width: vw, height: vh },
      isDesktop: vw >= 768,
    };
  }
  const pad = step.padding;
  const left = Math.max(6, raw.left - pad);
  const top = Math.max(6, raw.top - pad);
  const right = Math.min(vw - 6, raw.left + raw.width + pad);
  const bottom = Math.min(vh - 6, raw.top + raw.height + pad);
  return {
    spotlights: [
      {
        key: step.targetId,
        left,
        top,
        width: Math.max(40, right - left),
        height: Math.max(40, bottom - top),
        radius: step.radius,
      },
    ],
    viewport: { width: vw, height: vh },
    isDesktop: vw >= 768,
  };
}

function getQuizPopoverLayout({
  step,
  layout,
  popoverSize,
}: {
  step: QuizTourStep;
  layout: SpotlightLayout;
  popoverSize: { width: number; height: number };
}): { left: number; top: number; width: number } {
  const { spotlights, viewport } = layout;
  const spotlight = spotlights[0];
  const margin = 14;
  const cardW = Math.min(330, viewport.width - margin * 2);
  let popLeft = (viewport.width - cardW) / 2;
  let popTop = Math.max(78, (viewport.height - popoverSize.height) / 2);

  if (spotlight) {
    const spaceBelow = viewport.height - (spotlight.top + spotlight.height) - margin;
    const spaceAbove = spotlight.top - 74;
    const spaceLeft = spotlight.left - margin;
    const spaceRight = viewport.width - (spotlight.left + spotlight.width) - margin;

    if (step.targetId === "quiz-stadium-3d") {
      popLeft = Math.max(margin, spotlight.left + (spotlight.width - cardW) / 2);
      popTop = Math.max(80, spotlight.top + spotlight.height - popoverSize.height - 24);
    } else if (spaceBelow >= popoverSize.height + 12) {
      popTop = spotlight.top + spotlight.height + 12;
      popLeft = Math.min(viewport.width - cardW - margin, Math.max(margin, spotlight.left));
    } else if (spaceAbove >= popoverSize.height + 12) {
      popTop = spotlight.top - popoverSize.height - 12;
      popLeft = Math.min(viewport.width - cardW - margin, Math.max(margin, spotlight.left));
    } else if (spaceLeft >= cardW + 14) {
      popLeft = spotlight.left - cardW - 14;
      popTop = Math.max(80, spotlight.top);
    } else if (spaceRight >= cardW + 14) {
      popLeft = spotlight.left + spotlight.width + 14;
      popTop = Math.max(80, spotlight.top);
    }
  }

  return {
    left: Math.max(margin, Math.min(viewport.width - cardW - margin, popLeft)),
    top: Math.max(76, Math.min(viewport.height - popoverSize.height - margin, popTop)),
    width: cardW,
  };
}

export function QuizOnboardingTour({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const handleFinish = useCallback(() => {
    markQuizTourSeen();
    onClose();
  }, [onClose]);

  return (
    <SpotlightTour
      open={open}
      steps={QUIZ_TOUR_STEPS}
      computeLayout={computeQuizSpotlight}
      getPopoverLayout={getQuizPopoverLayout}
      onFinish={handleFinish}
      finishLabel="开始做题"
      zIndexClassName="z-[80]"
      ariaLabelPrefix="实战场景题引导"
      listenScroll={false}
      stopPointerDown={false}
      ringBoxShadow="0 0 0 2px rgba(255,255,255,0.96), 0 0 0 5px rgba(251,191,36,0.48), 0 12px 32px rgba(15,23,42,0.32)"
      cardClassName="border border-slate-200 bg-white shadow-[0_22px_54px_rgba(15,23,42,0.3)]"
      initialPopoverSize={{ width: 320, height: 180 }}
    />
  );
}
