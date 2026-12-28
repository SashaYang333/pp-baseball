import type * as THREE from "three";
import type { PawnOptions, PawnPose, PawnRole, PawnTeam } from "@/types/baseball";

export type { PawnOptions, PawnPose, PawnRole, PawnTeam };

export interface PawnRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  torsoGroup: THREE.Group;
  headGroup: THREE.Group;
  capGroup: THREE.Group | null;
  leftHandAnchor: THREE.Group; // Anatomical LEFT (+X when facing +Z) -> wears Glove on defense
  rightHandAnchor: THREE.Group; // Anatomical RIGHT (-X when facing +Z) -> throws Ball on defense
  batGroup: THREE.Group | null;
  ballMesh: THREE.Group | null;
  shadowMesh: THREE.Mesh;
  role: PawnRole;
  pose: PawnPose;
}

export const HEAD_RADIUS = 0.24;
export const TORSO_HEIGHT = 0.565;
// Head bottom = 0.837 - 0.24 = 0.597; Torso top = 0.565 -> subtle, crisp 0.032 floating gap!
export const HEAD_REST_Y = 0.837;
