"use client";

import { useCallback, useMemo, useSyncExternalStore, type ReactNode } from "react";
import {
  DEFAULT_TOUR_TTL_MS,
  SpotlightTour,
  createTourStorage,
  expandRect,
  measureVisibleUnion,
  rectOverlapArea,
  type RectBox,
  type SpotlightLayout,
  type SpotlightRect,
  type SpotlightTourStep,
} from "@/components/shared/SpotlightTour";
import type { RuleRichContent } from "@/data/rules/types";
import { trackUmamiEvent } from "@/lib/analytics/umami";
import { RuleRichText } from "./RuleRichText";

export const RULES_TOUR_STORAGE_KEY = "pp-baseball:rules-tour-v1-done";
export const RULES_TOUR_TTL_MS = DEFAULT_TOUR_TTL_MS;

const rulesTourStorage = createTourStorage(RULES_TOUR_STORAGE_KEY, RULES_TOUR_TTL_MS);

export function hasSeenRulesTour(): boolean {
  return rulesTourStorage.hasSeen();
}

export function markRulesTourSeen(): void {
  rulesTourStorage.markSeen();
}

const DESKTOP_MEDIA_QUERY = "(min-width: 768px)";

function subscribeDesktopMedia(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const mql = window.matchMedia(DESKTOP_MEDIA_QUERY);
  mql.addEventListener("change", callback);
  return () => mql.removeEventListener("change", callback);
}

function getIsDesktopSnapshot(): boolean {
  if (typeof window === "undefined") return true;
  return window.matchMedia(DESKTOP_MEDIA_QUERY).matches;
}

function getIsDesktopServerSnapshot(): boolean {
  return true;
}

type TourTargetId =
  | "chapter-badge"
  | "step-progress"
  | "page-nav"
  | "replay-btn"
  | "collapse-btn"
  | "diamond-runner"
  | "slide-content"
  | "hud-card"
  | "stadium-3d";

interface TourTargetSpec {
  targetId: TourTargetId;
  padding: number;
  radius: number;
}

interface RulesTourStep extends SpotlightTourStep {
  targets: TourTargetSpec[];
  richDescription: RuleRichContent;
  extraDescription?: ReactNode;
  isCanvas?: boolean;
  desktopOnly?: boolean;
}

const RAW_TOUR_STEPS: Array<{
  id: string;
  targets: TourTargetSpec[];
  title: string;
  richDescription: RuleRichContent;
  extraDescription?: ReactNode;
  isCanvas?: boolean;
  desktopOnly?: boolean;
}> = [
  {
    id: "chapter-badge",
    targets: [{ targetId: "chapter-badge", padding: 6, radius: 999 }],
    title: "当前篇章",
    richDescription: [
      "一共分为",
      { text: "「4 个篇章」", tone: "bold" },
      "，这里显示你",
      { text: "「当前正在阅读的篇章名称」", tone: "bold" },
      "。",
    ],
  },
  {
    id: "step-progress",
    targets: [
      { targetId: "step-progress", padding: 4, radius: 8 },
      { targetId: "page-nav", padding: 4, radius: 999 },
    ],
    title: "当前篇章进度",
    richDescription: [
      "这里显示你在",
      { text: "「当前篇章中的页数进度」", tone: "bold" },
      "，点击",
      { text: "「上一页 / 下一页」", tone: "bold" },
      "即可翻页。",
    ],
  },
  {
    id: "diamond-runner",
    targets: [{ targetId: "diamond-runner", padding: 6, radius: 14 }],
    title: "进度跑垒图",
    richDescription: [
      "球员会随着进度进行跑垒，",
      { text: "点击任意垒包", tone: "bold" },
      "就能直接",
      { text: "「切换篇章」", tone: "bold" },
      "。",
    ],
  },
  {
    id: "slide-content",
    targets: [{ targetId: "slide-content", padding: 8, radius: 14 }],
    title: "本页标题与讲解",
    richDescription: [
      "这里展示每一页的",
      { text: "标题和主要内容", tone: "bold" },
      "，搭配 ",
      { text: "3D 球场演示", tone: "bold" },
      "，很快就能看懂。",
    ],
    extraDescription: (
      <span className="mt-1 block">
        文中带
        <span className="mx-0.5 inline border-b-[1.5px] border-dashed border-[#C81E1E]/60 px-0.5 font-semibold text-[#1D3557]">
          红色虚线
        </span>
        的术语，都可以点击弹出白话解释。
      </span>
    ),
  },
  {
    id: "hud-card",
    targets: [{ targetId: "hud-card", padding: 4, radius: 18 }],
    title: "自由拖拽位置",
    richDescription: [
      "按住左上角卡片的空白区域可",
      { text: "「自由拖拽调整位置」", tone: "bold" },
      "，避免遮挡你想看的 ",
      { text: "3D 球场画面", tone: "bold" },
      "。",
    ],
    desktopOnly: true,
  },
  {
    id: "stadium-3d",
    targets: [{ targetId: "stadium-3d", padding: 0, radius: 18 }],
    title: "3D 球场沙盘",
    richDescription: [
      "每一页的 ",
      { text: "3D 球场演示", tone: "bold" },
      "，你甚至可以",
      { text: "「调整舒服的视角来观看」", tone: "bold" },
      "。",
    ],
    isCanvas: true,
  },
  {
    id: "replay-collapse",
    targets: [
      { targetId: "replay-btn", padding: 4, radius: 999 },
      { targetId: "collapse-btn", padding: 4, radius: 999 },
    ],
    title: "重播与收起",
    richDescription: [
      "没看清演示可点",
      { text: "「重播」", tone: "bold" },
      "再看一遍；点击",
      { text: "「收起」", tone: "bold" },
      "可折叠讲解卡片，让球场视野更开阔。",
    ],
  },
];

