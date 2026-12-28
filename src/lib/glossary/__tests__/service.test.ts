import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GLOSSARY_TERMS } from "@/data/glossary";

const mockFindManyCategories = vi.fn();
const mockFindManyTerms = vi.fn();
const mockFindUniqueTerm = vi.fn();
const mockFindUniqueConfig = vi.fn();

const mockGetPrismaClient = vi.fn(() => ({
  glossaryCategory: { findMany: mockFindManyCategories },
  glossaryTermRecord: {
    findMany: mockFindManyTerms,
    findUnique: mockFindUniqueTerm,
  },
  glossaryConfigRecord: { findUnique: mockFindUniqueConfig },
}));

vi.mock("@/lib/db/prisma", () => ({
  getPrismaClient: () => mockGetPrismaClient(),
}));

import {
  fetchGlossaryPayloadFromOrigin,
  fetchGlossaryTermFromOrigin,
  getGlossaryTermIds,
} from "../service";

describe("glossary service build-time fallback vs runtime strict DB", () => {
  const originalSkip = process.env.SKIP_DB_PREBUILD;
  const originalDbUrl = process.env.DATABASE_URL;

  beforeEach(() => {
    vi.clearAllMocks();
    delete process.env.SKIP_DB_PREBUILD;
    delete process.env.DATABASE_URL;
  });

  afterEach(() => {
    if (originalSkip === undefined) {
      delete process.env.SKIP_DB_PREBUILD;
    } else {
      process.env.SKIP_DB_PREBUILD = originalSkip;
    }
    if (originalDbUrl === undefined) {
      delete process.env.DATABASE_URL;
    } else {
      process.env.DATABASE_URL = originalDbUrl;
    }
  });

  it("uses local seed fallback ONLY when SKIP_DB_PREBUILD=true and returns 1 representative ID", async () => {
    process.env.SKIP_DB_PREBUILD = "true";

    const payload = await fetchGlossaryPayloadFromOrigin();
    expect(payload.source).toBe("mock");
    expect(payload.terms.length).toBe(GLOSSARY_TERMS.length);

    const ids = await getGlossaryTermIds();
    expect(ids).toEqual([GLOSSARY_TERMS[0].id]);

    const term = await fetchGlossaryTermFromOrigin(GLOSSARY_TERMS[0].id);
    expect(term?.id).toBe(GLOSSARY_TERMS[0].id);
    expect(mockGetPrismaClient).not.toHaveBeenCalled();
  });

  it("never silently falls back to mock at runtime when DB fails or DATABASE_URL is missing", async () => {
    mockGetPrismaClient.mockImplementationOnce(() => {
      throw new Error("DATABASE_URL is required at runtime");
    });
    await expect(fetchGlossaryPayloadFromOrigin()).rejects.toThrow(
      "DATABASE_URL is required at runtime"
    );

    mockGetPrismaClient.mockImplementationOnce(() => {
      throw new Error("DATABASE_URL is required at runtime");
    });
    await expect(getGlossaryTermIds()).rejects.toThrow(
      "DATABASE_URL is required at runtime"
    );

    mockFindUniqueTerm.mockRejectedValueOnce(new Error("Connection refused"));
    await expect(fetchGlossaryTermFromOrigin("strike-zone")).rejects.toThrow(
      "Connection refused"
    );
  });

  it("reads real DB records and marks payload source as db at runtime", async () => {
    mockFindManyCategories.mockResolvedValueOnce([
      {
        id: "general",
        order: 1,
        title: "赛制与场地",
        shortTitle: "赛制场地",
        description: "desc",
      },
    ]);
    mockFindManyTerms.mockResolvedValueOnce([
      {
        id: "custom-db-term",
        term: "数据库新增词条",
        englishTerm: "Custom DB Term",
        abbreviation: "DB",
        aka: ["动态词条"],
        categoryId: "general",
        level: "beginner",
        oneLiner: "来自 PostgreSQL 的实时词条",
        hasStage: false,
        updatedAt: new Date("2026-12-27T00:00:00.000Z"),
      },
    ]);
    mockFindUniqueConfig.mockResolvedValueOnce(null);

    const payload = await fetchGlossaryPayloadFromOrigin();
    expect(payload.source).toBe("db");
    expect(payload.terms).toHaveLength(1);
    expect(payload.terms[0].id).toBe("custom-db-term");
    expect(payload.terms[0].term).toBe("数据库新增词条");

    mockFindManyTerms.mockResolvedValueOnce([{ id: "custom-db-term" }]);
    const ids = await getGlossaryTermIds();
    expect(ids).toEqual(["custom-db-term"]);
  });
});
