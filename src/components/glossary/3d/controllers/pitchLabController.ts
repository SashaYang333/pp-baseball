import * as THREE from "three";
import { createBaseball3D } from "@/components/characters/3d";
import { createStrikeZone3D } from "@/components/games/shared/StrikeZoneMesh";
import { applyThrowPose } from "@/components/rules/3d/canvas/poses";
import type { SceneController } from "@/components/rules/3d/canvas/types";
import { spawnBaseballActor } from "@/components/shared/3d/spawnBaseballActor";
import { FIELD_COORDS } from "@/components/stadium/3d/StadiumField";
import { PITCH_PHYSICS_CONFIG } from "@/config/games";
import {
  applyPitchSpinRotation,
  buildPitchTrajectory,
  samplePitchPosition,
} from "@/lib/games/pitchPhysics";
import type { PitchTrajectory, PitchTypeId } from "@/lib/games/types";
import { disposeObject3D } from "@/lib/three/dispose";

export type PitchLabCameraAngle = "catcher" | "side" | "pitcher";

export interface PitchLabRuntime {
  group: THREE.Group;
  ball: THREE.Group;
  trajectory: PitchTrajectory | null;
  pitchType: PitchTypeId;
  elapsed: number;
  slowMo: boolean;
}

export function createPitchLabRuntime(
  scene: THREE.Scene,
  slowMo: boolean
): PitchLabRuntime {
  const group = new THREE.Group();
  group.visible = false;
  scene.add(group);

  const ball = createBaseball3D(0.92);
  ball.visible = false;
  scene.add(ball);

  return {
    group,
    ball,
    trajectory: null,
    pitchType: "four-seam",
    elapsed: 0,
    slowMo,
  };
}

export function resetPitchLabRuntime(pitchLab: PitchLabRuntime): void {
  disposeObject3D(pitchLab.group, { removeChildren: true });
  pitchLab.group.visible = false;
  pitchLab.ball.visible = false;
  pitchLab.trajectory = null;
}

export function getPitchLabCamera(
  angle: PitchLabCameraAngle,
  isNarrow: boolean
): { pos: [number, number, number]; target: [number, number, number] } {
  if (angle === "side") {
    return {
      pos: isNarrow ? [4.35, 1.18, -1.7] : [3.65, 1.08, -1.75],
      target: [-0.1, 0.64, -2.0],
    };
  }
  if (angle === "pitcher") {
    return {
      pos: isNarrow ? [-0.36, 1.56, -6.75] : [-0.36, 1.48, -6.05],
      target: [0, 0.56, 0.1],
    };
  }
  return {
    pos: isNarrow ? [0.12, 1.04, 2.95] : [0.12, 0.96, 2.35],
    target: [0, 0.56, -2.2],
  };
}

