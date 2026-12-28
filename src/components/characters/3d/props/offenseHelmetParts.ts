import * as THREE from "three";
import { wrapAngle } from "@/lib/three/geometry";

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

export const HELMET_SPLIT_THETA = Math.PI * 0.532;
export const HELMET_EAR_PHI_START = Math.PI * 0.365;
export const HELMET_EAR_PHI_END = Math.PI * 0.81;
export const HELMET_VENT_FRONT_PHI_START = Math.PI * 0.17;
export const HELMET_VENT_FRONT_PHI_END = Math.PI * 0.37;
export const HELMET_VENT_REAR_PHI_START = Math.PI * 0.63;
export const HELMET_VENT_REAR_PHI_END = Math.PI * 0.83;
export const HELMET_VENT_THETA_START = Math.PI * 0.12;
export const HELMET_VENT_THETA_END = Math.PI * 0.27;

export interface HelmetMeshBuffers {
  outerPositions: number[];
  outerNormals: number[];
  outerIndices: number[];
  innerPositions: number[];
  innerNormals: number[];
  innerIndices: number[];
}

export interface PolarHolePatchConfig {
  thetaCenter: number;
  phiCenter: number;
  holeRx: number;
  holeRy: number;
  holeTilt: number;
  psiSegs: number;
  radialSegs: number;
  holeBevelScale: number;
  exactCorners?: Array<{ theta: number; phi: number }>;
  isInside: (dir: THREE.Vector3) => boolean;
  classifyEdge: (dirAfter: THREE.Vector3) => "exposed-rim" | "seam";
}

/**
 * Continuous C-infinity silhouette rim of a pro double-flap batting helmet:
 * low snug brow -> C-shaped face cutout under visor -> plump rounded earflaps -> graceful continuous back nape.
 */
export function getBattingHelmetRimTheta(absPhi: number): number {
  const browBase = HELMET_SPLIT_THETA;
  const frontArch = 0.008 * Math.PI * (1 - smoothstep(0, Math.PI * 0.35, absPhi));
  const cheekAndNapeBase = 0.093 * Math.PI * smoothstep(Math.PI * 0.365, Math.PI * 0.5, absPhi);
  const earFlapLobe =
    0.158 *
    Math.PI *
    smoothstep(Math.PI * 0.39, Math.PI * 0.495, absPhi) *
    (1 - smoothstep(Math.PI * 0.61, Math.PI * 0.88, absPhi));
  return browBase - frontArch + cheekAndNapeBase + earFlapLobe;
}

export function evalBattingHelmetOuterRadius(
  rOuter: number,
  theta: number,
  absPhi = 0
): number {
  const crownFullness = 1 + 0.022 * Math.sin(Math.min(1, theta / (Math.PI * 0.72)) * Math.PI);
  const frontWeight = 1 - smoothstep(0, Math.PI * 0.45, absPhi);
  const browBand = Math.exp(-Math.pow((theta - Math.PI * 0.34) / (Math.PI * 0.2), 2));
  const foreheadFullness = 1 + 0.016 * frontWeight * browBand;
  return rOuter * crownFullness * foreheadFullness;
}

function evalBattingHelmetOuterPoint(
  rOuter: number,
  theta: number,
  phi: number,
  out = new THREE.Vector3()
): THREE.Vector3 {
  const absPhi = Math.abs(wrapAngle(phi));
  const r = evalBattingHelmetOuterRadius(rOuter, theta, absPhi);
  const sinT = Math.sin(theta);
  return out.set(r * sinT * Math.sin(phi), r * Math.cos(theta), r * sinT * Math.cos(phi));
}

