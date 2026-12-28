import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { QuizLobby } from "@/components/quiz/QuizLobby";
import { getQuizCatalog } from "@/data/quiz/packs";
import { isQuizRouteEnabled } from "@/lib/quiz/featureFlag";

export const metadata: Metadata = {
  title: "实战场景题",
  description:
    "3D 棒球实战场景题：小白入门、初窥门径、大佬挑战三档进阶题库，前戏定格作答与分步 3D 复盘。",
  robots: { index: false, follow: false },
};

export default function QuizLobbyPage() {
  if (!isQuizRouteEnabled()) {
    notFound();
  }
  const initialCatalog = getQuizCatalog();
  return <QuizLobby initialCatalog={initialCatalog} />;
}
