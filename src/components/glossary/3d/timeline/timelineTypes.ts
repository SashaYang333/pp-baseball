import * as THREE from "three";
import { smoothstep01 } from "@/components/rules/3d/actorMotionPresets";
import type { ActiveActorHandle } from "@/components/rules/3d/canvas/types";
import type {
  HitTimelineEvent,
  MoveTimelineEvent,
  PickupTimelineEvent,
  PitchTimelineEvent,
  TagTimelineEvent,
  ThrowTimelineEvent,
  UmpireCallTimelineEvent,
  Vec3,
} from "@/data/glossary/sceneSchema";
import { yawBetween } from "./resolveTimelineScene";

export interface CompiledMove {
  ev: MoveTimelineEvent;
  waypoints: Vec3[];
  face?: Vec3;
  faceEnd?: Vec3;
  leadFace?: Vec3;
}

export interface BallOwnerEvent {
  time: number;
  holderId: string | null;
  inGlove: boolean;
}

export interface CompiledPlayTimeline {
  duration: number;
  movesByActor: Map<string, CompiledMove[]>;
  pitchEvents: PitchTimelineEvent[];
  hitEvents: HitTimelineEvent[];
  pickupEvents: PickupTimelineEvent[];
  throwEvents: ThrowTimelineEvent[];
  tagEvents: TagTimelineEvent[];
  umpireEvents: UmpireCallTimelineEvent[];
  ownerTimeline: BallOwnerEvent[];
}

export function findActorById(
  actors: ActiveActorHandle[],
  id: string
): ActiveActorHandle | undefined {
  return actors.find((a) => a.id === id);
}

/** Gentle acceleration/deceleration ramp (14% ease-in/out, steady cruise in between — no mid-run speed spike). */
export function softCruise(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  const r = 0.14;
  const cruiseSlope = 1 / (1 - r);
  if (c < r) {
    return (0.5 * cruiseSlope * (c * c)) / r;
  }
  if (c > 1 - r) {
    const d = 1 - c;
    return 1 - (0.5 * cruiseSlope * (d * d)) / r;
  }
  return 0.5 * cruiseSlope * r + cruiseSlope * (c - r);
}

export function applyEasing(t: number, easing: MoveTimelineEvent["easing"]): number {
  const c = Math.max(0, Math.min(1, t));
  if (easing === "linear") return c;
  if (easing === "smoothstep") return smoothstep01(c);
  return softCruise(c);
}

export function sampleArcLengthPolyline(
  waypoints: Vec3[],
  progress: number
): { pos: Vec3; yaw: number } {
  if (waypoints.length === 1) {
    return { pos: waypoints[0], yaw: 0 };
  }
  const c = Math.max(0, Math.min(1, progress));
  const segLens: number[] = [];
  let totalLen = 0;
  for (let i = 0; i < waypoints.length - 1; i++) {
    const a = waypoints[i];
    const b = waypoints[i + 1];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    segLens.push(len);
    totalLen += len;
  }
  if (totalLen < 0.0001) {
    return { pos: waypoints[waypoints.length - 1], yaw: 0 };
  }
  let dist = c * totalLen;
  let segIdx = 0;
  while (segIdx < segLens.length - 1 && dist > segLens[segIdx]) {
    dist -= segLens[segIdx];
    segIdx++;
  }
  const segT = segLens[segIdx] > 0.0001 ? dist / segLens[segIdx] : 1;
  const a = waypoints[segIdx];
  const b = waypoints[segIdx + 1];
  return {
    pos: [
      a[0] + (b[0] - a[0]) * segT,
      a[1] + (b[1] - a[1]) * segT,
      a[2] + (b[2] - a[2]) * segT,
    ],
    yaw: yawBetween(a, b),
  };
}

export function sampleQuadraticBezier(
  from: Vec3,
  to: Vec3,
  apexAboveMaxY: number,
  t: number,
  out: THREE.Vector3
): void {
  const c = Math.max(0, Math.min(1, t));
  const inv = 1 - c;
  const midX = (from[0] + to[0]) * 0.5;
  const midY = Math.max(from[1], to[1]) + apexAboveMaxY;
  const midZ = (from[2] + to[2]) * 0.5;
  out.set(
    inv * inv * from[0] + 2 * inv * c * midX + c * c * to[0],
    inv * inv * from[1] + 2 * inv * c * midY + c * c * to[1],
    inv * inv * from[2] + 2 * inv * c * midZ + c * c * to[2]
  );
}
