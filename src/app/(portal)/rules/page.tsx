import type { Metadata } from "next";
import { Suspense } from "react";
import { Rules3DExperience } from "@/components/rules/3d/Rules3DExperience";

export const metadata: Metadata = {
  title: "规则启蒙 · PP棒球",
  description:
    "Web3D 沉浸式讲解棒球核心规则：实时 3D 球场实景运镜演绎、好坏球指示灯与互动引导。",
};

export default function RulesPage() {
  return (
    <div className="w-full bg-sky-50">
      <Suspense fallback={<div className="h-dvh min-h-[580px] w-full min-w-[360px] bg-sky-50" />}>
        <Rules3DExperience />
      </Suspense>
    </div>
  );
}
