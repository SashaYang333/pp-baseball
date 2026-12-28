import { cacheLife, cacheTag } from "next/cache";
import {
  GLOSSARY_CATEGORIES,
  GLOSSARY_OVERVIEW_CONFIG,
  GLOSSARY_TERMS,
  type GlossaryCategoryId,
  type GlossaryCategoryMeta,
  type GlossaryDifficulty,
  type GlossaryOverviewConfig,
  type GlossaryPayload,
  type GlossaryStageConfig,
  type GlossaryTerm,
  type GlossaryTermSummary,
  type GlossaryWidgetConfig,
} from "@/data/glossary";
import type { RuleRichContent } from "@/data/rules/types";
import { getPrismaClient } from "@/lib/db/prisma";
import { isBuildTimeDbSkipEnabled } from "@/lib/env";
import {
  resolveMockGlossaryTerm,
  toGlossaryTermSummary,
} from "./mockScenes";

export const GLOSSARY_CACHE_TAG = "glossary";
export const GLOSSARY_DATA_VERSION = "2.0.0";

export function getGlossaryTermTag(id: string): string {
  return `${GLOSSARY_CACHE_TAG}:${id}`;
}

export function getMockGlossaryPayload(): GlossaryPayload {
  return {
    version: GLOSSARY_DATA_VERSION,
    source: "mock",
    updatedAt: new Date().toISOString(),
    categories: GLOSSARY_CATEGORIES,
    terms: GLOSSARY_TERMS.map(toGlossaryTermSummary),
    overview: GLOSSARY_OVERVIEW_CONFIG,
  };
}

function asStringArray(value: unknown): string[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const items = value.filter((item): item is string => typeof item === "string");
  return items.length > 0 ? items : undefined;
}

function asPracticeLink(
  value: unknown
): { label: string; href: string } | undefined {
  if (!value || typeof value !== "object") return undefined;
  const candidate = value as Record<string, unknown>;
  if (typeof candidate.label === "string" && typeof candidate.href === "string") {
    return { label: candidate.label, href: candidate.href };
  }
  return undefined;
}

function asOverviewConfig(value: unknown): GlossaryOverviewConfig {
  if (!value || typeof value !== "object") {
    return GLOSSARY_OVERVIEW_CONFIG;
  }
  const candidate = value as Partial<GlossaryOverviewConfig>;
  if (Array.isArray(candidate.curiosityHooks) && Array.isArray(candidate.sceneGroups)) {
    return {
      curiosityHooks: candidate.curiosityHooks,
      sceneGroups: candidate.sceneGroups,
    };
  }
  return GLOSSARY_OVERVIEW_CONFIG;
}

function asInteractiveLab(
  value: string | null
): GlossaryTerm["interactiveLab"] {
  if (
    value === "broadcast-scorebug" ||
    value === "strike-zone-middle" ||
    value === "bat-sweet-spot"
  ) {
    return value;
  }
  return undefined;
}

export async function fetchGlossaryPayloadFromOrigin(): Promise<GlossaryPayload> {
  if (isBuildTimeDbSkipEnabled()) {
    return getMockGlossaryPayload();
  }

  const prisma = getPrismaClient();
  const [categoryRows, termRows, overviewRow] = await Promise.all([
    prisma.glossaryCategory.findMany({
      orderBy: { order: "asc" },
    }),
    prisma.glossaryTermRecord.findMany({
      orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
      select: {
        id: true,
        term: true,
        englishTerm: true,
        abbreviation: true,
        aka: true,
        categoryId: true,
        level: true,
        oneLiner: true,
        hasStage: true,
        updatedAt: true,
      },
    }),
    prisma.glossaryConfigRecord.findUnique({
      where: { key: "overview" },
    }),
  ]);

  const categories: GlossaryCategoryMeta[] = categoryRows.map((row) => ({
    id: row.id as GlossaryCategoryId,
    order: row.order,
    title: row.title,
    shortTitle: row.shortTitle,
    description: row.description,
  }));

  const terms: GlossaryTermSummary[] = termRows.map((row) => ({
    id: row.id,
    term: row.term,
    englishTerm: row.englishTerm,
    abbreviation: row.abbreviation ?? undefined,
    aka: asStringArray(row.aka),
    category: row.categoryId as GlossaryCategoryId,
    level: row.level as GlossaryDifficulty,
    oneLiner: row.oneLiner,
    hasStage: row.hasStage,
  }));

  const latestTimestamp = termRows.reduce<number>(
    (max, row) => Math.max(max, row.updatedAt.getTime()),
    overviewRow?.updatedAt.getTime() ?? 0
  );

  return {
    version: GLOSSARY_DATA_VERSION,
    source: "db",
    updatedAt:
      latestTimestamp > 0
        ? new Date(latestTimestamp).toISOString()
        : new Date().toISOString(),
    categories,
    terms,
    overview: asOverviewConfig(overviewRow?.value),
  };
}

