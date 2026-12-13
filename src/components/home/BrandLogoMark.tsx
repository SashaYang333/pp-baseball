"use client";

import { useEffect, useState, type RefObject } from "react";
import Image from "next/image";
import { animate, useMotionValue, useTransform, motion } from "framer-motion";
import { assetPath } from "@/lib/assetPath";

interface BrandLogoMarkProps {
  /** Whether the "a" baseball is visible (becomes true right when the 3D ball lands) */
  showBall?: boolean;
  /** Whether the rest of the logo unfolds left & right from the baseball */
  unfolded?: boolean;
  /** Whether to animate the unfold (false for reduced-motion instant settle) */
  animateUnfold?: boolean;
  className?: string;
  baseballRef?: RefObject<SVGCircleElement | null>;
}

/**
 * Renders the untouched original /images/pp-baseball-logo-bold.svg with a feathered
 * soft-edge gradient unfold + smooth fade-in centered on the "a" baseball (79.85%).
 * Once complete, the mask is removed completely so Chrome renders the SVG natively.
 */
export function BrandLogoMark({
  showBall = true,
  unfolded = true,
  animateUnfold = false,
  className = "w-full max-w-[540px] h-auto",
  baseballRef,
}: BrandLogoMarkProps) {
  const [unfoldDone, setUnfoldDone] = useState(!animateUnfold && unfolded);
  const progress = useMotionValue(!animateUnfold && unfolded ? 1 : 0);

  const maskImage = useTransform(progress, (p) => {
    const center = 79.85;
    const ballHalfWidth = 3.6;
    const feather = 16;
    const leftSolid = center - ballHalfWidth - p * (center - ballHalfWidth + feather);
    const leftFade = leftSolid - feather;
    const rightSolid = center + ballHalfWidth + p * (100 - center - ballHalfWidth + feather);
    const rightFade = rightSolid + feather;
    return `linear-gradient(to right, transparent ${leftFade.toFixed(2)}%, black ${leftSolid.toFixed(2)}%, black ${rightSolid.toFixed(2)}%, transparent ${rightFade.toFixed(2)}%)`;
  });

  // Complementary crossfade: overlay ball fades out right as the real SVG img fades in,
  // preventing double-stacked strokes that snap thinner when unfoldDone removes the overlay.
  const fadeOpacity = useTransform(progress, [0, 0.22, 1], [0, 1, 1]);
  const overlayBallOpacity = useTransform(progress, [0, 0.22], [1, 0]);

  useEffect(() => {
    if (!unfolded) {
      progress.set(0);
      return;
    }
    if (!animateUnfold) {
      progress.set(1);
      const raf = requestAnimationFrame(() => setUnfoldDone(true));
      return () => cancelAnimationFrame(raf);
    }

    const controls = animate(progress, 1, {
      duration: 0.92,
      ease: [0.16, 1, 0.3, 1],
      onComplete: () => setUnfoldDone(true),
    });

    return () => controls.stop();
  }, [unfolded, animateUnfold, progress]);

  return (
    <div className={`relative inline-block ${className}`}>
      {/* Full original SVG logo with soft feathered gradient reveal; unmasked once done */}
      <motion.div
        style={
          unfoldDone
            ? { opacity: 1 }
            : {
                opacity: fadeOpacity,
                maskImage,
                WebkitMaskImage: maskImage,
              }
        }
        className="w-full"
      >
        <Image
          src={assetPath("/images/pp-baseball-logo-bold.svg")}
          alt="PP Baseball"
          width={1040}
          height={408}
          unoptimized
          priority
          className="block h-auto w-full select-none"
        />
      </motion.div>

      {/* Lightweight overlay solely for the exact "a" baseball target & landing handoff */}
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 1040 408"
        shapeRendering="geometricPrecision"
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full"
      >
        <defs>
          <clipPath id="hero-baseball-clip">
            <circle cx="0" cy="0" r="32.5" />
          </clipPath>
        </defs>
        <g transform="translate(-95, -346)">
          <g transform="translate(468, 598) scale(1.38) translate(-456, -598)">
            <g transform="translate(787.5, 537.5) rotate(-8)">
              <circle ref={baseballRef} cx="0" cy="0" r="32.5" fill="transparent" />
              {!unfoldDone && showBall && (
                <motion.g style={{ opacity: overlayBallOpacity }}>
                  <circle cx="0" cy="0" r="32.5" fill="#FFFFFF" stroke="#0B0B0B" strokeWidth="6.4" />
                  <g clipPath="url(#hero-baseball-clip)" fill="none" stroke="#D92626" strokeLinecap="round">
                    <path d="M -18.5,-27 C -8,-10 -8,10 -18.5,27" strokeWidth="5.2" />
                    <path d="M 18.5,-27 C 8,-10 8,10 18.5,27" strokeWidth="5.2" />
                  </g>
                  <circle cx="0" cy="0" r="32.5" fill="none" stroke="#0B0B0B" strokeWidth="6.4" />
                </motion.g>
              )}
            </g>
          </g>
        </g>
      </svg>
    </div>
  );
}
