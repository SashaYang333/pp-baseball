import { ADVANCED_QUESTIONS } from "./advanced";
import { BEGINNER_QUESTIONS } from "./beginner";

export * from "./types";
export { BEGINNER_QUESTIONS, ADVANCED_QUESTIONS };

export const ALL_QUIZ_QUESTIONS = [
  ...BEGINNER_QUESTIONS,
  ...ADVANCED_QUESTIONS,
];
