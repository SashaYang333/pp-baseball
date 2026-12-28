import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { QuizPlayExperience } from "@/components/quiz/QuizPlayExperience";
import { BaseballLoading } from "@/components/ui/BaseballLoading";
import { getGlossaryPayload } from "@/lib/glossary/service";
import { isQuizRouteEnabled } from "@/lib/quiz/featureFlag";
import type { QuizLevel } from "@/lib/quiz/types";

export const metadata: Metadata = {
  title: "3D 实战场景答题",
  description: "沉浸式 3D 棒球场景题训练与分步动作解析。",
  robots: { index: false, follow: false },
};

function parseLevel(raw?: string): QuizLevel {
  if (raw === "2") return 2;
  if (raw === "3") return 3;
  return 1;
}

async function QuizPlayWithParams({
  searchParams,
}: {
  searchParams: Promise<{ level?: string; id?: string; dev?: string; debug?: string }>;
}) {
  const [{ level, id, dev, debug }, { terms }] = await Promise.all([
    searchParams,
    getGlossaryPayload(),
  ]);
  const parsedLevel = parseLevel(level);
  const isDevMode =
    process.env.NODE_ENV !== "production" && (dev === "1" || debug === "1");

  return (
    <QuizPlayExperience
      initialLevel={parsedLevel}
      initialQuestionId={id}
      initialDevMode={isDevMode}
      glossaryTerms={terms}
    />
  );
}

export default function QuizPlayPage({
  searchParams,
}: {
  searchParams: Promise<{ level?: string; id?: string; dev?: string; debug?: string }>;
}) {
  if (!isQuizRouteEnabled()) {
    notFound();
  }
  return (
    <div className="w-full bg-sky-50">
      <Suspense
        fallback={
          <div className="relative h-dvh w-full bg-sky-50 pt-[var(--site-topbar-offset)]">
            <BaseballLoading
              visible
              label="正在进入 3D 球场"
              className="bg-sky-50/90"
              textClassName="text-[#1D3557]"
            />
          </div>
        }
      >
        <QuizPlayWithParams searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
