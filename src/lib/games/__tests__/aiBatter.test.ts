import { afterEach, describe, expect, it, vi } from "vitest";
import { STRIKE_ZONE_CONFIG } from "@/config/games";
import {
  type BatterDecisionContext,
  evaluateAiBatterDecision,
  planUmpireBatterSwing,
} from "../aiBatter";
import { buildPitchTrajectory } from "../pitchPhysics";

describe("planUmpireBatterSwing", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("never produces a full whiff on obvious waste balls far outside the zone", () => {
    const wasteTraj = buildPitchTrajectory({
      pitchType: "slider",
      targetX: STRIKE_ZONE_CONFIG.centerX + STRIKE_ZONE_CONFIG.halfWidth * 1.6,
      targetY: STRIKE_ZONE_CONFIG.centerY,
    });

    for (const roll of [0, 0.05, 0.09, 0.1, 0.5, 0.99]) {
      vi.spyOn(Math, "random").mockReturnValueOnce(roll);
      const plan = planUmpireBatterSwing(wasteTraj);
      expect(plan.action).not.toBe("whiff");
      expect(["check", "take"]).toContain(plan.action);
    }
  });

  it("uses heart-of-zone probabilities for whiff, check, and take", () => {
    const heartTraj = buildPitchTrajectory({
      pitchType: "four-seam",
      targetX: STRIKE_ZONE_CONFIG.centerX,
      targetY: STRIKE_ZONE_CONFIG.centerY,
    });

    vi.spyOn(Math, "random").mockReturnValueOnce(0.1);
    expect(planUmpireBatterSwing(heartTraj).action).toBe("whiff");

    vi.spyOn(Math, "random").mockReturnValueOnce(0.5);
    expect(planUmpireBatterSwing(heartTraj).action).toBe("check");

    vi.spyOn(Math, "random").mockReturnValueOnce(0.9);
    expect(planUmpireBatterSwing(heartTraj).action).toBe("take");
  });

  it("increases chase whiff probability for tunneling breaking balls on borderline pitches", () => {
    // Borderline chase ball (1.0 < zoneR <= 1.38) with high break tunneling from strike zone
    const tunnelingSlider = buildPitchTrajectory({
      pitchType: "sweeper",
      targetX: STRIKE_ZONE_CONFIG.centerX + STRIKE_ZONE_CONFIG.halfWidth * 1.2,
      targetY: STRIKE_ZONE_CONFIG.centerY,
    });
    // Non-tunneling four-seam at the same chase spot
    const nonTunnelingFastball = buildPitchTrajectory({
      pitchType: "four-seam",
      targetX: STRIKE_ZONE_CONFIG.centerX + STRIKE_ZONE_CONFIG.halfWidth * 1.2,
      targetY: STRIKE_ZONE_CONFIG.centerY,
    });

    vi.spyOn(Math, "random").mockReturnValueOnce(0.2);
    expect(planUmpireBatterSwing(tunnelingSlider).action).toBe("whiff");

    vi.spyOn(Math, "random").mockReturnValueOnce(0.2);
    expect(planUmpireBatterSwing(nonTunnelingFastball).action).toBe("check");
  });

  it("adjusts impactU according to pitch velocity and low location", () => {
    vi.spyOn(Math, "random").mockReturnValue(0.1);

    const heat = buildPitchTrajectory({
      pitchType: "four-seam",
      targetX: 0,
      targetY: 0.54,
    });
    expect(planUmpireBatterSwing(heat).impactU).toBe(1.14);

    const offspeed = buildPitchTrajectory({
      pitchType: "curve",
      targetX: 0,
      targetY: 0.54,
    });
    expect(planUmpireBatterSwing(offspeed).impactU).toBe(0.81);

    const lowSplitter = buildPitchTrajectory({
      pitchType: "splitter",
      targetX: 0,
      targetY: 0.35,
    });
    expect(planUmpireBatterSwing(lowSplitter).impactU).toBe(0.97);

    const midSlider = buildPitchTrajectory({
      pitchType: "slider",
      targetX: 0,
      targetY: 0.54,
    });
    expect(planUmpireBatterSwing(midSlider).impactU).toBe(0.85);
  });
});

