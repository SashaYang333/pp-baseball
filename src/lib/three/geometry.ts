import * as THREE from "three";

export function wrapAngle(a: number): number {
  let x = a;
  while (x > Math.PI) x -= Math.PI * 2;
  while (x < -Math.PI) x += Math.PI * 2;
  return x;
}

/**
 * Builds a smooth, indexed, tapered 3D curved stall (for rolled glove fingers, thumb, or bolsters)
 * with elliptical cross-section and smooth spherical end-caps -> zero sharp facets!
 */
export function buildTaperedCurvedStallGeometry(
  curvePoints: THREE.Vector3[],
  radiusStart: number,
  radiusMid: number,
  radiusTip: number,
  widthScale = 1.15,
  depthScale = 0.88,
  tubularSegments = 28,
  radialSegments = 20
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(curvePoints);
  const frames = curve.computeFrenetFrames(tubularSegments, false);

  const capRings = 5;
  const totalRings = tubularSegments + 1 + capRings * 2;
  const positions: number[] = [];
  const indices: number[] = [];

  const getRadiusAt = (t: number) =>
    (1 - t) * (1 - t) * radiusStart + 2 * (1 - t) * t * radiusMid + t * t * radiusTip;

  const tangent = new THREE.Vector3();
  const normal = new THREE.Vector3();
  const binormal = new THREE.Vector3();
  const refForward = new THREE.Vector3(0, 0, 1);
  void frames;

  for (let rIdx = 0; rIdx < totalRings; rIdx++) {
    let uCurve = 0;
    let capScale = 1;
    let axialOffset = 0;

    if (rIdx < capRings) {
      const frac = rIdx / capRings;
      const ang = (frac * Math.PI) / 2;
      uCurve = 0;
      capScale = Math.max(0.002, Math.sin(ang));
      axialOffset = -Math.cos(ang) * radiusStart * 0.75;
    } else if (rIdx > tubularSegments + capRings) {
      const frac = (rIdx - (tubularSegments + capRings)) / capRings;
      const ang = (frac * Math.PI) / 2;
      uCurve = 1;
      capScale = Math.max(0.002, Math.cos(ang));
      axialOffset = Math.sin(ang) * radiusTip * 0.85;
    } else {
      uCurve = (rIdx - capRings) / tubularSegments;
      capScale = 1;
      axialOffset = 0;
    }

    const center = curve.getPointAt(uCurve);
    curve.getTangentAt(uCurve, tangent).normalize();

    binormal.crossVectors(tangent, refForward);
    if (binormal.lengthSq() < 0.001) {
      binormal.set(1, 0, 0);
    } else {
      binormal.normalize();
    }
    normal.crossVectors(binormal, tangent).normalize();

    const baseR = getRadiusAt(uCurve) * capScale;
    const rw = baseR * widthScale;
    const rd = baseR * depthScale;

    for (let j = 0; j <= radialSegments; j++) {
      const phi = (j / radialSegments) * Math.PI * 2;
      const cosP = Math.cos(phi);
      const sinP = Math.sin(phi);

      const vx =
        center.x +
        tangent.x * axialOffset +
        binormal.x * (cosP * rw) +
        normal.x * (sinP * rd);
      const vy =
        center.y +
        tangent.y * axialOffset +
        binormal.y * (cosP * rw) +
        normal.y * (sinP * rd);
      const vz =
        center.z +
        tangent.z * axialOffset +
        binormal.z * (cosP * rw) +
        normal.z * (sinP * rd);

      positions.push(vx, vy, vz);
    }
  }

  const stride = radialSegments + 1;
  for (let i = 0; i < totalRings - 1; i++) {
    for (let j = 0; j < radialSegments; j++) {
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
 * Builds a smooth, clean, closed 3D cupped leather cushion:
 * - Front (+Z): gently concave catching pocket
 * - Back (-Z): 100% smooth, plump, unadorned convex back (zero wrist holes or clutter)
 */
export function buildCuppedBowlGeometry(opts: {
  radiusX: number;
  radiusY: number;
  zRim?: number;
  rimRound?: number;
  pocketDepth?: number;
  backDepth?: number;
  uSegs?: number;
  vSegs?: number;
}): THREE.BufferGeometry {
  const {
    radiusX,
    radiusY,
    zRim = 0.038,
    rimRound = 0.024,
    pocketDepth = 0.064,
    backDepth = 0.066,
    uSegs = 44,
    vSegs = 32,
  } = opts;

  const geom = new THREE.SphereGeometry(1, uSegs, vSegs);
  const pos = geom.attributes.position;

  for (let i = 0; i < pos.count; i++) {
    const sx = pos.getX(i);
    const sy = pos.getY(i);
    const sz = pos.getZ(i);

    const x = sx * radiusX;
    const y = sy * radiusY;
    const z =
      sz >= 0
        ? zRim - pocketDepth * sz * sz + rimRound * sz
        : zRim - backDepth * sz * sz + rimRound * sz;

    pos.setXYZ(i, x, y, z);
  }
  geom.computeVertexNormals();
  return geom;
}
