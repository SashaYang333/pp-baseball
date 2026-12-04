/** Fresh object token on every HMR module evaluation so 3D scenes hot-swap automatically without F5 */
export const PAWN_MODEL_HMR_KEY = {};

export * from "./types";
export { createMatteMaterial, PAWN_PALETTES } from "@/lib/three/materials";
export { createBaseball3D, createBat3D } from "./props/baseball";
export {
  createFielderGlove3D,
  createCatcherMitt3D,
  createBaseballGlove3D,
} from "./props/gloves";
export { createCatcherMask3D, createUmpireMask3D } from "./props/masks";
export {
  createDefenseCap3D,
  createOffenseHelmet3D,
  createBaseballCap3D,
} from "./props/headgear";
export { createBaseballPawn } from "./pawn/createPawn";
export { applyBatGrip, setPawnPose, updatePawnAnimation } from "./pawn/pawnAnimation";
