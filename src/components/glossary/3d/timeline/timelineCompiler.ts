import type { ActiveActorHandle } from "@/components/rules/3d/canvas/types";
import type {
  HitTimelineEvent,
  MoveTimelineEvent,
  PickupTimelineEvent,
  PitchTimelineEvent,
  PlayTimelineSceneJson,
  TagTimelineEvent,
  ThrowTimelineEvent,
  UmpireCallTimelineEvent,
  Vec3,
} from "@/data/glossary/sceneSchema";
import { resolveSpot } from "./resolveTimelineScene";
import type {
  BallOwnerEvent,
  CompiledMove,
  CompiledPlayTimeline,
} from "./timelineTypes";

/**
 * Detects a catcher pop-time throw that immediately follows catching a pitch (e.g. steal attempt):
 * returns the pitch arrival time `catchAt` so the catcher seamlessly stands up, steps forward,
 * transfers the ball from mitt to throwing hand ("导手"), and fires without freezing or snapping.
 */
export function getCatcherPopThrowCatchTime(
  th: ThrowTimelineEvent,
  pitchEvents: PitchTimelineEvent[],
  movesByActor: Map<string, CompiledMove[]>
): number | null {
  if (th.from !== "def-C" || th.style === "pickoff") return null;
  let bestCatchAt: number | null = null;
  for (const p of pitchEvents) {
    if (p.swing === "contact" || p.catcherCatch === false) continue;
    const catchAt = p.at + p.duration;
    if (catchAt < th.at && th.at - catchAt <= 1.6) {
      if (bestCatchAt === null || catchAt > bestCatchAt) {
        bestCatchAt = catchAt;
      }
    }
  }
  if (bestCatchAt === null) return null;
  const hasOverlappingMove = Boolean(
    movesByActor
      .get("def-C")
      ?.some((m) => m.ev.end > bestCatchAt && m.ev.start < th.at + 0.4)
  );
  return hasOverlappingMove ? null : bestCatchAt;
}

export function getBallOwnerAt(
  ownerTimeline: BallOwnerEvent[],
  t: number
): { holderId: string | null; inGlove: boolean } {
  let holderId: string | null = null;
  let inGlove = false;
  for (const ev of ownerTimeline) {
    if (ev.time <= t + 1e-5) {
      holderId = ev.holderId;
      inGlove = ev.inGlove;
    } else {
      break;
    }
  }
  return { holderId, inGlove };
}

/**
 * Compiles a declarative `PlayTimelineSceneJson` into partitioned event lists,
 * per-actor chained move tracks, and a deterministic ball-ownership timeline.
 */
