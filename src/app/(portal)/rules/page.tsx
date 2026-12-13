import type { Metadata } from "next";
import { Suspense } from "react";
import { Rules3DExperience } from "@/components/rules/3d/Rules3DExperience";

export const metadata: Metadata = {
  title: "规则启蒙 · PP棒球",
  description:
    "Web3D 沉浸式讲解棒球核心规则：实时 3D 球场实景运镜演绎、好坏球指示灯与互动引导。",
};

async function RulesExperienceWithParams({
  searchParams,
}: {
  searchParams: Promise<{ s?: string; p?: string }>;
}) {
  const { s, p } = await searchParams;
  return <Rules3DExperience initialSlideId={s} initialStep={p} />;
}

export default function RulesPage({
  searchParams,
}: {
  searchParams: Promise<{ s?: string; p?: string }>;
}) {
  return (
    <div className="w-full bg-sky-50">
      <Suspense fallback={<div className="h-dvh min-h-[580px] w-full min-w-[360px] bg-sky-50" />}>
        <RulesExperienceWithParams searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
