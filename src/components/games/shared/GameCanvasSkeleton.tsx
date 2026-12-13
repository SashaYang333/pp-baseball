"use client";

import { BaseballLoading, type BaseballLoadingProps } from "@/components/ui/BaseballLoading";

/**
 * Thin wrapper around the project-wide `BaseballLoading` component for 3D game canvases.
 */
export function GameCanvasSkeleton(props: BaseballLoadingProps) {
  return <BaseballLoading {...props} />;
}
