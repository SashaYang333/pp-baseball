import {
  applyUmpireOutGesture,
  applyUmpireSafeGesture,
} from "@/components/rules/3d/actorMotionPresets";
import type { SceneController } from "@/components/rules/3d/canvas/types";
import { applyUmpireIdlePose } from "@/components/shared/3d/umpirePose";
import { FIELD_COORDS } from "@/components/stadium/3d/StadiumField";
import type { UmpireCallTimelineEvent } from "@/data/glossary/sceneSchema";
import { resolveSpot } from "./resolveTimelineScene";
import type { CompiledPlayTimeline } from "./timelineTypes";

/**
 * Syncs umpire gesture, callout bubble visibility, and scoreboard count deltas.
 * Returns the updated `scoreKey` so the caller only writes scoreboard state on change.
 */
export function updateUmpireAndScoreboard(
  compiled: CompiledPlayTimeline,
  ctrl: SceneController,
  playTime: number,
  badgeEls: Record<string, HTMLDivElement | null>,
  lastAppliedScoreKey: string
): string {
  const umpire = ctrl.activeActors.find((a) => a.rig.role === "umpire");
  const outEl = badgeEls["umpire-out"];
  const safeEl = badgeEls["umpire-safe"];

  let activeCall: UmpireCallTimelineEvent | null = null;
  let appliedOutsDelta = 0;
  let appliedRunsDelta = 0;

  for (const ev of compiled.umpireEvents) {
    const dur = ev.duration ?? 1.55;
    if (playTime >= ev.at) {
      if (ev.outsDelta) appliedOutsDelta += ev.outsDelta;
      if (ev.runsDelta) appliedRunsDelta += ev.runsDelta;
    }
    if (playTime >= ev.at && playTime < ev.at + dur) {
      activeCall = ev;
    }
  }

  if (umpire) {
    const lookSpot = activeCall?.face
      ? resolveSpot(activeCall.face)
      : compiled.umpireEvents[0]?.face
        ? resolveSpot(compiled.umpireEvents[0].face)
        : null;
    const umpYaw = lookSpot
      ? Math.atan2(
          lookSpot[0] - FIELD_COORDS.umpire.x,
          lookSpot[2] - FIELD_COORDS.umpire.z
        )
      : Math.PI;

    if (!activeCall) {
      applyUmpireIdlePose(umpire.rig);
      umpire.rig.root.rotation.y = umpYaw;
    } else {
      umpire.rig.root.rotation.y = umpYaw;
      const safeDur = Math.max(0.01, compiled.duration);
      const u = playTime / safeDur;
      const startU = activeCall.at / safeDur;
      if (activeCall.call === "OUT") {
        applyUmpireOutGesture(umpire.rig, u, startU, 0.045, 0.085);
      } else {
        applyUmpireSafeGesture(umpire.rig, u, startU, 0.065);
      }
    }
  }

  if (outEl) {
    if (activeCall?.call === "OUT") {
      outEl.style.display = "";
      const txt = outEl.querySelector<HTMLElement>("[data-badge-text]");
      if (txt) txt.textContent = activeCall.label ?? "OUT!";
    } else {
      outEl.style.display = "none";
    }
  }

  if (safeEl) {
    if (activeCall?.call === "SAFE") {
      safeEl.style.display = "";
      const txt = safeEl.querySelector<HTMLElement>("[data-badge-text]");
      if (txt) txt.textContent = activeCall.label ?? "SAFE!";
    } else {
      safeEl.style.display = "none";
    }
  }

  if (ctrl.initialScoreboardState.active) {
    const nextOuts = Math.min(3, ctrl.initialScoreboardState.outs + appliedOutsDelta);
    const scoreKey = `${nextOuts}:${appliedRunsDelta}`;
    if (scoreKey !== lastAppliedScoreKey) {
      const nextAwayInnings = ctrl.initialScoreboardState.awayInnings
        ? [...ctrl.initialScoreboardState.awayInnings]
        : undefined;
      if (nextAwayInnings && appliedRunsDelta > 0) {
        const innIdx = Math.max(0, (ctrl.initialScoreboardState.inning ?? 1) - 1);
        nextAwayInnings[innIdx] = (nextAwayInnings[innIdx] ?? 0) + appliedRunsDelta;
      }
      ctrl.scoreboard.setState({
        ...ctrl.initialScoreboardState,
        outs: nextOuts,
        awayInnings: nextAwayInnings,
      });
      return scoreKey;
    }
  }

  return lastAppliedScoreKey;
}
