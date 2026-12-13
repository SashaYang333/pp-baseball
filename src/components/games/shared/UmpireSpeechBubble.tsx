"use client";

import { forwardRef } from "react";
import * as THREE from "three";
import { UMPIRE_BUBBLE_BASE, UMPIRE_TAIL_BASE } from "@/components/rules/3d/canvas/types";
import type { UmpireCallGesture } from "@/components/shared/3d/umpirePose";
import { FIELD_COORDS } from "@/components/stadium/3d/StadiumField";

const tmpBubbleProj = new THREE.Vector3();

const UMPIRE_CALL_META: Record<
  Exclude<UmpireCallGesture, "idle">,
  { label: string; bubbleClass: string; tailClass: string }
> = {
  strike: {
    label: "Strike!",
    bubbleClass: "bg-amber-400 text-[#1D3557]",
    tailClass: "bg-amber-400",
  },
  foul: {
    label: "Foul!",
    bubbleClass: "bg-amber-400 text-[#1D3557]",
    tailClass: "bg-amber-400",
  },
  ball: {
    label: "Ball",
    bubbleClass: "bg-white text-[#1D3557]",
    tailClass: "bg-white",
  },
  walk: {
    label: "Ball Four!",
    bubbleClass: "bg-white text-[#1D3557]",
    tailClass: "bg-white",
  },
  hbp: {
    label: "Dead Ball!",
    bubbleClass: "bg-white text-[#1D3557]",
    tailClass: "bg-white",
  },
  strikeout: {
    label: "Strike Out!",
    bubbleClass: "bg-[#E63946] text-white",
    tailClass: "bg-[#E63946]",
  },
};

/**
 * Projects the 3D umpire head position into screen coordinates for the speech bubble.
 */
export function projectUmpireSpeechBubble(
  bubbleEl: HTMLDivElement | null,
  containerEl: HTMLDivElement | null,
  camera: THREE.Camera,
  gesture: UmpireCallGesture
): void {
  if (!bubbleEl || !containerEl) return;
  if (gesture === "idle") {
    bubbleEl.style.display = "none";
    bubbleEl.style.opacity = "0";
    return;
  }

  const cw = containerEl.clientWidth || 800;
  const ch = containerEl.clientHeight || 500;
  tmpBubbleProj
    .set(FIELD_COORDS.umpire.x + 0.12, 1.32, FIELD_COORDS.umpire.z)
    .project(camera);

  if (tmpBubbleProj.z > 1) {
    bubbleEl.style.display = "none";
    bubbleEl.style.opacity = "0";
    return;
  }

  const rawSx = (tmpBubbleProj.x * 0.5 + 0.5) * cw;
  const rawSy = (-tmpBubbleProj.y * 0.5 + 0.5) * ch;
  const sx = THREE.MathUtils.clamp(rawSx, 64, cw - 64);
  const sy = THREE.MathUtils.clamp(rawSy, 88, ch - 120);
  bubbleEl.style.display = "";
  bubbleEl.style.opacity = "1";
  bubbleEl.style.transform = `translate3d(${sx}px, ${sy}px, 0) translate(-50%, -100%)`;
}

interface UmpireSpeechBubbleProps {
  call: UmpireCallGesture;
}

/**
 * Shared Rules-style 3D Umpire Speech Bubble overlay.
 */
export const UmpireSpeechBubble = forwardRef<HTMLDivElement, UmpireSpeechBubbleProps>(
  function UmpireSpeechBubble({ call }, ref) {
    const meta = call === "idle" ? UMPIRE_CALL_META.strike : UMPIRE_CALL_META[call];

    return (
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div
          ref={ref}
          style={{ display: call === "idle" ? "none" : undefined, opacity: 0 }}
          className={`absolute left-0 top-0 whitespace-nowrap ${UMPIRE_BUBBLE_BASE} ${meta.bubbleClass}`}
        >
          <span>{meta.label}</span>
          <span
            aria-hidden="true"
            className={`${UMPIRE_TAIL_BASE} ${meta.tailClass}`}
          />
        </div>
      </div>
    );
  }
);
