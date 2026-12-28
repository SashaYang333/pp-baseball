import type * as THREE from "three";
import { createDefenseCap3D } from "./defenseCap";
import { createOffenseHelmet3D } from "./offenseHelmet";

export { createDefenseCap3D } from "./defenseCap";
export { createOffenseHelmet3D } from "./offenseHelmet";
export {
  clearCapGeometryCache,
  createCapGeometryCache,
  getDefenseCapGeometries,
} from "./capGeometryCache";

export function createBaseballCap3D(
  capColor: string,
  options: { backward?: boolean; batterHelmet?: boolean; scale?: number } = {}
): THREE.Group {
  if (options.batterHelmet) {
    return createOffenseHelmet3D({ color: capColor, scale: options.scale });
  }
  return createDefenseCap3D({
    color: capColor,
    backward: options.backward,
    scale: options.scale,
  });
}
