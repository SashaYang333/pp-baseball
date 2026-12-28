import type { SceneController } from "@/components/rules/3d/canvas/types";
import type { ScoreboardMetricKey } from "@/data/glossary";
import { buildScoreboardPayload, type StatSliderValues } from "../scoreboardAnalytics";

export function updateScoreboardDisplay(
  ctrl: SceneController,
  metricKey: ScoreboardMetricKey,
  statSliders: StatSliderValues
): void {
  const payload = buildScoreboardPayload(metricKey, statSliders);
  if (payload.kind === "classic") {
    ctrl.scoreboard.setState(payload.state);
  } else {
    ctrl.scoreboard.setAnalyticsDisplay(payload.display);
  }
}

export function setupScoreboardMode({
  ctrl,
  metricKey,
  statSliders,
  isNarrowViewport,
  transitionCamera,
}: {
  ctrl: SceneController;
  metricKey: ScoreboardMetricKey;
  statSliders: StatSliderValues;
  isNarrowViewport: boolean;
  transitionCamera: (
    ctrl: SceneController,
    rawCamPos: [number, number, number],
    rawCamLookAt: [number, number, number],
    hasExplicitMobileOverride: boolean
  ) => void;
}): void {
  const camPos: [number, number, number] = isNarrowViewport
    ? [0, 4.35, -7.8]
    : [0.35, 4.25, -9.8];
  const camTarget: [number, number, number] = isNarrowViewport
    ? [0, 4.1, -19.8]
    : [0.25, 4.1, -19.8];
  transitionCamera(ctrl, camPos, camTarget, true);
  ctrl.initialScoreboardState = { active: true, balls: 0, strikes: 0, outs: 0 };
  updateScoreboardDisplay(ctrl, metricKey, statSliders);
}
