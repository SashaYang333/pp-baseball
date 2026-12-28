import {
  buildDefensePresetActors,
  resolveCameraConfig,
  resolvePositionRef,
} from "@/lib/quiz/anchors";
import type {
  BaseKey,
  QuizActorAction,
  QuizActorSpec,
  QuizBallEvent,
  QuizGuideSpec,
  QuizQuestionItem,
  QuizSituation,
} from "@/lib/quiz/types";
import type { PawnPose, PawnRole, PawnTeam } from "@/components/characters/3d";

export interface CompiledActorInit {
  id: string;
  role: PawnRole;
  team: PawnTeam;
  position: [number, number, number];
  rotationY: number;
  pose: PawnPose;
  hasGlove?: boolean;
  hasCap?: boolean;
  hasBallInitially: boolean;
  badge?: string;
  badgeKind: "actor" | "actor-offense" | "actor-defense" | "actor-umpire";
  highlight?: boolean;
}

export interface CompiledActorTrackEvent {
  actorId: string;
  startSec: number;
  endSec: number;
  waypoints: [number, number, number][];
  faceTo?: [number, number, number];
  action?: QuizActorAction;
  endPose?: PawnPose;
  cadence: number;
  dropBat: boolean;
  pickupBallAtEnd: boolean;
  hasBallDuring: boolean;
  gloveBallAtEnd: boolean;
  hideAtEnd: boolean;
}

export interface CompiledBallEvent {
  kind: QuizBallEvent["kind"];
  from: [number, number, number];
  to: [number, number, number];
  startSec: number;
  endSec: number;
  apex: number;
  bounces: number;
  color?: string;
}

export interface CompiledGuide {
  id: string;
  type: QuizGuideSpec["type"];
  from?: [number, number, number];
  to?: [number, number, number];
  at?: [number, number, number];
  base?: BaseKey;
  apex: number;
  color: string;
  pulse: boolean;
  label?: string;
  showWhen: "always" | "frozen" | "active";
}

export interface CompiledResolutionStepWindow {
  stepId: string;
  index: number;
  startSec: number;
  endSec: number;
  camera: {
    pos: [number, number, number];
    target: [number, number, number];
    mobilePos?: [number, number, number];
    mobileTarget?: [number, number, number];
  };
  guides: CompiledGuide[];
  umpireCall?: {
    type: "out" | "safe" | "foul" | "dead";
    label: string;
    atSec: number;
    actorId: string;
  };
  situationAfter: QuizSituation;
  highlightBases: BaseKey[];
  highlightActors: string[];
  celebrate: boolean;
}

export interface CompiledQuizScene {
  questionId: string;
  defaultCamera: {
    pos: [number, number, number];
    target: [number, number, number];
    mobilePos?: [number, number, number];
    mobileTarget?: [number, number, number];
  };
  showStrikeZone: boolean | "prism" | "grid";
  initialSituation: QuizSituation;
  actors: CompiledActorInit[];
  prompt: {
    mode: "freeze_play" | "static_diagram";
    durationSec: number;
    freezeAtSec: number;
    ballEvents: CompiledBallEvent[];
    actorEvents: CompiledActorTrackEvent[];
    guides: CompiledGuide[];
  };
  resolution: {
    durationSec: number;
    ballEvents: CompiledBallEvent[];
    actorEvents: CompiledActorTrackEvent[];
    steps: CompiledResolutionStepWindow[];
    /** Snapshot of actor state at the start of resolution (inherited from frozen prompt end) */
    startActorSnapshots: Record<
      string,
      {
        position: [number, number, number];
        rotationY: number;
        pose: PawnPose;
        batDropped: boolean;
        holdingBall: boolean;
        holdingGloveBall: boolean;
        visible: boolean;
      }
    >;
  };
}

function yawBetween(from: [number, number, number], to: [number, number, number]): number {
  const dx = to[0] - from[0];
  const dz = to[2] - from[2];
  if (Math.hypot(dx, dz) < 0.001) return 0;
  return Math.atan2(dx, dz);
}

function defaultFaceTarget(actor: QuizActorSpec): [number, number, number] {
  if (actor.faceTo) return resolvePositionRef(actor.faceTo);
  if (actor.role === "catcher") return [0, 0, -4.5];
  if (actor.role === "umpire") return [0, 0, 0];
  if (actor.role === "batter") return [0, 0, -4.5];
  if (actor.role === "runner") return [0, 0, -4.5];
  return [0, 0, 0];
}

