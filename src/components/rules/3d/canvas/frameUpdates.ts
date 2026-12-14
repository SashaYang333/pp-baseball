import * as THREE from "three";
import { setPawnPose, updatePawnAnimation } from "@/components/characters/3d";
import { FIELD_COORDS } from "@/components/stadium/3d/StadiumField";
import type { BallFlightSample } from "../StadiumEffects";
import type { SlideChoreography } from "../slideChoreography";
import { updateDroppedBatToss } from "./poses";
import {
  UMPIRE_BUBBLE_BASE,
  UMPIRE_TAIL_BASE,
  type FloatingBadgeItem,
  type SceneController,
} from "./types";

export function computeFloatingBadges(choreography: SlideChoreography): FloatingBadgeItem[] {
  const list: FloatingBadgeItem[] = [];
  choreography.actors.forEach((a) => {
    if (a.badge) {
      list.push({
        id: `actor-${a.id}`,
        label: a.badge,
        anchor: new THREE.Vector3(a.position[0], a.position[1] + 1.45, a.position[2]),
        kind: a.badgeKind ?? (a.role === "umpire" ? "umpire-speech" : "actor"),
      });
    }
  });
  if (choreography.baseBadges) {
    (
      Object.entries(choreography.baseBadges) as Array<
        [keyof typeof choreography.baseBadges, string]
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
  if (choreography.fieldBadges) {
    choreography.fieldBadges.forEach((b) => {
      list.push({
        id: `field-${b.id}`,
        label: b.label,
        anchor: new THREE.Vector3(b.position[0], b.position[1], b.position[2]),
        kind: "base",
      });
    });
  }
  if (choreography.runnerPath?.badge) {
    const firstWp = choreography.runnerPath.waypoints[0];
    list.push({
      id: "runner-live",
      label: choreography.runnerPath.badge,
      anchor: new THREE.Vector3(firstWp[0], firstWp[1] + 1.45, firstWp[2]),
      kind: "runner",
    });
  }
  if (choreography.umpireOutCall || choreography.ballArc?.flyOutSequence?.length) {
    list.push({
      id: "umpire-out",
      label:
        typeof choreography.umpireOutCall === "string" ? choreography.umpireOutCall : "OUT!",
      anchor: new THREE.Vector3(FIELD_COORDS.umpire.x, 1.55, FIELD_COORDS.umpire.z),
      kind: "umpire-out",
    });
  }
  if (choreography.umpireSafeCall) {
    list.push({
      id: "umpire-safe",
      label:
        typeof choreography.umpireSafeCall === "string" ? choreography.umpireSafeCall : "SAFE!",
      anchor: new THREE.Vector3(FIELD_COORDS.umpire.x, 1.55, FIELD_COORDS.umpire.z),
      kind: "umpire-safe",
    });
  }
  if (choreography.ballArc?.pitchSequence?.length || choreography.ballArc?.kind === "foul") {
    list.push({
      id: "umpire-call",
      label: choreography.ballArc?.kind === "foul" ? "FOUL BALL!" : "Strike!",
      anchor: new THREE.Vector3(FIELD_COORDS.umpire.x + 0.28, 1.56, FIELD_COORDS.umpire.z),
      kind: "umpire-speech",
    });
  }
  return list;
}

export function updateCameraMotion(ctrl: SceneController, dt: number): void {
  const { camera, controls } = ctrl;
  if (ctrl.cameraIntro.active) {
    ctrl.cameraIntro.elapsed += dt;
    const intro = ctrl.cameraIntro;
    if (intro.elapsed < intro.holdSeconds) {
      camera.position.copy(intro.fromPos);
      controls.target.copy(intro.fromTarget);
    } else {
      const t = Math.min(
        1,
        (intro.elapsed - intro.holdSeconds) / Math.max(0.01, intro.durationSeconds)
      );
      const s = t * t * (3 - 2 * t);
      camera.position.lerpVectors(intro.fromPos, ctrl.targetCamPos, s);
      controls.target.lerpVectors(intro.fromTarget, ctrl.targetLookAt, s);
      if (t >= 1) {
        intro.active = false;
      }
    }
  } else if (ctrl.camTransition.active) {
    ctrl.camTransition.elapsed += dt;
    const tr = ctrl.camTransition;
    const t = Math.min(1, tr.elapsed / Math.max(0.01, tr.duration));
    const s = t * t * (3 - 2 * t);
    camera.position.lerpVectors(tr.fromPos, ctrl.targetCamPos, s);
    controls.target.lerpVectors(tr.fromTarget, ctrl.targetLookAt, s);
    if (t >= 1) {
      tr.active = false;
    }
  }
}

export function updateRunnerState(
  ctrl: SceneController,
  dt: number,
  elapsed: number,
  badgeItems: FloatingBadgeItem[],
  badgeEls: Record<string, HTMLDivElement | null>
): void {
  const rs = ctrl.runnerState;
  if (!rs) return;
  rs.elapsed += dt;
  const wps = rs.preset.waypoints;
  if (wps.length < 2) return;

  const cycleIdx = Math.floor(rs.elapsed / rs.preset.duration);
  const cycleT = (rs.elapsed % rs.preset.duration) / rs.preset.duration;
  const startU = rs.preset.startU ?? 0;
  const arriveU = rs.preset.arriveU ?? 1;
  const celebrateUntilU = rs.preset.celebrateUntilU ?? arriveU;
  const runnerBadge = badgeItems.find((bItem) => bItem.kind === "runner");
  const badgeEl = runnerBadge ? badgeEls[runnerBadge.id] : null;

  if (rs.droppedBat) {
    updateDroppedBatToss(rs.droppedBat, cycleT, startU, 0.96);
  }

  if (cycleT < startU) {
    rs.rig.root.visible = false;
    if (badgeEl) badgeEl.style.display = "none";
  } else if (cycleT < arriveU) {
    rs.rig.root.visible = true;
    setPawnPose(rs.rig, "run");
    const runT = (cycleT - startU) / Math.max(0.01, arriveU - startU);
    const totalSegs = wps.length - 1;
    const scaled = runT * totalSegs;
    const segIdx = Math.min(Math.floor(scaled), totalSegs - 1);
    const segT = scaled - segIdx;

    const a = wps[segIdx];
    const b = wps[segIdx + 1];
    const nx = a[0] + (b[0] - a[0]) * segT;
    const ny = a[1] + (b[1] - a[1]) * segT;
    const nz = a[2] + (b[2] - a[2]) * segT;

    rs.rig.root.position.set(nx, ny, nz);
    rs.rig.root.rotation.y = Math.atan2(b[0] - a[0], b[2] - a[2]);
    updatePawnAnimation(rs.rig, elapsed * (rs.preset.celebrateWhileRunning ? 1.15 : 1.4));
    if (rs.preset.celebrateWhileRunning) {
      // Raise right arm high in a celebratory homerun trot
      rs.rig.rightHandAnchor.position.set(-0.4, 0.88, 0.16);
    }

    if (runnerBadge) {
      runnerBadge.anchor.set(nx, ny + 1.45, nz);
    }
    if (badgeEl) {
      badgeEl.style.display = "";
      badgeEl.textContent = rs.preset.badge ?? "跑垒中";
    }
  } else if (cycleT < celebrateUntilU) {
    const homeWp = wps[wps.length - 1];
    rs.rig.root.visible = true;
    rs.rig.root.position.set(homeWp[0], homeWp[1], homeWp[2]);
    rs.rig.root.rotation.y = 0;
    setPawnPose(rs.rig, "celebrate");
    updatePawnAnimation(rs.rig, elapsed * 1.6);

    if (rs.celebratedCycle !== cycleIdx) {
      rs.celebratedCycle = cycleIdx;
      ctrl.effects.triggerFireworks();
    }
    if (runnerBadge) {
      runnerBadge.anchor.set(homeWp[0], homeWp[1] + 1.55, homeWp[2]);
    }
    if (badgeEl) {
      badgeEl.style.display = "";
      badgeEl.textContent = "+1 分！";
    }
  } else if (rs.preset.exitTo) {
    const homeWp = wps[wps.length - 1];
    const exitWp = rs.preset.exitTo;
    const exitT = (cycleT - celebrateUntilU) / Math.max(0.01, 1 - celebrateUntilU);
    if (exitT > 0.85) {
      rs.rig.root.visible = false;
      if (badgeEl) badgeEl.style.display = "none";
    } else {
      const walkT = exitT / 0.85;
      const nx = homeWp[0] + (exitWp[0] - homeWp[0]) * walkT;
      const ny = homeWp[1] + (exitWp[1] - homeWp[1]) * walkT;
      const nz = homeWp[2] + (exitWp[2] - homeWp[2]) * walkT;
      rs.rig.root.visible = true;
      rs.rig.root.position.set(nx, ny, nz);
      rs.rig.root.rotation.y = Math.atan2(exitWp[0] - homeWp[0], exitWp[2] - homeWp[2]);
      setPawnPose(rs.rig, "run");
      updatePawnAnimation(rs.rig, elapsed * 1.2);
      if (badgeEl) badgeEl.style.display = "none";
    }
  }
}

export function updateScoreboardAndUmpireBadges(
  ctrl: SceneController,
  ballFlight: BallFlightSample,
  dt: number,
  elapsed: number,
  badgeEls: Record<string, HTMLDivElement | null>
): void {
  if (
    ctrl.initialScoreboardState.active &&
    ballFlight.active &&
    ballFlight.highlightSubU === undefined &&
    ballFlight.kind === "homerun" &&
    ballFlight.cyclePhase >= ballFlight.flyEndU
  ) {
    if (!ctrl.isHomeRunScreenOn) {
      ctrl.bleachers.triggerWave();
    } else if (
      ballFlight.cyclePhase >= 0.65 &&
      ballFlight.cyclePhase - dt / Math.max(0.1, ballFlight.cycleDuration) < 0.65
    ) {
      // Second wave of stadium cheering as the runner rounds 3B and heads home
      ctrl.bleachers.triggerWave();
    }
    ctrl.scoreboard.setHomeRunAnimation(elapsed);
    ctrl.isHomeRunScreenOn = true;
  } else if (ctrl.isHomeRunScreenOn) {
    ctrl.scoreboard.setState(ctrl.initialScoreboardState);
    ctrl.isHomeRunScreenOn = false;
  }

  if (ctrl.celebrateBanner) {
    ctrl.scoreboard.setCelebrationBanner(
      elapsed,
      ctrl.celebrateBanner.main,
      ctrl.celebrateBanner.sub
    );
  }

  if (ctrl.initialScoreboardState.active && ctrl.actorPaths?.["off-r3"] && ballFlight.active) {
    if (ballFlight.cyclePhase >= 0.545) {
      if (!ctrl.isUniformsScoreUpdated) {
        ctrl.scoreboard.setState({
          ...ctrl.initialScoreboardState,
          awayInnings: [0, 1, 0, 2, 1, 0, 0, 0, 0],
          awayHits: 7,
        });
        ctrl.isUniformsScoreUpdated = true;
      }
    } else if (ctrl.isUniformsScoreUpdated) {
      ctrl.scoreboard.setState(ctrl.initialScoreboardState);
      ctrl.isUniformsScoreUpdated = false;
    }
  } else if (
    ballFlight.active &&
    ((ballFlight.pitchSeqSubU !== undefined && ballFlight.pitchSeqIndex !== undefined) ||
      (ballFlight.kind === "foul" && ballFlight.foulCallU !== undefined))
  ) {
    const isFoul = ballFlight.kind === "foul";
    const seqPose = ballFlight.pitchSeqUmpirePose;
    const isWalkOrHbp = seqPose === "walk" || seqPose === "hbp";
    const callStartU = isWalkOrHbp
      ? (ballFlight.pitchSeqPitchEndU ?? 0.2) + (seqPose === "hbp" ? 0.04 : 0.02)
      : ballFlight.pitchSeqPitchEndU !== undefined
        ? ballFlight.pitchSeqPitchEndU + 0.02
        : 0.72;
    const subU = ballFlight.pitchSeqSubU ?? 0;
    const isStrikeoutPhase = Boolean(ballFlight.pitchSeqStrikeoutCall && subU >= callStartU + 0.22);
    const seqCalled = isFoul
      ? ballFlight.cyclePhase >= (ballFlight.foulCallU ?? 1)
      : subU >= callStartU &&
        (!isWalkOrHbp || subU < 0.72) &&
        (!ballFlight.pitchSeqStrikeoutCall || subU < 0.96);
    const callText = isFoul
      ? "FOUL BALL!"
      : isStrikeoutPhase
        ? (ballFlight.pitchSeqStrikeoutCall ?? "Batter out!")
        : (ballFlight.pitchSeqCall ?? "Strike!");
    const bubbleColors = isStrikeoutPhase
      ? { bg: "bg-[#E63946]", text: "text-white" }
      : seqPose === "walk"
        ? { bg: "bg-emerald-400", text: "text-[#1D3557]" }
        : isFoul || seqPose === "hbp" || ballFlight.pitchSeqIsStrike
          ? { bg: "bg-amber-400", text: "text-[#1D3557]" }
          : { bg: "bg-white", text: "text-[#1D3557]" };

    const callBadgeEl = badgeEls["umpire-call"];
    if (callBadgeEl) {
      callBadgeEl.style.display = seqCalled ? "" : "none";
      if (seqCalled) {
        const textEl = callBadgeEl.querySelector<HTMLElement>("[data-badge-text]");
        const tailEl = callBadgeEl.querySelector<HTMLElement>("[data-badge-tail]");
        if (textEl) textEl.textContent = callText;
        if (tailEl) {
          tailEl.className = `${UMPIRE_TAIL_BASE} ${bubbleColors.bg}`;
        }
        callBadgeEl.className = `absolute left-0 top-0 whitespace-nowrap transition-opacity duration-150 ${UMPIRE_BUBBLE_BASE} ${bubbleColors.bg} ${bubbleColors.text}`;
      }
    }

    if (!isFoul) {
      const bCount = isWalkOrHbp
        ? (ballFlight.pitchSeqBalls ?? 0)
        : seqCalled
          ? (ballFlight.pitchSeqBalls ?? 0)
          : (ballFlight.pitchSeqPrevBalls ?? 0);
      const sCount = isStrikeoutPhase
        ? 0
        : isWalkOrHbp
          ? (ballFlight.pitchSeqStrikes ?? 0)
          : seqCalled
            ? (ballFlight.pitchSeqStrikes ?? 0)
            : (ballFlight.pitchSeqPrevStrikes ?? 0);
      const oCount = isStrikeoutPhase
        ? (ballFlight.pitchSeqOutsAfter ?? ballFlight.pitchSeqPrevOuts ?? 0)
        : (ballFlight.pitchSeqPrevOuts ?? ctrl.initialScoreboardState.outs);
      const seqKey = `${bCount}-${sCount}-${oCount}`;
      if (ctrl.lastPitchSeqKey !== seqKey) {
        ctrl.lastPitchSeqKey = seqKey;
        ctrl.scoreboard.setState({
          ...ctrl.initialScoreboardState,
          balls: bCount,
          strikes: sCount,
          outs: oCount,
        });
      }
    }
  } else if (ballFlight.active && ballFlight.flyOutSubU !== undefined) {
    const outCalled = ballFlight.flyOutSubU >= 0.56 && ballFlight.flyOutSubU < 0.92;
    const outBadgeEl = badgeEls["umpire-out"];
    if (outBadgeEl) {
      outBadgeEl.style.display = outCalled ? "" : "none";
      if (outCalled) {
        const textEl = outBadgeEl.querySelector<HTMLElement>("[data-badge-text]");
        if (textEl) textEl.textContent = ballFlight.flyOutUmpireCall ?? "OUT!";
      }
    }
    const outsCount = outCalled
      ? (ballFlight.flyOutOutsAfter ?? 0)
      : ballFlight.flyOutSubU >= 0.92
        ? (ballFlight.flyOutOutsAfter ?? 0)
        : (ballFlight.flyOutPrevOuts ?? 0);
    const seqKey = `fly-${ballFlight.flyOutSeqIndex ?? 0}-${outsCount}`;
    if (ctrl.lastPitchSeqKey !== seqKey) {
      ctrl.lastPitchSeqKey = seqKey;
      ctrl.scoreboard.setState({
        ...ctrl.initialScoreboardState,
        outs: outsCount,
      });
    }
  } else if (ballFlight.kind === "tag-up" && ballFlight.active) {
    const uPhase = ballFlight.cyclePhase;
    const safeBadgeEl = badgeEls["umpire-safe"];
    if (safeBadgeEl) {
      safeBadgeEl.style.display = uPhase >= 0.64 ? "" : "none";
    }
    const outsCount = uPhase >= ballFlight.flyEndU ? 1 : 0;
    const runsCount = uPhase >= 0.62 ? 1 : 0;
    const tuKey = `tu-${outsCount}-${runsCount}`;
    if (ctrl.lastPitchSeqKey !== tuKey) {
      ctrl.lastPitchSeqKey = tuKey;
      const nextAwayInnings = [
        ...(ctrl.initialScoreboardState.awayInnings ?? [0, 0, 0, 0, 0, 0, 0, 0, 0]),
      ];
      nextAwayInnings[0] = runsCount;
      ctrl.scoreboard.setState({
        ...ctrl.initialScoreboardState,
        outs: outsCount,
        awayInnings: nextAwayInnings,
      });
    }
  } else if (ballFlight.highlightSubU !== undefined && ballFlight.active) {
    const seqIdx = ballFlight.highlightSeqIndex ?? 0;
    const subU = ballFlight.highlightSubU;
    const isHR = ballFlight.highlightKind === "homerun";
    const ballClearedFence = isHR && subU >= 0.27;
    if (ballClearedFence) {
      if (!ctrl.isHomeRunScreenOn) {
        ctrl.effects.triggerFireworks("light");
        ctrl.bleachers.triggerWave();
        ctrl.isHomeRunScreenOn = true;
      }
      ctrl.scoreboard.setHomeRunAnimation(elapsed, true);
    } else {
      if (ctrl.isHomeRunScreenOn) {
        ctrl.isHomeRunScreenOn = false;
        ctrl.lastPitchSeqKey = "";
      }
      const hitsCount = isHR
        ? subU >= 0.27
          ? (ballFlight.highlightHitsAfter ?? 2)
          : (ballFlight.highlightPrevHits ?? 1)
        : subU >= 0.44
          ? (ballFlight.highlightHitsAfter ?? 1)
          : (ballFlight.highlightPrevHits ?? 0);
      const runsCount = isHR
        ? subU >= 0.72
          ? (ballFlight.highlightRunsAfter ?? 4)
          : subU >= 0.58
            ? 3
            : subU >= 0.44
              ? 2
              : subU >= 0.32
                ? 1
                : (ballFlight.highlightPrevRuns ?? 0)
        : 0;
      const hlKey = `hl-${seqIdx}-${hitsCount}-${runsCount}`;
      if (ctrl.lastPitchSeqKey !== hlKey) {
        ctrl.lastPitchSeqKey = hlKey;
        const nextAwayInnings = [
          ...(ctrl.initialScoreboardState.awayInnings ?? [0, 0, 0, 0, 0, 0, 0, 0, 0]),
        ];
        nextAwayInnings[0] = runsCount;
        ctrl.scoreboard.setState({
          ...ctrl.initialScoreboardState,
          awayInnings: nextAwayInnings,
          awayHits: hitsCount,
        });
      }
    }
  } else if (
    ctrl.umpireOutCall &&
    ballFlight.relay2EndU !== undefined &&
    ballFlight.active
  ) {
    const out1U = ballFlight.relayEndU + 0.02;
    const out2U = ballFlight.relay2EndU + 0.02;
    const uPhase = ballFlight.cyclePhase;
    const outsCount =
      uPhase >= out2U
        ? ctrl.initialScoreboardState.outs + 2
        : uPhase >= out1U
          ? ctrl.initialScoreboardState.outs + 1
          : ctrl.initialScoreboardState.outs;
    const outBadgeEl = badgeEls["umpire-out"];
    if (outBadgeEl) {
      if (uPhase >= out1U) {
        outBadgeEl.style.display = "";
        const textEl = outBadgeEl.querySelector<HTMLElement>("[data-badge-text]");
        if (textEl) textEl.textContent = "OUT!";
      } else {
        outBadgeEl.style.display = "none";
      }
    }
    const dpKey = `dp-${outsCount}`;
    if (ctrl.lastPitchSeqKey !== dpKey) {
      ctrl.lastPitchSeqKey = dpKey;
      ctrl.scoreboard.setState({
        ...ctrl.initialScoreboardState,
        outs: outsCount,
      });
    }
  } else if (
    ctrl.umpireOutCall &&
    (ctrl.actorPaths?.["def-1B"]?.catchAtRelayEnd || ballFlight.kind === "caught-stealing") &&
    ballFlight.active
  ) {
    const outCallU =
      ballFlight.relayEndU + (ballFlight.kind === "caught-stealing" ? 0.08 : 0.06);
    const outBadgeEl = badgeEls["umpire-out"];
    if (outBadgeEl) {
      outBadgeEl.style.display = ballFlight.cyclePhase >= outCallU ? "" : "none";
    }
    if (ballFlight.cyclePhase >= outCallU) {
      if (!ctrl.isUniformsScoreUpdated) {
        ctrl.scoreboard.setState({
          ...ctrl.initialScoreboardState,
          outs: ctrl.initialScoreboardState.outs + 1,
        });
        ctrl.isUniformsScoreUpdated = true;
      }
    } else if (ctrl.isUniformsScoreUpdated) {
      ctrl.scoreboard.setState(ctrl.initialScoreboardState);
      ctrl.isUniformsScoreUpdated = false;
    }
  } else if (ctrl.umpireSafeCall && ballFlight.active) {
    const safeCallU = ballFlight.relayEndU + 0.08;
    const safeBadgeEl = badgeEls["umpire-safe"];
    if (safeBadgeEl) {
      safeBadgeEl.style.display = ballFlight.cyclePhase >= safeCallU ? "" : "none";
    }
  }
}

export function projectFloatingBadges(
  ctrl: SceneController | null,
  camera: THREE.PerspectiveCamera,
  container: HTMLDivElement,
  badgeItems: FloatingBadgeItem[],
  badgeEls: Record<string, HTMLDivElement | null>,
  projVec: THREE.Vector3
): void {
  const cw = container.clientWidth;
  const ch = container.clientHeight;
  badgeItems.forEach((item) => {
    const el = badgeEls[item.id];
    if (!el) return;
    if (item.id.startsWith("actor-") && ctrl) {
      const actor = ctrl.activeActors.find((a) => `actor-${a.id}` === item.id);
      if (actor) {
        item.anchor.set(
          actor.rig.root.position.x,
          actor.rig.root.position.y + 1.45,
          actor.rig.root.position.z
        );
      }
    }
    projVec.copy(item.anchor).project(camera);
    if (projVec.z > 1) {
      el.style.opacity = "0";
      return;
    }
    const sx = (projVec.x * 0.5 + 0.5) * cw;
    const sy = (-projVec.y * 0.5 + 0.5) * ch;
    el.style.opacity = "1";
    el.style.transform = `translate3d(${sx}px, ${sy}px, 0) translate(-50%, -100%)`;
  });
}