export function evalBattingHelmetOuterNormal(
  rOuter: number,
  theta: number,
  phi: number
): THREE.Vector3 {
  if (theta < 0.002) {
    return new THREE.Vector3(0, 1, 0);
  }
  const eps = 1e-4;
  const t0 = Math.max(0.001, theta - eps);
  const t1 = Math.min(Math.PI - 0.001, theta + eps);
  const pT0 = evalBattingHelmetOuterPoint(rOuter, t0, phi);
  const pT1 = evalBattingHelmetOuterPoint(rOuter, t1, phi);
  const pP0 = evalBattingHelmetOuterPoint(rOuter, theta, phi - eps);
  const pP1 = evalBattingHelmetOuterPoint(rOuter, theta, phi + eps);
  const dT = pT1.sub(pT0);
  const dP = pP1.sub(pP0);
  const n = new THREE.Vector3().crossVectors(dT, dP);
  if (n.lengthSq() < 1e-12) {
    return new THREE.Vector3(
      Math.sin(theta) * Math.sin(phi),
      Math.cos(theta),
      Math.sin(theta) * Math.cos(phi)
    ).normalize();
  }
  return n.normalize();
}

export function buildSegmentedKnots(breakpoints: number[], maxStep: number): number[] {
  const knots: number[] = [breakpoints[0]];
  for (let i = 0; i < breakpoints.length - 1; i++) {
    const a = breakpoints[i];
    const b = breakpoints[i + 1];
    const segs = Math.max(1, Math.ceil((b - a) / maxStep));
    for (let s = 1; s <= segs; s++) {
      knots.push(a + ((b - a) * s) / segs);
    }
  }
  return knots;
}

export function appendGridToBuffers(
  targetPos: number[],
  targetNorm: number[],
  targetIdx: number[],
  grid: THREE.Vector3[][],
  flipWinding: boolean,
  mirrorX: boolean,
  cellSkip?: (i: number, j: number) => boolean,
  normalGrid?: THREE.Vector3[][]
): void {
  const rows = grid.length - 1;
  const cols = grid[0].length - 1;
  const baseVertex = targetPos.length / 3;

  let computedNorms: THREE.Vector3[][] | null = null;
  if (!normalGrid) {
    computedNorms = Array.from({ length: rows + 1 }, () =>
      Array.from({ length: cols + 1 }, () => new THREE.Vector3())
    );
    const e1 = new THREE.Vector3();
    const e2 = new THREE.Vector3();
    const fn = new THREE.Vector3();
    for (let i = 0; i < rows; i++) {
      for (let j = 0; j < cols; j++) {
        if (cellSkip && cellSkip(i, j)) continue;
        const vA = grid[i][j];
        const vB = grid[i + 1][j];
        const vD = grid[i][j + 1];
        if (flipWinding) {
          e1.subVectors(vD, vA);
          e2.subVectors(vB, vA);
        } else {
          e1.subVectors(vB, vA);
          e2.subVectors(vD, vA);
        }
        fn.crossVectors(e1, e2);
        computedNorms[i][j].add(fn);
        computedNorms[i + 1][j].add(fn);
        computedNorms[i + 1][j + 1].add(fn);
        computedNorms[i][j + 1].add(fn);
        if (j === 0 && vA.distanceToSquared(grid[i][cols]) < 1e-8) {
          computedNorms[i][cols].add(fn);
          computedNorms[i + 1][cols].add(fn);
        } else if (j === cols - 1 && vD.distanceToSquared(grid[i][0]) < 1e-8) {
          computedNorms[i][0].add(fn);
          computedNorms[i + 1][0].add(fn);
        }
      }
    }
    for (let i = 0; i <= rows; i++) {
      for (let j = 0; j <= cols; j++) {
        if (computedNorms[i][j].lengthSq() > 1e-12) {
          computedNorms[i][j].normalize();
        } else {
          computedNorms[i][j].set(0, 1, 0);
        }
      }
    }
  }

  const activeNorms = normalGrid ?? computedNorms!;
  for (let i = 0; i <= rows; i++) {
    for (let j = 0; j <= cols; j++) {
      const v = grid[i][j];
      const n = activeNorms[i][j];
      targetPos.push(mirrorX ? -v.x : v.x, v.y, v.z);
      targetNorm.push(mirrorX ? -n.x : n.x, n.y, n.z);
    }
  }
  const stride = cols + 1;
  const effectiveFlip = mirrorX ? !flipWinding : flipWinding;
  for (let i = 0; i < rows; i++) {
    for (let j = 0; j < cols; j++) {
      if (cellSkip && cellSkip(i, j)) continue;
      const a = baseVertex + i * stride + j;
      const b = baseVertex + (i + 1) * stride + j;
      const c = baseVertex + (i + 1) * stride + (j + 1);
      const d = baseVertex + i * stride + (j + 1);
      if (effectiveFlip) {
        targetIdx.push(a, d, b, b, d, c);
      } else {
        targetIdx.push(a, b, d, b, c, d);
      }
    }
  }
}

