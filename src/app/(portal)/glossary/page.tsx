import type { Metadata } from "next";
import { ModulePlaceholder } from "@/components/common/ModulePlaceholder";

export const metadata: Metadata = {
  title: "棒球术语",
  description: "PP棒球社常用棒球术语词典模块框架占位。",
};

export default function GlossaryPage() {
  return (
    <ModulePlaceholder
      badge="术语模块 · 框架占位"
      title="棒球术语词典 (/glossary)"
      description="本页面为术语板块框架占位，数据结构已预留在 src/data/glossary/，后续可按类别补充词条检索与速查卡片。"
      sections={[
        { title: "打击术语 (Batting)", note: "如安打、全垒打、牺牲打、长打率等（待补充）" },
        { title: "投球术语 (Pitching)", note: "如好球带、四缝线直球、滑球、三振等（待补充）" },
        { title: "守备术语 (Defense)", note: "如双杀、封杀、触杀、传球失误等（待补充）" },
        { title: "跑垒与通用术语 (Baserunning)", note: "如盗垒、保送、满垒、延长局等（待补充）" },
      ]}
    />
  );
}
