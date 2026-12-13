import { Suspense } from "react";
import type { Metadata } from "next";
import { GamesLobby } from "@/components/games/lobby/GamesLobby";
import { BaseballLoading } from "@/components/ui/BaseballLoading";
import { GAME_VIEWPORT_BOUNDS_CLASS } from "@/config/games";

export const metadata: Metadata = {
  title: "小游戏实验室 | PP棒球",
  description: "PS5 风格 3D 棒球互动小游戏大厅：主审好坏球、模拟打击笼、王牌投球对决。",
};

export default function GamesLobbyPage() {
  return (
    <div className={`relative ${GAME_VIEWPORT_BOUNDS_CLASS}`}>
      <Suspense fallback={<BaseballLoading visible />}>
        <GamesLobby />
      </Suspense>
    </div>
  );
}
