"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import type { RuleRichContent } from "@/data/rules/types";
import { RuleRichText } from "./RuleRichText";

export const RULES_TOUR_STORAGE_KEY = "pp-baseball:rules-tour-v1-done";
export const RULES_TOUR_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days (1 month)

interface RulesTourStorageRecord {
  seenAt: number;
  expiresAt: number;
}

export function hasSeenRulesTour(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const raw = window.localStorage.getItem(RULES_TOUR_STORAGE_KEY);
    if (!raw) return false;
    const parsed = JSON.parse(raw) as Partial<RulesTourStorageRecord>;
    if (typeof parsed?.expiresAt === "number" && Date.now() < parsed.expiresAt) {
      return true;
    }
    window.localStorage.removeItem(RULES_TOUR_STORAGE_KEY);
    return false;
  } catch {
    try {
      window.localStorage.removeItem(RULES_TOUR_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
    return false;
  }
}

export function markRulesTourSeen(): void {
  if (typeof window === "undefined") return;
  try {
    const now = Date.now();
    const record: RulesTourStorageRecord = {
      seenAt: now,
      expiresAt: now + RULES_TOUR_TTL_MS,
    };
    window.localStorage.setItem(RULES_TOUR_STORAGE_KEY, JSON.stringify(record));
  } catch {
    // Ignore storage errors
  }
}

type TourTargetId =
  | "chapter-badge"
  | "step-progress"
  | "page-nav"
  | "diamond-runner"
  | "slide-content"
  | "stadium-3d";

interface TourTargetSpec {
  targetId: TourTargetId;
  padding: number;
  radius: number;
}

interface TourStepConfig {
  id: string;
  targets: TourTargetSpec[];
  title: string;
  description: RuleRichContent;
  isCanvas?: boolean;
}

const TOUR_STEPS: TourStepConfig[] = [
  {
    id: "chapter-badge",
    targets: [{ targetId: "chapter-badge", padding: 6, radius: 999 }],
    title: "当前篇章",
    description: [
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
    description: [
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
    description: [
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
    description: [
      "这里展示每一页的",
      { text: "标题和主要内容", tone: "bold" },
      "，搭配 ",
      { text: "3D 球场演示", tone: "bold" },
      "，很快就能看懂。",
    ],
  },
  {
    id: "stadium-3d",
    targets: [{ targetId: "stadium-3d", padding: 0, radius: 18 }],
    title: "3D 球场沙盘",
    description: [
      "每一页的 ",
      { text: "3D 球场演示", tone: "bold" },
      "，你甚至可以",
      { text: "「调整舒服的视角来观看」", tone: "bold" },
      "。",
    ],
    isCanvas: true,
  },
];

interface RectBox {
  left: number;
  top: number;
  width: number;
  height: number;
}

interface SpotlightRect extends RectBox {
  key: string;
  radius: number;
}

interface SpotlightState {
  spotlights: SpotlightRect[];
  hudRect: RectBox | null;
  cameraHintRect: RectBox | null;
  excludeRect: RectBox | null;
  viewport: { width: number; height: number };
  isDesktop: boolean;
}

function measureVisibleUnion(selector: string): RectBox | null {
  const nodes = Array.from(document.querySelectorAll<HTMLElement>(selector));
  let minLeft = Infinity;
  let minTop = Infinity;
  let maxRight = -Infinity;
  let maxBottom = -Infinity;

  for (const el of nodes) {
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) continue;
    minLeft = Math.min(minLeft, rect.left);
    minTop = Math.min(minTop, rect.top);
    maxRight = Math.max(maxRight, rect.right);
    maxBottom = Math.max(maxBottom, rect.bottom);
  }

  if (!Number.isFinite(minLeft)) return null;
  return {
    left: minLeft,
    top: minTop,
    width: maxRight - minLeft,
    height: maxBottom - minTop,
  };
}

function expandRect(r: RectBox, pad: number): RectBox {
  return {
    left: r.left - pad,
    top: r.top - pad,
    width: r.width + pad * 2,
    height: r.height + pad * 2,
  };
}

function rectOverlapArea(a: RectBox, b: RectBox): number {
  const xOverlap = Math.max(
    0,
    Math.min(a.left + a.width, b.left + b.width) - Math.max(a.left, b.left)
  );
  const yOverlap = Math.max(
    0,
    Math.min(a.top + a.height, b.top + b.height) - Math.max(a.top, b.top)
  );
  return xOverlap * yOverlap;
}

function computeSpotlight(step: TourStepConfig): SpotlightState | null {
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
    return {
      spotlights: [
        {
          key: "primary",
          left: raw.left + inset,
          top: raw.top + inset,
          width: Math.max(80, raw.width - inset * 2),
          height: Math.max(80, raw.height - inset * 2),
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

function pickPopoverPosition({
  step,
  layout,
  cardWidth,
  cardHeight,
}: {
  step: TourStepConfig;
  layout: SpotlightState;
  cardWidth: number;
  cardHeight: number;
}): { left: number; top: number } {
  const { spotlights, hudRect, cameraHintRect, viewport, isDesktop } = layout;
  const primary = spotlights[0];
  const margin = isDesktop ? 16 : 12;
  const topSafe = isDesktop ? 76 : 70;
  const gap = 14;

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
          top: primary.top + primary.height - cardHeight - 12,
        },
        {
          left: centerX,
          top: belowHintTop,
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
      return pos;
    }
    if (overlap < bestOverlap) {
      bestOverlap = overlap;
      bestPos = pos;
    }
  }

  return bestPos;
}

interface RulesOnboardingTourProps {
  open: boolean;
  onClose: () => void;
}

export function RulesOnboardingTour({ open, onClose }: RulesOnboardingTourProps) {
  if (!open) return null;
  return <RulesOnboardingTourContent onClose={onClose} />;
}

function RulesOnboardingTourContent({ onClose }: { onClose: () => void }) {
  const [stepIndex, setStepIndex] = useState(0);
  const [layout, setLayout] = useState<SpotlightState | null>(() =>
    computeSpotlight(TOUR_STEPS[0])
  );
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const [popoverSize, setPopoverSize] = useState({ width: 320, height: 152 });

  const step = TOUR_STEPS[stepIndex] ?? TOUR_STEPS[0];
  const isFirstStep = stepIndex === 0;
  const isLastStep = stepIndex === TOUR_STEPS.length - 1;

  const refreshSpotlight = useCallback(() => {
    const next = computeSpotlight(step);
    if (next) setLayout(next);
  }, [step]);

  // Keep spotlight aligned on resize, scroll, or late layout shifts
  useEffect(() => {
    const rafId = window.requestAnimationFrame(refreshSpotlight);
    window.addEventListener("resize", refreshSpotlight);
    window.addEventListener("scroll", refreshSpotlight, true);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", refreshSpotlight);
      window.removeEventListener("scroll", refreshSpotlight, true);
    };
  }, [refreshSpotlight]);

  // Measure popover card dimensions so placement never clips viewport or target UI
  useLayoutEffect(() => {
    if (!popoverRef.current) return;
    const rect = popoverRef.current.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      setPopoverSize((prev) =>
        Math.abs(prev.width - rect.width) > 2 || Math.abs(prev.height - rect.height) > 2
          ? { width: rect.width, height: rect.height }
          : prev
      );
    }
  }, [stepIndex, layout?.viewport.width]);

  const handleFinish = useCallback(() => {
    markRulesTourSeen();
    onClose();
  }, [onClose]);

  const goToStep = useCallback((nextIndex: number) => {
    const clamped = Math.max(0, Math.min(TOUR_STEPS.length - 1, nextIndex));
    const nextStep = TOUR_STEPS[clamped] ?? TOUR_STEPS[0];
    const nextLayout = computeSpotlight(nextStep);
    setStepIndex(clamped);
    if (nextLayout) setLayout(nextLayout);
  }, []);

  const handleNext = useCallback(() => {
    if (isLastStep) {
      handleFinish();
    } else {
      goToStep(stepIndex + 1);
    }
  }, [goToStep, handleFinish, isLastStep, stepIndex]);

  const handlePrev = useCallback(() => {
    goToStep(stepIndex - 1);
  }, [goToStep, stepIndex]);

  // Keyboard navigation while tour is active
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        handleFinish();
      } else if (e.key === "ArrowRight" || e.key === "Enter") {
        e.preventDefault();
        handleNext();
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        handlePrev();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleFinish, handleNext, handlePrev]);

  if (!layout) return null;

  const { spotlights, excludeRect, viewport, isDesktop } = layout;
  const margin = isDesktop ? 16 : 12;
  const cardWidth = Math.min(isDesktop ? 324 : 312, viewport.width - margin * 2);
  const cardHeight = popoverSize.height;

  const { left: popLeft, top: popTop } = pickPopoverPosition({
    step,
    layout,
    cardWidth,
    cardHeight,
  });

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`操作引导：${step.title}`}
      className="fixed inset-0 z-50 select-none"
      onClick={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
    >
      {/* Translucent Dark Backdrop with SVG Spotlight Cutouts */}
      <svg
        width={viewport.width}
        height={viewport.height}
        className="pointer-events-auto fixed inset-0 h-full w-full"
        aria-hidden="true"
      >
        <defs>
          <mask id="rules-tour-spotlight-mask">
            {/* White = masked backdrop visible (dark) */}
            <rect x="0" y="0" width={viewport.width} height={viewport.height} fill="white" />
            {/* Black = cutout holes (highlighted bright elements) */}
            {spotlights.map((spot) => {
              const rx = Math.min(spot.radius, spot.width / 2, spot.height / 2);
              return (
                <rect
                  key={spot.key}
                  x={spot.left}
                  y={spot.top}
                  width={spot.width}
                  height={spot.height}
                  rx={rx}
                  ry={rx}
                  fill="black"
                />
              );
            })}
            {/* On Desktop Step 5 (3D Canvas), re-dim the floating HUD card so 3D stays the hero */}
            {excludeRect && (
              <rect
                x={excludeRect.left}
                y={excludeRect.top}
                width={excludeRect.width}
                height={excludeRect.height}
                rx={18}
                ry={18}
                fill="white"
              />
            )}
          </mask>
        </defs>
        <rect
          x="0"
          y="0"
          width={viewport.width}
          height={viewport.height}
          fill="rgba(15, 23, 42, 0.72)"
          mask="url(#rules-tour-spotlight-mask)"
        />
      </svg>

      {/* Luminous Spotlight Highlight Rings */}
      {spotlights.map((spot) => {
        const rx = Math.min(spot.radius, spot.width / 2, spot.height / 2);
        return (
          <div
            key={spot.key}
            aria-hidden="true"
            className="pointer-events-none fixed"
            style={{
              left: spot.left,
              top: spot.top,
              width: spot.width,
              height: spot.height,
              borderRadius: rx,
              boxShadow:
                "0 0 0 2px rgba(255, 255, 255, 0.96), 0 0 0 5px rgba(251, 191, 36, 0.45), 0 12px 32px rgba(15, 23, 42, 0.32)",
            }}
          />
        );
      })}

      {/* Step Popover Card */}
      <div
        ref={popoverRef}
        style={{
          left: popLeft,
          top: popTop,
          width: cardWidth,
        }}
        className="pointer-events-auto fixed rounded-2xl border border-slate-200/90 bg-white p-4 text-left shadow-[0_20px_50px_rgba(15,23,42,0.28)]"
      >
        {/* Header: Title + Close Icon */}
        <div className="flex items-start justify-between gap-2">
          <h3 className="text-[15px] font-extrabold leading-snug text-[#1D3557]">
            {step.title}
          </h3>

          <button
            type="button"
            onClick={handleFinish}
            aria-label="关闭引导"
            title="关闭引导"
            className="-mt-0.5 -mr-1 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Description */}
        <p className="mt-1.5 text-[13px] leading-relaxed text-slate-600">
          <RuleRichText content={step.description} />
        </p>

        {/* Footer: Numeric Progress (1/5) + Prev/Next Buttons */}
        <div className="mt-3.5 flex items-center justify-between gap-2">
          <span className="font-mono text-xs font-extrabold tabular-nums text-slate-400">
            <span className="text-[#1D3557]">{stepIndex + 1}</span>/{TOUR_STEPS.length}
          </span>

          <div className="flex items-center gap-1.5">
            {!isFirstStep && (
              <button
                type="button"
                onClick={handlePrev}
                className="inline-flex items-center gap-0.5 rounded-full border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-[#1D3557] transition hover:bg-slate-50 active:scale-95"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                <span>上一步</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleNext}
              className={`inline-flex items-center gap-0.5 rounded-full px-3.5 py-1.5 text-xs font-bold text-white shadow-xs transition active:scale-95 ${
                isLastStep
                  ? "bg-emerald-600 hover:bg-emerald-700"
                  : "bg-[#1D3557] hover:bg-[#162944]"
              }`}
            >
              <span>{isLastStep ? "开始体验" : "下一步"}</span>
              {!isLastStep && <ChevronRight className="h-3.5 w-3.5" />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
