import * as THREE from "three";
import { wrapAngle } from "@/lib/three/geometry";

const VISOR_HALF_SPAN = Math.PI * 0.4; // +/- 72 deg front visor wrap

export function getCapRimTheta(phi: number): number {
  const base = Math.PI * 0.545;
  const absPhi = Math.abs(wrapAngle(phi));
  let frontArch = 0;
  if (absPhi < VISOR_HALF_SPAN) {
    const u = absPhi / VISOR_HALF_SPAN;
    const env = Math.cos(u * Math.PI * 0.5);
    frontArch = 0.048 * Math.PI * env * env;
  }

  return base - frontArch;
}

export function buildFlushVisorGeometry(
  rInner: number,
  rOuter: number,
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

      const rimTheta = getCapRimTheta(phi);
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

export function buildSmoothCrownShellGeometry(options: {
  rInner: number;
  rOuter: number;
}): THREE.BufferGeometry {
  const { rInner, rOuter } = options;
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
      const maxT = getCapRimTheta(phi);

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

export interface DefenseCapGeometrySet {
  crownGeom: THREE.BufferGeometry;
  buttonGeom: THREE.BufferGeometry;
  visorGeom: THREE.BufferGeometry;
}

export interface CapGeometryCache {
  getDefenseCapGeometries: (options: {
    rInner: number;
    rOuter: number;
    maxReach: number;
  }) => DefenseCapGeometrySet;
  clear: () => void;
}

function getOrBuildGeometry(
  cache: Map<string, THREE.BufferGeometry>,
  key: string,
  factory: () => THREE.BufferGeometry
): THREE.BufferGeometry {
  const cached = cache.get(key);
  if (cached) return cached;

  const geom = factory();
  // Auto-evict on dispose so remounting after disposeObject3D never reuses a disposed geometry
  geom.addEventListener("dispose", () => {
    if (cache.get(key) === geom) {
      cache.delete(key);
    }
  });
  cache.set(key, geom);
  return geom;
}

/**
 * Creates a cache of immutable cap crown, top button, and visor geometries.
 * Cached geometries must never be mutated in place by consumers.
 */
export function createCapGeometryCache(): CapGeometryCache {
  const cache = new Map<string, THREE.BufferGeometry>();

  return {
    getDefenseCapGeometries: ({ rInner, rOuter, maxReach }) => {
      const crownKey = `crown:${rInner.toFixed(4)}:${rOuter.toFixed(4)}`;
      const buttonKey = "button:0.024:0.48";
      const visorKey = `visor:${rInner.toFixed(4)}:${rOuter.toFixed(4)}:${maxReach.toFixed(4)}`;

      const crownGeom = getOrBuildGeometry(cache, crownKey, () =>
        buildSmoothCrownShellGeometry({ rInner, rOuter })
      );
      const buttonGeom = getOrBuildGeometry(cache, buttonKey, () => {
        const g = new THREE.SphereGeometry(0.024, 20, 14);
        g.scale(1, 0.48, 1);
        return g;
      });
      const visorGeom = getOrBuildGeometry(cache, visorKey, () =>
        buildFlushVisorGeometry(rInner, rOuter, maxReach)
      );

      return { crownGeom, buttonGeom, visorGeom };
    },
    clear: () => {
      cache.clear();
    },
  };
}

const sharedCapGeometryCache = createCapGeometryCache();

export function getDefenseCapGeometries(options: {
  rInner: number;
  rOuter: number;
  maxReach: number;
}): DefenseCapGeometrySet {
  return sharedCapGeometryCache.getDefenseCapGeometries(options);
}

export function clearCapGeometryCache(): void {
  sharedCapGeometryCache.clear();
}
