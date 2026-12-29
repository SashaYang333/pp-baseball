"use client";

import type { MutableRefObject } from "react";
import type * as THREE from "three";
import {
  UMPIRE_BUBBLE_BASE,
  UMPIRE_TAIL_BASE,
} from "@/components/rules/3d/canvas/types";

export type Floating3DBadgeKind =
  | "actor"
  | "actor-offense"
  | "actor-defense"
  | "actor-umpire"
  | "base"
  | "runner"
  | "guide"
  | "umpire-out"
  | "umpire-safe"
  | "umpire-speech"
  | "score-float"
  | "score-summary";

export interface Floating3DBadgeItem {
  id: string;
  label: string;
  kind: Floating3DBadgeKind;
}

export interface Floating3DBadgesProps {
  items: readonly Floating3DBadgeItem[];
  keyPrefix: string;
  visible?: boolean;
  badgeElsRef: MutableRefObject<Record<string, HTMLDivElement | null>>;
  compactPill?: boolean;
  umpireBubbleRef?: MutableRefObject<HTMLDivElement | null>;
}

const SCORE_FLOAT_EXTRUDE_STYLE = {
  display: "block",
  color: "#D97706",
  textShadow: [
    "-1px -1px 0 #92400E",
    "1px -1px 0 #92400E",
    "-1px 1px 0 #92400E",
    "1px 1px 0 #92400E",
    "0 1px 0 #F59E0B",
    "0 2px 0 #D97706",
    "0 3px 0 #B45309",
    "0 4px 0 #92400E",
    "0 5px 0 #78350F",
    "0 8px 14px rgba(120, 53, 15, 0.45)",
    "0 0 18px rgba(253, 224, 71, 0.7)",
  ].join(", "),
} as const;

const SCORE_FLOAT_FACE_STYLE = {
  display: "block",
  backgroundImage:
    "linear-gradient(180deg, #FFFBEB 0%, #FEF08A 26%, #FACC15 56%, #F59E0B 85%, #EAB308 100%)",
  WebkitBackgroundClip: "text",
  backgroundClip: "text",
  WebkitTextFillColor: "transparent",
  color: "#FACC15",
} as const;

const isUmpireCalloutKind = (kind: Floating3DBadgeKind) =>
  kind === "umpire-out" || kind === "umpire-safe" || kind === "umpire-speech";

const isScoreEffectKind = (kind: Floating3DBadgeKind) =>
  kind === "score-float" || kind === "score-summary";

/**
 * Synchronously resets all tracked floating badge DOM elements before paint on scene/slide switch.
 */
export function resetFloatingBadgeElements(
  badgeEls: Record<string, HTMLDivElement | null>
): void {
  for (const el of Object.values(badgeEls)) {
    if (!el) continue;
    el.style.opacity = "0";
    el.style.transform = "";
    if (el.dataset.badgeCallout === "true") {
      el.style.display = "none";
    }
  }
}

/**
 * Projects a 3D world point onto the 2D container overlay and updates the badge element's transform.
 */
export function projectWorldPointToBadge(
  el: HTMLElement | null | undefined,
  worldX: number,
  worldY: number,
  worldZ: number,
  camera: THREE.Camera,
  containerWidth: number,
  containerHeight: number,
  projVec: THREE.Vector3,
  options?: { clampPadding?: number; showDisplay?: boolean }
): void {
  if (!el) return;
  projVec.set(worldX, worldY, worldZ).project(camera);
  if (projVec.z > 1) {
    if (options?.showDisplay) el.style.display = "none";
    el.style.opacity = "0";
    return;
  }

  let sx = (projVec.x * 0.5 + 0.5) * containerWidth;
  let sy = (-projVec.y * 0.5 + 0.5) * containerHeight;

  const pad = options?.clampPadding;
  if (pad !== undefined) {
    const bw = el.offsetWidth;
    const bh = el.offsetHeight;
    if (
      bw > 0 &&
      bh > 0 &&
      sx >= -24 &&
      sx <= containerWidth + 24 &&
      sy >= -24 &&
      sy <= containerHeight + 24
    ) {
      if (containerWidth > bw + pad * 2) {
        sx = Math.max(bw * 0.5 + pad, Math.min(containerWidth - bw * 0.5 - pad, sx));
      }
      if (containerHeight > bh + pad * 2) {
        sy = Math.max(bh + pad, Math.min(containerHeight - pad, sy));
      }
    }
  }

  if (options?.showDisplay) el.style.display = "";
  el.style.opacity = "1";
  el.style.transform = `translate3d(${sx}px, ${sy}px, 0) translate(-50%, -100%)`;
}

