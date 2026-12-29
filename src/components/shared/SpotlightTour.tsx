"use client";

import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";

export const DEFAULT_TOUR_TTL_MS = 30 * 24 * 60 * 60 * 1000;

interface TourStorageRecord {
  seenAt: number;
  expiresAt: number;
}

export interface TourStorageHandle {
  hasSeen: () => boolean;
  markSeen: () => void;
}

/**
 * Creates a safe localStorage-backed TTL persistence helper for onboarding tours.
 */
export function createTourStorage(
  storageKey: string,
  ttlMs: number = DEFAULT_TOUR_TTL_MS
): TourStorageHandle {
  return {
    hasSeen(): boolean {
      if (typeof window === "undefined") return false;
      try {
        const raw = window.localStorage.getItem(storageKey);
        if (!raw) return false;
        const parsed = JSON.parse(raw) as Partial<TourStorageRecord>;
        if (typeof parsed?.expiresAt === "number" && Date.now() < parsed.expiresAt) {
          return true;
        }
        window.localStorage.removeItem(storageKey);
        return false;
      } catch {
        try {
          window.localStorage.removeItem(storageKey);
        } catch {
          // Ignore storage errors
        }
        return false;
      }
    },
    markSeen(): void {
      if (typeof window === "undefined") return;
      try {
        const now = Date.now();
        const record: TourStorageRecord = {
          seenAt: now,
          expiresAt: now + ttlMs,
        };
        window.localStorage.setItem(storageKey, JSON.stringify(record));
      } catch {
        // Ignore storage errors
      }
    },
  };
}

