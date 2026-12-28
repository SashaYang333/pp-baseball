import * as THREE from "three";
import { addCastShadowMesh, createMatteMaterial, PAWN_PALETTES } from "@/lib/three/materials";
import { createBaseball3D, createBat3D } from "../props/baseball";
import { createCatcherMitt3D, createFielderGlove3D } from "../props/gloves";
import { createDefenseCap3D, createOffenseHelmet3D } from "../props/headgear";
import { createCatcherMask3D, createUmpireMask3D } from "../props/masks";
import {
  HEAD_RADIUS,
  HEAD_REST_Y,
  TORSO_HEIGHT,
  type PawnOptions,
  type PawnRig,
} from "../types";
import { setPawnPose } from "./pawnAnimation";

function createPawnTorsoGeometry(): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [];
  const steps = 32;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const angle = t * Math.PI;
    const baseCurve = Math.pow(Math.sin(angle), 0.56);
    const shoulderTaper = 1 - 0.11 * t;
    const radius = Math.max(0.0008, baseCurve * shoulderTaper * 0.292);
    const y = (1 - Math.cos(angle)) * 0.5 * TORSO_HEIGHT;
    pts.push(new THREE.Vector2(radius, y));
  }
  const geom = new THREE.LatheGeometry(pts, 40);
  geom.scale(1.02, 1.0, 0.94);
  geom.computeVertexNormals();
  return geom;
}

export function createBaseballPawn(opts: PawnOptions): PawnRig {
  const { role, skinColor = "#EDA879", pose = "idle" } = opts;

  const defaultTeam =
    opts.team ??
    (role === "batter" || role === "runner"
      ? "offense"
      : role === "umpire"
        ? "umpire"
        : role === "spectator"
          ? "spectator-red"
          : "defense");

  const palette = PAWN_PALETTES[defaultTeam];
  const hasCap = opts.hasCap ?? role !== "spectator";

  const root = new THREE.Group();

  const shadowGeom = new THREE.CircleGeometry(0.33, 32);
  shadowGeom.rotateX(-Math.PI / 2);
  shadowGeom.scale(1.04, 1, 0.92);
  const shadowMat = new THREE.MeshBasicMaterial({
    color: "#1D3557",
    transparent: true,
    opacity: 0.14,
    depthWrite: false,
  });
  const shadowMesh = new THREE.Mesh(shadowGeom, shadowMat);
  shadowMesh.position.y = 0.004;
  root.add(shadowMesh);

  const bodyPivot = new THREE.Group();
  bodyPivot.position.y = 0.03;
  root.add(bodyPivot);

  // 1. Cozy plump matte torso
  const torsoGroup = new THREE.Group();
  bodyPivot.add(torsoGroup);

  const torsoGeom = createPawnTorsoGeometry();
  const torsoMat = createMatteMaterial(palette.torso, 0.76);
  addCastShadowMesh(torsoGroup, torsoGeom, torsoMat);

  if (role === "catcher") {
    const chestGeom = new THREE.CapsuleGeometry(0.16, 0.15, 12, 20);
    chestGeom.scale(1.12, 1.0, 0.38);
    const chestMat = createMatteMaterial("#334155", 0.8);
    const chest = addCastShadowMesh(torsoGroup, chestGeom, chestMat);
    chest.position.set(0, 0.29, 0.25);
  }

  // 2. Floating faceless spherical head (subtle 0.032 air gap above torso)
  const headGroup = new THREE.Group();
  headGroup.position.set(0, HEAD_REST_Y, 0);
  bodyPivot.add(headGroup);

  const headGeom = new THREE.SphereGeometry(HEAD_RADIUS, 40, 32);
  const skinMat = createMatteMaterial(skinColor, 0.68);
  addCastShadowMesh(headGroup, headGeom, skinMat);

  // 3. Smooth Offense Helmet vs Defense/Umpire Cap + Catcher / Plate Umpire Face Masks
  let capGroup: THREE.Group | null = null;
  if (hasCap) {
    if (role === "batter" || role === "runner") {
      capGroup = createOffenseHelmet3D({
        color: palette.cap,
      });
    } else {
      capGroup = createDefenseCap3D({
        color: palette.cap,
        backward: role === "catcher",
        shortVisor: role === "umpire",
      });
    }
    headGroup.add(capGroup);
  }

  if (role === "catcher") {
    headGroup.add(createCatcherMask3D(1.0));
  } else if (role === "umpire") {
    headGroup.add(createUmpireMask3D(1.0));
  }

  // 4. Pure floating sphere hands + 3D Fielder Glove / Catcher Mitt
  const leftHandAnchor = new THREE.Group();
  const rightHandAnchor = new THREE.Group();
  bodyPivot.add(leftHandAnchor);
  bodyPivot.add(rightHandAnchor);

  const handSphereGeom = new THREE.SphereGeometry(0.082, 24, 20);

  const shouldHaveGlove =
    opts.hasGlove ?? (role === "catcher" || role === "pitcher" || role === "fielder");
  if (shouldHaveGlove && role === "catcher") {
    leftHandAnchor.add(createCatcherMitt3D(0.86));
  } else if (shouldHaveGlove && (role === "pitcher" || role === "fielder")) {
    leftHandAnchor.add(createFielderGlove3D(0.72));
  } else {
    addCastShadowMesh(leftHandAnchor, handSphereGeom, skinMat);
  }

  addCastShadowMesh(rightHandAnchor, handSphereGeom, skinMat);

  let ballMesh: THREE.Group | null = null;
  const shouldHaveBall = opts.hasBall ?? role === "pitcher";
  if (shouldHaveBall) {
    ballMesh = createBaseball3D(0.9);
    if (role === "pitcher") {
      ballMesh.position.set(0, 0.015, 0.09);
      rightHandAnchor.add(ballMesh);
    } else if (role === "catcher") {
      ballMesh.position.set(0.006, -0.004, 0.064);
      leftHandAnchor.add(ballMesh);
    } else {
      ballMesh.position.set(0.014, 0.012, 0.064);
      leftHandAnchor.add(ballMesh);
    }
  }

  let batGroup: THREE.Group | null = null;
  if (role === "batter") {
    batGroup = createBat3D();
    rightHandAnchor.add(batGroup);
  }

  const rig: PawnRig = {
    root,
    bodyPivot,
    torsoGroup,
    headGroup,
    capGroup,
    leftHandAnchor,
    rightHandAnchor,
    batGroup,
    ballMesh,
    shadowMesh,
    role,
    pose,
  };

  setPawnPose(rig, pose);
  return rig;
}
