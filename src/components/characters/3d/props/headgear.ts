import * as THREE from "three";
import { wrapAngle } from "@/lib/three/geometry";
import { addCastShadowMesh, createMatteMaterial, PAWN_PALETTES } from "@/lib/three/materials";
import { HEAD_RADIUS } from "../types";

const VISOR_HALF_SPAN = Math.PI * 0.4; // +/- 72 deg front visor wrap

function getCapRimTheta(phi: number, hasEarFlap: boolean): number {
  const base = Math.PI * 0.545;
  const absPhi = Math.abs(wrapAngle(phi));
  let frontArch = 0;
  if (absPhi < VISOR_HALF_SPAN) {
    const u = absPhi / VISOR_HALF_SPAN;
    const env = Math.cos(u * Math.PI * 0.5);
    frontArch = 0.048 * Math.PI * env * env;
  }

  let earLobe = 0;
  if (hasEarFlap) {
    const dEar = Math.abs(wrapAngle(phi - Math.PI * 0.57));
    earLobe = 0.168 * Math.PI * Math.exp(-Math.pow(dEar / 0.5, 3.0));
  }

  return base - frontArch + earLobe;
}

function buildFlushVisorGeometry(
  rInner: number,
  rOuter: number,
  hasEarFlap: boolean,
  maxReach = 0.205
): THREE.BufferGeometry {
  const uSegs = 64;
  const topSegs = 16;
  const lipSegs = 12;
  const botSegs = 16;
  const totalI = topSegs + lipSegs + botSegs;

  const rMid = (rInner + rOuter) * 0.5;
  const halfT = 0.0132;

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
      const phi = u * VISOR_HALF_SPAN;
      const envelope = Math.max(0, Math.cos(u * Math.PI * 0.5));
      const reach = maxReach * Math.pow(envelope, 0.78);

      const rootBlend = Math.min(1, s * 7);
      const localHalfT = halfT * (0.48 + 0.52 * rootBlend) * (0.38 + 0.62 * envelope);

      const rimTheta = getCapRimTheta(phi, hasEarFlap);
      const crownBottomY = rOuter * Math.cos(rimTheta + 0.032);
      const yRootCenter = crownBottomY + halfT * (0.55 + 0.45 * envelope);

      const rad = rMid + s * reach + sinLip * localHalfT;
      const vx = rad * Math.sin(phi);
      const vz = rad * Math.cos(phi);
      const vy = yRootCenter - s * reach * 0.145 + cosLip * localHalfT;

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

function buildSmoothCrownShellGeometry(options: {
  rInner: number;
  rOuter: number;
  hasEarFlap: boolean;
}): THREE.BufferGeometry {
  const { rInner, rOuter, hasEarFlap } = options;
  const phiSegs = 96;
  const innerSegs = 18;
  const lipSegs = 8;
  const outerSegs = 22;
  const totalV = innerSegs + lipSegs + outerSegs;

  const positions: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= totalV; i++) {
    for (let j = 0; j <= phiSegs; j++) {
      const phi = (j / phiSegs) * Math.PI * 2;
      const maxT = getCapRimTheta(phi, hasEarFlap);

      let theta = 0;
      let rad = rOuter;

      if (i <= innerSegs) {
        const f = i / innerSegs;
        theta = Math.max(0.002, f * maxT);
        rad = rInner;
      } else if (i < innerSegs + lipSegs) {
        const f = (i - innerSegs) / lipSegs;
        const lipAng = f * Math.PI;
        const rMid = (rInner + rOuter) * 0.5;
        const rHalf = (rOuter - rInner) * 0.5;
        rad = rMid - Math.cos(lipAng) * rHalf;
        theta = maxT + Math.sin(lipAng) * 0.032;
      } else {
        const f = 1 - (i - (innerSegs + lipSegs)) / outerSegs;
        theta = Math.max(0.002, f * maxT);
        const structuredFullness = 1 + 0.025 * Math.sin((theta / maxT) * Math.PI * 0.85);
        rad = rOuter * structuredFullness;
      }

      const sinT = Math.sin(theta);
      const cosT = Math.cos(theta);
      const vx = rad * sinT * Math.sin(phi);
      const vy = rad * cosT;
      const vz = rad * sinT * Math.cos(phi);

      positions.push(vx, vy, vz);
    }
  }

  const stride = phiSegs + 1;
  for (let i = 0; i < totalV; i++) {
    for (let j = 0; j < phiSegs; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      indices.push(a, d, b);
      indices.push(b, d, c);
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  return geom;
}

/**
 * Standalone Cap Model A: Defense / Umpire Baseball Cap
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

  const crownGeom = buildSmoothCrownShellGeometry({
    rInner,
    rOuter,
    hasEarFlap: false,
  });
  addCastShadowMesh(capBody, crownGeom, capMat);

  const btnGeom = new THREE.SphereGeometry(0.024, 20, 14);
  btnGeom.scale(1, 0.48, 1);
  const btn = addCastShadowMesh(capBody, btnGeom, capMat);
  btn.position.set(0, rOuter + 0.002, 0);

  addCastShadowMesh(
    capBody,
    buildFlushVisorGeometry(rInner, rOuter, false, shortVisor ? 0.062 : 0.205),
    capMat
  );

  if (backward) {
    capBody.rotation.y = Math.PI;
  }
  capGroup.add(capBody);

  capGroup.rotation.x = backward ? 0.04 : shortVisor ? -0.3 : -0.04;
  capGroup.scale.setScalar(scale);
  return capGroup;
}

/**
 * Standalone Cap Model B: Offense Batting Helmet
 */
export function createOffenseHelmet3D(
  options: { color?: string; scale?: number } = {}
): THREE.Group {
  const { color = PAWN_PALETTES.offense.cap, scale = 1 } = options;
  const helmetGroup = new THREE.Group();
  const helmetMat = createMatteMaterial(color, 0.65);

  const rInner = HEAD_RADIUS - 0.006;
  const rOuter = HEAD_RADIUS + 0.024;

  const shellGeom = buildSmoothCrownShellGeometry({
    rInner,
    rOuter,
    hasEarFlap: true,
  });
  addCastShadowMesh(helmetGroup, shellGeom, helmetMat);

  addCastShadowMesh(helmetGroup, buildFlushVisorGeometry(rInner, rOuter, true), helmetMat);

  helmetGroup.rotation.x = -0.04;
  helmetGroup.scale.setScalar(scale);
  return helmetGroup;
}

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
