import * as THREE from "three";
import { wrapAngle } from "@/lib/three/geometry";
import { addCastShadowMesh, createMatteMaterial, PAWN_PALETTES } from "@/lib/three/materials";
import { HEAD_RADIUS } from "../types";
import {
  appendGridToBuffers,
  appendPolarHolePatch,
  buildSegmentedKnots,
  evalBattingHelmetOuterNormal,
  evalBattingHelmetOuterRadius,
  getBattingHelmetRimTheta,
  HELMET_EAR_PHI_END,
  HELMET_EAR_PHI_START,
  HELMET_SPLIT_THETA,
  HELMET_VENT_FRONT_PHI_END,
  HELMET_VENT_FRONT_PHI_START,
  HELMET_VENT_REAR_PHI_END,
  HELMET_VENT_REAR_PHI_START,
  HELMET_VENT_THETA_END,
  HELMET_VENT_THETA_START,
  type HelmetMeshBuffers,
} from "./offenseHelmetParts";

function appendUpperDomeSection(
  buffers: HelmetMeshBuffers,
  rInner: number,
  rOuter: number
): void {
  const phiKnots = buildSegmentedKnots(
    [
      0,
      HELMET_VENT_FRONT_PHI_START,
      HELMET_EAR_PHI_START,
      HELMET_VENT_FRONT_PHI_END,
      HELMET_VENT_REAR_PHI_START,
      HELMET_EAR_PHI_END,
      HELMET_VENT_REAR_PHI_END,
      Math.PI,
      Math.PI * 2 - HELMET_VENT_REAR_PHI_END,
      Math.PI * 2 - HELMET_EAR_PHI_END,
      Math.PI * 2 - HELMET_VENT_REAR_PHI_START,
      Math.PI * 2 - HELMET_VENT_FRONT_PHI_END,
      Math.PI * 2 - HELMET_EAR_PHI_START,
      Math.PI * 2 - HELMET_VENT_FRONT_PHI_START,
      Math.PI * 2,
    ],
    0.055
  );

  const upperThetaKnots = buildSegmentedKnots(
    [0, HELMET_VENT_THETA_START, HELMET_VENT_THETA_END, HELMET_SPLIT_THETA],
    0.045
  );

  const upperOuterGrid: THREE.Vector3[][] = [];
  const upperOuterNorms: THREE.Vector3[][] = [];
  const upperInnerGrid: THREE.Vector3[][] = [];
  const upperInnerNorms: THREE.Vector3[][] = [];

  for (let i = 0; i < upperThetaKnots.length; i++) {
    const rawTheta = upperThetaKnots[i];
    const rowO: THREE.Vector3[] = [];
    const rowON: THREE.Vector3[] = [];
    const rowI: THREE.Vector3[] = [];
    const rowIN: THREE.Vector3[] = [];
    for (let j = 0; j < phiKnots.length; j++) {
      const phi = phiKnots[j];
      const absPhi = Math.abs(wrapAngle(phi));
      const maxT = Math.min(HELMET_SPLIT_THETA, getBattingHelmetRimTheta(absPhi));
      const theta =
        rawTheta <= HELMET_VENT_THETA_END
          ? rawTheta
          : HELMET_VENT_THETA_END +
            ((rawTheta - HELMET_VENT_THETA_END) / (HELMET_SPLIT_THETA - HELMET_VENT_THETA_END)) *
              (maxT - HELMET_VENT_THETA_END);
      const sinT = Math.sin(theta);
      const cosT = Math.cos(theta);
      const dx = sinT * Math.sin(phi);
      const dy = cosT;
      const dz = sinT * Math.cos(phi);
      const rOut = evalBattingHelmetOuterRadius(rOuter, theta, absPhi);
      rowO.push(new THREE.Vector3(dx * rOut, dy * rOut, dz * rOut));
      rowON.push(evalBattingHelmetOuterNormal(rOuter, theta, phi));
      rowI.push(new THREE.Vector3(dx * rInner, dy * rInner, dz * rInner));
      rowIN.push(new THREE.Vector3(-dx, -dy, -dz));
    }
    upperOuterGrid.push(rowO);
    upperOuterNorms.push(rowON);
    upperInnerGrid.push(rowI);
    upperInnerNorms.push(rowIN);
  }

  const skipTopVents = (i: number, j: number) => {
    const tMid = (upperThetaKnots[i] + upperThetaKnots[i + 1]) * 0.5;
    if (tMid <= HELMET_VENT_THETA_START || tMid >= HELMET_VENT_THETA_END) return false;
    const phiMid = Math.abs(wrapAngle((phiKnots[j] + phiKnots[j + 1]) * 0.5));
    const inFrontVent = phiMid > HELMET_VENT_FRONT_PHI_START && phiMid < HELMET_VENT_FRONT_PHI_END;
    const inRearVent = phiMid > HELMET_VENT_REAR_PHI_START && phiMid < HELMET_VENT_REAR_PHI_END;
    return inFrontVent || inRearVent;
  };

  appendGridToBuffers(
    buffers.outerPositions,
    buffers.outerNormals,
    buffers.outerIndices,
    upperOuterGrid,
    false,
    false,
    skipTopVents,
    upperOuterNorms
  );
  appendGridToBuffers(
    buffers.innerPositions,
    buffers.innerNormals,
    buffers.innerIndices,
    upperInnerGrid,
    true,
    false,
    skipTopVents,
    upperInnerNorms
  );
}

