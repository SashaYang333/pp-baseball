import type {
  QuizCatalogResponse,
  QuizLevel,
  QuizQuestionItem,
  QuizQuestionsResponse,
} from "./types";
import { validateQuizQuestion } from "./validator";

const API_BASE = process.env.NEXT_PUBLIC_QUIZ_API_BASE?.replace(/\/$/, "") ?? "";

function buildUrl(path: string): string {
  return API_BASE ? `${API_BASE}${path}` : path;
}

export async function fetchQuizCatalog(): Promise<QuizCatalogResponse> {
  const res = await fetch(buildUrl("/api/quiz/catalog"), {
    headers: { Accept: "application/json" },
  });
  if (!res.ok) {
    throw new Error(`加载题库目录失败 (${res.status})`);
  }
  return (await res.json()) as QuizCatalogResponse;
}

export async function fetchQuizQuestionsByLevel(level: QuizLevel): Promise<{
  level: QuizLevel;
  questions: QuizQuestionItem[];
  invalidCount: number;
}> {
  const res = await fetch(buildUrl(`/api/quiz/questions?level=${level}`), {
    headers: { Accept: "application/json" },
  });
  if (!res.ok) {
    throw new Error(`加载难度 ${level} 题库失败 (${res.status})`);
  }
  const payload = (await res.json()) as QuizQuestionsResponse;
  const rawList = Array.isArray(payload.questions) ? payload.questions : [];
  const validQuestions: QuizQuestionItem[] = [];
  let invalidCount = 0;

  for (const raw of rawList) {
    const result = validateQuizQuestion(raw);
    if (result.valid) {
      validQuestions.push(result.data);
    } else {
      invalidCount += 1;
      if (process.env.NODE_ENV !== "production") {
        console.warn("[QuizRepository] Skipped invalid question:", result.errors);
      }
    }
  }

  return {
    level: payload.level ?? level,
    questions: validQuestions,
    invalidCount,
  };
}