export function setupPitchLabMode({
  ctrl,
  pitchLab,
  pitchType,
  pitchLabAngle,
  isNarrowViewport,
  transitionCamera,
}: {
  ctrl: SceneController;
  pitchLab: PitchLabRuntime;
  pitchType: PitchTypeId;
  pitchLabAngle: PitchLabCameraAngle;
  isNarrowViewport: boolean;
  transitionCamera: (
    ctrl: SceneController,
    rawCamPos: [number, number, number],
    rawCamLookAt: [number, number, number],
    hasExplicitMobileOverride: boolean
  ) => void;
}): void {
  const spec = PITCH_PHYSICS_CONFIG[pitchType];
  const cam = getPitchLabCamera(pitchLabAngle, isNarrowViewport);
  transitionCamera(ctrl, cam.pos, cam.target, true);

  ctrl.activeActors.push(
    spawnBaseballActor({
      id: "lab-pitcher",
      role: "pitcher",
      team: "defense",
      position: [FIELD_COORDS.mound.x, FIELD_COORDS.mound.y, FIELD_COORDS.mound.z],
      rotationY: 0,
      pose: "action",
      parent: ctrl.actorsGroup,
    }),
    spawnBaseballActor({
      id: "lab-catcher",
      role: "catcher",
      team: "defense",
      position: [FIELD_COORDS.catcher.x, FIELD_COORDS.catcher.y, FIELD_COORDS.catcher.z],
      rotationY: Math.PI,
      pose: "action",
      parent: ctrl.actorsGroup,
    }),
    spawnBaseballActor({
      id: "lab-batter",
      role: "batter",
      team: "offense",
      position: [
        FIELD_COORDS.batterRightBox.x,
        FIELD_COORDS.batterRightBox.y,
        FIELD_COORDS.batterRightBox.z,
      ],
      rotationY: Math.PI * 0.5,
      pose: "action",
      parent: ctrl.actorsGroup,
    }),
    spawnBaseballActor({
      id: "lab-umpire",
      role: "umpire",
      team: "umpire",
      position: [FIELD_COORDS.umpire.x, FIELD_COORDS.umpire.y, FIELD_COORDS.umpire.z],
      rotationY: Math.PI,
      pose: "idle",
      parent: ctrl.actorsGroup,
    })
  );

  const sz = createStrikeZone3D({ showGrid: true });
  sz.setOpacity(0.95);
  pitchLab.group.add(sz.group);

  const targetX = 0.04;
  const targetY = 0.54;
  const traj = buildPitchTrajectory({
    pitchType,
    targetX,
    targetY,
    breakMultiplier: 1.08,
  });
  pitchLab.trajectory = traj;
  pitchLab.pitchType = pitchType;
  pitchLab.elapsed = 0;

  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= 36; i++) {
    pts.push(samplePitchPosition(traj, (i / 36) * 1.05));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  const tubeGeom = new THREE.TubeGeometry(curve, 44, 0.022, 10, false);
  const tubeMat = new THREE.MeshBasicMaterial({
    color: spec.color,
    transparent: true,
    opacity: 0.85,
  });
  pitchLab.group.add(new THREE.Mesh(tubeGeom, tubeMat));

  const ringGeom = new THREE.RingGeometry(0.04, 0.075, 24);
  const ringMat = new THREE.MeshBasicMaterial({
    color: spec.color,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.92,
  });
  const targetMarker = new THREE.Mesh(ringGeom, ringMat);
  targetMarker.position.set(targetX, targetY, 0.01);
  pitchLab.group.add(targetMarker);

  if (pitchType !== "four-seam") {
    const refTraj = buildPitchTrajectory({
      pitchType: "four-seam",
      targetX,
      targetY,
    });
    const dotGeom = new THREE.SphereGeometry(0.015, 8, 8);
    const dotMat = new THREE.MeshBasicMaterial({
      color: "#FFFFFF",
      transparent: true,
      opacity: 0.52,
    });
    for (let i = 1; i <= 22; i++) {
      const u = (i / 22) * 1.02;
      const dot = new THREE.Mesh(dotGeom, dotMat);
      dot.position.copy(samplePitchPosition(refTraj, u));
      pitchLab.group.add(dot);
    }
  }

  pitchLab.group.visible = true;
  ctrl.scoreboard.setState({ active: false, balls: 0, strikes: 0, outs: 0 });
}

export function stepPitchLabFrame(
  ctrl: SceneController,
  pitchLab: PitchLabRuntime,
  dt: number,
  tmpBallPos: THREE.Vector3
): void {
  if (!pitchLab.trajectory) return;

  const speedRate = pitchLab.slowMo ? 0.35 : 0.78;
  const cycleSec = Math.max(1.8, pitchLab.trajectory.flightDuration + 1.15);
  pitchLab.elapsed += dt * speedRate;
  const cycleT = (pitchLab.elapsed % cycleSec) / cycleSec;

  const pitcher = ctrl.activeActors.find((a) => a.rig.role === "pitcher");
  const catcher = ctrl.activeActors.find((a) => a.rig.role === "catcher");
  const releaseU = 0.24;
  const plateArriveU = Math.min(0.86, releaseU + pitchLab.trajectory.flightDuration / cycleSec);

  if (pitcher) {
    applyThrowPose(pitcher, cycleT, releaseU, true);
    pitcher.handBall.visible = cycleT < releaseU;
  }

  if (cycleT < releaseU) {
    pitchLab.ball.visible = false;
    if (catcher) catcher.gloveBall.visible = false;
  } else if (cycleT <= plateArriveU + 0.06) {
    const flightU = (cycleT - releaseU) / Math.max(0.01, plateArriveU - releaseU);
    samplePitchPosition(pitchLab.trajectory, Math.min(1.22, flightU), tmpBallPos);
    pitchLab.ball.visible = true;
    pitchLab.ball.position.copy(tmpBallPos);
    applyPitchSpinRotation(pitchLab.ball, pitchLab.pitchType, dt * speedRate * 1.4);
    if (catcher) catcher.gloveBall.visible = false;
  } else {
    pitchLab.ball.visible = false;
    if (catcher) catcher.gloveBall.visible = true;
  }
}
