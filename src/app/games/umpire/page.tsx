import { Suspense } from "react";
import type { Metadata } from "next";
import { UmpireGame } from "@/components/games/umpire/UmpireGame";
import { BaseballLoading } from "@/components/ui/BaseballLoading";
import { GAME_VIEWPORT_BOUNDS_CLASS } from "@/config/games";
import type { Difficulty } from "@/lib/games/types";

export const metadata: Metadata = {
  title: "3D 主审好坏球 | PP棒球",
  description: "站在主审视角，3 秒内看穿 7 种球路并精准判罚好坏球。",
};

async function UmpireGameContent({
  searchParams,
}: {
  searchParams: Promise<{ difficulty?: string }>;
}) {
  const params = await searchParams;
  const difficulty: Difficulty = params.difficulty === "hard" ? "hard" : "easy";
  return <UmpireGame key={difficulty} initialDifficulty={difficulty} />;
}

export default function UmpireGamePage({
  searchParams,
}: {
  searchParams: Promise<{ difficulty?: string }>;
}) {
  return (
    <div className={`relative ${GAME_VIEWPORT_BOUNDS_CLASS}`}>
      <Suspense fallback={<BaseballLoading visible />}>
        <UmpireGameContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
