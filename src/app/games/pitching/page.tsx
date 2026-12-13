import { Suspense } from "react";
import type { Metadata } from "next";
import { PitchingGame } from "@/components/games/pitching/PitchingGame";
import { BaseballLoading } from "@/components/ui/BaseballLoading";
import { GAME_VIEWPORT_BOUNDS_CLASS } from "@/config/games";
import type { Difficulty } from "@/lib/games/types";

export const metadata: Metadata = {
  title: "3D 王牌投球对决 | PP棒球",
  description: "选择速球型、变化球型或全能型投手，搭配 7 种球路与缩圈 Perfect 三振打者。",
};

async function PitchingGameContent({
  searchParams,
}: {
  searchParams: Promise<{ difficulty?: string }>;
}) {
  const params = await searchParams;
  const difficulty: Difficulty = params.difficulty === "hard" ? "hard" : "easy";
  return <PitchingGame key={difficulty} initialDifficulty={difficulty} />;
}

export default function PitchingGamePage({
  searchParams,
}: {
  searchParams: Promise<{ difficulty?: string }>;
}) {
  return (
    <div className={`relative ${GAME_VIEWPORT_BOUNDS_CLASS}`}>
      <Suspense fallback={<BaseballLoading visible />}>
        <PitchingGameContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
