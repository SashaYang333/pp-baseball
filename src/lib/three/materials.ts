import * as THREE from "three";

export const PAWN_PALETTES = {
  offense: {
    cap: "#E63946",
    torso: "#E63946",
  },
  defense: {
    cap: "#255082",
    torso: "#255082",
  },
  umpire: {
    cap: "#181A20",
    torso: "#181A20",
  },
  "spectator-red": {
    cap: "#E63946",
    torso: "#E63946",
  },
  "spectator-navy": {
    cap: "#1D3557",
    torso: "#1D3557",
  },
  "spectator-white": {
    cap: "#1D3557",
    torso: "#F8FAFC",
  },
} as const;

/**
 * Soft frosted matte clay material (柔光磨砂材质)
 */
export function createMatteMaterial(
  color: string | number,
  roughness = 0.74
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness: 0.02,
  });
}

export function addCastShadowMesh(
  parent: THREE.Object3D,
  geometry: THREE.BufferGeometry,
  material: THREE.Material
): THREE.Mesh {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}
