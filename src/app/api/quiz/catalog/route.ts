import { connection } from "next/server";
import { isQuizRouteEnabled } from "@/lib/quiz/featureFlag";
import { getQuizCatalogFromDb } from "@/lib/quiz/service";

export async function GET() {
  if (!isQuizRouteEnabled()) {
    return new Response(null, { status: 404 });
  }
  await connection();

  try {
    const catalog = await getQuizCatalogFromDb();
    return Response.json(catalog, {
      headers: {
        "Cache-Control": "public, max-age=60, stale-while-revalidate=300",
      },
    });
  } catch (error) {
    console.error("[GET /api/quiz/catalog] Database query failed:", error);
    return Response.json(
      { error: "Failed to load quiz catalog from database" },
      { status: 500 }
    );
  }
}
