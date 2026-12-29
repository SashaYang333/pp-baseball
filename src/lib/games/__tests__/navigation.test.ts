import { describe, expect, it } from "vitest";
import { resolveGameBackHref, resolveLobbyBackHref } from "../navigation";

describe("resolveGameBackHref", () => {
  it("accepts safe internal relative paths", () => {
    expect(resolveGameBackHref("/rules")).toBe("/rules");
    expect(resolveGameBackHref("/games?mode=1")).toBe("/games?mode=1");
    expect(resolveGameBackHref("/glossary/strike-zone#top")).toBe(
      "/glossary/strike-zone#top",
    );
    expect(resolveGameBackHref("  /rules?slide=2  ")).toBe("/rules?slide=2");
  });

  it("rejects protocol-relative, backslash, external URLs, and empty values", () => {
    const unsafeInputs: Array<string | null | undefined> = [
      "//evil.com",
      "//evil.com/path",
      "/\\evil.com",
      "/\\evil.com/login",
      "https://evil.com",
      "http://evil.com/games",
      "javascript:alert(1)",
      "rules",
      "",
      "   ",
      null,
      undefined,
    ];

    for (const input of unsafeInputs) {
      expect(resolveGameBackHref(input)).toBe("/games");
    }
  });

  it("rejects ASCII control-character open-redirect bypasses (WHATWG whitespace stripping)", () => {
    const bypassInputs = [
      "/\n/evil.com",
      "/\t/evil.com",
      "/\r/evil.com",
      "/\n\\evil.com",
      "/\u0000/evil.com",
    ];

    for (const input of bypassInputs) {
      expect(resolveGameBackHref(input)).toBe("/games");
    }
  });

  it("falls back to /games with gameId and difficulty when fromParam is absent or unsafe", () => {
    expect(resolveGameBackHref(null, "umpire")).toBe("/games?game=umpire");
    expect(resolveGameBackHref(undefined, "batting", "easy")).toBe(
      "/games?game=batting&difficulty=easy",
    );
    expect(resolveGameBackHref("/\\evil.com", "pitching", "hard")).toBe(
      "/games?game=pitching&difficulty=hard",
    );
    expect(resolveGameBackHref("https://evil.com", "umpire", "hard")).toBe(
      "/games?game=umpire&difficulty=hard",
    );
  });

  it("ignores unknown gameId and falls back to /games", () => {
    expect(resolveGameBackHref(null, "unknown-game", "hard")).toBe("/games");
    expect(resolveGameBackHref("", undefined, "easy")).toBe("/games");
  });
});

describe("resolveLobbyBackHref", () => {
  it("defaults to /#home-mission when fromParam is absent, bare root, or unsafe", () => {
    expect(resolveLobbyBackHref(null)).toBe("/#home-mission");
    expect(resolveLobbyBackHref(undefined)).toBe("/#home-mission");
    expect(resolveLobbyBackHref("")).toBe("/#home-mission");
    expect(resolveLobbyBackHref("/")).toBe("/#home-mission");
    expect(resolveLobbyBackHref("//evil.com")).toBe("/#home-mission");
    expect(resolveLobbyBackHref("https://evil.com/rules")).toBe("/#home-mission");
  });

  it("rejects /games and /games/* targets to prevent lobby back loops", () => {
    expect(resolveLobbyBackHref("/games")).toBe("/#home-mission");
    expect(resolveLobbyBackHref("/games?game=umpire")).toBe("/#home-mission");
    expect(resolveLobbyBackHref("/games/umpire")).toBe("/#home-mission");
    expect(resolveLobbyBackHref("/games/batting?difficulty=hard")).toBe("/#home-mission");
  });

  it("preserves safe non-games internal paths", () => {
    expect(resolveLobbyBackHref("/rules")).toBe("/rules");
    expect(resolveLobbyBackHref("/glossary/strike-zone#top")).toBe(
      "/glossary/strike-zone#top",
    );
  });
});
