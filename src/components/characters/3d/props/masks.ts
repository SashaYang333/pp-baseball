import * as THREE from "three";
import { buildTaperedCurvedStallGeometry } from "@/lib/three/geometry";
import { addCastShadowMesh, createMatteMaterial } from "@/lib/three/materials";

/**
 * Catcher's Face Mask (3D 捕手护面罩模型 · 外置白银铁网 + 内置减震垫)
 */
export function createCatcherMask3D(scale = 1): THREE.Group {
  const mask = new THREE.Group();

  const cageMat = createMatteMaterial("#E8EEF5", 0.34);
  const padMat = createMatteMaterial("#293241", 0.84);

  // 1. Recessed Interior Shock-Absorbing Pads
  const browPadGeom = buildTaperedCurvedStallGeometry(
    [
      new THREE.Vector3(-0.158, 0.102, 0.142),
      new THREE.Vector3(-0.085, 0.132, 0.198),
      new THREE.Vector3(0, 0.14, 0.218),
      new THREE.Vector3(0.085, 0.132, 0.198),
      new THREE.Vector3(0.158, 0.102, 0.142),
    ],
    0.022,
    0.028,
    0.022,
    1.1,
    0.62,
    24,
    16
  );
  addCastShadowMesh(mask, browPadGeom, padMat);

  const cheekChinPadGeom = buildTaperedCurvedStallGeometry(
    [
      new THREE.Vector3(-0.168, 0.042, 0.142),
      new THREE.Vector3(-0.155, -0.055, 0.164),
      new THREE.Vector3(-0.098, -0.14, 0.184),
      new THREE.Vector3(0, -0.172, 0.194),
      new THREE.Vector3(0.098, -0.14, 0.184),
      new THREE.Vector3(0.155, -0.055, 0.164),
      new THREE.Vector3(0.168, 0.042, 0.142),
    ],
    0.022,
    0.03,
    0.022,
    1.08,
    0.62,
    32,
    16
  );
  addCastShadowMesh(mask, cheekChinPadGeom, padMat);

  // 2. Outermost White/Silver Metallic Wire Cage Frame
  const outerRingPts = [
    new THREE.Vector3(-0.198, 0.112, 0.178),
    new THREE.Vector3(-0.118, 0.156, 0.256),
    new THREE.Vector3(0, 0.166, 0.284),
    new THREE.Vector3(0.118, 0.156, 0.256),
    new THREE.Vector3(0.198, 0.112, 0.178),
    new THREE.Vector3(0.204, 0.018, 0.192),
    new THREE.Vector3(0.182, -0.086, 0.218),
    new THREE.Vector3(0.108, -0.178, 0.244),
    new THREE.Vector3(0, -0.214, 0.258),
    new THREE.Vector3(-0.108, -0.178, 0.244),
    new THREE.Vector3(-0.182, -0.086, 0.218),
    new THREE.Vector3(-0.204, 0.018, 0.192),
  ];
  const outerCurve = new THREE.CatmullRomCurve3(outerRingPts, true);
  addCastShadowMesh(mask, new THREE.TubeGeometry(outerCurve, 64, 0.0095, 12, true), cageMat);

  const cageBars = [
    { y: 0.078, w: 0.201, zMid: 0.304, zSide: 0.186, r: 0.0092 },
    { y: -0.006, w: 0.202, zMid: 0.31, zSide: 0.194, r: 0.0092 },
    { y: -0.092, w: 0.18, zMid: 0.29, zSide: 0.218, r: 0.0084 },
  ];
  for (const b of cageBars) {
    const bc = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-b.w, b.y, b.zSide),
      new THREE.Vector3(-b.w * 0.52, b.y, (b.zMid + b.zSide) * 0.5 + 0.034),
      new THREE.Vector3(0, b.y, b.zMid),
      new THREE.Vector3(b.w * 0.52, b.y, (b.zMid + b.zSide) * 0.5 + 0.034),
      new THREE.Vector3(b.w, b.y, b.zSide),
    ]);
    addCastShadowMesh(mask, new THREE.TubeGeometry(bc, 28, b.r, 10, false), cageMat);
  }

  const centerSpine = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.166, 0.284),
    new THREE.Vector3(0, 0.078, 0.306),
    new THREE.Vector3(0, -0.006, 0.312),
    new THREE.Vector3(0, -0.092, 0.292),
    new THREE.Vector3(0, -0.214, 0.258),
    new THREE.Vector3(0, -0.254, 0.248),
  ]);
  addCastShadowMesh(mask, new THREE.TubeGeometry(centerSpine, 28, 0.009, 10, false), cageMat);

  for (const sign of [-1, 1]) {
    const sideStrut = new THREE.CatmullRomCurve3([
      new THREE.Vector3(sign * 0.118, 0.156, 0.256),
      new THREE.Vector3(sign * 0.13, 0.036, 0.278),
      new THREE.Vector3(sign * 0.112, -0.092, 0.266),
      new THREE.Vector3(sign * 0.07, -0.2, 0.252),
    ]);
    addCastShadowMesh(mask, new THREE.TubeGeometry(sideStrut, 22, 0.0078, 10, false), cageMat);
  }

  const throatLoop = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.07, -0.2, 0.252),
    new THREE.Vector3(-0.048, -0.25, 0.246),
    new THREE.Vector3(0, -0.256, 0.248),
    new THREE.Vector3(0.048, -0.25, 0.246),
    new THREE.Vector3(0.07, -0.2, 0.252),
  ]);
  addCastShadowMesh(mask, new THREE.TubeGeometry(throatLoop, 20, 0.0076, 10, false), cageMat);

  mask.scale.setScalar(scale);
  return mask;
}

/**
 * Home Plate Umpire's Traditional Face Mask (棒球主审护面罩 · 搭配短帽檐主审帽 + 垂挂护喉挡板)
 */
export function createUmpireMask3D(scale = 1): THREE.Group {
  const group = new THREE.Group();

  const coreMask = createCatcherMask3D(1);
  coreMask.position.set(0, -0.008, 0.018);
  group.add(coreMask);

  const guardGeom = new THREE.CapsuleGeometry(0.036, 0.042, 12, 20);
  guardGeom.scale(1.22, 1.0, 0.22);
  const guardMat = createMatteMaterial("#181A20", 0.78);
  const guard = addCastShadowMesh(group, guardGeom, guardMat);
  guard.position.set(0, -0.285, 0.236);
  guard.rotation.x = 0.12;

  group.scale.setScalar(scale);
  return group;
}
