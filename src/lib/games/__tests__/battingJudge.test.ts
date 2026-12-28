import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BATTING_GAME_CONFIG, STRIKE_ZONE_CONFIG } from "@/config/games";
import { evaluateSwing } from "../battingJudge";

describe("evaluateSwing", () => {
  const ballX = STRIKE_ZONE_CONFIG.centerX;
  const ballY = STRIKE_ZONE_CONFIG.centerY;

  beforeEach(() => {
    vi.spyOn(Math, "random").mockReturnValue(0.5);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("returns whiff with qualityScore 0 when swing timing exceeds maxSwingWindowSec", () => {
    const over = BATTING_GAME_CONFIG.maxSwingWindowSec + 0.02;

    const early = evaluateSwing({
      batX: ballX,
      batY: ballY,
      ballX,
      ballY,
      timingErrorSec: -over,
    });
    expect(early.outcome).toBe("whiff");
    expect(early.qualityScore).toBe(0);
    expect(early.isNoDoubter).toBe(false);
    expect(early.label).toContain("过早");

    const late = evaluateSwing({
      batX: ballX,
      batY: ballY,
      ballX,
      ballY,
      timingErrorSec: over,
    });
    expect(late.outcome).toBe("whiff");
    expect(late.qualityScore).toBe(0);
    expect(late.isNoDoubter).toBe(false);
    expect(late.label).toContain("过晚");
  });

  it("returns whiff when spatial miss exceeds batContactRadius", () => {
    const missOffsetX =
      (BATTING_GAME_CONFIG.batContactRadius + 0.05) * STRIKE_ZONE_CONFIG.width;
    const res = evaluateSwing({
      batX: ballX + missOffsetX,
      batY: ballY,
      ballX,
      ballY,
      timingErrorSec: 0,
    });

    expect(res.outcome).toBe("whiff");
    expect(res.qualityScore).toBe(0.1);
    expect(res.isNoDoubter).toBe(false);
  });

  it("returns a no-doubter homerun on dead-center sweet-spot + perfect timing", () => {
    const res = evaluateSwing({
      batX: ballX,
      batY: ballY,
      ballX,
      ballY,
      timingErrorSec: 0,
    });

    expect(res.outcome).toBe("homerun");
    expect(res.isNoDoubter).toBe(true);
    expect(res.qualityScore).toBe(1);
    expect(res.flyDuration).toBeGreaterThan(2);
  });

  it("returns a directional homerun on outer sweet-spot / crisp off-center contact", () => {
    const res = evaluateSwing({
      batX: ballX + 0.2 * STRIKE_ZONE_CONFIG.width,
      batY: ballY,
      ballX,
      ballY,
      timingErrorSec: BATTING_GAME_CONFIG.perfectTimingWindowSec * 0.8,
    });

    expect(res.outcome).toBe("homerun");
    expect(res.isNoDoubter).toBe(false);
    expect(res.qualityScore).toBe(0.88);
  });

  it("returns single on good contact outside homerun window", () => {
    const res = evaluateSwing({
      batX: ballX + 0.25 * STRIKE_ZONE_CONFIG.width,
      batY: ballY,
      ballX,
      ballY,
      timingErrorSec: BATTING_GAME_CONFIG.goodTimingWindowSec * 0.9,
    });

    expect(res.outcome).toBe("single");
    expect(res.qualityScore).toBe(0.74);
    expect(res.isNoDoubter).toBe(false);
  });

  it("returns foul on weak outer-edge contact or very early/late in-window contact", () => {
    const edgeFoul = evaluateSwing({
      batX: ballX + 0.33 * STRIKE_ZONE_CONFIG.width,
      batY: ballY,
      ballX,
      ballY,
      timingErrorSec: 0.22,
    });
    expect(edgeFoul.outcome).toBe("foul");
    expect(edgeFoul.qualityScore).toBe(0.42);

    const lateFoul = evaluateSwing({
      batX: ballX,
      batY: ballY,
      ballX,
      ballY,
      timingErrorSec: BATTING_GAME_CONFIG.goodTimingWindowSec + 0.04,
    });
    expect(lateFoul.outcome).toBe("foul");
    expect(lateFoul.qualityScore).toBe(0.42);
    expect(lateFoul.label).toContain("反方向");
  });

  it("keeps qualityScore within [0, 1] and outputs finite flight geometry across inputs", () => {
    const dxSteps = [-0.45, -0.32, -0.2, -0.05, 0, 0.15, 0.3, 0.45];
    const timingSteps = [-0.4, -0.32, -0.22, -0.1, 0, 0.12, 0.25, 0.35, 0.45];

    for (const dx of dxSteps) {
      for (const timingErrorSec of timingSteps) {
        const res = evaluateSwing({
          batX: ballX + dx * STRIKE_ZONE_CONFIG.width,
          batY: ballY,
          ballX,
          ballY,
          timingErrorSec,
        });

        expect(Number.isFinite(res.qualityScore)).toBe(true);
        expect(res.qualityScore).toBeGreaterThanOrEqual(0);
        expect(res.qualityScore).toBeLessThanOrEqual(1);
        expect(res.flyDuration).toBeGreaterThan(0);
        expect(res.arcPeakY).toBeGreaterThan(0);
        expect(res.hitTarget.every((v) => Number.isFinite(v))).toBe(true);
      }
    }
  });
});