function appendBackNapeSection(
  buffers: HelmetMeshBuffers,
  rInner: number,
  rOuter: number
): void {
  const backPhiKnots = buildSegmentedKnots(
    [HELMET_EAR_PHI_END, Math.PI, Math.PI * 2 - HELMET_EAR_PHI_END],
    0.05
  );
  const backThetaSegs = 12;
  const backOuterGrid: THREE.Vector3[][] = [];
  const backOuterNorms: THREE.Vector3[][] = [];
  const backInnerGrid: THREE.Vector3[][] = [];
  const backInnerNorms: THREE.Vector3[][] = [];

  for (let i = 0; i <= backThetaSegs; i++) {
    const f = i / backThetaSegs;
    const rowO: THREE.Vector3[] = [];
    const rowON: THREE.Vector3[] = [];
    const rowI: THREE.Vector3[] = [];
    const rowIN: THREE.Vector3[] = [];
    for (let j = 0; j < backPhiKnots.length; j++) {
      const phi = backPhiKnots[j];
      const absPhi = Math.abs(wrapAngle(phi));
      const rimT = getBattingHelmetRimTheta(absPhi);
      const theta = HELMET_SPLIT_THETA + f * (rimT - HELMET_SPLIT_THETA);
      const sinT = Math.sin(theta);
      const cosT = Math.cos(theta);
      const dx = sinT * Math.sin(phi);
      const dy = cosT;
      const dz = sinT * Math.cos(phi);
      const rOut = evalBattingHelmetOuterRadius(rOuter, theta, absPhi);
      rowO.push(new THREE.Vector3(dx * rOut, dy * rOut, dz * rOut));
      rowON.push(evalBattingHelmetOuterNormal(rOuter, theta, phi));
      rowI.push(new THREE.Vector3(dx * rInner, dy * rInner, dz * rInner));
      rowIN.push(new THREE.Vector3(-dx, -dy, -dz));
    }
    backOuterGrid.push(rowO);
    backOuterNorms.push(rowON);
    backInnerGrid.push(rowI);
    backInnerNorms.push(rowIN);
  }

  appendGridToBuffers(
    buffers.outerPositions,
    buffers.outerNormals,
    buffers.outerIndices,
    backOuterGrid,
    false,
    false,
    undefined,
    backOuterNorms
  );
  appendGridToBuffers(
    buffers.innerPositions,
    buffers.innerNormals,
    buffers.innerIndices,
    backInnerGrid,
    true,
    false,
    undefined,
    backInnerNorms
  );
}

