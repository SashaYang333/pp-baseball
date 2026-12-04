import * as THREE from "three";
import { addCastShadowMesh, createMatteMaterial } from "@/lib/three/materials";

/**
 * Frosted matte 3D Baseball with clean continuous ')(' red seam curves (no tiny stitch ticks)
 */
export function createBaseball3D(scale = 1): THREE.Group {
  const group = new THREE.Group();
  const r = 0.084;

  const ballGeom = new THREE.SphereGeometry(r, 32, 24);
  const ballMat = createMatteMaterial("#FAF8F4", 0.62);
  addCastShadowMesh(group, ballGeom, ballMat);

  const seamPoints: THREE.Vector3[] = [];
  const a = 0.7;
  const rSeam = r * 1.006;
  const invSqrt2 = Math.SQRT1_2;
  const samples = 96;

  for (let i = 0; i < samples; i++) {
    const t = (i / samples) * Math.PI * 2;
    const rawX = a * Math.cos(t) + (1 - a) * Math.cos(3 * t);
    const rawY = a * Math.sin(t) - (1 - a) * Math.sin(3 * t);
    const rawZ = 2 * Math.sqrt(a * (1 - a)) * Math.sin(2 * t);

    // Align upright ')(' horseshoe curves directly on +Z front face
    const x = (rawX + rawY) * invSqrt2 * rSeam;
    const y = (rawY - rawX) * invSqrt2 * rSeam;
    const z = rawZ * rSeam;
    seamPoints.push(new THREE.Vector3(x, y, z));
  }

  const curve = new THREE.CatmullRomCurve3(seamPoints, true, "centripetal");
  const seamGeom = new THREE.TubeGeometry(curve, 112, 0.0046, 8, true);
  const seamMat = createMatteMaterial("#E63946", 0.58);
  const seamMesh = new THREE.Mesh(seamGeom, seamMat);
  group.add(seamMesh);

  group.scale.setScalar(scale);
  return group;
}

/**
 * Matte Maple Wooden Baseball Bat (0.62m stylized length proportional to 1.08m pawn)
 */
export function createBat3D(): THREE.Group {
  const batGroup = new THREE.Group();
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.001, 0.0),
    new THREE.Vector2(0.036, 0.01),
    new THREE.Vector2(0.036, 0.024),
    new THREE.Vector2(0.02, 0.036),
    new THREE.Vector2(0.021, 0.195),
    new THREE.Vector2(0.034, 0.355),
    new THREE.Vector2(0.048, 0.52),
    new THREE.Vector2(0.046, 0.59),
    new THREE.Vector2(0.028, 0.615),
    new THREE.Vector2(0.001, 0.62),
  ];
  const batGeom = new THREE.LatheGeometry(pts, 28);
  const woodMat = createMatteMaterial("#E2B47E", 0.65);
  addCastShadowMesh(batGroup, batGeom, woodMat);

  const gripGeom = new THREE.CylinderGeometry(0.023, 0.022, 0.145, 24);
  const gripMat = createMatteMaterial("#334155", 0.85);
  const grip = new THREE.Mesh(gripGeom, gripMat);
  grip.position.y = 0.11;
  batGroup.add(grip);

  return batGroup;
}
