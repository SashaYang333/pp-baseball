import * as THREE from "three";
import { buildCuppedBowlGeometry, buildTaperedCurvedStallGeometry } from "@/lib/three/geometry";
import { addCastShadowMesh, createMatteMaterial } from "@/lib/three/materials";

/**
 * Minimalist 3D Model 1: Fielder's Glove (收敛式掌跟 V/U 形立体野手手套)
 */
export function createFielderGlove3D(scale = 1): THREE.Group {
  const glove = new THREE.Group();
  const leatherMain = createMatteMaterial("#C67D3E", 0.74);

  // 1. Continuous Converging U-Cradle: Thumb Tip -> Left Thumb -> Rounded Heel -> Right Pinky -> Pinky Tip
  const uCradlePts = [
    new THREE.Vector3(-0.18, 0.122, 0.078),
    new THREE.Vector3(-0.156, 0.052, 0.062),
    new THREE.Vector3(-0.118, -0.032, 0.048),
    new THREE.Vector3(-0.1, -0.1, 0.042),
    new THREE.Vector3(-0.052, -0.142, 0.039),
    new THREE.Vector3(0.002, -0.152, 0.038),
    new THREE.Vector3(0.056, -0.142, 0.039),
    new THREE.Vector3(0.104, -0.1, 0.042),
    new THREE.Vector3(0.122, -0.032, 0.046),
    new THREE.Vector3(0.154, 0.046, 0.058),
    new THREE.Vector3(0.162, 0.118, 0.076),
  ];
  const uCradleGeom = buildTaperedCurvedStallGeometry(
    uCradlePts,
    0.036,
    0.045,
    0.033,
    1.05,
    1.02,
    56,
    24
  );
  addCastShadowMesh(glove, uCradleGeom, leatherMain);

  // 2. Tapered V-Cupped Palm Shell nestled inside the converging cradle
  const palmGeom = new THREE.SphereGeometry(1, 56, 36);
  palmGeom.rotateX(Math.PI / 2);
  const pos = palmGeom.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const cMain = new THREE.Color("#C67D3E");
  const cHollow = new THREE.Color("#AA6228");
  const tmpColor = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const sx = pos.getX(i);
    const sy = pos.getY(i);
    const sz = pos.getZ(i);
    const r2 = Math.min(1, sx * sx + sy * sy);

    const halfW = 0.132 + 0.036 * sy + 0.018 * sy * sy;
    const cornerFill = 1 + (sy >= 0 ? 0.14 : 0.22) * sy * sy;
    const x = sx * halfW * cornerFill + 0.002;
    const y = -0.044 + sy * 0.106 + 0.008 * sx;

    const halfThick = 0.042 * (0.58 + 0.42 * (1 - r2 * 0.5));
    let z: number;
    if (sz >= 0) {
      const pocketScoop = 0.026 * Math.pow(sz, 1.8);
      z = -0.008 + 0.038 * r2 + sz * halfThick - pocketScoop;
    } else {
      const backDepth = 0.032 * Math.pow(-sz, 0.78);
      const backRimLift = (0.038 - 0.018 * -sz) * r2;
      z = -0.008 + backRimLift - backDepth;
    }

    pos.setXYZ(i, x, y, z);

    tmpColor.copy(cMain);
    if (sz > 0.15) {
      const shade = Math.min(1, (sz - 0.15) / 0.85) * Math.exp(-Math.pow(r2 / 0.55, 1.8));
      tmpColor.lerp(cHollow, shade * 0.65);
    }
    colors[i * 3] = tmpColor.r;
    colors[i * 3 + 1] = tmpColor.g;
    colors[i * 3 + 2] = tmpColor.b;
  }
  palmGeom.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  palmGeom.computeVertexNormals();

  const palmMat = new THREE.MeshStandardMaterial({
    color: "#FFFFFF",
    roughness: 0.74,
    metalness: 0.02,
    vertexColors: true,
  });
  addCastShadowMesh(glove, palmGeom, palmMat);

  // 3. Three Long Inner Fingers (Index, Middle, Ring)
  const fingerSpecs = [
    {
      pts: [
        new THREE.Vector3(-0.02, 0.036, 0.012),
        new THREE.Vector3(-0.024, 0.095, 0.03),
        new THREE.Vector3(-0.026, 0.155, 0.052),
        new THREE.Vector3(-0.024, 0.204, 0.078),
      ],
      r0: 0.024,
      rm: 0.04,
      r1: 0.033,
    },
    {
      pts: [
        new THREE.Vector3(0.036, 0.034, 0.012),
        new THREE.Vector3(0.042, 0.096, 0.03),
        new THREE.Vector3(0.046, 0.158, 0.052),
        new THREE.Vector3(0.044, 0.21, 0.08),
      ],
      r0: 0.024,
      rm: 0.041,
      r1: 0.034,
    },
    {
      pts: [
        new THREE.Vector3(0.088, 0.026, 0.016),
        new THREE.Vector3(0.102, 0.082, 0.036),
        new THREE.Vector3(0.11, 0.136, 0.056),
        new THREE.Vector3(0.108, 0.178, 0.08),
      ],
      r0: 0.024,
      rm: 0.039,
      r1: 0.032,
    },
  ];

  for (const f of fingerSpecs) {
    const fGeom = buildTaperedCurvedStallGeometry(f.pts, f.r0, f.rm, f.r1, 1.12, 0.96);
    addCastShadowMesh(glove, fGeom, leatherMain);
  }

  // Smooth curved crotch rim roll under the web window (ends tucked inside index finger's side)
  const crotchRimGeom = buildTaperedCurvedStallGeometry(
    [
      new THREE.Vector3(-0.132, 0.02, 0.048),
      new THREE.Vector3(-0.09, 0.03, 0.034),
      new THREE.Vector3(-0.054, 0.046, 0.022),
    ],
    0.022,
    0.024,
    0.02,
    1.0,
    0.85,
    18,
    14
  );
  addCastShadowMesh(glove, crotchRimGeom, leatherMain);

  // 4. Open-Window H-Web (bars stop at index side so Index Finger stays on top)
  const topWebGeom = buildTaperedCurvedStallGeometry(
    [
      new THREE.Vector3(-0.17, 0.12, 0.076),
      new THREE.Vector3(-0.108, 0.158, 0.074),
      new THREE.Vector3(-0.064, 0.178, 0.066),
    ],
    0.016,
    0.018,
    0.015,
    1.0,
    0.66,
    16,
    12
  );
  addCastShadowMesh(glove, topWebGeom, leatherMain);

  const midWebGeom = buildTaperedCurvedStallGeometry(
    [
      new THREE.Vector3(-0.142, 0.058, 0.058),
      new THREE.Vector3(-0.104, 0.09, 0.05),
      new THREE.Vector3(-0.062, 0.112, 0.04),
    ],
    0.014,
    0.016,
    0.013,
    1.0,
    0.64,
    16,
    12
  );
  addCastShadowMesh(glove, midWebGeom, leatherMain);

  const postWebGeom = buildTaperedCurvedStallGeometry(
    [
      new THREE.Vector3(-0.098, 0.034, 0.036),
      new THREE.Vector3(-0.104, 0.09, 0.05),
      new THREE.Vector3(-0.108, 0.158, 0.074),
    ],
    0.016,
    0.017,
    0.016,
    1.08,
    0.6,
    16,
    12
  );
  addCastShadowMesh(glove, postWebGeom, leatherMain);

  glove.scale.setScalar(scale);
  return glove;
}

