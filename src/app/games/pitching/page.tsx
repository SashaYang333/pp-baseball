import { Suspense } from "react";
import type { Metadata } from "next";
import { PitchingGame } from "@/components/games/pitching/PitchingGame";
import { BaseballLoading } from "@/components/ui/BaseballLoading";
import { GAME_VIEWPORT_BOUNDS_CLASS } from "@/config/games";

export const metadata: Metadata = {
  title: "3D 王牌投球对决 | PP棒球",
  description: "选择速球型、变化球型或全能型投手，搭配 7 种球路与缩圈 Perfect 三振打者。",
};

export default function PitchingGamePage() {
  return (
    <div className={`relative ${GAME_VIEWPORT_BOUNDS_CLASS}`}>
      <Suspense fallback={<BaseballLoading visible />}>
        <PitchingGame />
      </Suspense>
    </div>
  );
}
