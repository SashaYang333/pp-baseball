import level1Raw from "./level-1.json";
import level2Raw from "./level-2.json";
import level3Raw from "./level-3.json";
import {
  QUIZ_LEVEL_META,
  type QuizCatalogResponse,
  type QuizLevel,
  type QuizQuestionItem,
  type QuizQuestionsResponse,
} from "@/lib/quiz/types";
import { validateQuizQuestion } from "@/lib/quiz/validator";

function parsePack(rawList: unknown[]): { valid: QuizQuestionItem[]; invalidCount: number } {
  const valid: QuizQuestionItem[] = [];
  let invalidCount = 0;
  for (const item of rawList) {
    const res = validateQuizQuestion(item);
    if (res.valid) {
      valid.push(res.data);
    } else {
      invalidCount += 1;
      console.error("[QuizPack] Validation failed:", res.errors);
    }
  }
  return { valid, invalidCount };
}

const LEVEL_1_PACK = parsePack(level1Raw as unknown[]);
const LEVEL_2_PACK = parsePack(level2Raw as unknown[]);
const LEVEL_3_PACK = parsePack(level3Raw as unknown[]);

export const QUIZ_PACKS: Record<QuizLevel, QuizQuestionItem[]> = {
  1: LEVEL_1_PACK.valid,
  2: LEVEL_2_PACK.valid,
  3: LEVEL_3_PACK.valid,
};

const QUIZ_PACK_INVALID_COUNTS: Record<QuizLevel, number> = {
  1: LEVEL_1_PACK.invalidCount,
  2: LEVEL_2_PACK.invalidCount,
  3: LEVEL_3_PACK.invalidCount,
};

export function getQuizCatalog(): QuizCatalogResponse {
  const levels = ([1, 2, 3] as QuizLevel[]).map((level) => {
    const meta = QUIZ_LEVEL_META[level];
    const items = QUIZ_PACKS[level];
    return {
      level,
      slug: meta.slug,
      name: meta.name,
      subtitle: meta.subtitle,
      audience: meta.audience,
      count: items.length,
      highlights: meta.highlights,
      items: items.map((q) => ({
        id: q.id,
        title: q.title,
        tags: q.tags,
        situationSummary: q.situationSummary,
      })),
    };
  });

  const totalCount = levels.reduce((sum, l) => sum + l.count, 0);

  return {
    schemaVersion: "1.0",
    ruleStandard: "OBR",
    ruleStandardLabel: "通用棒球规则",
    ruleNotice: "以国际官方棒球规则（OBR / MLB 现行主流标准）为准，不含垒球特殊规则。",
    totalCount,
    levels,
  };
}

export function getQuizQuestionsResponse(level: QuizLevel): QuizQuestionsResponse {
  const invalidCount = QUIZ_PACK_INVALID_COUNTS[level] ?? 0;
  return {
    schemaVersion: "1.0",
    ruleStandard: "OBR",
    level,
    questions: QUIZ_PACKS[level] ?? QUIZ_PACKS[1],
    ...(invalidCount > 0 ? { invalidCount } : {}),
  };
}