function resolveBadgeClassName(kind: Floating3DBadgeKind, compactPill: boolean): string {
  if (kind === "umpire-out") {
    return `${UMPIRE_BUBBLE_BASE} bg-[#E63946] text-white`;
  }
  if (kind === "umpire-safe") {
    return `${UMPIRE_BUBBLE_BASE} bg-emerald-400 text-[#1D3557]`;
  }
  if (kind === "umpire-speech") {
    return `${UMPIRE_BUBBLE_BASE} bg-amber-400 text-[#1D3557]`;
  }
  if (isScoreEffectKind(kind)) {
    return "select-none text-[28px] leading-none font-black tracking-wider text-[#FACC15] tabular-nums will-change-transform sm:text-[34px]";
  }
  if (kind === "guide") {
    return "rounded-lg border border-slate-900/10 bg-slate-900/80 px-2 py-0.5 text-[11px] font-bold text-white shadow-sm backdrop-blur-xs";
  }

  const sizeClass = compactPill
    ? "px-2 py-0.5 text-[10px] font-semibold sm:px-2.5 sm:text-[11px]"
    : "px-2.5 py-0.5 text-[11px] font-semibold";

  const toneClass =
    kind === "base"
      ? compactPill
        ? "border border-amber-300/60 bg-amber-50/65 text-amber-950"
        : "border border-amber-300/60 bg-amber-50/50 text-amber-950"
      : kind === "runner" || kind === "actor-offense"
        ? "border border-rose-300/70 bg-[#E63946]/90 text-white"
        : kind === "actor-defense"
          ? "border border-blue-300/70 bg-[#1D4ED8]/90 text-white"
          : kind === "actor-umpire"
            ? "border border-slate-500/80 bg-slate-900/90 text-white"
            : "border border-slate-200/80 bg-white/85 text-slate-800";

  return `rounded-full shadow-sm backdrop-blur-md ${sizeClass} ${toneClass}`;
}

export function Floating3DBadges({
  items,
  keyPrefix,
  visible = true,
  badgeElsRef,
  compactPill = false,
  umpireBubbleRef,
}: Floating3DBadgesProps) {
  return (
    <div
      className={`pointer-events-none absolute inset-0 overflow-hidden transition-opacity duration-200 ${
        visible ? "opacity-100" : "invisible opacity-0"
      }`}
    >
      {items.map((item) => {
        const isCallout = isUmpireCalloutKind(item.kind);
        const isDynamicCallout =
          item.id === "umpire-out" || item.id === "umpire-safe" || item.id === "umpire-call";
        const badgeKey = `${keyPrefix}-${item.id}`;
        const tailBg =
          item.kind === "umpire-out"
            ? "bg-[#E63946]"
            : item.kind === "umpire-safe"
              ? "bg-emerald-400"
              : "bg-amber-400";

        return (
          <div
            key={badgeKey}
            data-badge-key={badgeKey}
            data-badge-callout={isDynamicCallout ? "true" : undefined}
            ref={(el) => {
              if (el) {
                badgeElsRef.current[item.id] = el;
                if (!el.style.transform) {
                  el.style.opacity = "0";
                  if (isDynamicCallout) el.style.display = "none";
                }
              } else if (badgeElsRef.current[item.id]?.dataset.badgeKey === badgeKey) {
                delete badgeElsRef.current[item.id];
              }
            }}
            className={`absolute left-0 top-0 whitespace-nowrap ${resolveBadgeClassName(
              item.kind,
              compactPill
            )}`}
          >
            {isScoreEffectKind(item.kind) ? (
              <span className="relative inline-block">
                <span aria-hidden="true" style={SCORE_FLOAT_EXTRUDE_STYLE}>
                  {item.label}
                </span>
                <span
                  data-badge-text
                  className="absolute inset-0"
                  style={SCORE_FLOAT_FACE_STYLE}
                >
                  {item.label}
                </span>
              </span>
            ) : (
              <span data-badge-text>{item.label}</span>
            )}
            {item.kind !== "guide" && !isScoreEffectKind(item.kind) && (
              <span
                data-badge-tail
                aria-hidden="true"
                style={{ display: isCallout ? "" : "none" }}
                className={`${UMPIRE_TAIL_BASE} ${tailBg}`}
              />
            )}
          </div>
        );
      })}

      {umpireBubbleRef && (
        <div
          ref={umpireBubbleRef}
          style={{ display: "none" }}
          className={`pointer-events-none absolute left-0 top-0 whitespace-nowrap ${UMPIRE_BUBBLE_BASE} bg-[#E63946] text-white`}
        >
          <span data-badge-text />
          <span
            data-badge-tail
            aria-hidden="true"
            className={`${UMPIRE_TAIL_BASE} bg-[#E63946]`}
          />
        </div>
      )}
    </div>
  );
}