function resolveBadgeKind(actor: QuizActorSpec): CompiledActorInit["badgeKind"] {
  if (actor.badgeKind) return actor.badgeKind;
  if (actor.team === "offense") return "actor-offense";
  if (actor.team === "defense") return "actor-defense";
  if (actor.team === "umpire") return "actor-umpire";
  return "actor";
}

function compileGuide(
  guide: QuizGuideSpec,
  id: string
): CompiledGuide {
  return {
    id,
    type: guide.type,
    from: guide.from ? resolvePositionRef(guide.from) : undefined,
    to: guide.to ? resolvePositionRef(guide.to) : undefined,
    at: guide.at ? resolvePositionRef(guide.at) : undefined,
    base: guide.base,
    apex: guide.apex ?? 0.45,
    color: guide.color ?? "#F59E0B",
    pulse: Boolean(guide.pulse),
    label: guide.label,
    showWhen: guide.showWhen ?? "always",
  };
}

function compileBallEvent(ev: QuizBallEvent, offsetSec = 0): CompiledBallEvent {
  const from = resolvePositionRef(ev.from);
  const to = resolvePositionRef(ev.to);
  // Lift throwing/pitching endpoints slightly off ground if at y=0
  if (ev.kind === "pitch" || ev.kind === "throw") {
    if (from[1] < 0.25) from[1] = 0.78;
    if (to[1] < 0.25) to[1] = 0.68;
  } else {
    if (from[1] < 0.2) from[1] = 0.68;
    if ((ev.kind === "grounder" || ev.kind === "liner") && to[1] === 0) {
      to[1] = 0.08;
    }
  }

  return {
    kind: ev.kind,
    from,
    to,
    startSec: ev.startSec + offsetSec,
    endSec: ev.startSec + ev.durationSec + offsetSec,
    apex: ev.apex ?? (ev.kind === "fly" ? 3.2 : ev.kind === "pitch" ? 0.1 : 0.4),
    bounces: ev.bounces ?? (ev.kind === "grounder" ? 2 : 0),
    color: ev.color,
  };
}

