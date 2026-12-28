import { describe, expect, it } from "vitest";
import level1 from "@/data/quiz/packs/level-1.json";
import level2 from "@/data/quiz/packs/level-2.json";
import level3 from "@/data/quiz/packs/level-3.json";
import type { QuizQuestionItem } from "../types";
import { validateQuizQuestion } from "../validator";

function cloneValidQuestion(): QuizQuestionItem {
  return structuredClone(level1[0]) as QuizQuestionItem;
}

describe("validateQuizQuestion", () => {
  it("accepts all 30 bundled questions across level-1, level-2, and level-3 packs", () => {
    const packs = [
      { name: "level-1", items: level1 },
      { name: "level-2", items: level2 },
      { name: "level-3", items: level3 },
    ];

    let total = 0;
    for (const pack of packs) {
      expect(pack.items.length).toBe(10);
      for (const question of pack.items) {
        const result = validateQuizQuestion(question);
        expect(result.valid).toBe(true);
        expect(result.errors).toEqual([]);
        total += 1;
      }
    }
    expect(total).toBe(30);
  });

  it("rejects non-object roots", () => {
    for (const root of [null, undefined, "string", 123, true]) {
      const res = validateQuizQuestion(root);
      expect(res.valid).toBe(false);
      expect(res.errors.length).toBeGreaterThan(0);
    }

    const arrayRoot = validateQuizQuestion([]);
    expect(arrayRoot.valid).toBe(false);
  });

  it("rejects bad schemaVersion, missing top-level metadata, and invalid tags/level", () => {
    const badSchema = cloneValidQuestion() as unknown as Record<string, unknown>;
    badSchema.schemaVersion = "2.0";
    expect(validateQuizQuestion(badSchema).valid).toBe(false);

    const badLevel = cloneValidQuestion() as unknown as Record<string, unknown>;
    badLevel.level = 4;
    expect(validateQuizQuestion(badLevel).valid).toBe(false);

    const badTags = cloneValidQuestion() as unknown as Record<string, unknown>;
    badTags.tags = ["unknown-tag"];
    expect(validateQuizQuestion(badTags).valid).toBe(false);

    for (const field of ["id", "title", "situationSummary"] as const) {
      const missing = cloneValidQuestion() as unknown as Record<string, unknown>;
      missing[field] = "   ";
      const res = validateQuizQuestion(missing);
      expect(res.valid).toBe(false);
      expect(res.errors.length).toBeGreaterThan(0);
    }
  });

  it("rejects invalid situation bounds and malformed bases", () => {
    const cases: Array<(q: QuizQuestionItem) => void> = [
      (q) => {
        q.situation.inning = 0;
      },
      (q) => {
        q.situation.inning = 13;
      },
      (q) => {
        (q.situation as unknown as Record<string, unknown>).half = "MID";
      },
      (q) => {
        q.situation.awayScore = -1;
      },
      (q) => {
        q.situation.homeScore = Number.NaN;
      },
      (q) => {
        q.situation.balls = 4;
      },
      (q) => {
        q.situation.balls = -1;
      },
      (q) => {
        q.situation.strikes = 3;
      },
      (q) => {
        q.situation.outs = 3;
      },
      (q) => {
        (q.situation.bases as unknown as Record<string, unknown>).first = "yes";
      },
    ];

    for (const mutate of cases) {
      const q = cloneValidQuestion();
      mutate(q);
      const res = validateQuizQuestion(q);
      expect(res.valid).toBe(false);
      expect(res.errors.length).toBeGreaterThan(0);
    }
  });

  it("rejects invalid options count, correctCount !== 1, and duplicate option IDs", () => {
    const threeOptions = cloneValidQuestion() as unknown as {
      question: { options: unknown[] };
    };
    threeOptions.question.options = threeOptions.question.options.slice(0, 3);
    expect(validateQuizQuestion(threeOptions).valid).toBe(false);

    const zeroCorrect = cloneValidQuestion();
    zeroCorrect.question.options.forEach((o) => {
      o.isCorrect = false;
    });
    expect(validateQuizQuestion(zeroCorrect).valid).toBe(false);

    const twoCorrect = cloneValidQuestion();
    twoCorrect.question.options[0].isCorrect = true;
    twoCorrect.question.options[1].isCorrect = true;
    expect(validateQuizQuestion(twoCorrect).valid).toBe(false);

    const duplicateId = cloneValidQuestion();
    duplicateId.question.options[1].id = duplicateId.question.options[0].id;
    expect(validateQuizQuestion(duplicateId).valid).toBe(false);
  });

  it("rejects missing explanation fields and mismatched stepId references", () => {
    for (const key of ["keyTakeaway", "pitfall", "summary"] as const) {
      const q = cloneValidQuestion();
      q.explanation[key] = "";
      expect(validateQuizQuestion(q).valid).toBe(false);
    }

    const emptySteps = cloneValidQuestion();
    emptySteps.explanation.steps = [];
    expect(validateQuizQuestion(emptySteps).valid).toBe(false);

    const mismatchedStep = cloneValidQuestion();
    mismatchedStep.explanation.steps[0].stepId = "non-existent-step-id";
    const res = validateQuizQuestion(mismatchedStep);
    expect(res.valid).toBe(false);
    expect(res.errors.some((e) => e.includes("stepId"))).toBe(true);
  });

  it("rejects unknown anchors, invalid freezeAtSec > durationSec, and bad actorMoves timings", () => {
    const badAnchor = cloneValidQuestion() as unknown as {
      scene: { actors: Array<{ at: unknown }> };
    };
    badAnchor.scene.actors[0].at = { anchor: "NON_EXISTENT_ANCHOR" };
    const anchorRes = validateQuizQuestion(badAnchor);
    expect(anchorRes.valid).toBe(false);
    expect(anchorRes.errors.some((e) => e.includes("未知锚点"))).toBe(true);

    const badFreeze = cloneValidQuestion();
    badFreeze.scene.promptPhase.durationSec = 1.5;
    badFreeze.scene.promptPhase.freezeAtSec = 2.0;
    const freezeRes = validateQuizQuestion(badFreeze);
    expect(freezeRes.valid).toBe(false);
    expect(freezeRes.errors.some((e) => e.includes("freezeAtSec"))).toBe(true);

    const badMoveTiming = cloneValidQuestion();
    badMoveTiming.scene.resolutionPhase.steps[0].actorMoves = [
      {
        actorId: "off-bat",
        from: "BATTER_R",
        to: "1B",
        startSec: -0.1,
        durationSec: 0,
      },
    ];
    const moveRes = validateQuizQuestion(badMoveTiming);
    expect(moveRes.valid).toBe(false);
    expect(
      moveRes.errors.some((e) => e.includes("startSec")) &&
        moveRes.errors.some((e) => e.includes("durationSec")),
    ).toBe(true);
  });

  it("rejects non-finite (NaN / Infinity) phase and step durations", () => {
    const cases: Array<(q: QuizQuestionItem) => void> = [
      (q) => {
        q.scene.promptPhase.durationSec = Number.NaN;
      },
      (q) => {
        q.scene.promptPhase.durationSec = Number.POSITIVE_INFINITY;
      },
      (q) => {
        q.scene.promptPhase.freezeAtSec = Number.NaN;
      },
      (q) => {
        q.scene.resolutionPhase.steps[0].durationSec = Number.NaN;
      },
      (q) => {
        q.scene.resolutionPhase.steps[0].durationSec = Number.POSITIVE_INFINITY;
      },
    ];

    for (const mutate of cases) {
      const q = cloneValidQuestion();
      mutate(q);
      const res = validateQuizQuestion(q);
      expect(res.valid).toBe(false);
      expect(res.errors.length).toBeGreaterThan(0);
    }
  });
});