interface RulesSpotlightLayout extends SpotlightLayout {
  hudRect: RectBox | null;
  cameraHintRect: RectBox | null;
}

function computeRulesSpotlight(step: RulesTourStep): RulesSpotlightLayout | null {
  if (typeof window === "undefined") return null;

  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const isDesktop = vw >= 768;

  const hudRect = measureVisibleUnion("[data-tour-hud]");
  const cameraHintRect = measureVisibleUnion('[data-tour-avoid="camera-hint"]');

  if (step.isCanvas) {
    const primaryTarget = step.targets[0];
    const raw = measureVisibleUnion(`[data-tour-id="${primaryTarget.targetId}"]`);
    if (!raw) return null;

    if (isDesktop) {
      const topInset = 76;
      const sideInset = 14;
      const bottomInset = 10;
      const excludeRect = hudRect ? expandRect(hudRect, 4) : null;

      return {
        spotlights: [
          {
            key: "primary",
            left: Math.max(raw.left, 0) + sideInset,
            top: Math.max(raw.top, topInset),
            width: Math.max(120, Math.min(raw.width, vw) - sideInset * 2),
            height: Math.max(120, vh - Math.max(raw.top, topInset) - bottomInset),
            radius: primaryTarget.radius,
          },
        ],
        hudRect,
        cameraHintRect,
        excludeRect,
        viewport: { width: vw, height: vh },
        isDesktop,
      };
    }

    const inset = 6;
    const spotTop = raw.top + inset;
    const rawBottom = raw.top + raw.height - inset;
    const spotBottom = hudRect ? Math.min(rawBottom, hudRect.top - inset) : rawBottom;
    return {
      spotlights: [
        {
          key: "primary",
          left: raw.left + inset,
          top: spotTop,
          width: Math.max(80, raw.width - inset * 2),
          height: Math.max(80, spotBottom - spotTop),
          radius: primaryTarget.radius,
        },
      ],
      hudRect,
      cameraHintRect,
      excludeRect: null,
      viewport: { width: vw, height: vh },
      isDesktop,
    };
  }

  const spotlights: SpotlightRect[] = [];
  step.targets.forEach((spec, idx) => {
    const raw = measureVisibleUnion(`[data-tour-id="${spec.targetId}"]`);
    if (!raw) return;
    const pad = spec.padding;
    const left = Math.max(6, raw.left - pad);
    const top = Math.max(6, raw.top - pad);
    const right = Math.min(vw - 6, raw.left + raw.width + pad);
    const bottom = Math.min(vh - 6, raw.top + raw.height + pad);
    spotlights.push({
      key: idx === 0 ? "primary" : spec.targetId,
      left,
      top,
      width: Math.max(24, right - left),
      height: Math.max(24, bottom - top),
      radius: spec.radius,
    });
  });

  if (spotlights.length === 0) return null;

  return {
    spotlights,
    hudRect,
    cameraHintRect,
    excludeRect: null,
    viewport: { width: vw, height: vh },
    isDesktop,
  };
}

