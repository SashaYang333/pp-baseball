import { getPrismaClient } from "@/lib/db/prisma";
import {
  QUIZ_LEVEL_META,
  type QuizCatalogResponse,
  type QuizLevel,
  type QuizQuestionItem,
  type QuizQuestionsResponse,
  type QuizTag,
} from "./types";
import { validateQuizQuestion } from "./validator";

const VALID_TAGS = new Set<QuizTag>(["rules", "defense", "baserunning", "strategy"]);

function normalizeTags(raw: unknown): QuizTag[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter(
    (tag): tag is QuizTag => typeof tag === "string" && VALID_TAGS.has(tag as QuizTag)
  );
}

export async function getQuizCatalogFromDb(): Promise<QuizCatalogResponse> {
  const prisma = getPrismaClient();
  const rows = await prisma.quizQuestionRecord.findMany({
    select: {
      id: true,
      level: true,
      title: true,
      situationSummary: true,
      tags: true,
    },
    orderBy: [{ level: "asc" }, { sortOrder: "asc" }, { id: "asc" }],
  });

  const grouped: Record<
    QuizLevel,
    Array<{ id: string; title: string; tags: QuizTag[]; situationSummary: string }>
  > = {
    1: [],
    2: [],
    3: [],
  };

  for (const row of rows) {
    const level = (row.level === 2 ? 2 : row.level === 3 ? 3 : 1) as QuizLevel;
    grouped[level].push({
      id: row.id,
      title: row.title,
      tags: normalizeTags(row.tags),
      situationSummary: row.situationSummary,
    });
  }

  const levels = ([1, 2, 3] as QuizLevel[]).map((level) => {
    const meta = QUIZ_LEVEL_META[level];
    const items = grouped[level];
    return {
      level,
      slug: meta.slug,
      name: meta.name,
      subtitle: meta.subtitle,
      audience: meta.audience,
      count: items.length,
      highlights: meta.highlights,
      items,
    };
  });

  return {
    schemaVersion: "1.0",
    ruleStandard: "OBR",
    ruleStandardLabel: "通用棒球规则",
    ruleNotice: "以国际官方棒球规则（OBR / MLB 现行主流标准）为准，不含垒球特殊规则。",
    totalCount: levels.reduce((sum, l) => sum + l.count, 0),
    levels,
  };
}

export async function getQuizQuestionsFromDb(
  level: QuizLevel
): Promise<QuizQuestionsResponse> {
  const prisma = getPrismaClient();
  const rows = await prisma.quizQuestionRecord.findMany({
    where: { level },
    select: { payload: true },
    orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
  });

  const questions: QuizQuestionItem[] = [];
  let invalidCount = 0;

  for (const row of rows) {
    const result = validateQuizQuestion(row.payload);
    if (result.valid) {
      questions.push(result.data);
    } else {
      invalidCount += 1;
    }
  }

  return {
    schemaVersion: "1.0",
    ruleStandard: "OBR",
    level,
    questions,
    invalidCount: invalidCount > 0 ? invalidCount : undefined,
  };
}
