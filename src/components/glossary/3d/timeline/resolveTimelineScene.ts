import * as THREE from "three";
import type { PawnPose, PawnRole } from "@/components/characters/3d";
import type { FloatingBadgeItem } from "@/components/rules/3d/canvas/types";
import type { PawnActorPreset } from "@/components/rules/3d/slideChoreography";
import { FIELD_COORDS } from "@/components/stadium/3d/StadiumField";
import type {
  CameraPresetName,
  DefensePositionKey,
  PlayCameraSpec,
  PlayTimelineSceneJson,
  SemanticSpot,
  Vec3,
} from "@/data/glossary/sceneSchema";

const v = (vec: { x: number; y: number; z: number }): Vec3 => [vec.x, vec.y, vec.z];

export const CAMERA_PRESETS: Record<
  CameraPresetName,
  { pos: Vec3; target: Vec3 }
> = {
  broadcast: {
    pos: [0, 7.5, 10.91],
    target: [0, 0.37, -6.82],
  },
  infield: {
    pos: [0, 6.4, 8.8],
    target: [0, 0.4, -4.5],
  },
  "home-plate": {
    pos: [0.15, 2.2, 4.6],
    target: [0, 0.65, -2.5],
  },
};

export function resolveSpot(spot: SemanticSpot): Vec3 {
  if (Array.isArray(spot)) return [spot[0], spot[1], spot[2]];
  switch (spot) {
    case "home":
      return v(FIELD_COORDS.home);
    case "1B":
      return v(FIELD_COORDS.first);
    case "2B":
      return v(FIELD_COORDS.second);
    case "3B":
      return v(FIELD_COORDS.third);
    case "P":
    case "def-P":
      return v(FIELD_COORDS.positions.P);
    case "C":
    case "def-C":
      return v(FIELD_COORDS.positions.C);
    case "umpire":
      return v(FIELD_COORDS.umpire);
    case "batter-right":
      return v(FIELD_COORDS.batterRightBox);
    case "def-1B":
      return v(FIELD_COORDS.positions["1B"]);
    case "def-2B":
      return v(FIELD_COORDS.positions["2B"]);
    case "def-3B":
      return v(FIELD_COORDS.positions["3B"]);
    case "def-SS":
      return v(FIELD_COORDS.positions.SS);
    case "def-LF":
      return v(FIELD_COORDS.positions.LF);
    case "def-CF":
      return v(FIELD_COORDS.positions.CF);
    case "def-RF":
      return v(FIELD_COORDS.positions.RF);
  }
}

export function yawBetween(from: Vec3, to: Vec3): number {
  return Math.atan2(to[0] - from[0], to[2] - from[2]);
}

export function resolveCamera(spec: PlayCameraSpec): {
  pos: Vec3;
  target: Vec3;
  mobilePos?: Vec3;
  mobileTarget?: Vec3;
  intro?: {
    fromPos: Vec3;
    fromTarget: Vec3;
    holdSeconds?: number;
    durationSeconds?: number;
  };
} {
  if (typeof spec === "string") {
    return CAMERA_PRESETS[spec];
  }
  return spec;
}

const DEFENSE_DEFAULTS: Array<{
  key: DefensePositionKey;
  role: PawnRole;
  rotY: number;
  hasBall?: boolean;
}> = [
  { key: "P", role: "pitcher", rotY: 0, hasBall: true },
  { key: "C", role: "catcher", rotY: Math.PI },
  { key: "1B", role: "fielder", rotY: -Math.PI * 0.25 },
  { key: "2B", role: "fielder", rotY: -Math.PI * 0.1 },
  { key: "3B", role: "fielder", rotY: Math.PI * 0.25 },
  { key: "SS", role: "fielder", rotY: Math.PI * 0.1 },
  { key: "LF", role: "fielder", rotY: Math.PI * 0.18 },
  { key: "CF", role: "fielder", rotY: 0 },
  { key: "RF", role: "fielder", rotY: -Math.PI * 0.18 },
];

