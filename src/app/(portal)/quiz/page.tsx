import type { Metadata } from "next";
import { ModulePlaceholder } from "@/components/common/ModulePlaceholder";

export const metadata: Metadata = {
  title: "跑垒闯关",
  description: "PP棒球社跑垒闯关答题模块框架占位。",
};

export default function QuizPlaceholderPage() {
  return (
    <ModulePlaceholder
      badge="闯关模块 · 框架占位"
      title="跑垒闯关答题 (/quiz)"
      description="本页面为闯关板块框架占位，题库类型与分级结构已预留在 src/data/quiz/，后续可接入关卡解锁与本地进度保存。"
      sections={[
        { title: "一垒 / 二垒（初级题库）", note: "对应 src/data/quiz/beginner.ts（待补充）" },
        { title: "三垒 / 本垒（进阶题库）", note: "对应 src/data/quiz/advanced.ts（待补充）" },
      ]}
    />
  );
}