export interface RectBox {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface SpotlightRect extends RectBox {
  key: string;
  radius: number;
}

export interface SpotlightLayout {
  spotlights: SpotlightRect[];
  excludeRect?: RectBox | null;
  viewport: { width: number; height: number };
  isDesktop: boolean;
}

export interface SpotlightTourStep {
  id: string;
  title: string;
  description: ReactNode;
  highlightTip?: ReactNode;
}

export function measureVisibleUnion(selector: string): RectBox | null {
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

export function measureFirstVisibleRect(selector: string): RectBox | null {
  const nodes = Array.from(document.querySelectorAll<HTMLElement>(selector));
  for (const el of nodes) {
    const r = el.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) {
      return { left: r.left, top: r.top, width: r.width, height: r.height };
    }
  }
  return null;
}

export function expandRect(r: RectBox, pad: number): RectBox {
  return {
    left: r.left - pad,
    top: r.top - pad,
    width: r.width + pad * 2,
    height: r.height + pad * 2,
  };
}

export function rectOverlapArea(a: RectBox, b: RectBox): number {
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

export interface SpotlightTourProps<
  TStep extends SpotlightTourStep = SpotlightTourStep,
  TLayout extends SpotlightLayout = SpotlightLayout,
> {
  open: boolean;
  steps: readonly TStep[];
  computeLayout: (step: TStep) => TLayout | null;
  getPopoverLayout: (args: {
    step: TStep;
    layout: TLayout;
    popoverSize: { width: number; height: number };
  }) => { left: number; top: number; width: number };
  onFinish: (reason?: "complete" | "skip") => void;
  finishLabel?: string;
  zIndexClassName?: string;
  ariaLabelPrefix?: string;
  listenScroll?: boolean;
  stopPointerDown?: boolean;
  ringBoxShadow?: string;
  cardClassName?: string;
  initialPopoverSize?: { width: number; height: number };
}

export function SpotlightTour<
  TStep extends SpotlightTourStep = SpotlightTourStep,
  TLayout extends SpotlightLayout = SpotlightLayout,
>(props: SpotlightTourProps<TStep, TLayout>) {
  if (!props.open || props.steps.length === 0) return null;
  return <SpotlightTourContent {...props} />;
}

function SpotlightTourContent<
  TStep extends SpotlightTourStep,
  TLayout extends SpotlightLayout,
>({
  steps,
  computeLayout,
  getPopoverLayout,
  onFinish,
  finishLabel = "开始体验",
  zIndexClassName = "z-50",
  ariaLabelPrefix = "操作引导",
  listenScroll = true,
  stopPointerDown = true,
  ringBoxShadow = "0 0 0 2px rgba(255, 255, 255, 0.96), 0 0 0 5px rgba(251, 191, 36, 0.45), 0 12px 32px rgba(15, 23, 42, 0.32)",
  cardClassName = "border border-slate-200/90 bg-white shadow-[0_20px_50px_rgba(15,23,42,0.28)]",
  initialPopoverSize = { width: 320, height: 152 },
}: SpotlightTourProps<TStep, TLayout>) {
  const maskId = useId();
  const [stepIndex, setStepIndex] = useState(0);
  const [layout, setLayout] = useState<TLayout | null>(() => computeLayout(steps[0]));
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const [popoverSize, setPopoverSize] = useState(initialPopoverSize);

  const safeStepIndex = Math.min(stepIndex, steps.length - 1);
  const step = steps[safeStepIndex] ?? steps[0];
  const isFirstStep = safeStepIndex === 0;
  const isLastStep = safeStepIndex === steps.length - 1;

  const refreshSpotlight = useCallback(() => {
    const next = computeLayout(step);
    if (next) setLayout(next);
  }, [computeLayout, step]);

  useEffect(() => {
    const rafId = window.requestAnimationFrame(refreshSpotlight);
    window.addEventListener("resize", refreshSpotlight);
    if (listenScroll) {
      window.addEventListener("scroll", refreshSpotlight, true);
    }
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", refreshSpotlight);
      if (listenScroll) {
        window.removeEventListener("scroll", refreshSpotlight, true);
      }
    };
  }, [listenScroll, refreshSpotlight]);

  useLayoutEffect(() => {
    const el = popoverRef.current;
    if (!el) return;
    const rafId = window.requestAnimationFrame(() => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setPopoverSize((prev) =>
          Math.abs(prev.width - rect.width) > 2 || Math.abs(prev.height - rect.height) > 2
            ? { width: rect.width, height: rect.height }
            : prev
        );
      }
    });
    return () => window.cancelAnimationFrame(rafId);
  }, [stepIndex, layout?.viewport.width]);

  const goToStep = useCallback(
    (nextIndex: number) => {
      const clamped = Math.max(0, Math.min(steps.length - 1, nextIndex));
      const nextStep = steps[clamped] ?? steps[0];
      const nextLayout = computeLayout(nextStep);
      setStepIndex(clamped);
      if (nextLayout) setLayout(nextLayout);
    },
    [computeLayout, steps]
  );

  const handleNext = useCallback(() => {
    if (isLastStep) {
      onFinish("complete");
    } else {
      goToStep(safeStepIndex + 1);
    }
  }, [goToStep, isLastStep, onFinish, safeStepIndex]);

  const handlePrev = useCallback(() => {
    goToStep(safeStepIndex - 1);
  }, [goToStep, safeStepIndex]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onFinish("skip");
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
  }, [handleNext, handlePrev, onFinish]);

  if (!layout) return null;

  const { spotlights, excludeRect, viewport } = layout;
  const { left: popLeft, top: popTop, width: cardWidth } = getPopoverLayout({
    step,
    layout,
    popoverSize,
  });

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${ariaLabelPrefix}：${step.title}`}
      className={`fixed inset-0 ${zIndexClassName} select-none`}
      onClick={(e) => e.stopPropagation()}
      onPointerDown={stopPointerDown ? (e) => e.stopPropagation() : undefined}
    >
      <svg
        width={viewport.width}
        height={viewport.height}
        className="pointer-events-auto fixed inset-0 h-full w-full"
        aria-hidden="true"
      >
        <defs>
          <mask id={maskId}>
            <rect x="0" y="0" width={viewport.width} height={viewport.height} fill="white" />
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
          mask={`url(#${maskId})`}
        />
      </svg>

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
              boxShadow: ringBoxShadow,
            }}
          />
        );
      })}

      <div
        ref={popoverRef}
        style={{ left: popLeft, top: popTop, width: cardWidth }}
        className={`pointer-events-auto fixed rounded-2xl p-4 text-left ${cardClassName}`}
      >
        <div className="flex items-start justify-between gap-2">
          <h3 className="text-[15px] font-extrabold leading-snug text-[#1D3557]">
            {step.title}
          </h3>

          <button
            type="button"
            onClick={() => onFinish("skip")}
            aria-label="关闭引导"
            title="关闭引导"
            className="-mt-0.5 -mr-1 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-1.5 text-[13px] leading-relaxed text-slate-600">
          {step.description}
        </p>

        {step.highlightTip && (
          <div className="mt-2 rounded-xl border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-xs font-semibold text-[#1D3557]">
            ✦ {step.highlightTip}
          </div>
        )}

        <div className="mt-3.5 flex items-center justify-between gap-2">
          <span className="font-mono text-xs font-extrabold tabular-nums text-slate-400">
            <span className="text-[#1D3557]">{safeStepIndex + 1}</span>/{steps.length}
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
              <span>{isLastStep ? finishLabel : "下一步"}</span>
              {!isLastStep && <ChevronRight className="h-3.5 w-3.5" />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
