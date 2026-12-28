import * as THREE from "three";
import { addCastShadowMesh, createMatteMaterial, PAWN_PALETTES } from "@/lib/three/materials";
import { HEAD_RADIUS } from "../types";
import { getDefenseCapGeometries } from "./capGeometryCache";

/**
 * Standalone Cap Model A: Defense / Umpire Baseball Cap
 * Reuses shared immutable cap geometries via `capGeometryCache`.
 */
export function createDefenseCap3D(
  options: { color?: string; backward?: boolean; shortVisor?: boolean; scale?: number } = {}
): THREE.Group {
  const {
    color = PAWN_PALETTES.defense.cap,
    backward = false,
    shortVisor = false,
    scale = 1,
  } = options;
  const capGroup = new THREE.Group();
  const capBody = new THREE.Group();
  const capMat = createMatteMaterial(color, 0.72);

  const rInner = HEAD_RADIUS - 0.006;
  const rOuter = HEAD_RADIUS + 0.02;
  const maxReach = shortVisor ? 0.062 : 0.205;

  const { crownGeom, buttonGeom, visorGeom } = getDefenseCapGeometries({
    rInner,
    rOuter,
    maxReach,
  });

  addCastShadowMesh(capBody, crownGeom, capMat);
  const btn = addCastShadowMesh(capBody, buttonGeom, capMat);
  btn.position.set(0, rOuter + 0.002, 0);
  addCastShadowMesh(capBody, visorGeom, capMat);

  if (backward) {
    capBody.rotation.y = Math.PI;
  }
  capGroup.add(capBody);

  capGroup.rotation.x = backward ? 0.04 : shortVisor ? -0.3 : -0.04;
  capGroup.scale.setScalar(scale);
  return capGroup;
}
