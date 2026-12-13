import * as THREE from "three";
import { STRIKE_ZONE_CONFIG } from "@/config/games";

export interface StrikeZoneHandles {
  group: THREE.Group;
  setOpacity: (opacity: number) => void;
  setLandingMarker: (x: number, y: number, isStrike: boolean, visible: boolean) => void;
}

/**
 * Builds a 3D strike zone wireframe + 3x3 inner grid + landing marker at home plate.
 */
export function createStrikeZone3D(options?: { showGrid?: boolean }): StrikeZoneHandles {
  const group = new THREE.Group();
  const { centerX, centerY, plateZ, width, height } = STRIKE_ZONE_CONFIG;
  group.position.set(centerX, centerY, plateZ);

  const materials: Array<THREE.LineBasicMaterial | THREE.MeshBasicMaterial> = [];
  const zoneObjects: THREE.Object3D[] = [];

  // Semi-transparent fill
  const fillGeom = new THREE.PlaneGeometry(width, height);
  const fillMat = new THREE.MeshBasicMaterial({
    color: "#38bdf8",
    transparent: true,
    opacity: 0.1,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  materials.push(fillMat);
  const fillMesh = new THREE.Mesh(fillGeom, fillMat);
  zoneObjects.push(fillMesh);
  group.add(fillMesh);

  // Outer border
  const hw = width / 2;
  const hh = height / 2;
  const borderPts = [
    new THREE.Vector3(-hw, -hh, 0.002),
    new THREE.Vector3(hw, -hh, 0.002),
    new THREE.Vector3(hw, hh, 0.002),
    new THREE.Vector3(-hw, hh, 0.002),
    new THREE.Vector3(-hw, -hh, 0.002),
  ];
  const borderGeom = new THREE.BufferGeometry().setFromPoints(borderPts);
  const borderMat = new THREE.LineBasicMaterial({
    color: "#7dd3fc",
    transparent: true,
    opacity: 0.9,
  });
  materials.push(borderMat);
  const borderLine = new THREE.Line(borderGeom, borderMat);
  zoneObjects.push(borderLine);
  group.add(borderLine);

  // Optional 3x3 grid lines
  if (options?.showGrid) {
    const gridMat = new THREE.LineBasicMaterial({
      color: "#bae6fd",
      transparent: true,
      opacity: 0.35,
    });
    materials.push(gridMat);
    const offsets = [-1 / 6, 1 / 6];
    offsets.forEach((f) => {
      const vx = f * width;
      const vGeom = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(vx, -hh, 0.002),
        new THREE.Vector3(vx, hh, 0.002),
      ]);
      const vLine = new THREE.Line(vGeom, gridMat);
      zoneObjects.push(vLine);
      group.add(vLine);

      const hy = f * height;
      const hGeom = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(-hw, hy, 0.002),
        new THREE.Vector3(hw, hy, 0.002),
      ]);
      const hLine = new THREE.Line(hGeom, gridMat);
      zoneObjects.push(hLine);
      group.add(hLine);
    });
  }

  // Single orange aiming ring matching the real 3D baseball radius (ballRadius = 0.0756m)
  const markerMat = new THREE.MeshBasicMaterial({
    color: "#f97316",
    transparent: true,
    opacity: 0.95,
    side: THREE.DoubleSide,
    depthTest: false,
  });
  const markerMesh = new THREE.Mesh(
    new THREE.RingGeometry(
      STRIKE_ZONE_CONFIG.ballRadius * 0.68,
      STRIKE_ZONE_CONFIG.ballRadius,
      32
    ),
    markerMat
  );
  markerMesh.position.set(0, 0, 0.014);
  markerMesh.visible = false;
  markerMesh.renderOrder = 25;
  group.add(markerMesh);

  const setOpacity = (opacity: number) => {
    const visible = opacity > 0.01;
    zoneObjects.forEach((obj) => {
      obj.visible = visible;
    });
    fillMat.opacity = 0.1 * opacity;
    borderMat.opacity = 0.9 * opacity;
    for (let i = 2; i < materials.length; i++) {
      materials[i].opacity = 0.35 * opacity;
    }
  };

  const setLandingMarker = (x: number, y: number, isStrike: boolean, visible: boolean) => {
    markerMesh.visible = visible;
    if (!visible) return;
    markerMesh.position.set(x - centerX, y - centerY, 0.014);
    markerMat.color.set(isStrike ? "#f97316" : "#fb923c");
  };

  return { group, setOpacity, setLandingMarker };
}
