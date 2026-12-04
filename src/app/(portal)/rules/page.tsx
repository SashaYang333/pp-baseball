import type { Metadata } from "next";
import { Suspense } from "react";
import { Rules3DExperience } from "@/components/rules/3d/Rules3DExperience";

export const metadata: Metadata = {
  title: "规则启蒙 · PP棒球社",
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
    <div
      className="min-h-[calc(100vh-4rem)] bg-[#FAF8F5]"
      style={{
        backgroundImage:
          "radial-gradient(rgba(29, 53, 87, 0.08) 1px, transparent 1px)",
        backgroundSize: "18px 18px",
      }}
    >
      <Suspense fallback={<div className="mx-auto max-w-[1440px] px-3 py-3 sm:px-5 sm:py-4" />}>
        <RulesExperienceWithParams searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
