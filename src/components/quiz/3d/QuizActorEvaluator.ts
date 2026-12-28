import { setPawnPose, updatePawnAnimation, type PawnRig } from "@/components/characters/3d";
import {
  applyUmpireFoulPose,
  applyUmpireIdlePose,
} from "@/components/shared/3d/umpirePose";
import {
  applyUmpireOutGesture,
  applyUmpireSafeGesture,
} from "@/components/rules/3d/actorMotionPresets";
import {
  applyBatterSwingPose,
  applyThrowPose,
  setRunnerIdlePose,
} from "@/components/rules/3d/canvas/poses";
import type { ActiveActorHandle } from "@/components/rules/3d/canvas/types";
import type { ScoreboardCountState } from "@/components/stadium/3d/StadiumScoreboard";
import type { BaseKey, QuizSituation } from "@/lib/quiz/types";
import {
  evaluateBallEventAtTime,
  type CompiledActorTrackEvent,
  type CompiledGuide,
  type CompiledQuizScene,
  type CompiledResolutionStepWindow,
} from "./timelineCompiler";

export type QuizPlaybackMode =
  | "prompt_playing"
  | "prompt_frozen"
  | "resolution_playing"
  | "resolution_done"
  | "step_inspecting";

export interface EvaluatedQuizFrame {
  phase: "prompt" | "resolution";
  localSec: number;
  activeStepIndex: number;
  activeGuides: CompiledGuide[];
  situation: QuizSituation;
  highlightBases: BaseKey[];
  highlightActors: string[];
  umpireCallText: string | null;
  umpireCallType: "out" | "safe" | "foul" | "dead" | null;
  ballVisible: boolean;
  ballPos: [number, number, number];
  droppedBatVisible: boolean;
  droppedBatProgress: number;
  celebrateActive: boolean;
}

export function situationToScoreboardState(sit: QuizSituation): ScoreboardCountState {
  const inning = Math.min(9, Math.max(1, sit.inning));
  const awayInnings = [0, 0, 0, 0, 0, 0, 0, 0, 0];
  const homeInnings = [0, 0, 0, 0, 0, 0, 0, 0, 0];
  awayInnings[0] = sit.awayScore;
  if (sit.homeScore > 0) {
    if (inning === 1 && sit.half === "TOP") {
      homeInnings[0] = 0;
    } else {
      homeInnings[0] = sit.homeScore;
    }
  }
  return {
    active: true,
    inning,
    half: sit.half,
    balls: sit.balls,
    strikes: sit.strikes,
    outs: sit.outs,
    awayInnings,
    homeInnings,
    awayHits: Math.max(sit.awayScore + 2, 3),
    homeHits: Math.max(sit.homeScore + 2, 3),
    awayErrors: 0,
    homeErrors: 0,
  };
}

function yawFromDelta(dx: number, dz: number, fallback: number): number {
  if (Math.hypot(dx, dz) < 0.002) return fallback;
  return Math.atan2(dx, dz);
}

function interpolateWaypoints(
  waypoints: [number, number, number][],
  t01: number,
  outPos: [number, number, number]
): { moved: boolean; yaw: number } {
  if (waypoints.length === 0) return { moved: false, yaw: 0 };
  if (waypoints.length === 1) {
    outPos[0] = waypoints[0][0];
    outPos[1] = waypoints[0][1];
    outPos[2] = waypoints[0][2];
    return { moved: false, yaw: 0 };
  }

  const clamped = Math.max(0, Math.min(1, t01));
  const segs = waypoints.length - 1;
  const scaled = clamped * segs;
  const segIdx = Math.min(Math.floor(scaled), segs - 1);
  const segT = scaled - segIdx;
  const a = waypoints[segIdx];
  const b = waypoints[segIdx + 1];

  outPos[0] = a[0] + (b[0] - a[0]) * segT;
  outPos[1] = a[1] + (b[1] - a[1]) * segT;
  outPos[2] = a[2] + (b[2] - a[2]) * segT;

  const dist = Math.hypot(b[0] - a[0], b[2] - a[2]);
  return {
    moved: dist > 0.04,
    yaw: Math.atan2(b[0] - a[0], b[2] - a[2]),
  };
}

