import * as THREE from "three";
import { createBaseball3D, createBaseballPawn } from "@/components/characters/3d";
import type { ActiveActorHandle } from "@/components/rules/3d/canvas/types";
import type { PawnPose, PawnRole, PawnTeam } from "@/types/baseball";

export interface SpawnBaseballActorOptions {
  id: string;
  role: PawnRole;
  team: PawnTeam;
  position: readonly [number, number, number];
  rotationY: number;
  pose: PawnPose;
  hasBall?: boolean;
  hasCap?: boolean;
  hasGlove?: boolean;
  parent?: THREE.Group;
}

/**
 * Spawns a unified 3D baseball pawn with attached right-hand and left-glove baseball meshes,
 * positions it on the field, optionally parents it to `parent`, and returns an `ActiveActorHandle`.
 */
export function spawnBaseballActor(options: SpawnBaseballActorOptions): ActiveActorHandle {
  const {
    id,
    role,
    team,
    position,
    rotationY,
    pose,
    hasBall = false,
    hasCap = true,
    hasGlove,
    parent,
  } = options;

  const rig = createBaseballPawn({
    role,
    team,
    pose,
    hasBall: false,
    hasCap,
    hasGlove,
  });

  const handBall = createBaseball3D(0.9);
  handBall.position.set(0, 0.015, 0.09);
  handBall.visible = Boolean(hasBall);
  rig.rightHandAnchor.add(handBall);

  const gloveBall = createBaseball3D(0.9);
  gloveBall.position.set(
    role === "catcher" ? 0.006 : 0.004,
    role === "catcher" ? -0.004 : -0.024,
    0.052
  );
  gloveBall.visible = false;
  rig.leftHandAnchor.add(gloveBall);

  rig.root.position.set(position[0], position[1], position[2]);
  rig.root.rotation.y = rotationY;
  if (parent) {
    parent.add(rig.root);
  }

  return {
    id,
    team,
    rig,
    handBall,
    gloveBall,
    homePosition: new THREE.Vector3(position[0], position[1], position[2]),
    homeRotationY: rotationY,
    dugoutStartPos: new THREE.Vector3(position[0], position[1], position[2]),
  };
}

/**
 * Typed actor handle view compatible with `applyThrowPose` and other Rules/Games pose helpers
 * without requiring unsafe `as unknown as ActiveActorHandle` casts.
 */
export type PitcherActorView = ActiveActorHandle;

const pitcherViewCache = new WeakMap<
  ActiveActorHandle["rig"],
  {
    handBall: THREE.Group;
    gloveBall?: THREE.Group;
    view: PitcherActorView;
  }
>();

/**
 * Adapts an existing `PawnRig` + right-hand ball group (e.g. from `GameSceneContext`)
 * into a `PitcherActorView` (`ActiveActorHandle`) cached per rig for zero per-frame allocations.
 */
export function makePitcherActorView(
  rig: ActiveActorHandle["rig"],
  handBall: THREE.Group,
  options?: { id?: string; team?: PawnTeam; gloveBall?: THREE.Group }
): PitcherActorView {
  const cached = pitcherViewCache.get(rig);
  if (
    cached &&
    cached.handBall === handBall &&
    (!options?.gloveBall || cached.gloveBall === options.gloveBall)
  ) {
    return cached.view;
  }

  const view: PitcherActorView = {
    id: options?.id ?? "pitcher",
    team: options?.team ?? "defense",
    rig,
    handBall,
    gloveBall: options?.gloveBall ?? new THREE.Group(),
    homePosition: rig.root.position.clone(),
    homeRotationY: rig.root.rotation.y,
    dugoutStartPos: rig.root.position.clone(),
  };

  pitcherViewCache.set(rig, {
    handBall,
    gloveBall: options?.gloveBall,
    view,
  });

  return view;
}
