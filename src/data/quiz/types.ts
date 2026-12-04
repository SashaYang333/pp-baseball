export type QuizDifficulty = "beginner" | "advanced";

export type BaseStage = "first" | "second" | "third" | "home";

export interface QuizQuestion {
  id: string;
  difficulty: QuizDifficulty;
  stage: BaseStage;
  chapterRef: string;
  question: string;
  options: [string, string, string, string];
  answerIndex: 0 | 1 | 2 | 3;
  explanation: string;
}
