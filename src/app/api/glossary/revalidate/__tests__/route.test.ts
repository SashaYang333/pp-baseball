import { revalidateTag } from "next/cache";
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "../route";

vi.mock("next/cache", () => ({
  revalidateTag: vi.fn(),
}));

const TEST_SECRET = "super-secret-token-for-tests";

function createRevalidateRequest(options: {
  url?: string;
  headers?: Record<string, string>;
  rawBody?: string;
  jsonBody?: unknown;
}): NextRequest {
  const url = options.url ?? "http://localhost:3000/api/glossary/revalidate";
  const headers = new Headers(options.headers);
  let body: string | undefined = options.rawBody;

  if (options.jsonBody !== undefined) {
    body = JSON.stringify(options.jsonBody);
    if (!headers.has("content-type")) {
      headers.set("content-type", "application/json");
    }
  }

  return new NextRequest(url, {
    method: "POST",
    headers,
    body,
  });
}

describe("POST /api/glossary/revalidate", () => {
  const originalSecret = process.env.GLOSSARY_REVALIDATE_SECRET;
  const originalNodeEnv = process.env.NODE_ENV;

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.GLOSSARY_REVALIDATE_SECRET = TEST_SECRET;
  });

  afterEach(() => {
    if (originalSecret === undefined) {
      delete process.env.GLOSSARY_REVALIDATE_SECRET;
    } else {
      process.env.GLOSSARY_REVALIDATE_SECRET = originalSecret;
    }
    (process.env as Record<string, string | undefined>).NODE_ENV =
      originalNodeEnv;
  });

  it("rejects query-string ?secret= with 400 and does not revalidate", async () => {
    const req = createRevalidateRequest({
      url: `http://localhost:3000/api/glossary/revalidate?secret=${TEST_SECRET}`,
      headers: { "x-revalidate-secret": TEST_SECRET },
    });

    const res = await POST(req);
    expect(res.status).toBe(400);
    expect(revalidateTag).not.toHaveBeenCalled();
  });

  it("rejects secret inside JSON body with 400 and does not revalidate", async () => {
    const req = createRevalidateRequest({
      headers: { "x-revalidate-secret": TEST_SECRET },
      jsonBody: { secret: TEST_SECRET },
    });

    const res = await POST(req);
    expect(res.status).toBe(400);
    expect(revalidateTag).not.toHaveBeenCalled();
  });

  it("returns 401 when secret header is missing or wrong", async () => {
    const missing = await POST(createRevalidateRequest({}));
    expect(missing.status).toBe(401);

    const wrongHeader = await POST(
      createRevalidateRequest({
        headers: { "x-revalidate-secret": "wrong-secret" },
      }),
    );
    expect(wrongHeader.status).toBe(401);

    const wrongBearer = await POST(
      createRevalidateRequest({
        headers: { authorization: "Bearer wrong-secret" },
      }),
    );
    expect(wrongBearer.status).toBe(401);
    expect(revalidateTag).not.toHaveBeenCalled();
  });

  it("returns 200 and revalidates global tag for valid x-revalidate-secret or Bearer header", async () => {
    const resHeader = await POST(
      createRevalidateRequest({
        headers: { "x-revalidate-secret": TEST_SECRET },
      }),
    );
    expect(resHeader.status).toBe(200);
    const dataHeader = (await resHeader.json()) as {
      revalidated: boolean;
      tags: string[];
      mode: string;
    };
    expect(dataHeader.revalidated).toBe(true);
    expect(dataHeader.tags).toEqual(["glossary"]);
    expect(dataHeader.mode).toBe("swr");
    expect(revalidateTag).toHaveBeenCalledWith("glossary", "max");

    vi.clearAllMocks();

    const resBearer = await POST(
      createRevalidateRequest({
        headers: { authorization: `Bearer ${TEST_SECRET}` },
        jsonBody: { immediate: true },
      }),
    );
    expect(resBearer.status).toBe(200);
    const dataBearer = (await resBearer.json()) as {
      revalidated: boolean;
      mode: string;
    };
    expect(dataBearer.revalidated).toBe(true);
    expect(dataBearer.mode).toBe("immediate");
    expect(revalidateTag).toHaveBeenCalledWith("glossary", { expire: 0 });
  });

  it("returns 400 for non-object or malformed JSON bodies", async () => {
    for (const rawBody of ["null", "123", "[]", '"hello"', "true", "{bad-json"]) {
      const req = createRevalidateRequest({
        headers: { "x-revalidate-secret": TEST_SECRET },
        rawBody,
      });
      const res = await POST(req);
      expect(res.status).toBe(400);
      expect(revalidateTag).not.toHaveBeenCalled();
    }
  });

  it("returns 400 for malformed, overlong, or non-string termId values", async () => {
    const invalidTermIds: unknown[] = [
      123,
      null,
      {},
      ["strike-zone"],
      "",
      "   ",
      "../secret",
      "strike zone",
      "a".repeat(101),
    ];

    for (const termId of invalidTermIds) {
      const req = createRevalidateRequest({
        headers: { "x-revalidate-secret": TEST_SECRET },
        jsonBody: { termId },
      });
      const res = await POST(req);
      expect(res.status).toBe(400);
      expect(revalidateTag).not.toHaveBeenCalled();
    }
  });

  it("returns 200 and calls revalidateTag for global and term tags on valid termId", async () => {
    const req = createRevalidateRequest({
      headers: { "x-revalidate-secret": TEST_SECRET },
      jsonBody: { termId: "strike-zone" },
    });

    const res = await POST(req);
    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      revalidated: boolean;
      tags: string[];
    };
    expect(body.revalidated).toBe(true);
    expect(body.tags).toEqual(["glossary", "glossary:strike-zone"]);
    expect(revalidateTag).toHaveBeenCalledTimes(2);
    expect(revalidateTag).toHaveBeenCalledWith("glossary", "max");
    expect(revalidateTag).toHaveBeenCalledWith("glossary:strike-zone", "max");
  });
});