function applyCatchPose(actor: ActiveActorHandle, u01: number) {
  const { rig } = actor;
  if (rig.pose !== "idle") setPawnPose(rig, "idle");
  if (u01 < 0.5) {
    const lift = u01 / 0.5;
    rig.leftHandAnchor.position.set(0.26, 0.44 + 0.28 * lift, 0.34 + 0.08 * lift);
  } else {
    const rec = Math.sin(((u01 - 0.5) / 0.5) * Math.PI) * 0.09;
    rig.leftHandAnchor.position.set(0.24, 0.58, 0.42 - rec);
    rig.bodyPivot.rotation.x = -0.05 * Math.sin(((u01 - 0.5) / 0.5) * Math.PI);
  }
}

function applyTagPose(actor: ActiveActorHandle, u01: number) {
  const { rig } = actor;
  if (rig.pose !== "idle") setPawnPose(rig, "idle");
  if (u01 < 0.35) {
    const rec = Math.sin((u01 / 0.35) * Math.PI) * 0.07;
    rig.leftHandAnchor.position.set(0.24, 0.54, 0.42 - rec);
  } else {
    const st = Math.min(1, (u01 - 0.35) / 0.65);
    const sweep = Math.sin(st * Math.PI);
    rig.leftHandAnchor.position.set(0.24 + 0.14 * sweep, 0.54 - 0.28 * sweep, 0.42 + 0.18 * sweep);
    rig.bodyPivot.rotation.x = 0.24 * sweep;
  }
}

