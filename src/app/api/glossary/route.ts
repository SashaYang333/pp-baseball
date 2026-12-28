import type { NextRequest } from "next/server";
import type { GlossaryCategoryId, GlossaryDifficulty } from "@/data/glossary";
import { getGlossaryPayload } from "@/lib/glossary/service";

const VALID_CATEGORIES = new Set<GlossaryCategoryId>([
  "general",
  "pitching",
  "batting",
  "defense",
  "baserunning",
  "stats",
]);

const VALID_LEVELS = new Set<GlossaryDifficulty>(["beginner", "advanced"]);

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;

  const rawCategory = params.get("category")?.trim() ?? "";
  const rawLevel = params.get("level")?.trim() ?? "";
  const queryParam = params.get("q")?.trim().toLowerCase() ?? "";

  if (rawCategory && !VALID_CATEGORIES.has(rawCategory as GlossaryCategoryId)) {
    return Response.json({ error: "Invalid category parameter" }, { status: 400 });
  }
  if (rawLevel && !VALID_LEVELS.has(rawLevel as GlossaryDifficulty)) {
    return Response.json({ error: "Invalid level parameter" }, { status: 400 });
  }

  let payload;
  try {
    payload = await getGlossaryPayload();
  } catch (err) {
    console.error("[API /api/glossary] Failed to load glossary payload:", err);
    return Response.json({ error: "Failed to load glossary data" }, { status: 502 });
  }

  const category = rawCategory ? (rawCategory as GlossaryCategoryId) : null;
  const level = rawLevel ? (rawLevel as GlossaryDifficulty) : null;

  const filteredTerms =
    category || level || queryParam
      ? payload.terms.filter((term) => {
          if (category && term.category !== category) return false;
          if (level && term.level !== level) return false;
          if (!queryParam) return true;
          const haystack = [
            term.term,
            term.englishTerm,
            term.abbreviation ?? "",
            term.oneLiner,
            ...(term.aka ?? []),
          ]
            .join(" ")
            .toLowerCase();
          return haystack.includes(queryParam);
        })
      : payload.terms;

  return Response.json(
    {
      ...payload,
      terms: filteredTerms,
    },
    {
      headers: {
        "Cache-Control": "public, max-age=60, s-maxage=300, stale-while-revalidate=3600",
      },
    }
  );
}
