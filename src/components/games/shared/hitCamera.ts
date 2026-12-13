import * as THREE from "three";

const tmpTargetPos = new THREE.Vector3();
const tmpTargetLook = new THREE.Vector3();

export interface CameraPresetLike {
  position: readonly [number, number, number];
  lookAt: readonly [number, number, number];
  fov: number;
}

/**
 * Smoothly tracks a batted ball in flight for both Game 2 (Batting) and Game 3 (Pitching).
 * Keeps the ball clearly framed from contact through landing without clipping past the lens.
 */
export function stepHitBallCameraTrack(params: {
  camera: THREE.PerspectiveCamera;
  camLook: THREE.Vector3;
  ballPos: THREE.Vector3;
  preset: CameraPresetLike;
  dt: number;
  variant: "batting-hit" | "batting-hr" | "pitching-hit";
  targetX?: number;
}) {
  const { camera, camLook, ballPos, preset, dt, variant, targetX = 0 } = params;

  const isPortrait = camera.aspect < 1;
  let targetFov = preset.fov;
  let speed = 6.0;

  if (isPortrait) {
    // Portrait/mobile has narrow horizontal FOV: widen vertical FOV, pull higher/behind the play,
    // and track the ball center tightly so it stays framed from contact to landing.
    const portraitFov = THREE.MathUtils.clamp(preset.fov + (1 - camera.aspect) * 38, 58, 66);
    if (variant === "batting-hr") {
      tmpTargetPos.set(THREE.MathUtils.clamp(-targetX * 0.16, -2.2, 2.2), 4.6, 5.8);
      tmpTargetLook.set(
        ballPos.x * 0.96,
        Math.max(0.7, ballPos.y * 0.88),
        ballPos.z * 0.95
      );
      targetFov = portraitFov;
      speed = 8.0;
    } else if (variant === "batting-hit") {
      tmpTargetPos.set(
        THREE.MathUtils.clamp(ballPos.x * 0.18, -1.6, 1.6),
        Math.max(preset.position[1] + 1.2, 2.6),
        Math.max(preset.position[2] + 0.6, 2.8)
      );
      tmpTargetLook.set(
        ballPos.x * 0.96,
        Math.max(0.55, ballPos.y * 0.88),
        ballPos.z
      );
      targetFov = portraitFov - 2;
      speed = 8.5;
    } else {
      // Pitching POV: pull behind the max hit depth (-14.7) and elevated so the ball never passes behind the lens
      tmpTargetPos.set(
        THREE.MathUtils.clamp(-ballPos.x * 0.18, -2.0, 2.0),
        5.4,
        -17.5
      );
      tmpTargetLook.set(
        ballPos.x * 0.96,
        Math.max(0.65, ballPos.y * 0.88),
        ballPos.z * 0.94
      );
      targetFov = portraitFov;
      speed = 8.5;
    }
  } else if (variant === "batting-hr") {
    const sideSign = targetX > 2 ? -1 : 1;
    tmpTargetPos.set(sideSign * 6.8, 3.3, 4.4);
    tmpTargetLook.set(
      ballPos.x * 0.52,
      Math.max(0.85, ballPos.y * 0.42),
      Math.max(-14.5, ballPos.z * 0.58)
    );
    targetFov = 46;
    speed = 5.0;
  } else if (variant === "batting-hit") {
    tmpTargetPos.set(
      preset.position[0] + THREE.MathUtils.clamp(ballPos.x * 0.14, -0.85, 0.85),
      Math.max(preset.position[1] + 0.55, 1.5),
      Math.min(preset.position[2] - 0.4, 1.7)
    );
    tmpTargetLook.set(
      ballPos.x * 0.82,
      Math.max(0.55, ballPos.y * 0.68),
      ballPos.z
    );
    targetFov = 42;
    speed = 6.0;
  } else {
    // Pitching POV: pull up and slightly behind/outward so balls hit toward -Z stay cleanly framed
    const sideSign = ballPos.x >= 0 ? -1 : 1;
    tmpTargetPos.set(
      sideSign * 4.8,
      Math.max(preset.position[1] + 1.85, 3.4),
      Math.min(preset.position[2] - 1.6, -9.2)
    );
    tmpTargetLook.set(
      ballPos.x * 0.72,
      Math.max(0.65, ballPos.y * 0.55),
      THREE.MathUtils.clamp(ballPos.z * 0.78, -14, 1.5)
    );
    targetFov = 48;
    speed = 5.2;
  }

  const alpha = 1 - Math.exp(-dt * speed);
  camera.position.lerp(tmpTargetPos, alpha);
  camLook.lerp(tmpTargetLook, alpha);
  camera.lookAt(camLook);
  if (Math.abs(camera.fov - targetFov) > 0.05) {
    camera.fov = THREE.MathUtils.lerp(camera.fov, targetFov, alpha);
    camera.updateProjectionMatrix();
  }
}

/**
 * Smoothly returns camera position, lookAt, and FOV back to the active preset.
 * Returns true once converged within threshold.
 */
export function stepCameraReturnToPreset(params: {
  camera: THREE.PerspectiveCamera;
  camLook: THREE.Vector3;
  preset: CameraPresetLike;
  dt: number;
  speed?: number;
}): boolean {
  const { camera, camLook, preset, dt, speed = 6.5 } = params;
  const alpha = 1 - Math.exp(-dt * speed);

  tmpTargetPos.set(...preset.position);
  tmpTargetLook.set(...preset.lookAt);

  camera.position.lerp(tmpTargetPos, alpha);
  camLook.lerp(tmpTargetLook, alpha);
  camera.lookAt(camLook);
  if (Math.abs(camera.fov - preset.fov) > 0.05) {
    camera.fov = THREE.MathUtils.lerp(camera.fov, preset.fov, alpha);
    camera.updateProjectionMatrix();
  }

  const done =
    camera.position.distanceTo(tmpTargetPos) < 0.03 &&
    camLook.distanceTo(tmpTargetLook) < 0.03 &&
    Math.abs(camera.fov - preset.fov) < 0.2;

  if (done) {
    camera.position.copy(tmpTargetPos);
    camLook.copy(tmpTargetLook);
    camera.lookAt(camLook);
    camera.fov = preset.fov;
    camera.updateProjectionMatrix();
  }
  return done;
}
