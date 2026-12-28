import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PitchesAtlasExperience } from "@/components/pitches/PitchesAtlasExperience";
import { MODULE_CARDS } from "@/config/navigation";

const pitchesModule = MODULE_CARDS.find((m) => m.id === "pitches");
const isPitchesComingSoon = pitchesModule?.status === "coming_soon";

export const metadata: Metadata = {
  title: "球种图鉴",
  description:
    "3D 球路实验室：对比四缝线直球、曲球、滑球、Sweeper 横扫滑球、指叉球等 11 种主流与稀有投球球路。",
  ...(isPitchesComingSoon ? { robots: { index: false, follow: false } } : {}),
};

async function PitchesWithParams({
  searchParams,
}: {
  searchParams: Promise<{ pitch?: string }>;
}) {
  const { pitch } = await searchParams;
  return <PitchesAtlasExperience initialPitchId={pitch} />;
}

export default function PitchesPage({
  searchParams,
}: {
  searchParams: Promise<{ pitch?: string }>;
}) {
  if (isPitchesComingSoon) {
    notFound();
  }

  return (
    <div className="w-full bg-white">
      <Suspense fallback={<div className="min-h-[calc(100svh-4rem)] w-full bg-white" />}>
        <PitchesWithParams searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