/**
 * Minimalist 3D Model 2: Catcher's Mitt (极简圆润 3D 捕手手套)
 */
export function createCatcherMitt3D(scale = 1): THREE.Group {
  const mitt = new THREE.Group();

  const leatherRich = createMatteMaterial("#C26A33", 0.74);
  const pocketDeep = createMatteMaterial("#B45F2B", 0.78);

  const bowlGeom = buildCuppedBowlGeometry({
    radiusX: 0.162,
    radiusY: 0.156,
    zRim: 0.042,
    rimRound: 0.028,
    pocketDepth: 0.068,
    backDepth: 0.074,
  });
  addCastShadowMesh(mitt, bowlGeom, leatherRich);

  const pocketPadGeom = new THREE.SphereGeometry(0.098, 28, 20);
  pocketPadGeom.scale(1.02, 0.98, 0.2);
  const pocketPad = addCastShadowMesh(mitt, pocketPadGeom, pocketDeep);
  pocketPad.position.set(0.008, -0.006, 0.006);

  const mainBolsterGeom = buildTaperedCurvedStallGeometry(
    [
      new THREE.Vector3(-0.026, 0.146, 0.056),
      new THREE.Vector3(0.078, 0.138, 0.06),
      new THREE.Vector3(0.146, 0.062, 0.058),
      new THREE.Vector3(0.142, -0.052, 0.056),
      new THREE.Vector3(0.076, -0.132, 0.052),
      new THREE.Vector3(-0.018, -0.14, 0.05),
    ],
    0.044,
    0.054,
    0.042,
    1.12,
    0.9,
    32,
    20
  );
  addCastShadowMesh(mitt, mainBolsterGeom, leatherRich);

  const thumbBolsterGeom = buildTaperedCurvedStallGeometry(
    [
      new THREE.Vector3(-0.052, -0.132, 0.048),
      new THREE.Vector3(-0.122, -0.082, 0.054),
      new THREE.Vector3(-0.15, 0.006, 0.062),
      new THREE.Vector3(-0.134, 0.084, 0.066),
    ],
    0.042,
    0.048,
    0.042,
    1.08,
    0.9,
    22,
    18
  );
  addCastShadowMesh(mitt, thumbBolsterGeom, leatherRich);

  const solidWebGeom = buildTaperedCurvedStallGeometry(
    [
      new THREE.Vector3(-0.128, 0.088, 0.062),
      new THREE.Vector3(-0.084, 0.13, 0.06),
      new THREE.Vector3(-0.032, 0.146, 0.056),
    ],
    0.032,
    0.036,
    0.032,
    1.05,
    0.72,
    16,
    16
  );
  addCastShadowMesh(mitt, solidWebGeom, leatherRich);

  mitt.scale.setScalar(scale);
  return mitt;
}

export function createBaseballGlove3D(
  options: { isCatcherMitt?: boolean; scale?: number } = {}
): THREE.Group {
  return options.isCatcherMitt
    ? createCatcherMitt3D(options.scale ?? 1)
    : createFielderGlove3D(options.scale ?? 1);
}