export function compilePlayTimeline(
  scene: PlayTimelineSceneJson,
  actors: ActiveActorHandle[]
): CompiledPlayTimeline {
  const pitchEvents = scene.timeline.filter(
    (e): e is PitchTimelineEvent => e.type === "pitch"
  );
  const hitEvents = scene.timeline.filter(
    (e): e is HitTimelineEvent => e.type === "hit"
  );
  const pickupEvents = scene.timeline.filter(
    (e): e is PickupTimelineEvent => e.type === "pickup"
  );
  const throwEvents = scene.timeline.filter(
    (e): e is ThrowTimelineEvent => e.type === "throw"
  );
  const tagEvents = scene.timeline.filter(
    (e): e is TagTimelineEvent => e.type === "tag"
  );
  const umpireEvents = scene.timeline.filter(
    (e): e is UmpireCallTimelineEvent => e.type === "umpireCall"
  );

  // Compile per-actor move chains so 1-point moves seamlessly start from the prior position
  const movesByActor = new Map<string, CompiledMove[]>();
  const actorHome = new Map<string, Vec3>();
  for (const a of actors) {
    actorHome.set(a.id, [a.homePosition.x, a.homePosition.y, a.homePosition.z]);
  }
  const rawMoves = scene.timeline
    .filter((e): e is MoveTimelineEvent => e.type === "move")
    .sort((a, b) => a.start - b.start);

  for (const mv of rawMoves) {
    const list = movesByActor.get(mv.actor) ?? [];
    const prevPos: Vec3 =
      list.length > 0
        ? list[list.length - 1].waypoints[list[list.length - 1].waypoints.length - 1]
        : actorHome.get(mv.actor) ?? [0, 0, 0];
    const resolved = mv.waypoints.map(resolveSpot);
    const waypoints = resolved.length === 1 ? [prevPos, resolved[0]] : resolved;
    list.push({
      ev: mv,
      waypoints,
      face: mv.face ? resolveSpot(mv.face) : undefined,
      faceEnd: mv.faceEnd ? resolveSpot(mv.faceEnd) : undefined,
      leadFace: mv.leadOff?.face ? resolveSpot(mv.leadOff.face) : undefined,
    });
    movesByActor.set(mv.actor, list);
  }

  // Build deterministic ball-ownership timeline
  const ownerTimeline: BallOwnerEvent[] = [];
  if (actors.some((a) => a.id === "def-P")) {
    ownerTimeline.push({ time: -1, holderId: "def-P", inGlove: false });
  }

  for (const p of pitchEvents) {
    ownerTimeline.push({ time: p.at, holderId: null, inGlove: false });
    const catchAt = p.at + p.duration;
    if (p.swing !== "contact" && p.catcherCatch !== false) {
      ownerTimeline.push({ time: catchAt, holderId: "def-C", inGlove: true });
    }
  }

  for (const h of hitEvents) {
    ownerTimeline.push({ time: h.at, holderId: null, inGlove: false });
    const endOfFlight =
      h.at + h.duration + (h.bounceTo ? h.bounceDuration ?? 0.56 : 0);
    const pickupAt = h.pickupAt ?? endOfFlight;
    if (h.pickupBy) {
      ownerTimeline.push({ time: pickupAt, holderId: h.pickupBy, inGlove: true });
      if (h.transferDuration && h.transferDuration > 0) {
        ownerTimeline.push({
          time: pickupAt + h.transferDuration * 0.5,
          holderId: h.pickupBy,
          inGlove: false,
        });
      }
    }
  }

  for (const pk of pickupEvents) {
    const dur = pk.duration ?? 0.52;
    const scoopAt = pk.at + dur * 0.48;
    ownerTimeline.push({
      time: scoopAt,
      holderId: pk.actor,
      inGlove: pk.hand === "glove",
    });
  }

  for (const th of throwEvents) {
    const catcherPopCatchAt = getCatcherPopThrowCatchTime(
      th,
      pitchEvents,
      movesByActor
    );
    if (catcherPopCatchAt !== null) {
      // Switch from mitt to throwing hand exactly at the midpoint of the catcher transfer ("导手")
      const transferTime = catcherPopCatchAt + (th.at - catcherPopCatchAt) * 0.42;
      ownerTimeline.push({
        time: transferTime,
        holderId: th.from,
        inGlove: false,
      });
    } else {
      // Ensure sender moves ball to hand right before windup if they caught it in glove
      const windup = th.windup ?? (th.style === "pickoff" ? 0.22 : 0.24);
      ownerTimeline.push({
        time: Math.max(0, th.at - windup),
        holderId: th.from,
        inGlove: false,
      });
    }
    ownerTimeline.push({ time: th.at, holderId: null, inGlove: false });
    const catchAt = th.at + th.duration;
    if (typeof th.to === "string") {
      ownerTimeline.push({ time: catchAt, holderId: th.to, inGlove: true });
      if (!th.holdInGlove && th.transferDuration && th.transferDuration > 0) {
        ownerTimeline.push({
          time: catchAt + th.transferDuration * 0.5,
          holderId: th.to,
          inGlove: false,
        });
      }
    }
  }

  ownerTimeline.sort((a, b) => a.time - b.time);

  return {
    duration: scene.duration,
    movesByActor,
    pitchEvents,
    hitEvents,
    pickupEvents,
    throwEvents,
    tagEvents,
    umpireEvents,
    ownerTimeline,
  };
}