const WORLD_UP = new THREE.Vector3(0, 1, 0);

/**
 * Appends mirrored left/right polar patches with bevelled oval cutouts
 * (used for side earflaps and hollow crown vents).
 */
export function appendPolarHolePatch(
  buffers: HelmetMeshBuffers,
  rInner: number,
  rOuter: number,
  cfg: PolarHolePatchConfig
): void {
  const {
    outerPositions,
    outerNormals,
    outerIndices,
    innerPositions,
    innerNormals,
    innerIndices,
  } = buffers;
  const rMid = (rInner + rOuter) * 0.5;
  const rHalf = (rOuter - rInner) * 0.5;

  const normalC = new THREE.Vector3(
    Math.sin(cfg.thetaCenter) * Math.sin(cfg.phiCenter),
    Math.cos(cfg.thetaCenter),
    Math.sin(cfg.thetaCenter) * Math.cos(cfg.phiCenter)
  ).normalize();
  const t1 = new THREE.Vector3().crossVectors(WORLD_UP, normalC).normalize();
  const t2 = new THREE.Vector3().crossVectors(normalC, t1).normalize();

  const evalDir = (psi: number, alpha: number, out: THREE.Vector3) => {
    const cosA = Math.cos(alpha);
    const sinA = Math.sin(alpha);
    return out
      .set(0, 0, 0)
      .addScaledVector(normalC, cosA)
      .addScaledVector(t1, sinA * Math.cos(psi))
      .addScaledVector(t2, sinA * Math.sin(psi))
      .normalize();
  };

  const cosT = Math.cos(cfg.holeTilt);
  const sinT = Math.sin(cfg.holeTilt);
  const getHoleAlpha = (psi: number) => {
    const c = Math.cos(psi);
    const s = Math.sin(psi);
    const rx = c * cosT - s * sinT;
    const ry = c * sinT + s * cosT;
    return (cfg.holeRx * cfg.holeRy) / Math.hypot(cfg.holeRy * rx, cfg.holeRx * ry);
  };

  const rawPsis: number[] = [];
  for (let j = 0; j < cfg.psiSegs; j++) {
    rawPsis.push((j / cfg.psiSegs) * Math.PI * 2);
  }
  if (cfg.exactCorners) {
    for (const corner of cfg.exactCorners) {
      const cDir = new THREE.Vector3(
        Math.sin(corner.theta) * Math.sin(corner.phi),
        Math.cos(corner.theta),
        Math.sin(corner.theta) * Math.cos(corner.phi)
      ).normalize();
      let psiC = Math.atan2(cDir.dot(t2), cDir.dot(t1));
      if (psiC < 0) psiC += Math.PI * 2;
      rawPsis.push(psiC);
    }
  }
  rawPsis.sort((a, b) => a - b);
  const psiList: number[] = [];
  for (const p of rawPsis) {
    if (psiList.length === 0 || p - psiList[psiList.length - 1] > 1e-4) {
      psiList.push(p);
    }
  }
  psiList.push(psiList[0] + Math.PI * 2);

  const tmp = new THREE.Vector3();
  const rays: Array<{
    psi: number;
    alphaHole: number;
    alphaMax: number;
    edge: "exposed-rim" | "seam";
  }> = [];

  for (let j = 0; j < psiList.length; j++) {
    const psi = psiList[j];
    const alphaHole = getHoleAlpha(psi);

    let lo = alphaHole;
    let hi = Math.PI * 0.6;
    const step = 0.008;
    for (let a = alphaHole + step; a <= Math.PI * 0.6; a += step) {
      evalDir(psi, a, tmp);
      if (!cfg.isInside(tmp)) {
        hi = a;
        break;
      }
      lo = a;
    }
    for (let it = 0; it < 18; it++) {
      const mid = (lo + hi) * 0.5;
      evalDir(psi, mid, tmp);
      if (cfg.isInside(tmp)) lo = mid;
      else hi = mid;
    }

    const alphaMax = lo;
    evalDir(psi, alphaMax + 0.0025, tmp);
    rays.push({ psi, alphaHole, alphaMax, edge: cfg.classifyEdge(tmp) });
  }

  const holeBevelAlpha = (rHalf / rMid) * cfg.holeBevelScale;
  const lipSegsOuter = 6;
  const lipSegsInner = 5;

  for (const mirrorX of [false, true]) {
    const outerGrid: THREE.Vector3[][] = [];
    const outerNormsGrid: THREE.Vector3[][] = [];
    const innerGrid: THREE.Vector3[][] = [];
    const innerNormsGrid: THREE.Vector3[][] = [];
    for (let i = 0; i <= cfg.radialSegs; i++) {
      const u = i / cfg.radialSegs;
      const rowO: THREE.Vector3[] = [];
      const rowON: THREE.Vector3[] = [];
      const rowI: THREE.Vector3[] = [];
      const rowIN: THREE.Vector3[] = [];
      for (let j = 0; j < rays.length; j++) {
        const ray = rays[j];
        const aStart = ray.alphaHole + holeBevelAlpha;
        const aEnd = Math.max(aStart + 0.004, ray.alphaMax);
        const alpha = aStart + u * (aEnd - aStart);
        const d = evalDir(ray.psi, alpha, new THREE.Vector3());
        const theta = Math.acos(Math.max(-1, Math.min(1, d.y)));
        const phi = Math.atan2(d.x, d.z);
        const absPhi = Math.abs(phi);
        const rOut = evalBattingHelmetOuterRadius(rOuter, theta, absPhi);
        rowO.push(d.clone().multiplyScalar(rOut));
        rowON.push(evalBattingHelmetOuterNormal(rOuter, theta, phi));
        rowI.push(d.clone().multiplyScalar(rInner));
        rowIN.push(d.multiplyScalar(-1));
      }
      outerGrid.push(rowO);
      outerNormsGrid.push(rowON);
      innerGrid.push(rowI);
      innerNormsGrid.push(rowIN);
    }
    appendGridToBuffers(
      outerPositions,
      outerNormals,
      outerIndices,
      outerGrid,
      false,
      mirrorX,
      undefined,
      outerNormsGrid
    );
    appendGridToBuffers(
      innerPositions,
      innerNormals,
      innerIndices,
      innerGrid,
      true,
      mirrorX,
      undefined,
      innerNormsGrid
    );

    const holeSplitAng = Math.PI * 0.58;
    const holeOuterLip: THREE.Vector3[][] = [];
    const holeInnerLip: THREE.Vector3[][] = [];
    const pushLipRow = (target: THREE.Vector3[][], ang: number) => {
      const row: THREE.Vector3[] = [];
      for (let j = 0; j < rays.length; j++) {
        const alpha = rays[j].alphaHole + holeBevelAlpha * (1 - Math.sin(ang));
        const d = evalDir(rays[j].psi, alpha, new THREE.Vector3());
        const theta = Math.acos(Math.max(-1, Math.min(1, d.y)));
        const absPhi = Math.abs(Math.atan2(d.x, d.z));
        const rLocalOuter = evalBattingHelmetOuterRadius(rOuter, theta, absPhi);
        const rLocalMid = (rInner + rLocalOuter) * 0.5;
        const rLocalHalf = (rLocalOuter - rInner) * 0.5;
        row.push(d.multiplyScalar(rLocalMid + Math.cos(ang) * rLocalHalf));
      }
      target.push(row);
    };

    for (let i = 0; i <= lipSegsOuter; i++) {
      pushLipRow(holeOuterLip, (i / lipSegsOuter) * holeSplitAng);
    }
    for (let i = 0; i <= lipSegsInner; i++) {
      pushLipRow(holeInnerLip, holeSplitAng + (i / lipSegsInner) * (Math.PI - holeSplitAng));
    }
    appendGridToBuffers(outerPositions, outerNormals, outerIndices, holeOuterLip, true, mirrorX);
    appendGridToBuffers(innerPositions, innerNormals, innerIndices, holeInnerLip, true, mirrorX);
  }
}
