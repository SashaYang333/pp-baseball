import { Suspense } from "react";
import type { Metadata } from "next";
import { BattingGame } from "@/components/games/batting/BattingGame";
import { BaseballLoading } from "@/components/ui/BaseballLoading";
import { GAME_VIEWPORT_BOUNDS_CLASS } from "@/config/games";
import type { Difficulty } from "@/lib/games/types";

export const metadata: Metadata = {
  title: "3D 模拟打击笼 | PP棒球",
  description: "长按摆放球棒、锁定绿色甜蜜点，松手轰出全垒打！",
};

async function BattingGameContent({
  searchParams,
}: {
  searchParams: Promise<{ difficulty?: string }>;
}) {
  const params = await searchParams;
  const difficulty: Difficulty = params.difficulty === "hard" ? "hard" : "easy";
  return <BattingGame key={difficulty} initialDifficulty={difficulty} />;
}

export default function BattingGamePage({
  searchParams,
}: {
  searchParams: Promise<{ difficulty?: string }>;
}) {
  return (
    <div className={`relative ${GAME_VIEWPORT_BOUNDS_CLASS}`}>
      <Suspense fallback={<BaseballLoading visible />}>
        <BattingGameContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