function getRulesPopoverLayout({
  step,
  layout,
  popoverSize,
}: {
  step: RulesTourStep;
  layout: RulesSpotlightLayout;
  popoverSize: { width: number; height: number };
}): { left: number; top: number; width: number } {
  const { spotlights, hudRect, cameraHintRect, viewport, isDesktop } = layout;
  const primary = spotlights[0];
  const margin = isDesktop ? 16 : 12;
  const topSafe = isDesktop ? 76 : 70;
  const gap = 14;
  const cardWidth = Math.min(isDesktop ? 324 : 312, viewport.width - margin * 2);
  const cardHeight = popoverSize.height;

  const clampPos = (left: number, top: number) => ({
    left: Math.max(margin, Math.min(viewport.width - cardWidth - margin, left)),
    top: Math.max(topSafe, Math.min(viewport.height - cardHeight - margin, top)),
  });

  const avoidRects: RectBox[] = [];
  if (hudRect) avoidRects.push(expandRect(hudRect, 8));
  if (cameraHintRect) avoidRects.push(expandRect(cameraHintRect, 10));
  if (!step.isCanvas) {
    spotlights.forEach((s) => avoidRects.push(expandRect(s, 8)));
  }

  const candidates: Array<{ left: number; top: number }> = [];

  if (step.isCanvas) {
    if (isDesktop) {
      const bottomLimit = cameraHintRect
        ? cameraHintRect.top - 16
        : primary.top + primary.height - 24;
      const rightEdge = primary.left + primary.width - cardWidth - 16;

      candidates.push(
        {
          left: primary.left + (primary.width - cardWidth) / 2,
          top: bottomLimit - cardHeight,
        },
        {
          left: rightEdge,
          top: primary.top + 16,
        },
        {
          left: rightEdge,
          top: bottomLimit - cardHeight,
        },
        {
          left: rightEdge,
          top: primary.top + (primary.height - cardHeight) / 2,
        }
      );
    } else {
      const centerX = (viewport.width - cardWidth) / 2;
      const belowHintTop = cameraHintRect
        ? cameraHintRect.top + cameraHintRect.height + 10
        : primary.top + 12;

      candidates.push(
        {
          left: centerX,
          top: belowHintTop,
        },
        {
          left: centerX,
          top: primary.top + primary.height - cardHeight - 12,
        }
      );
    }
  } else {
    const anchor = hudRect ?? primary;
    const focusCenterY = primary.top + primary.height / 2;

    if (isDesktop) {
      candidates.push(
        {
          left: anchor.left + anchor.width + gap,
          top: Math.max(anchor.top, focusCenterY - cardHeight / 2),
        },
        {
          left: anchor.left + anchor.width + gap,
          top: anchor.top,
        },
        {
          left: anchor.left,
          top: anchor.top + anchor.height + gap,
        },
        {
          left: anchor.left - cardWidth - gap,
          top: anchor.top,
        },
        {
          left: anchor.left,
          top: anchor.top - cardHeight - gap,
        }
      );
    } else {
      const centerX = (viewport.width - cardWidth) / 2;
      const belowHintTop = cameraHintRect
        ? cameraHintRect.top + cameraHintRect.height + 10
        : topSafe;

      candidates.push(
        {
          left: centerX,
          top: anchor.top - cardHeight - gap,
        },
        {
          left: centerX,
          top: belowHintTop,
        }
      );
    }
  }

  let bestPos = clampPos(candidates[0]?.left ?? margin, candidates[0]?.top ?? topSafe);
  let bestOverlap = Infinity;

  for (const rawCandidate of candidates) {
    const pos = clampPos(rawCandidate.left, rawCandidate.top);
    const box: RectBox = {
      left: pos.left,
      top: pos.top,
      width: cardWidth,
      height: cardHeight,
    };
    const overlap = avoidRects.reduce((sum, r) => sum + rectOverlapArea(box, r), 0);
    if (overlap === 0) {
      return { ...pos, width: cardWidth };
    }
    if (overlap < bestOverlap) {
      bestOverlap = overlap;
      bestPos = pos;
    }
  }

  return { ...bestPos, width: cardWidth };
}

interface RulesOnboardingTourProps {
  open: boolean;
  onClose: () => void;
}

export function RulesOnboardingTour({ open, onClose }: RulesOnboardingTourProps) {
  const isDesktop = useSyncExternalStore(
    subscribeDesktopMedia,
    getIsDesktopSnapshot,
    getIsDesktopServerSnapshot
  );

  const steps = useMemo<RulesTourStep[]>(
    () =>
      RAW_TOUR_STEPS.filter((s) => !s.desktopOnly || isDesktop).map((s) => ({
        ...s,
        description: (
          <>
            <RuleRichText content={s.richDescription} />
            {s.extraDescription}
          </>
        ),
      })),
    [isDesktop]
  );

  const handleFinish = useCallback(
    (reason?: "complete" | "skip") => {
      markRulesTourSeen();
      trackUmamiEvent("rules_tour_action", {
        action: reason === "complete" ? "complete" : "skip",
      });
      onClose();
    },
    [onClose]
  );

  return (
    <SpotlightTour
      open={open}
      steps={steps}
      computeLayout={computeRulesSpotlight}
      getPopoverLayout={getRulesPopoverLayout}
      onFinish={handleFinish}
      finishLabel="开始体验"
      zIndexClassName="z-50"
      ariaLabelPrefix="操作引导"
    />
  );
}