function appendFull360RimLip(
  buffers: HelmetMeshBuffers,
  rInner: number,
  rOuter: number
): void {
  const rMid = (rInner + rOuter) * 0.5;
  const rHalf = (rOuter - rInner) * 0.5;
  const rimBevelAlpha = (rHalf / rMid) * 0.92;

  const lipPhiKnots = buildSegmentedKnots(
    [
      0,
      HELMET_EAR_PHI_START,
      Math.PI * 0.495,
      Math.PI * 0.61,
      HELMET_EAR_PHI_END,
      Math.PI,
      Math.PI * 2 - HELMET_EAR_PHI_END,
      Math.PI * 2 - Math.PI * 0.61,
      Math.PI * 2 - Math.PI * 0.495,
      Math.PI * 2 - HELMET_EAR_PHI_START,
      Math.PI * 2,
    ],
    0.032
  );

  const rimDirAt = (phi: number) => {
    const t = getBattingHelmetRimTheta(Math.abs(wrapAngle(phi)));
    return new THREE.Vector3(Math.sin(t) * Math.sin(phi), Math.cos(t), Math.sin(t) * Math.cos(phi));
  };

  const rimFrames = lipPhiKnots.map((phi) => {
    const p0 = rimDirAt(phi);
    const eps = 1e-3;
    const tRim = rimDirAt(phi + eps).sub(rimDirAt(phi - eps)).normalize();
    const nOut = new THREE.Vector3().crossVectors(tRim, p0).normalize();
    return { p0, nOut };
  });

  const lipOuterSegs = 6;
  const lipInnerSegs = 5;
  const splitAng = Math.PI * 0.58;
  const outerLip: THREE.Vector3[][] = [];
  const innerLip: THREE.Vector3[][] = [];

  const evalRimLipPoint = (p0: THREE.Vector3, nOut: THREE.Vector3, ang: number) => {
    const push = Math.sin(ang) * rimBevelAlpha;
    const d = p0
      .clone()
      .multiplyScalar(Math.cos(push))
      .addScaledVector(nOut, Math.sin(push))
      .normalize();
    const theta = Math.acos(Math.max(-1, Math.min(1, d.y)));
    const absPhi = Math.abs(Math.atan2(d.x, d.z));
    const rLocalOuter = evalBattingHelmetOuterRadius(rOuter, theta, absPhi);
    const rLocalMid = (rInner + rLocalOuter) * 0.5;
    const rLocalHalf = (rLocalOuter - rInner) * 0.5;
    return d.multiplyScalar(rLocalMid + Math.cos(ang) * rLocalHalf);
  };

  for (let i = 0; i <= lipOuterSegs; i++) {
    const ang = (i / lipOuterSegs) * splitAng;
    outerLip.push(rimFrames.map((f) => evalRimLipPoint(f.p0, f.nOut, ang)));
  }
  for (let i = 0; i <= lipInnerSegs; i++) {
    const ang = splitAng + (i / lipInnerSegs) * (Math.PI - splitAng);
    innerLip.push(rimFrames.map((f) => evalRimLipPoint(f.p0, f.nOut, ang)));
  }

  appendGridToBuffers(
    buffers.outerPositions,
    buffers.outerNormals,
    buffers.outerIndices,
    outerLip,
    false,
    false
  );
  appendGridToBuffers(
    buffers.innerPositions,
    buffers.innerNormals,
    buffers.innerIndices,
    innerLip,
    false,
    false
  );
}

