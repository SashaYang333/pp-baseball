import * as THREE from "three";
import { createBaseball3D } from "@/components/characters/3d";
import { QUIZ_ANCHORS } from "@/lib/quiz/anchors";
import type { CompiledGuide } from "./timelineCompiler";

export interface QuizGuideRendererHandle {
  group: THREE.Group;
  setGuides: (guides: CompiledGuide[]) => void;
  updateBallVisual: (visible: boolean, pos: [number, number, number], dt: number, prevPos?: [number, number, number]) => void;
  setDevGridVisible: (visible: boolean) => void;
  update: (elapsed: number) => void;
  dispose: () => void;
}

function disposeObjectSubtree(root: THREE.Object3D) {
  root.traverse((obj) => {
    if (
      obj instanceof THREE.Mesh ||
      obj instanceof THREE.Line ||
      obj instanceof THREE.LineSegments
    ) {
      obj.geometry.dispose();
      const mat = obj.material;
      if (Array.isArray(mat)) {
        mat.forEach((m) => m.dispose());
      } else {
        mat.dispose();
      }
    }
  });
}

export function createQuizGuideRenderer(parentGroup: THREE.Group): QuizGuideRendererHandle {
  const group = new THREE.Group();
  parentGroup.add(group);

  // 1. Tactical Guides Group
  const guidesGroup = new THREE.Group();
  group.add(guidesGroup);
  const pulsingRings: THREE.Mesh[] = [];

  // 2. Flying Baseball + Ground Shadow + 5-Dot Trail
  const ballGroup = new THREE.Group();
  group.add(ballGroup);

  const flyingBall = createBaseball3D(0.95);
  flyingBall.visible = false;
  ballGroup.add(flyingBall);

  const shadowGeom = new THREE.CircleGeometry(0.16, 20);
  shadowGeom.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({
    color: "#0F172A",
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
  });
  const ballShadow = new THREE.Mesh(shadowGeom, shadowMat);
  ballShadow.position.y = 0.018;
  ballShadow.visible = false;
  ballGroup.add(ballShadow);

  const TRAIL_COUNT = 5;
  const trailHistory: THREE.Vector3[] = [];
  const trailMeshes: THREE.Mesh[] = [];
  const trailGeom = new THREE.SphereGeometry(0.055, 10, 8);
  for (let i = 0; i < TRAIL_COUNT; i++) {
    const tMat = new THREE.MeshBasicMaterial({
      color: "#FFFFFF",
      transparent: true,
      opacity: 0.48 * (1 - i / TRAIL_COUNT),
      depthWrite: false,
    });
    const tm = new THREE.Mesh(trailGeom, tMat);
    tm.visible = false;
    ballGroup.add(tm);
    trailMeshes.push(tm);
  }

  // 3. Dev Mode 1m Field Grid & Anchor Markers
  const devGridGroup = new THREE.Group();
  devGridGroup.visible = false;
  group.add(devGridGroup);

  const gridPts: THREE.Vector3[] = [];
  for (let x = -14; x <= 14; x += 2) {
    gridPts.push(new THREE.Vector3(x, 0.025, 4), new THREE.Vector3(x, 0.025, -20));
  }
  for (let z = -20; z <= 4; z += 2) {
    gridPts.push(new THREE.Vector3(-14, 0.025, z), new THREE.Vector3(14, 0.025, z));
  }
  const gridGeom = new THREE.BufferGeometry().setFromPoints(gridPts);
  const gridMat = new THREE.LineBasicMaterial({
    color: "#0F172A",
    transparent: true,
    opacity: 0.22,
  });
  devGridGroup.add(new THREE.LineSegments(gridGeom, gridMat));

  const anchorGeom = new THREE.CylinderGeometry(0.11, 0.11, 0.05, 12);
  const anchorMat = new THREE.MeshBasicMaterial({ color: "#F59E0B" });
  Object.values(QUIZ_ANCHORS).forEach((pos) => {
    const marker = new THREE.Mesh(anchorGeom, anchorMat);
    marker.position.set(pos[0], pos[1] + 0.03, pos[2]);
    devGridGroup.add(marker);
  });

  const setGuides = (guides: CompiledGuide[]) => {
    while (guidesGroup.children.length > 0) {
      const child = guidesGroup.children[0];
      guidesGroup.remove(child);
      disposeObjectSubtree(child);
    }
    pulsingRings.length = 0;

    for (const g of guides) {
      if ((g.type === "dashed_arc" || g.type === "dashed_arrow") && g.from && g.to) {
        const start = new THREE.Vector3(
          g.from[0],
          g.type === "dashed_arrow" ? 0.065 : Math.max(0.08, g.from[1]),
          g.from[2]
        );
        const end = new THREE.Vector3(
          g.to[0],
          g.type === "dashed_arrow" ? 0.065 : Math.max(0.08, g.to[1]),
          g.to[2]
        );

        let pts: THREE.Vector3[];
        let tangent: THREE.Vector3;

        if (g.type === "dashed_arrow") {
          pts = [start, end];
          tangent = end.clone().sub(start).normalize();
        } else {
          const mid = start.clone().lerp(end, 0.5);
          mid.y = Math.max(start.y, end.y) + g.apex;
          const curve = new THREE.QuadraticBezierCurve3(start, mid, end);
          pts = curve.getPoints(32);
          tangent = curve.getTangent(1).normalize();
        }

        const lineGeom = new THREE.BufferGeometry().setFromPoints(pts);
        const lineMat = new THREE.LineDashedMaterial({
          color: g.color,
          dashSize: 0.28,
          gapSize: 0.18,
          transparent: true,
          opacity: 0.92,
        });
        const line = new THREE.Line(lineGeom, lineMat);
        line.computeLineDistances();
        guidesGroup.add(line);

        // Arrowhead cone at `to`
        if (tangent.lengthSq() > 0.001) {
          const coneGeom = new THREE.ConeGeometry(0.14, 0.34, 14);
          const coneMat = new THREE.MeshBasicMaterial({
            color: g.color,
            transparent: true,
            opacity: 0.92,
          });
          const cone = new THREE.Mesh(coneGeom, coneMat);
          cone.position.copy(end);
          cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tangent);
          guidesGroup.add(cone);
        }
      } else if (g.type === "ground_ring" && g.at) {
        const ringGeom = new THREE.RingGeometry(0.42, 0.64, 36);
        ringGeom.rotateX(-Math.PI / 2);
        const ringMat = new THREE.MeshBasicMaterial({
          color: g.color,
          transparent: true,
          opacity: 0.88,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
        const ring = new THREE.Mesh(ringGeom, ringMat);
        ring.position.set(g.at[0], Math.max(0.045, g.at[1] + 0.045), g.at[2]);
        guidesGroup.add(ring);
        if (g.pulse) {
          pulsingRings.push(ring);
        }
      }
    }
  };

  let trailAccum = 0;

  const updateBallVisual = (
    visible: boolean,
    pos: [number, number, number],
    dt: number
  ) => {
    if (!visible) {
      flyingBall.visible = false;
      ballShadow.visible = false;
      trailMeshes.forEach((m) => {
        m.visible = false;
      });
      trailHistory.length = 0;
      trailAccum = 0;
      return;
    }

    flyingBall.visible = true;
    flyingBall.position.set(pos[0], pos[1], pos[2]);
    flyingBall.rotation.x += dt * 16;
    flyingBall.rotation.z += dt * 8;

    const altitude = Math.max(0, pos[1] - 0.08);
    const shadowScale = Math.max(0.45, 1 - altitude * 0.1);
    ballShadow.visible = true;
    ballShadow.position.set(pos[0], 0.018, pos[2]);
    ballShadow.scale.setScalar(shadowScale);
    shadowMat.opacity = Math.max(0.1, 0.28 - altitude * 0.035);

    trailAccum += dt;
    if (trailAccum >= 0.025 || trailHistory.length === 0) {
      trailAccum = 0;
      trailHistory.unshift(new THREE.Vector3(pos[0], pos[1], pos[2]));
      if (trailHistory.length > TRAIL_COUNT + 1) {
        trailHistory.pop();
      }
    }

    for (let i = 0; i < TRAIL_COUNT; i++) {
      const sample = trailHistory[i + 1];
      const mesh = trailMeshes[i];
      if (sample && sample.distanceToSquared(flyingBall.position) > 0.04) {
        mesh.visible = true;
        mesh.position.copy(sample);
        const s = 1 - i * 0.14;
        mesh.scale.setScalar(s);
      } else {
        mesh.visible = false;
      }
    }
  };

  const setDevGridVisible = (visible: boolean) => {
    devGridGroup.visible = visible;
  };

  const update = (elapsed: number) => {
    for (const ring of pulsingRings) {
      const s = 1 + Math.sin(elapsed * 4.5) * 0.14;
      ring.scale.set(s, s, 1);
    }
  };

  const dispose = () => {
    setGuides([]);
    disposeObjectSubtree(ballGroup);
    disposeObjectSubtree(devGridGroup);
  };

  return {
    group,
    setGuides,
    updateBallVisual,
    setDevGridVisible,
    update,
    dispose,
  };
}