export function compileQuizScene(question: QuizQuestionItem): CompiledQuizScene {
  const { scene, situation } = question;
  const baseDefense = scene.defensePreset
    ? buildDefensePresetActors(scene.defensePreset)
    : buildDefensePresetActors("standard");

  const actorMap = new Map<string, QuizActorSpec>();
  for (const d of baseDefense) {
    actorMap.set(d.id, d);
  }
  if (scene.actorOverrides) {
    for (const [id, ov] of Object.entries(scene.actorOverrides)) {
      const existing = actorMap.get(id);
      if (existing) {
        actorMap.set(id, { ...existing, ...ov });
      }
    }
  }
  for (const a of scene.actors) {
    actorMap.set(a.id, a);
  }

  const promptHasPitchFirst = Boolean(
    scene.promptPhase.ballEvents?.some((b) => b.kind === "pitch" && b.startSec <= 0.15)
  );

  const actors: CompiledActorInit[] = Array.from(actorMap.values()).map((spec) => {
    const pos = resolvePositionRef(spec.at);
    const facePt = defaultFaceTarget(spec);
    const rotY = spec.role === "umpire" && !spec.faceTo ? Math.PI : yawBetween(pos, facePt);
    const defaultPose: PawnPose =
      spec.pose ?? (spec.role === "batter" || spec.role === "catcher" ? "action" : "idle");

    return {
      id: spec.id,
      role: spec.role,
      team: spec.team,
      position: pos,
      rotationY: rotY,
      pose: defaultPose,
      hasGlove: spec.hasGlove,
      hasCap: spec.hasCap,
      hasBallInitially: Boolean(spec.hasBall) || (promptHasPitchFirst && spec.id === "def-P"),
      badge: spec.badge,
      badgeKind: resolveBadgeKind(spec),
      highlight: spec.highlight,
    };
  });

  // Track cumulative actor state through promptPhase -> resolutionPhase
  const tracker = new Map<
    string,
    {
      position: [number, number, number];
      rotationY: number;
      pose: PawnPose;
      batDropped: boolean;
      holdingBall: boolean;
      holdingGloveBall: boolean;
      visible: boolean;
    }
  >();

  for (const a of actors) {
    tracker.set(a.id, {
      position: [...a.position],
      rotationY: a.rotationY,
      pose: a.pose,
      batDropped: false,
      holdingBall: a.hasBallInitially,
      holdingGloveBall: false,
      visible: true,
    });
  }

  const compileMoves = (
    moves: QuizQuestionItem["scene"]["promptPhase"]["actorMoves"],
    offsetSec: number
  ): CompiledActorTrackEvent[] => {
    if (!moves?.length) return [];
    const sorted = [...moves].sort((a, b) => a.startSec - b.startSec);
    const events: CompiledActorTrackEvent[] = [];

    for (const mv of sorted) {
      const state = tracker.get(mv.actorId);
      const currentPos: [number, number, number] = state ? [...state.position] : [0, 0, 0];
      let waypoints: [number, number, number][];

      if (mv.waypoints && mv.waypoints.length >= 2) {
        waypoints = mv.waypoints.map((w) => resolvePositionRef(w));
      } else {
        const startPt = mv.from ? resolvePositionRef(mv.from) : currentPos;
        const endPt = mv.to ? resolvePositionRef(mv.to) : startPt;
        waypoints = [startPt, endPt];
      }

      const endPos = waypoints[waypoints.length - 1];
      const facePt = mv.faceTo ? resolvePositionRef(mv.faceTo) : undefined;
      const startSec = mv.startSec + offsetSec;
      const endSec = mv.startSec + Math.max(0.05, mv.durationSec) + offsetSec;

      events.push({
        actorId: mv.actorId,
        startSec,
        endSec,
        waypoints,
        faceTo: facePt,
        action: mv.action,
        endPose: mv.endPose,
        cadence: mv.cadence ?? 1.45,
        dropBat: Boolean(mv.dropBat),
        pickupBallAtEnd: Boolean(mv.pickupBallAtEnd),
        hasBallDuring: Boolean(mv.hasBallDuring),
        gloveBallAtEnd: Boolean(mv.gloveBallAtEnd),
        hideAtEnd: Boolean(mv.hideAtEnd),
      });

      if (state) {
        const movedDist = Math.hypot(
          endPos[0] - waypoints[0][0],
          endPos[2] - waypoints[0][2]
        );
        if (facePt) {
          state.rotationY = yawBetween(endPos, facePt);
        } else if (movedDist > 0.05) {
          const prev = waypoints[waypoints.length - 2];
          state.rotationY = yawBetween(prev, endPos);
        }
        state.position = [...endPos];
        if (mv.dropBat) state.batDropped = true;
        if (mv.pickupBallAtEnd) {
          state.holdingBall = true;
          state.holdingGloveBall = false;
        }
        if (mv.gloveBallAtEnd) {
          state.holdingGloveBall = true;
          state.holdingBall = false;
        }
        if (mv.action === "throw") {
          state.holdingBall = false;
          state.holdingGloveBall = false;
        }
        if (mv.hideAtEnd) state.visible = false;
        if (mv.endPose) state.pose = mv.endPose;
      }
    }

    return events;
  };

  const promptDuration = scene.promptPhase.durationSec;
  const promptBallEvents = (scene.promptPhase.ballEvents ?? []).map((e) => compileBallEvent(e, 0));
  const promptActorEvents = compileMoves(scene.promptPhase.actorMoves, 0);
  const promptGuides = (scene.promptPhase.guides ?? []).map((g, idx) =>
    compileGuide(g, `prompt-guide-${idx}`)
  );

  // Snapshot actor state at prompt freeze point
  const startActorSnapshots: CompiledQuizScene["resolution"]["startActorSnapshots"] = {};
  for (const [id, st] of tracker.entries()) {
    startActorSnapshots[id] = {
      position: [...st.position],
      rotationY: st.rotationY,
      pose: st.pose,
      batDropped: st.batDropped,
      holdingBall: st.holdingBall,
      holdingGloveBall: st.holdingGloveBall,
      visible: st.visible,
    };
  }

  // Compile sequential resolution steps
  const resolutionBallEvents: CompiledBallEvent[] = [];
  const resolutionActorEvents: CompiledActorTrackEvent[] = [];
  const compiledSteps: CompiledResolutionStepWindow[] = [];

  let cursorSec = 0;
  let runningSituation: QuizSituation = {
    ...situation,
    bases: { ...situation.bases },
  };

  const defaultCam = resolveCameraConfig(scene.defaultCamera, "infield");

  scene.resolutionPhase.steps.forEach((step, idx) => {
    const startSec = cursorSec;
    const endSec = cursorSec + step.durationSec;

    if (step.ballEvents) {
      for (const be of step.ballEvents) {
        resolutionBallEvents.push(compileBallEvent(be, startSec));
      }
    }
    if (step.actorMoves) {
      resolutionActorEvents.push(...compileMoves(step.actorMoves, startSec));
    }

    if (step.scoreboardPatch) {
      runningSituation = {
        ...runningSituation,
        ...step.scoreboardPatch,
        bases: step.scoreboardPatch.bases
          ? { ...step.scoreboardPatch.bases }
          : { ...runningSituation.bases },
      };
    }

    const stepCamera = step.camera
      ? resolveCameraConfig(step.camera, scene.defaultCamera.preset ?? "infield")
      : defaultCam;

    compiledSteps.push({
      stepId: step.stepId,
      index: idx,
      startSec,
      endSec,
      camera: stepCamera,
      guides: (step.guides ?? []).map((g, gi) => compileGuide(g, `step-${idx}-guide-${gi}`)),
      umpireCall: step.umpireCall
        ? {
            type: step.umpireCall.type,
            label: step.umpireCall.label,
            atSec: startSec + (step.umpireCall.atSec ?? 0.2),
            actorId: step.umpireCall.actorId ?? "ump-home",
          }
        : undefined,
      situationAfter: {
        ...runningSituation,
        bases: { ...runningSituation.bases },
      },
      highlightBases: step.highlights?.bases ?? [],
      highlightActors: step.highlights?.actors ?? [],
      celebrate: Boolean(step.celebrate),
    });

    cursorSec = endSec;
  });

  return {
    questionId: question.id,
    defaultCamera: defaultCam,
    showStrikeZone: scene.showStrikeZone ?? false,
    initialSituation: { ...situation, bases: { ...situation.bases } },
    actors,
    prompt: {
      mode: scene.promptPhase.mode,
      durationSec: promptDuration,
      freezeAtSec: Math.min(scene.promptPhase.freezeAtSec, promptDuration),
      ballEvents: promptBallEvents,
      actorEvents: promptActorEvents,
      guides: promptGuides,
    },
    resolution: {
      durationSec: Math.max(0.1, cursorSec),
      ballEvents: resolutionBallEvents,
      actorEvents: resolutionActorEvents,
      steps: compiledSteps,
      startActorSnapshots,
    },
  };
}