function appendEarFlapsAndVents(
  buffers: HelmetMeshBuffers,
  rInner: number,
  rOuter: number
): void {
  appendPolarHolePatch(buffers, rInner, rOuter, {
    thetaCenter: Math.PI * 0.656,
    phiCenter: Math.PI * 0.562,
    holeRx: 0.144,
    holeRy: 0.118,
    holeTilt: 0.14,
    psiSegs: 96,
    radialSegs: 16,
    holeBevelScale: 0.92,
    exactCorners: [
      { theta: HELMET_SPLIT_THETA, phi: HELMET_EAR_PHI_START },
      { theta: HELMET_SPLIT_THETA, phi: HELMET_EAR_PHI_END },
      { theta: getBattingHelmetRimTheta(HELMET_EAR_PHI_END), phi: HELMET_EAR_PHI_END },
    ],
    isInside: (dir) => {
      if (dir.x <= 0) return false;
      const theta = Math.acos(Math.max(-1, Math.min(1, dir.y)));
      if (theta < HELMET_SPLIT_THETA - 0.001) return false;
      const phi = Math.atan2(dir.x, dir.z);
      if (phi < HELMET_EAR_PHI_START || phi > HELMET_EAR_PHI_END + 0.001) return false;
      return theta <= getBattingHelmetRimTheta(phi);
    },
    classifyEdge: () => "seam",
  });

  const ventPairs: Array<{ phiStart: number; phiEnd: number; tilt: number }> = [
    { phiStart: HELMET_VENT_FRONT_PHI_START, phiEnd: HELMET_VENT_FRONT_PHI_END, tilt: -0.35 },
    { phiStart: HELMET_VENT_REAR_PHI_START, phiEnd: HELMET_VENT_REAR_PHI_END, tilt: 0.35 },
  ];

  for (const vp of ventPairs) {
    appendPolarHolePatch(buffers, rInner, rOuter, {
      thetaCenter: (HELMET_VENT_THETA_START + HELMET_VENT_THETA_END) * 0.5,
      phiCenter: (vp.phiStart + vp.phiEnd) * 0.5,
      holeRx: 0.024,
      holeRy: 0.044,
      holeTilt: vp.tilt,
      psiSegs: 64,
      radialSegs: 10,
      holeBevelScale: 0.55,
      exactCorners: [
        { theta: HELMET_VENT_THETA_START, phi: vp.phiStart },
        { theta: HELMET_VENT_THETA_START, phi: vp.phiEnd },
        { theta: HELMET_VENT_THETA_END, phi: vp.phiStart },
        { theta: HELMET_VENT_THETA_END, phi: vp.phiEnd },
      ],
      isInside: (dir) => {
        if (dir.x <= 0) return false;
        const theta = Math.acos(Math.max(-1, Math.min(1, dir.y)));
        if (theta < HELMET_VENT_THETA_START - 0.001 || theta > HELMET_VENT_THETA_END + 0.001)
          return false;
        const phi = Math.atan2(dir.x, dir.z);
        return phi >= vp.phiStart - 0.001 && phi <= vp.phiEnd + 0.001;
      },
      classifyEdge: () => "seam",
    });
  }
}

function buildSculptedBattingHelmetMeshes(options: {
  rInner: number;
  rOuter: number;
}): {
  outerShell: THREE.BufferGeometry;
  innerLiner: THREE.BufferGeometry;
} {
  const { rInner, rOuter } = options;
  const buffers: HelmetMeshBuffers = {
    outerPositions: [],
    outerNormals: [],
    outerIndices: [],
    innerPositions: [],
    innerNormals: [],
    innerIndices: [],
  };

  appendUpperDomeSection(buffers, rInner, rOuter);
  appendBackNapeSection(buffers, rInner, rOuter);
  appendFull360RimLip(buffers, rInner, rOuter);
  appendEarFlapsAndVents(buffers, rInner, rOuter);

  const outerShell = new THREE.BufferGeometry();
  outerShell.setAttribute("position", new THREE.Float32BufferAttribute(buffers.outerPositions, 3));
  outerShell.setAttribute("normal", new THREE.Float32BufferAttribute(buffers.outerNormals, 3));
  outerShell.setIndex(buffers.outerIndices);

  const innerLiner = new THREE.BufferGeometry();
  innerLiner.setAttribute("position", new THREE.Float32BufferAttribute(buffers.innerPositions, 3));
  innerLiner.setAttribute("normal", new THREE.Float32BufferAttribute(buffers.innerNormals, 3));
  innerLiner.setIndex(buffers.innerIndices);

  return { outerShell, innerLiner };
}

