import { getGlossaryTermPageData } from "@/lib/glossary/service";

const TERM_ID_REGEX = /^[a-z0-9-]{1,100}$/i;

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  if (!TERM_ID_REGEX.test(id)) {
    return Response.json({ error: "Invalid term id", id }, { status: 400 });
  }

  let data;
  try {
    data = await getGlossaryTermPageData(id);
  } catch (err) {
    console.error(`[API /api/glossary/${id}] Failed to load glossary term:`, err);
    return Response.json({ error: "Failed to load glossary term" }, { status: 502 });
  }

  if (!data) {
    return Response.json({ error: "Term not found", id }, { status: 404 });
  }

  return Response.json(
    {
      term: data.term,
      category: data.category,
      index: data.termIndex,
      total: data.totalTerms,
      prev: data.prevTerm ? { id: data.prevTerm.id, term: data.prevTerm.term } : null,
      next: data.nextTerm ? { id: data.nextTerm.id, term: data.nextTerm.term } : null,
      source: data.source,
      updatedAt: data.updatedAt,
    },
    {
      headers: {
        "Cache-Control": "public, max-age=60, s-maxage=300, stale-while-revalidate=3600",
      },
    }
  );
}