/** Evaluates a compiled ball event at local time `tSec` */
export function evaluateBallEventAtTime(
  ev: CompiledBallEvent,
  tSec: number,
  outPos: [number, number, number]
): boolean {
  if (tSec < ev.startSec || tSec > ev.endSec) return false;
  const u = Math.max(0, Math.min(1, (tSec - ev.startSec) / Math.max(0.01, ev.endSec - ev.startSec)));
  const p0 = ev.from;
  const p2 = ev.to;

  if (ev.kind === "grounder" && ev.bounces > 0) {
    // Decaying multi-bounce grounder arc
    const bounces = Math.max(1, ev.bounces);
    const bounceWave = Math.abs(Math.sin(u * Math.PI * bounces)) * Math.pow(1 - u * 0.55, 1.4);
    const linearY = p0[1] * (1 - Math.min(1, u * 3.5)) + p2[1] * Math.min(1, u * 3.5);
    outPos[0] = p0[0] + (p2[0] - p0[0]) * u;
    outPos[1] = Math.max(0.075, linearY + ev.apex * bounceWave);
    outPos[2] = p0[2] + (p2[2] - p0[2]) * u;
    return true;
  }

  // Smooth quadratic Bezier arc
  const midX = (p0[0] + p2[0]) * 0.5;
  const midY = Math.max(p0[1], p2[1]) + ev.apex;
  const midZ = (p0[2] + p2[2]) * 0.5;
  const omt = 1 - u;

  outPos[0] = omt * omt * p0[0] + 2 * omt * u * midX + u * u * p2[0];
  outPos[1] = omt * omt * p0[1] + 2 * omt * u * midY + u * u * p2[1];
  outPos[2] = omt * omt * p0[2] + 2 * omt * u * midZ + u * u * p2[2];
  return true;
}