describe("evaluateAiBatterDecision", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  const baseCtx: BatterDecisionContext = {
    pitchType: "four-seam",
    actualX: STRIKE_ZONE_CONFIG.centerX,
    actualY: STRIKE_ZONE_CONFIG.centerY,
    precisionScore: 0.95,
    balls: 0,
    strikes: 0,
    previousPitchType: null,
    previousX: null,
    previousY: null,
    repeatCount: 1,
    sameSpotCount: 1,
  };

  it("detects hit-by-pitch inside batter body bounds and avoids HBP outside bounds", () => {
    const hbp = evaluateAiBatterDecision({
      ...baseCtx,
      actualX: -0.42,
      actualY: 0.6,
    });
    expect(hbp.decision).toBe("hbp");
    expect(hbp.isStrikeZone).toBe(false);
    expect(hbp.feedbackTone).toBe("bad");

    const tooHigh = evaluateAiBatterDecision({
      ...baseCtx,
      actualX: -0.5,
      actualY: 1.05,
    });
    expect(tooHigh.decision).not.toBe("hbp");

    const tooLow = evaluateAiBatterDecision({
      ...baseCtx,
      actualX: -0.5,
      actualY: 0.13,
    });
    expect(tooLow.decision).not.toBe("hbp");

    vi.spyOn(Math, "random").mockReturnValue(0.99);
    const justInsidePlateSide = evaluateAiBatterDecision({
      ...baseCtx,
      actualX: -0.41,
      actualY: 0.6,
    });
    expect(justInsidePlateSide.decision).not.toBe("hbp");
  });

  it("always takes pitches way outside the zone", () => {
    vi.spyOn(Math, "random").mockReturnValue(0.0);
    const wayOutside = evaluateAiBatterDecision({
      ...baseCtx,
      actualX: STRIKE_ZONE_CONFIG.centerX + STRIKE_ZONE_CONFIG.halfWidth * 1.5,
      actualY: STRIKE_ZONE_CONFIG.centerY,
    });

    expect(wayOutside.decision).toBe("take");
    expect(wayOutside.isStrikeZone).toBe(false);
  });

  it("punishes predictable repeated meatballs while protecting well-sequenced corners", () => {
    // Predictable repeated missed meatball -> high hit probability
    vi.spyOn(Math, "random")
      .mockReturnValueOnce(0.1) // swings
      .mockReturnValueOnce(0.15); // hitRoll < hitProb
    const meatball = evaluateAiBatterDecision({
      ...baseCtx,
      pitchType: "four-seam",
      actualX: STRIKE_ZONE_CONFIG.centerX,
      actualY: STRIKE_ZONE_CONFIG.centerY,
      precisionScore: 0.3,
      previousPitchType: "four-seam",
      previousX: STRIKE_ZONE_CONFIG.centerX,
      previousY: STRIKE_ZONE_CONFIG.centerY,
      repeatCount: 4,
      sameSpotCount: 4,
    });
    expect(meatball.decision).toBe("hit");
    expect(meatball.feedbackTone).toBe("bad");

    // Well-sequenced perfect corner slider after fastball at different location -> hitProb = 0
    vi.spyOn(Math, "random")
      .mockReturnValueOnce(0.1) // swings
      .mockReturnValueOnce(0.0) // hitRoll = 0 cannot trigger hit when hitProb === 0
      .mockReturnValueOnce(0.1); // whiff
    const mixedCorner = evaluateAiBatterDecision({
      ...baseCtx,
      pitchType: "slider",
      actualX: STRIKE_ZONE_CONFIG.centerX + STRIKE_ZONE_CONFIG.halfWidth * 0.85,
      actualY: STRIKE_ZONE_CONFIG.centerY - STRIKE_ZONE_CONFIG.halfHeight * 0.8,
      precisionScore: 0.96,
      previousPitchType: "four-seam",
      previousX: STRIKE_ZONE_CONFIG.centerX - 0.2,
      previousY: STRIKE_ZONE_CONFIG.centerY + 0.18,
      repeatCount: 1,
      sameSpotCount: 1,
    });
    expect(mixedCorner.decision).toBe("whiff");
    expect(mixedCorner.isStrikeZone).toBe(true);
    expect(mixedCorner.feedbackTone).toBe("good");
  });
});
