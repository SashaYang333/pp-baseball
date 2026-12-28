import * as THREE from "three";
import { describe, expect, it } from "vitest";
import {
  ALL_PITCH_TYPE_IDS,
  PITCH_PHYSICS_CONFIG,
  STRIKE_ZONE_CONFIG,
} from "@/config/games";
import {
  buildPitchTrajectory,
  isPointInStrikeZone,
  randomPitchTarget,
  samplePitchPosition,
} from "../pitchPhysics";

describe("isPointInStrikeZone", () => {
  const { centerX, centerY, halfWidth, halfHeight, ballRadius } =
    STRIKE_ZONE_CONFIG;

  it("returns true for center and exact zone corners", () => {
    expect(isPointInStrikeZone(centerX, centerY)).toBe(true);
    expect(isPointInStrikeZone(centerX + halfWidth, centerY + halfHeight)).toBe(
      true,
    );
    expect(isPointInStrikeZone(centerX - halfWidth, centerY - halfHeight)).toBe(
      true,
    );
  });

  it("includes ball-radius edge intersection and rejects just outside", () => {
    const eps = 1e-4;

    expect(
      isPointInStrikeZone(centerX + halfWidth + ballRadius - eps, centerY),
    ).toBe(true);
    expect(
      isPointInStrikeZone(centerX + halfWidth + ballRadius + eps, centerY),
    ).toBe(false);

    expect(
      isPointInStrikeZone(centerX, centerY + halfHeight + ballRadius - eps),
    ).toBe(true);
    expect(
      isPointInStrikeZone(centerX, centerY + halfHeight + ballRadius + eps),
    ).toBe(false);

    // Diagonal corner test: inside circle of radius ballRadius vs outside
    expect(
      isPointInStrikeZone(
        centerX + halfWidth + ballRadius * 0.7,
        centerY + halfHeight + ballRadius * 0.7,
      ),
    ).toBe(true);
    expect(
      isPointInStrikeZone(
        centerX + halfWidth + ballRadius * 0.75,
        centerY + halfHeight + ballRadius * 0.75,
      ),
    ).toBe(false);
  });

  it("returns false for clearly outside points", () => {
    expect(isPointInStrikeZone(centerX + 0.6, centerY)).toBe(false);
    expect(isPointInStrikeZone(centerX, centerY - 0.5)).toBe(false);
  });
});

describe("buildPitchTrajectory", () => {
  it("builds valid trajectories for all 11 pitch types with default multipliers", () => {
    expect(ALL_PITCH_TYPE_IDS).toHaveLength(11);

    for (const pitchType of ALL_PITCH_TYPE_IDS) {
      const spec = PITCH_PHYSICS_CONFIG[pitchType];
      const traj = buildPitchTrajectory({
        pitchType,
        targetX: 0.1,
        targetY: 0.54,
      });

      expect(traj.pitchType).toBe(pitchType);
      expect(traj.startPos).toEqual([...STRIKE_ZONE_CONFIG.pitchReleasePos]);
      expect(traj.targetX).toBe(0.1);
      expect(traj.targetY).toBe(0.54);
      expect(traj.targetZ).toBe(STRIKE_ZONE_CONFIG.plateZ);
      expect(traj.breakX).toBeCloseTo(spec.breakX, 8);
      expect(traj.breakY).toBeCloseTo(spec.breakY, 8);
      expect(traj.breakStartU).toBe(spec.breakStartU);
      expect(traj.flightDuration).toBeCloseTo(spec.flightDuration, 8);
      expect(traj.speedKmh).toBe(spec.speedKmh);
      expect(traj.isStrike).toBe(true);
    }
  });

  it("scales speedMultiplier and breakMultiplier accurately", () => {
    const spec = PITCH_PHYSICS_CONFIG.slider;
    const traj = buildPitchTrajectory({
      pitchType: "slider",
      targetX: 0.55,
      targetY: 0.54,
      speedMultiplier: 1.1,
      breakMultiplier: 1.25,
    });

    expect(traj.breakX).toBeCloseTo(spec.breakX * 1.25, 8);
    expect(traj.breakY).toBeCloseTo(spec.breakY * 1.25, 8);
    expect(traj.flightDuration).toBeCloseTo(spec.flightDuration / 1.1, 8);
    expect(traj.speedKmh).toBe(Math.round(spec.speedKmh * 1.1));
    expect(traj.isStrike).toBe(false);
  });
});

describe("samplePitchPosition", () => {
  it("hits (targetX, targetY, plateZ) at u = 1 for all 10 non-knuckle pitch types", () => {
    const targetX = -0.12;
    const targetY = 0.62;

    for (const pitchType of ALL_PITCH_TYPE_IDS) {
      if (pitchType === "knuckle") continue;
      const traj = buildPitchTrajectory({ pitchType, targetX, targetY });
      const pos = samplePitchPosition(traj, 1);

      expect(pos.x).toBeCloseTo(targetX, 6);
      expect(pos.y).toBeCloseTo(targetY, 6);
      expect(pos.z).toBeCloseTo(STRIKE_ZONE_CONFIG.plateZ, 6);
    }
  });

  it("converges knuckleball back onto target at u = 1 and stays finite across [0, 1.28]", () => {
    const targetX = 0.08;
    const targetY = 0.5;
    const traj = buildPitchTrajectory({
      pitchType: "knuckle",
      targetX,
      targetY,
    });

    const atStart = samplePitchPosition(traj, 0);
    expect(atStart.x).toBeCloseTo(traj.startPos[0], 6);
    expect(atStart.y).toBeCloseTo(traj.startPos[1], 6);
    expect(atStart.z).toBeCloseTo(traj.startPos[2], 6);

    const atPlate = samplePitchPosition(traj, 1);
    expect(atPlate.x).toBeCloseTo(targetX, 5);
    expect(atPlate.y).toBeCloseTo(targetY, 5);
    expect(atPlate.z).toBeCloseTo(STRIKE_ZONE_CONFIG.plateZ, 6);

    const out = new THREE.Vector3();
    for (const u of [0, 0.25, 0.5, 0.75, 1, 1.15, 1.28]) {
      const p = samplePitchPosition(traj, u, out);
      expect(p).toBe(out);
      expect(Number.isFinite(p.x)).toBe(true);
      expect(Number.isFinite(p.y)).toBe(true);
      expect(Number.isFinite(p.z)).toBe(true);
    }

    // Values beyond 1.28 clamp to 1.28
    const atMax = samplePitchPosition(traj, 1.28);
    const beyondMax = samplePitchPosition(traj, 1.6);
    expect(beyondMax.x).toBeCloseTo(atMax.x, 8);
    expect(beyondMax.y).toBeCloseTo(atMax.y, 8);
    expect(beyondMax.z).toBeCloseTo(atMax.z, 8);
  });
});

describe("randomPitchTarget", () => {
  it("generates strike targets inside zone and ball targets outside zone away from batter", () => {
    for (let i = 0; i < 15; i++) {
      const strike = randomPitchTarget(true, "sinker");
      expect(isPointInStrikeZone(strike.x, strike.y)).toBe(true);
      expect(strike.x).toBeGreaterThanOrEqual(-0.37);

      const ball = randomPitchTarget(false, "slider");
      expect(isPointInStrikeZone(ball.x, ball.y)).toBe(false);
      expect(ball.x).toBeGreaterThanOrEqual(-0.37);
    }
  });
});
