import type { Metadata } from "next";
import { ModulePlaceholder } from "@/components/common/ModulePlaceholder";

export const metadata: Metadata = {
  title: "小游戏实验室",
  description: "PP棒球社互动小游戏模块框架占位。",
};

export default function GamesPlaceholderPage() {
  return (
    <ModulePlaceholder
      badge="小游戏模块 · 框架占位"
      title="互动小游戏实验室 (/games)"
      description="本页面为小游戏板块框架占位，后续将在此挂载 2D 防守战术板与 3D 主审好坏球挑战子路由。"
      sections={[
        { title: "2D 防守跑动战术板", note: "规划路由：/games/defense（待实现）" },
        { title: "3D 主审好坏球挑战", note: "规划路由：/games/umpire（待实现）" },
      ]}
    />
  );
}
