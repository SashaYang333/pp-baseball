import * as THREE from "three";
import { disposeObject3D } from "@/lib/three/dispose";
import { createMatteMaterial } from "@/lib/three/materials";
import {
  createBaseballPawn,
  setPawnPose,
  updatePawnAnimation,
  type PawnRig,
  type PawnTeam,
} from "@/components/characters/3d";

export interface BleacherSystem {
  group: THREE.Group;
  triggerWave: () => void;
  setContinuousCheer: (active: boolean) => void;
  update: (elapsed: number) => void;
  dispose: () => void;
}

interface BleacherSpectator {
  rig: PawnRig;
  phase: number;
  baseY: number;
  orderIndex: number;
}

/**
 * Builds left & right 3D stadium bleachers populated with minimalist spectators
 * (mixed bare-headed & capped spectators) and supports automatic Mexican Wave on SAFE!
 */
export function createStadiumBleachers3D(): BleacherSystem {
  const group = new THREE.Group();
  const spectators: BleacherSpectator[] = [];
  let waveStartTime: number | null = null;
  let continuousCheer = false;
  let lastElapsed = 0;

  const standMat = createMatteMaterial("#CBD5E1", 0.82);
  const trimMat = createMatteMaterial("#1D3557", 0.78);
  const teams: PawnTeam[] = ["spectator-red", "spectator-white", "spectator-navy"];
  const skins = ["#F3C19D", "#E8A476", "#DDA176", "#C98757"];
  const jerseyColors = [
    "#E63946",
    "#1D3557",
    "#F8FAFC",
    "#F59E0B",
    "#3B82F6",
    "#10B981",
    "#FB923C",
    "#A855F7",
  ];

  // Shared lightweight prop geometries/materials for crowd variety
  const stickGeom = new THREE.CylinderGeometry(0.026, 0.026, 0.24, 10);
  const flagPoleGeom = new THREE.CylinderGeometry(0.012, 0.012, 0.34, 8);
  const flagClothGeom = new THREE.BoxGeometry(0.16, 0.1, 0.015);
  const shadesGeom = new THREE.BoxGeometry(0.24, 0.055, 0.04);

  const stickMats = [
    createMatteMaterial("#F59E0B", 0.6),
    createMatteMaterial("#E63946", 0.6),
    createMatteMaterial("#3B82F6", 0.6),
  ];
  const shadesMat = createMatteMaterial("#0F172A", 0.35);
  const jerseyMatCache = new Map<string, THREE.MeshStandardMaterial>();
  const getJerseyMat = (color: string) => {
    let mat = jerseyMatCache.get(color);
    if (!mat) {
      mat = createMatteMaterial(color, 0.76);
      jerseyMatCache.set(color, mat);
    }
    return mat;
  };

  const buildStandSide = (side: -1 | 1) => {
    const stand = new THREE.Group();
    // Position cleanly outside 3B (-X) and 1B (+X) foul-territory warning track
    stand.position.set(side * 10.6, 0, -4.6);
    stand.rotation.y = side * -Math.PI * 0.25;

    // 3 stepped bleacher tiers
    for (let tier = 0; tier < 3; tier++) {
      const tierGeom = new THREE.BoxGeometry(1.1, 0.38, 7.6);
      const tierMesh = new THREE.Mesh(tierGeom, standMat);
      tierMesh.position.set(side * (tier * 1.05), 0.19 + tier * 0.36, 0);
      tierMesh.castShadow = true;
      tierMesh.receiveShadow = true;
      stand.add(tierMesh);

      // Front navy accent rail on first tier
      if (tier === 0) {
        const railGeom = new THREE.BoxGeometry(0.12, 0.44, 7.64);
        const rail = new THREE.Mesh(railGeom, trimMat);
        rail.position.set(-side * 0.56, 0.22, 0);
        stand.add(rail);
      }

      // 6 spectators per tier with staggered hashes so columns never look identical
      for (let seat = 0; seat < 6; seat++) {
        const hash = (tier * 7 + seat * 11 + (side > 0 ? 5 : 1)) % 97;
        const zOff = -2.85 + seat * 1.14 + ((hash % 3) - 1) * 0.05;
        const team = teams[hash % teams.length];
        const rig = createBaseballPawn({
          role: "spectator",
          team,
          skinColor: skins[(hash + tier) % skins.length],
          hasCap: hash % 2 === 0,
          pose: "idle",
        });

        // Apply varied jersey colors across the crowd
        const jerseyColor = jerseyColors[(hash + seat * 3) % jerseyColors.length];
        const torsoMesh = rig.torsoGroup.children[0] as THREE.Mesh | undefined;
        if (torsoMesh && torsoMesh.material instanceof THREE.MeshStandardMaterial) {
          torsoMesh.material.dispose();
          torsoMesh.material = getJerseyMat(jerseyColor);
        }

        // Add cheering props / sunglasses for visual variety
        if (hash % 5 === 1) {
          // Pair of cheering thundersticks
          const stickL = new THREE.Mesh(stickGeom, stickMats[hash % stickMats.length]);
          stickL.position.set(0, 0.11, 0.03);
          stickL.rotation.x = 0.25;
          rig.leftHandAnchor.add(stickL);

          const stickR = new THREE.Mesh(stickGeom, stickMats[hash % stickMats.length]);
          stickR.position.set(0, 0.11, 0.03);
          stickR.rotation.x = 0.25;
          rig.rightHandAnchor.add(stickR);
        } else if (hash % 5 === 3) {
          // Mini team pennant flag
          const pole = new THREE.Mesh(flagPoleGeom, trimMat);
          pole.position.set(0, 0.16, 0.03);
          const cloth = new THREE.Mesh(flagClothGeom, stickMats[(hash + 1) % stickMats.length]);
          cloth.position.set(0.08, 0.27, 0.03);
          rig.rightHandAnchor.add(pole, cloth);
        }

        if (hash % 4 === 2) {
          // Cool sunglasses on head
          const shades = new THREE.Mesh(shadesGeom, shadesMat);
          shades.position.set(0, 0.01, 0.185);
          rig.headGroup.add(shades);
        }

        rig.root.scale.setScalar(0.84);
        const baseY = 0.38 + tier * 0.36;
        rig.root.position.set(side * (tier * 1.05), baseY, zOff);
        rig.root.rotation.y = side * -Math.PI * 0.5;
        stand.add(rig.root);

        spectators.push({
          rig,
          phase: (hash * 0.37) % (Math.PI * 2),
          baseY,
          orderIndex: side < 0 ? seat + tier * 0.6 : 6 + (5 - seat) + tier * 0.6,
        });
      }
    }

    group.add(stand);
  };

  buildStandSide(-1);
  buildStandSide(1);

  return {
    group,
    triggerWave: () => {
      waveStartTime = lastElapsed;
    },
    setContinuousCheer: (active: boolean) => {
      continuousCheer = active;
    },
    update: (elapsed: number) => {
      lastElapsed = elapsed;
      const waveAge = waveStartTime !== null ? elapsed - waveStartTime : -1;
      const waveActive = continuousCheer || (waveAge >= 0 && waveAge < 3.4);

      for (const s of spectators) {
        if (waveActive) {
          if (s.rig.pose !== "celebrate") setPawnPose(s.rig, "celebrate");
        } else {
          if (s.rig.pose !== "idle") setPawnPose(s.rig, "idle");
        }
        s.rig.root.position.y = s.baseY;
        updatePawnAnimation(s.rig, elapsed, s.phase);
      }
    },
    dispose: () => {
      disposeObject3D(group);
      stickGeom.dispose();
      flagPoleGeom.dispose();
      flagClothGeom.dispose();
      shadesGeom.dispose();
      standMat.dispose();
      trimMat.dispose();
      shadesMat.dispose();
      stickMats.forEach((m) => m.dispose());
      jerseyMatCache.forEach((m) => m.dispose());
      jerseyMatCache.clear();
    },
  };
}