export async function fetchGlossaryTermFromOrigin(
  id: string
): Promise<GlossaryTerm | null> {
  if (isBuildTimeDbSkipEnabled()) {
    const seed = GLOSSARY_TERMS.find((item) => item.id === id);
    return seed ? resolveMockGlossaryTerm(seed) : null;
  }

  const prisma = getPrismaClient();
  const row = await prisma.glossaryTermRecord.findUnique({
    where: { id },
  });

  if (!row) return null;

  return {
    id: row.id,
    term: row.term,
    englishTerm: row.englishTerm,
    abbreviation: row.abbreviation ?? undefined,
    aka: asStringArray(row.aka),
    category: row.categoryId as GlossaryCategoryId,
    level: row.level as GlossaryDifficulty,
    oneLiner: row.oneLiner,
    explanation: row.explanation as unknown as RuleRichContent,
    tip: row.tip ? (row.tip as unknown as RuleRichContent) : undefined,
    stage: row.stage ? (row.stage as unknown as GlossaryStageConfig) : undefined,
    widget: row.widget ? (row.widget as unknown as GlossaryWidgetConfig) : undefined,
    interactiveLab: asInteractiveLab(row.interactiveLab),
    relatedIds: asStringArray(row.relatedIds),
    practiceLink: asPracticeLink(row.practiceLink),
  };
}

export async function getGlossaryPayload(): Promise<GlossaryPayload> {
  "use cache";
  cacheLife("days");
  cacheTag(GLOSSARY_CACHE_TAG);

  return fetchGlossaryPayloadFromOrigin();
}

export async function getGlossaryTermIds(): Promise<string[]> {
  if (isBuildTimeDbSkipEnabled()) {
    // Return 1 representative seed term ID during offline CI/Docker build to satisfy
    // Next.js 16 cacheComponents non-empty generateStaticParams while minimizing build time.
    return [GLOSSARY_TERMS[0].id];
  }

  const prisma = getPrismaClient();
  const rows = await prisma.glossaryTermRecord.findMany({
    select: { id: true },
    orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
  });
  return rows.map((row) => row.id);
}

export interface GlossaryTermPageData {
  term: GlossaryTerm;
  category: GlossaryCategoryMeta | null;
  termIndex: number;
  totalTerms: number;
  prevTerm: GlossaryTermSummary | null;
  nextTerm: GlossaryTermSummary | null;
  terms: GlossaryTermSummary[];
  source: GlossaryPayload["source"];
  updatedAt: string;
}

export async function getGlossaryTermPageData(
  id: string
): Promise<GlossaryTermPageData | null> {
  "use cache";
  cacheLife("days");
  cacheTag(GLOSSARY_CACHE_TAG, getGlossaryTermTag(id));

  const [payload, term] = await Promise.all([
    getGlossaryPayload(),
    fetchGlossaryTermFromOrigin(id),
  ]);
  if (!term) return null;

  const termIndex = payload.terms.findIndex((item) => item.id === id);
  const category = payload.categories.find((cat) => cat.id === term.category) ?? null;

  return {
    term,
    category,
    termIndex: termIndex >= 0 ? termIndex : 0,
    totalTerms: payload.terms.length,
    prevTerm: termIndex > 0 ? payload.terms[termIndex - 1] : null,
    nextTerm:
      termIndex >= 0 && termIndex < payload.terms.length - 1
        ? payload.terms[termIndex + 1]
        : null,
    terms: payload.terms,
    source: payload.source,
    updatedAt: payload.updatedAt,
  };
}