export function evaluateQuizFrame(
  compiled: CompiledQuizScene,
  mode: QuizPlaybackMode,
  localSec: number,
  elapsed: number,
  actors: ActiveActorHandle[],
  actorInitMap: Map<string, { pose: PawnRig["pose"]; rotY: number; pos: [number, number, number]; hasBall: boolean }>
): EvaluatedQuizFrame {
  const phase: "prompt" | "resolution" =
    mode === "prompt_playing" || mode === "prompt_frozen" ? "prompt" : "resolution";
  const ballEvents = phase === "prompt" ? compiled.prompt.ballEvents : compiled.resolution.ballEvents;
  const actorEvents = phase === "prompt" ? compiled.prompt.actorEvents : compiled.resolution.actorEvents;

  // 1. Evaluate flying ball
  const ballPos: [number, number, number] = [0, 0, 0];
  let ballVisible = false;
  for (const ev of ballEvents) {
    if (evaluateBallEventAtTime(ev, localSec, ballPos)) {
      ballVisible = true;
      break;
    }
  }

  // 2. Group events per actor
  const eventsByActor = new Map<string, CompiledActorTrackEvent[]>();
  for (const ev of actorEvents) {
    const arr = eventsByActor.get(ev.actorId);
    if (arr) arr.push(ev);
    else eventsByActor.set(ev.actorId, [ev]);
  }

  let droppedBatVisible = phase === "resolution" && Boolean(
    Object.values(compiled.resolution.startActorSnapshots).some((s) => s.batDropped)
  );
  let droppedBatProgress = droppedBatVisible ? 1 : 0;

  // 3. Evaluate each actor deterministically
  const tmpPos: [number, number, number] = [0, 0, 0];

  for (const actor of actors) {
    const init = actorInitMap.get(actor.id);
    if (!init) continue;

    let pos: [number, number, number];
    let rotY: number;
    let pose: PawnRig["pose"];
    let holdingBall: boolean;
    let holdingGloveBall: boolean;
    let visible: boolean;
    let batDropped: boolean;

    if (phase === "prompt") {
      pos = [...init.pos];
      rotY = init.rotY;
      pose = init.pose;
      holdingBall = init.hasBall;
      holdingGloveBall = false;
      visible = true;
      batDropped = false;
    } else {
      const snap = compiled.resolution.startActorSnapshots[actor.id];
      pos = snap ? [...snap.position] : [...init.pos];
      rotY = snap ? snap.rotationY : init.rotY;
      pose = snap ? snap.pose : init.pose;
      holdingBall = snap ? snap.holdingBall : false;
      holdingGloveBall = snap ? snap.holdingGloveBall : false;
      visible = snap ? snap.visible : true;
      batDropped = snap ? snap.batDropped : false;
    }

    const list = eventsByActor.get(actor.id) ?? [];
    let activeEv: CompiledActorTrackEvent | null = null;

    for (const ev of list) {
      if (ev.endSec <= localSec) {
        const endWp = ev.waypoints[ev.waypoints.length - 1];
        const movedDist = Math.hypot(endWp[0] - ev.waypoints[0][0], endWp[2] - ev.waypoints[0][2]);
        pos = [...endWp];
        if (ev.faceTo) {
          rotY = yawFromDelta(ev.faceTo[0] - pos[0], ev.faceTo[2] - pos[2], rotY);
        } else if (movedDist > 0.04) {
          const prev = ev.waypoints[ev.waypoints.length - 2];
          rotY = yawFromDelta(endWp[0] - prev[0], endWp[2] - prev[2], rotY);
        }
        if (ev.dropBat) {
          batDropped = true;
          droppedBatVisible = true;
          droppedBatProgress = 1;
        }
        if (ev.pickupBallAtEnd) {
          holdingBall = true;
          holdingGloveBall = false;
        }
        if (ev.gloveBallAtEnd) {
          holdingGloveBall = true;
          holdingBall = false;
        }
        if (ev.action === "throw") {
          holdingBall = false;
          holdingGloveBall = false;
        }
        if (ev.hideAtEnd) {
          visible = false;
        }
        if (ev.endPose) {
          pose = ev.endPose;
        } else if (ev.action === "celebrate") {
          pose = "celebrate";
        } else if (actor.rig.role === "catcher" && movedDist < 0.04 && !ev.action) {
          pose = "action";
        } else {
          pose = "idle";
        }
      } else if (ev.startSec <= localSec && localSec < ev.endSec) {
        activeEv = ev;
        break;
      }
    }

    if (activeEv) {
      const span = Math.max(0.01, activeEv.endSec - activeEv.startSec);
      const u01 = Math.max(0, Math.min(1, (localSec - activeEv.startSec) / span));
      const { moved, yaw } = interpolateWaypoints(activeEv.waypoints, u01, tmpPos);
      pos = [...tmpPos];

      if (activeEv.dropBat) {
        batDropped = true;
        droppedBatVisible = true;
        droppedBatProgress = Math.min(1, u01 * 2.2);
      }

      if (activeEv.faceTo && !moved) {
        rotY = yawFromDelta(activeEv.faceTo[0] - pos[0], activeEv.faceTo[2] - pos[2], rotY);
      } else if (moved) {
        rotY = yaw;
      }

      actor.rig.root.visible = visible;
      actor.rig.root.position.set(pos[0], pos[1], pos[2]);
      actor.rig.root.rotation.y = rotY;

      if (activeEv.action === "swing") {
        if (actor.rig.pose !== "action") setPawnPose(actor.rig, "action");
        if (actor.rig.batGroup) actor.rig.batGroup.visible = true;
        applyBatterSwingPose(actor.rig, Math.min(0.84, u01 * 0.84));
        actor.handBall.visible = false;
        actor.gloveBall.visible = false;
      } else if (activeEv.action === "throw") {
        if (activeEv.faceTo) {
          actor.rig.root.rotation.y = yawFromDelta(
            activeEv.faceTo[0] - pos[0],
            activeEv.faceTo[2] - pos[2],
            rotY
          );
        }
        applyThrowPose(actor, u01, 0.45, !ballVisible);
        actor.gloveBall.visible = false;
      } else if (activeEv.action === "catch") {
        applyCatchPose(actor, u01);
        actor.handBall.visible = false;
        actor.gloveBall.visible = u01 >= 0.5 && !ballVisible;
      } else if (activeEv.action === "tag") {
        applyTagPose(actor, u01);
        actor.handBall.visible = false;
        actor.gloveBall.visible = u01 >= 0.25 && !ballVisible;
      } else if (moved) {
        if (actor.rig.pose !== "run") setPawnPose(actor.rig, "run");
        if (actor.rig.batGroup) actor.rig.batGroup.visible = !batDropped;
        updatePawnAnimation(actor.rig, elapsed * activeEv.cadence, 0);
        actor.handBall.visible = activeEv.hasBallDuring && !ballVisible;
        actor.gloveBall.visible = false;
      } else {
        if (actor.rig.pose !== pose) setPawnPose(actor.rig, pose);
        updatePawnAnimation(actor.rig, elapsed, 0);
        actor.handBall.visible = holdingBall && !ballVisible;
        actor.gloveBall.visible = holdingGloveBall && !ballVisible;
      }
      continue;
    }

    // Idle / resting state between or after events
    actor.rig.root.visible = visible;
    actor.rig.root.position.set(pos[0], pos[1], pos[2]);
    actor.rig.root.rotation.y = rotY;

    if (batDropped) {
      if (actor.rig.pose !== "idle") setRunnerIdlePose(actor.rig);
      if (actor.rig.batGroup) actor.rig.batGroup.visible = false;
    } else {
      if (actor.rig.pose !== pose) setPawnPose(actor.rig, pose);
      if (actor.rig.batGroup) actor.rig.batGroup.visible = actor.rig.role === "batter";
    }
    updatePawnAnimation(actor.rig, elapsed, 0);
    actor.handBall.visible = holdingBall && !ballVisible;
    actor.gloveBall.visible = holdingGloveBall && !ballVisible;
  }

  // 4. Determine active resolution step, guides, umpire call, and scoreboard situation
  let activeStepIndex = -1;
  let activeStep: CompiledResolutionStepWindow | null = null;
  let activeGuides: CompiledGuide[] = [];
  let currentSituation: QuizSituation = compiled.initialSituation;
  let highlightBases: BaseKey[] = [];
  let highlightActors: string[] = compiled.actors.filter((a) => a.highlight).map((a) => a.id);
  let umpireCallText: string | null = null;
  let umpireCallType: "out" | "safe" | "foul" | "dead" | null = null;
  let celebrateActive = false;

  if (phase === "prompt") {
    const isFrozen = mode === "prompt_frozen";
    activeGuides = compiled.prompt.guides.filter((g) => {
      if (g.showWhen === "always") return true;
      if (g.showWhen === "frozen") return isFrozen;
      return !isFrozen;
    });
  } else {
    const steps = compiled.resolution.steps;
    for (let i = 0; i < steps.length; i++) {
      const st = steps[i];
      if (localSec >= st.startSec && localSec <= st.endSec) {
        activeStepIndex = i;
        activeStep = st;
        break;
      }
    }
    if (!activeStep && steps.length > 0) {
      activeStep = steps[steps.length - 1];
      activeStepIndex = steps.length - 1;
    }

    if (activeStep) {
      activeGuides = activeStep.guides;
      highlightBases = activeStep.highlightBases;
      if (activeStep.highlightActors.length > 0) {
        highlightActors = activeStep.highlightActors;
      }
      // Apply cumulative situation up to the active step (current step's patch triggers at mid-step or when step completes)
      if (activeStepIndex > 0) {
        currentSituation = steps[activeStepIndex - 1].situationAfter;
      }
      const stepProgress =
        (localSec - activeStep.startSec) / Math.max(0.01, activeStep.endSec - activeStep.startSec);
      if (stepProgress >= 0.55 || localSec >= compiled.resolution.durationSec - 0.05) {
        currentSituation = activeStep.situationAfter;
      }
      if (activeStep.celebrate && stepProgress >= 0.45) {
        celebrateActive = true;
      }

      if (activeStep.umpireCall && localSec >= activeStep.umpireCall.atSec) {
        umpireCallText = activeStep.umpireCall.label;
        umpireCallType = activeStep.umpireCall.type;
        const ump = actors.find((a) => a.id === activeStep?.umpireCall?.actorId || a.rig.role === "umpire");
        if (ump) {
          const callAge = localSec - activeStep.umpireCall.atSec;
          if (activeStep.umpireCall.type === "out") {
            applyUmpireOutGesture(ump.rig, callAge, 0, 0.14, 0.25);
          } else if (activeStep.umpireCall.type === "safe") {
            applyUmpireSafeGesture(ump.rig, callAge, 0, 0.22);
          } else {
            applyUmpireFoulPose(ump.rig, Math.min(1, callAge / 0.18), Math.PI);
          }
        }
      }
    }
  }

  // Keep umpire idle when not calling
  if (!umpireCallType) {
    const ump = actors.find((a) => a.rig.role === "umpire");
    if (ump) {
      applyUmpireIdlePose(ump.rig);
    }
  }

  return {
    phase,
    localSec,
    activeStepIndex,
    activeGuides,
    situation: currentSituation,
    highlightBases,
    highlightActors,
    umpireCallText,
    umpireCallType,
    ballVisible,
    ballPos,
    droppedBatVisible,
    droppedBatProgress,
    celebrateActive,
  };
}