function buildBattingHelmetVisorGeometry(rInner: number, rOuter: number): THREE.BufferGeometry {
  const halfSpan = Math.PI * 0.39;
  const maxReach = 0.168;
  const uSegs = 64;
  const topSegs = 16;
  const lipSegs = 12;
  const botSegs = 16;
  const totalI = topSegs + lipSegs + botSegs;

  const rRoot = rInner + 0.008;
  const halfT = 0.0138;

  const positions: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= totalI; i++) {
    let s = 0;
    let lipAngle = 0;

    if (i <= topSegs) {
      s = i / topSegs;
      lipAngle = 0;
    } else if (i <= topSegs + lipSegs) {
      s = 1;
      lipAngle = ((i - topSegs) / lipSegs) * Math.PI;
    } else {
      s = 1 - (i - (topSegs + lipSegs)) / botSegs;
      lipAngle = Math.PI;
    }

    const cosLip = Math.cos(lipAngle);
    const sinLip = Math.sin(lipAngle);

    for (let j = 0; j <= uSegs; j++) {
      const u = (j / uSegs) * 2 - 1;
      const phi = u * halfSpan;
      const absPhi = Math.abs(phi);
      const envelope = Math.max(0, Math.cos(u * Math.PI * 0.5));
      const reach = maxReach * Math.pow(envelope, 0.72);

      const rootFillet = Math.pow(1 - s, 3) * 0.02 * envelope;
      const rootBlend = Math.min(1, s * 6.5);
      const localHalfT = halfT * (0.58 + 0.42 * rootBlend) * (0.4 + 0.6 * envelope);

      const rimTheta = Math.min(HELMET_SPLIT_THETA, getBattingHelmetRimTheta(absPhi));
      const rEdge = evalBattingHelmetOuterRadius(rOuter, rimTheta, absPhi);
      const browBottomY = rEdge * Math.cos(rimTheta + 0.025);
      const yRootCenter = browBottomY + halfT * (0.72 + 0.45 * envelope);

      const rad = rRoot + s * (reach + (rEdge - rRoot) * 0.55) + sinLip * localHalfT;
      const vx = rad * Math.sin(phi);
      const vz = rad * Math.cos(phi);
      const vy =
        yRootCenter - s * reach * 0.145 + cosLip * localHalfT + (cosLip > 0 ? rootFillet : 0);

      positions.push(vx, vy, vz);
    }
  }

  const stride = uSegs + 1;
  for (let i = 0; i < totalI; i++) {
    for (let j = 0; j < uSegs; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  return geom;
}

/**
 * Standalone Cap Model B: Offense Batting Helmet
 * Pro-style double-flap helmet with bevelled oval ear holes, 4 (2x2) hollow crown air vents,
 * seamless visor fillet, continuous 360-degree rounded rim, and charcoal inner foam liner.
 */
export function createOffenseHelmet3D(
  options: { color?: string; scale?: number } = {}
): THREE.Group {
  const { color = PAWN_PALETTES.offense.cap, scale = 1 } = options;
  const helmetGroup = new THREE.Group();

  const helmetMat = createMatteMaterial(color, 0.46);
  const linerMat = createMatteMaterial("#1E2530", 0.92);

  const rInner = HEAD_RADIUS + 0.003;
  const rOuter = HEAD_RADIUS + 0.031;

  const { outerShell, innerLiner } = buildSculptedBattingHelmetMeshes({ rInner, rOuter });
  addCastShadowMesh(helmetGroup, outerShell, helmetMat);
  const linerMesh = new THREE.Mesh(innerLiner, linerMat);
  linerMesh.receiveShadow = true;
  helmetGroup.add(linerMesh);

  addCastShadowMesh(helmetGroup, buildBattingHelmetVisorGeometry(rInner, rOuter), helmetMat);

  helmetGroup.rotation.x = 0.015;
  helmetGroup.scale.setScalar(scale);
  return helmetGroup;
}
