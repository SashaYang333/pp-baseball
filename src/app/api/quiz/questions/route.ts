import { connection, type NextRequest } from "next/server";
import { isQuizRouteEnabled } from "@/lib/quiz/featureFlag";
import { getQuizQuestionsFromDb } from "@/lib/quiz/service";
import type { QuizLevel } from "@/lib/quiz/types";

function parseLevelParam(raw: string | null): QuizLevel {
  if (raw === "2") return 2;
  if (raw === "3") return 3;
  return 1;
}

export async function GET(request: NextRequest) {
  if (!isQuizRouteEnabled()) {
    return new Response(null, { status: 404 });
  }
  await connection();

  const level = parseLevelParam(request.nextUrl.searchParams.get("level"));

  try {
    const payload = await getQuizQuestionsFromDb(level);
    return Response.json(payload, {
      headers: {
        "Cache-Control": "public, max-age=60, stale-while-revalidate=300",
      },
    });
  } catch (error) {
    console.error("[GET /api/quiz/questions] Database query failed:", error);
    return Response.json(
      { error: "Failed to load quiz questions from database" },
      { status: 500 }
    );
  }
}