export function buildTimelineActors(scene: PlayTimelineSceneJson): PawnActorPreset[] {
  const { setup, duration } = scene;
  const safeDur = Math.max(0.01, duration);
  const actors: PawnActorPreset[] = [];

  // 1. Defense lineup
  const defSpec = setup.defense ?? "standard";
  if (defSpec !== "none") {
    const overrides = typeof defSpec === "object" ? defSpec.overrides ?? {} : {};
    for (const def of DEFENSE_DEFAULTS) {
      const ov = overrides[def.key];
      const pos = ov?.at ? resolveSpot(ov.at) : v(FIELD_COORDS.positions[def.key]);
      const rotY = ov?.face ? yawBetween(pos, resolveSpot(ov.face)) : def.rotY;
      const pose: PawnPose = ov?.pose ?? (def.key === "C" ? "action" : "idle");
      actors.push({
        id: `def-${def.key}`,
        role: def.role,
        team: "defense",
        position: pos,
        rotationY: rotY,
        pose,
        hasBall: def.hasBall,
        badge: ov?.badge?.label,
        badgeStartU: ov?.badge?.from !== undefined ? ov.badge.from / safeDur : undefined,
        badgeEndU: ov?.badge?.until !== undefined ? ov.badge.until / safeDur : undefined,
        badgeAfter: ov?.badge?.after
          ? { startU: ov.badge.after.at / safeDur, label: ov.badge.after.label }
          : undefined,
      });
    }
  }

  // 2. Batter
  const batSpec = setup.batter ?? "right";
  if (batSpec !== "none") {
    const isObj = typeof batSpec === "object";
    const pos = isObj && batSpec.at ? resolveSpot(batSpec.at) : v(FIELD_COORDS.batterRightBox);
    const rotY = isObj && batSpec.face ? yawBetween(pos, resolveSpot(batSpec.face)) : Math.PI * 0.5;
    actors.push({
      id: "batter",
      role: "batter",
      team: "offense",
      position: pos,
      rotationY: rotY,
      pose: isObj && batSpec.pose ? batSpec.pose : "action",
      badge: isObj ? batSpec.badge?.label : undefined,
      badgeStartU:
        isObj && batSpec.badge?.from !== undefined ? batSpec.badge.from / safeDur : undefined,
      badgeEndU:
        isObj && batSpec.badge?.until !== undefined ? batSpec.badge.until / safeDur : undefined,
      badgeAfter:
        isObj && batSpec.badge?.after
          ? { startU: batSpec.badge.after.at / safeDur, label: batSpec.badge.after.label }
          : undefined,
    });
  }

  // 3. Runners
  for (const r of setup.runners ?? []) {
    const pos = resolveSpot(r.at);
    const rotY = r.face ? yawBetween(pos, resolveSpot(r.face)) : yawBetween(pos, resolveSpot("P"));
    actors.push({
      id: r.id,
      role: "runner",
      team: "offense",
      position: pos,
      rotationY: rotY,
      pose: r.pose ?? "idle",
      badge: r.badge?.label,
      badgeStartU: r.badge?.from !== undefined ? r.badge.from / safeDur : undefined,
      badgeEndU: r.badge?.until !== undefined ? r.badge.until / safeDur : undefined,
      badgeAfter: r.badge?.after
        ? { startU: r.badge.after.at / safeDur, label: r.badge.after.label }
        : undefined,
    });
  }

  // 4. Umpire
  const umpSpec = setup.umpire ?? "home";
  if (umpSpec !== "none") {
    const isObj = typeof umpSpec === "object";
    const pos = isObj && umpSpec.at ? resolveSpot(umpSpec.at) : v(FIELD_COORDS.umpire);
    const rotY = isObj && umpSpec.face ? yawBetween(pos, resolveSpot(umpSpec.face)) : Math.PI;
    actors.push({
      id: "auto-umpire",
      role: "umpire",
      team: "umpire",
      position: pos,
      rotationY: rotY,
      pose: "idle",
    });
  }

  return actors;
}

export function computeTimelineBadges(scene: PlayTimelineSceneJson): FloatingBadgeItem[] {
  const list: FloatingBadgeItem[] = [];
  const safeDur = Math.max(0.01, scene.duration);
  const actors = buildTimelineActors(scene);

  for (const a of actors) {
    if (a.badge) {
      list.push({
        id: `actor-${a.id}`,
        label: a.badge,
        anchor: new THREE.Vector3(a.position[0], a.position[1] + 1.45, a.position[2]),
        kind: a.badgeKind ?? (a.role === "umpire" ? "umpire-speech" : "actor"),
        visibleFromU: a.badgeStartU,
        visibleUntilU: a.badgeEndU,
        altLabel: a.badgeAfter?.label,
        altLabelFromU: a.badgeAfter?.startU,
      });
    }
  }

  if (scene.setup.baseBadges) {
    (
      Object.entries(scene.setup.baseBadges) as Array<
        [keyof NonNullable<typeof scene.setup.baseBadges>, string]
      >
    ).forEach(([key, label]) => {
      if (!label) return;
      const coord = FIELD_COORDS[key];
      list.push({
        id: `base-${key}`,
        label,
        anchor: new THREE.Vector3(coord.x, 0.72, coord.z),
        kind: "base",
      });
    });
  }

  for (const b of scene.setup.fieldBadges ?? []) {
    list.push({
      id: `field-${b.id}`,
      label: b.label,
      anchor: new THREE.Vector3(b.position[0], b.position[1], b.position[2]),
      kind: b.kind ?? "base",
      visibleFromU: b.visibleFrom !== undefined ? b.visibleFrom / safeDur : undefined,
      visibleUntilU: b.visibleUntil !== undefined ? b.visibleUntil / safeDur : undefined,
    });
  }

  const outCall = scene.timeline.find((ev) => ev.type === "umpireCall" && ev.call === "OUT");
  if (outCall && outCall.type === "umpireCall") {
    list.push({
      id: "umpire-out",
      label: outCall.label ?? "OUT!",
      anchor: new THREE.Vector3(FIELD_COORDS.umpire.x, 1.55, FIELD_COORDS.umpire.z),
      kind: "umpire-out",
    });
  }

  const safeCall = scene.timeline.find((ev) => ev.type === "umpireCall" && ev.call === "SAFE");
  if (safeCall && safeCall.type === "umpireCall") {
    list.push({
      id: "umpire-safe",
      label: safeCall.label ?? "SAFE!",
      anchor: new THREE.Vector3(FIELD_COORDS.umpire.x, 1.55, FIELD_COORDS.umpire.z),
      kind: "umpire-safe",
    });
  }

  return list;
}
