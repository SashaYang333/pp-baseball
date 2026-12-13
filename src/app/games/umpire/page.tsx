import { Suspense } from "react";
import type { Metadata } from "next";
import { UmpireGame } from "@/components/games/umpire/UmpireGame";
import { BaseballLoading } from "@/components/ui/BaseballLoading";
import { GAME_VIEWPORT_BOUNDS_CLASS } from "@/config/games";

export const metadata: Metadata = {
  title: "3D 主审好坏球 | PP棒球",
  description: "站在主审视角，3 秒内看穿 7 种球路并精准判罚好坏球。",
};

export default function UmpireGamePage() {
  return (
    <div className={`relative ${GAME_VIEWPORT_BOUNDS_CLASS}`}>
      <Suspense fallback={<BaseballLoading visible />}>
        <UmpireGame />
      </Suspense>
    </div>
  );
}
