import type { Metadata } from "next";
import { Suspense } from "react";
import { Rules3DExperience } from "@/components/rules/3d/Rules3DExperience";
import type { InlineGlossaryEntry } from "@/components/shared/InlineGlossaryText";
import {
  getGlossaryPayload,
  getMockGlossaryPayload,
} from "@/lib/glossary/service";

export const metadata: Metadata = {
  title: "规则启蒙",
  description:
    "Web3D 沉浸式讲解棒球核心规则：实时 3D 球场实景运镜演绎、好坏球指示灯与互动引导。",
};

function pickInlineGlossaryEntries(
  terms: ReadonlyArray<InlineGlossaryEntry>
): InlineGlossaryEntry[] {
  return terms.map(({ id, term, englishTerm, abbreviation, aka, oneLiner }) => ({
    id,
    term,
    englishTerm,
    abbreviation,
    aka,
    oneLiner,
  }));
}

async function loadInlineGlossaryTerms(): Promise<InlineGlossaryEntry[]> {
  try {
    const { terms } = await getGlossaryPayload();
    return pickInlineGlossaryEntries(terms);
  } catch {
    return pickInlineGlossaryEntries(getMockGlossaryPayload().terms);
  }
}

async function RulesExperienceWithParams({
  searchParams,
}: {
  searchParams: Promise<{ s?: string; p?: string }>;
}) {
  const [{ s, p }, glossaryTerms] = await Promise.all([
    searchParams,
    loadInlineGlossaryTerms(),
  ]);
  return (
    <Rules3DExperience
      initialSlideId={s}
      initialStep={p}
      glossaryTerms={glossaryTerms}
    />
  );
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
