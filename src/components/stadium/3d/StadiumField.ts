import * as THREE from "three";
import { STADIUM_BASE_COORDS, STADIUM_DEFENSE_COORDS } from "@/lib/stadium/coords";
import { disposeObject3D } from "@/lib/three/dispose";
import { createMatteMaterial } from "@/lib/three/materials";

export const STADIUM_HMR_KEY = {};

const toVec3 = (tuple: readonly [number, number, number]) =>
  new THREE.Vector3(tuple[0], tuple[1], tuple[2]);

export const FIELD_COORDS = {
  home: toVec3(STADIUM_BASE_COORDS.home),
  first: toVec3(STADIUM_BASE_COORDS.first),
  second: toVec3(STADIUM_BASE_COORDS.second),
  third: toVec3(STADIUM_BASE_COORDS.third),
  mound: toVec3(STADIUM_BASE_COORDS.mound),
  catcher: toVec3(STADIUM_BASE_COORDS.catcher),
  umpire: toVec3(STADIUM_BASE_COORDS.umpire),
  batterRightBox: toVec3(STADIUM_BASE_COORDS.batterRightBox),
  positions: {
    P: toVec3(STADIUM_DEFENSE_COORDS.P),
    C: toVec3(STADIUM_DEFENSE_COORDS.C),
    "1B": toVec3(STADIUM_DEFENSE_COORDS["1B"]),
    "2B": toVec3(STADIUM_DEFENSE_COORDS["2B"]),
    SS: toVec3(STADIUM_DEFENSE_COORDS.SS),
    "3B": toVec3(STADIUM_DEFENSE_COORDS["3B"]),
    LF: toVec3(STADIUM_DEFENSE_COORDS.LF),
    CF: toVec3(STADIUM_DEFENSE_COORDS.CF),
    RF: toVec3(STADIUM_DEFENSE_COORDS.RF),
  },
} as const;

export interface StadiumFieldHandles {
  group: THREE.Group;
  baseMeshes: Record<"home" | "first" | "second" | "third", THREE.Mesh>;
  dispose: () => void;
}

function createMowedTurfTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 16;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#2E9E5B";
  ctx.fillRect(0, 0, 256, 16);
  ctx.fillStyle = "#36AF67";
  ctx.fillRect(256, 0, 256, 16);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

/**
 * Builds an authentic 3D miniature ballpark matching classic stadium layout:
 * - Full outfield + foul-territory grass bordered by a warm brown warning track & navy plinth
 * - Crisp UV-clipped vertical mowed grass stripes (zero overhanging edges)
 * - Clay dirt infield diamond, home-plate circle, basepaths & pitcher's mound
 * - Pentagon home plate, batter's boxes, closed-back catcher's box, dugout boxes, and yellow foul poles
 */
export function createStadiumField3D(): StadiumFieldHandles {
  const group = new THREE.Group();

  const outfieldRadius = 18.8;
  const warningInnerR = 17.5;

  // Classic ballpark outer silhouette (in XY, rotated -PI/2 around X so +Y becomes -Z outfield)
  const buildStadiumShape = (pad: number) => {
    const s = new THREE.Shape();
    const rOut = outfieldRadius + pad;
    const cornerAngL = Math.PI * 0.82; // ~147.6 deg (outside 3B foul line)
    const cornerAngR = Math.PI * 0.18; // ~32.4 deg (outside 1B foul line)
    const backR = 3.6 + pad;

    // Start behind home plate (curved backstop)
    s.moveTo(-backR * 0.78, -backR * 0.62);
    s.absarc(0, 0, backR, Math.PI * 1.21, Math.PI * 1.79, false);
    // Taper outward along 1B foul-territory wing
    s.lineTo(7.4 + pad * 0.8, 3.2);
    s.lineTo(rOut * Math.cos(cornerAngR), rOut * Math.sin(cornerAngR));
    // Outfield arc
    s.absarc(0, 0, rOut, cornerAngR, cornerAngL, false);
    // Taper back along 3B foul-territory wing
    s.lineTo(-7.4 - pad * 0.8, 3.2);
    s.closePath();
    return s;
  };

  // 1. Navy Stadium Plinth + Warm Brown Dirt Warning Track Perimeter + Green Turf
  const plinthGeom = new THREE.ExtrudeGeometry(buildStadiumShape(0.65), {
    depth: 0.65,
    bevelEnabled: false,
    curveSegments: 56,
  });
  plinthGeom.rotateX(-Math.PI / 2);
  const plinth = new THREE.Mesh(plinthGeom, createMatteMaterial("#1D3557", 0.84));
  plinth.position.y = -0.66;
  plinth.receiveShadow = true;
  group.add(plinth);

  const trackGeom = new THREE.ExtrudeGeometry(buildStadiumShape(0.28), {
    depth: 0.24,
    bevelEnabled: false,
    curveSegments: 56,
  });
  trackGeom.rotateX(-Math.PI / 2);
  const trackMesh = new THREE.Mesh(trackGeom, createMatteMaterial("#A4683B", 0.88));
  trackMesh.position.y = -0.24;
  trackMesh.receiveShadow = true;
  group.add(trackMesh);

  // Inner Green Grass Field (leaving brown warning track border all around)
  const grassShape = new THREE.Shape();
  const cAngL = Math.PI * 0.815;
  const cAngR = Math.PI * 0.185;
  grassShape.moveTo(-2.35, -1.85);
  grassShape.absarc(0, 0, 3.0, Math.PI * 1.21, Math.PI * 1.79, false);
  grassShape.lineTo(6.7, 3.35);
  grassShape.lineTo(warningInnerR * Math.cos(cAngR), warningInnerR * Math.sin(cAngR));
  grassShape.absarc(0, 0, warningInnerR, cAngR, cAngL, false);
  grassShape.lineTo(-6.7, 3.35);
  grassShape.closePath();

  const grassGeom = new THREE.ShapeGeometry(grassShape, 64);
  grassGeom.rotateX(-Math.PI / 2);

  // Map clean world-space X UVs so mowed stripes are 100% clipped inside grassShape
  const gPos = grassGeom.attributes.position;
  const gUv = new Float32Array(gPos.count * 2);
  const stripePeriod = 3.0; // 1.5m dark + 1.5m light
  for (let i = 0; i < gPos.count; i++) {
    gUv[i * 2] = gPos.getX(i) / stripePeriod + 0.25;
    gUv[i * 2 + 1] = 0.5;
  }
  grassGeom.setAttribute("uv", new THREE.BufferAttribute(gUv, 2));

  const mowedMat = new THREE.MeshStandardMaterial({
    map: createMowedTurfTexture(),
    roughness: 0.86,
    metalness: 0.02,
  });
  const grassMat = createMatteMaterial("#2E9E5B", 0.86);
  const grassMesh = new THREE.Mesh(grassGeom, mowedMat);
  grassMesh.position.y = 0.004;
  grassMesh.receiveShadow = true;
  group.add(grassMesh);

  // 2. Warm Clay Dirt Infield Diamond & Home Plate Circle
  const clayMat = createMatteMaterial("#D99B66", 0.88);
  const dirtShape = new THREE.Shape();
  dirtShape.moveTo(0, -1.6);
  dirtShape.lineTo(6.1, 4.5);
  dirtShape.absarc(0, 4.5, 6.2, 0.05, Math.PI - 0.05, false);
  dirtShape.lineTo(-6.1, 4.5);
  dirtShape.closePath();

  const dirtGeom = new THREE.ShapeGeometry(dirtShape, 36);
  dirtGeom.rotateX(-Math.PI / 2);
  const dirtMesh = new THREE.Mesh(dirtGeom, clayMat);
  dirtMesh.position.y = 0.009;
  dirtMesh.receiveShadow = true;
  group.add(dirtMesh);

  // Home Plate Dirt Circle
  const homeDirtGeom = new THREE.CircleGeometry(2.35, 36);
  homeDirtGeom.rotateX(-Math.PI / 2);
  const homeDirt = new THREE.Mesh(homeDirtGeom, clayMat);
  homeDirt.position.set(0, 0.011, 0.35);
  homeDirt.receiveShadow = true;
  group.add(homeDirt);

  // Inner grass diamond cutout
  const innerGrassShape = new THREE.Shape();
  innerGrassShape.moveTo(0, 1.05);
  innerGrassShape.lineTo(3.55, 4.5);
  innerGrassShape.lineTo(0, 7.95);
  innerGrassShape.lineTo(-3.55, 4.5);
  innerGrassShape.closePath();
  const innerGrassGeom = new THREE.ShapeGeometry(innerGrassShape);
  innerGrassGeom.rotateX(-Math.PI / 2);
  const innerGrass = new THREE.Mesh(innerGrassGeom, grassMat);
  innerGrass.position.y = 0.013;
  innerGrass.receiveShadow = true;
  group.add(innerGrass);

  // Pitcher's mound + circle
  const moundGeom = new THREE.CylinderGeometry(0.68, 1.28, 0.16, 32);
  const mound = new THREE.Mesh(moundGeom, clayMat);
  mound.position.set(0, 0.08, -4.5);
  mound.receiveShadow = true;
  group.add(mound);

  const whiteMat = createMatteMaterial("#F8FAFC", 0.65);
  const rubber = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.03, 0.14), whiteMat);
  rubber.position.set(0, 0.165, -4.5);
  group.add(rubber);

  // 3. Crisp Foul Lines from front edge of batter's boxes out to the yellow foul poles
  const foulStart = 0.86;
  const foulEnd = warningInnerR + 0.15;
  const lineLen = foulEnd - foulStart;
  const lineMid = (foulStart + foulEnd) * 0.5;
  const lineGeom = new THREE.BoxGeometry(0.08, 0.014, lineLen);

  const line1B = new THREE.Mesh(lineGeom, whiteMat);
  line1B.position.set(Math.sin(Math.PI * 0.25) * lineMid, 0.016, -Math.cos(Math.PI * 0.25) * lineMid);
  line1B.rotation.y = -Math.PI * 0.25;
  group.add(line1B);

  const line3B = new THREE.Mesh(lineGeom, whiteMat);
  line3B.position.set(-Math.sin(Math.PI * 0.25) * lineMid, 0.016, -Math.cos(Math.PI * 0.25) * lineMid);
  line3B.rotation.y = Math.PI * 0.25;
  group.add(line3B);

  // 3b. Left/Right Batter's Boxes + Catcher's Box + Open 3-Sided Coach's Boxes (垒指线)
  const addChalkBox = (
    cx: number,
    cz: number,
    boxW: number,
    boxD: number,
    rotY = 0,
    lineW = 0.055,
    openSide?: "left" | "right"
  ) => {
    const boxGroup = new THREE.Group();
    boxGroup.position.set(cx, 0.017, cz);
    boxGroup.rotation.y = rotY;

    const hLine = new THREE.BoxGeometry(boxW + lineW, 0.014, lineW);
    const vLine = new THREE.BoxGeometry(lineW, 0.014, boxD + lineW);

    const top = new THREE.Mesh(hLine, whiteMat);
    top.position.set(0, 0, -boxD * 0.5);
    const bot = new THREE.Mesh(hLine, whiteMat);
    bot.position.set(0, 0, boxD * 0.5);
    boxGroup.add(top, bot);

    if (openSide !== "left") {
      const left = new THREE.Mesh(vLine, whiteMat);
      left.position.set(-boxW * 0.5, 0, 0);
      boxGroup.add(left);
    }
    if (openSide !== "right") {
      const right = new THREE.Mesh(vLine, whiteMat);
      right.position.set(boxW * 0.5, 0, 0);
      boxGroup.add(right);
    }
    group.add(boxGroup);
  };

  addChalkBox(-0.74, 0.02, 0.64, 1.24);
  addChalkBox(0.74, 0.02, 0.64, 1.24);

  const catcherLineGeom = new THREE.BoxGeometry(0.055, 0.014, 1.54);
  for (const cx of [-0.56, 0.56]) {
    const cLine = new THREE.Mesh(catcherLineGeom, whiteMat);
    cLine.position.set(cx, 0.017, 1.41);
    group.add(cLine);
  }
  // Closing white back line behind catcher
  const catcherBackLine = new THREE.Mesh(
    new THREE.BoxGeometry(1.12 + 0.055, 0.014, 0.055),
    whiteMat
  );
  catcherBackLine.position.set(0, 0.017, 2.18);
  group.add(catcherBackLine);

  // 1B & 3B Coach's boxes (垒指线): 3-sided chalk brackets open toward the outer stands
  addChalkBox(-4.95, -2.2, 0.58, 2.35, Math.PI * 0.25, 0.05, "left");
  addChalkBox(4.95, -2.2, 0.58, 2.35, -Math.PI * 0.25, 0.05, "right");

  // 4. Bases: Pentagon Home Plate + Square 1B, 2B, 3B
  const homeShape = new THREE.Shape();
  homeShape.moveTo(-0.28, 0.24);
  homeShape.lineTo(0.28, 0.24);
  homeShape.lineTo(0.28, 0.0);
  homeShape.lineTo(0, -0.26);
  homeShape.lineTo(-0.28, 0.0);
  homeShape.closePath();

  const homeGeom = new THREE.ExtrudeGeometry(homeShape, { depth: 0.06, bevelEnabled: false });
  homeGeom.rotateX(-Math.PI / 2);
  const homeBase = new THREE.Mesh(homeGeom, whiteMat.clone());
  homeBase.position.set(FIELD_COORDS.home.x, 0.015, FIELD_COORDS.home.z);
  homeBase.castShadow = true;
  homeBase.receiveShadow = true;
  group.add(homeBase);

  const baseGeom = new THREE.BoxGeometry(0.46, 0.08, 0.46);
  const makeBase = (pos: THREE.Vector3) => {
    const b = new THREE.Mesh(baseGeom, whiteMat.clone());
    b.position.set(pos.x, 0.04, pos.z);
    b.rotation.y = Math.PI * 0.25;
    b.castShadow = true;
    b.receiveShadow = true;
    group.add(b);
    return b;
  };

  const firstBase = makeBase(FIELD_COORDS.first);
  const secondBase = makeBase(FIELD_COORDS.second);
  const thirdBase = makeBase(FIELD_COORDS.third);

  // 5. Curved Outfield Fence Wall (spanning full outfield arc including foul corners)
  const wallR = outfieldRadius - 0.15;
  const wallArc = new THREE.CylinderGeometry(
    wallR,
    wallR,
    0.85,
    64,
    1,
    true,
    Math.PI * 0.685,
    Math.PI * 0.63
  );
  const wallMat = new THREE.MeshStandardMaterial({
    color: "#1D3557",
    roughness: 0.78,
    metalness: 0.04,
    side: THREE.DoubleSide,
  });
  const wall = new THREE.Mesh(wallArc, wallMat);
  wall.position.y = 0.42;
  wall.castShadow = true;
  wall.receiveShadow = true;
  group.add(wall);

  const wallCapArc = new THREE.CylinderGeometry(
    wallR + 0.04,
    wallR + 0.04,
    0.1,
    64,
    1,
    true,
    Math.PI * 0.685,
    Math.PI * 0.63
  );
  const wallCap = new THREE.Mesh(
    wallCapArc,
    new THREE.MeshStandardMaterial({
      color: "#FBBF24",
      roughness: 0.55,
      metalness: 0.04,
      side: THREE.DoubleSide,
    })
  );
  wallCap.position.y = 0.87;
  group.add(wallCap);

  // 6. Left & Right Foul Poles (本垒打黄色标杆柱) placed right at the 3B & 1B foul line wall intersections
  const poleMat = createMatteMaterial("#FACC15", 0.42);
  const finMat = new THREE.MeshStandardMaterial({
    color: "#FDE047",
    roughness: 0.5,
    metalness: 0.06,
    side: THREE.DoubleSide,
  });
  const poleRadius = wallR * Math.SQRT1_2;
  for (const side of [-1, 1] as const) {
    const poleGroup = new THREE.Group();
    poleGroup.position.set(side * poleRadius, 0, -poleRadius);

    const poleMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 5.2, 16), poleMat);
    poleMesh.position.y = 2.6;
    poleMesh.castShadow = true;
    poleGroup.add(poleMesh);

    const finMesh = new THREE.Mesh(new THREE.BoxGeometry(0.55, 3.4, 0.05), finMat);
    finMesh.position.set(-side * 0.3, 3.45, 0);
    finMesh.rotation.y = side * -Math.PI * 0.25;
    finMesh.castShadow = true;
    poleGroup.add(finMesh);

    group.add(poleGroup);
  }

  return {
    group,
    baseMeshes: {
      home: homeBase,
      first: firstBase,
      second: secondBase,
      third: thirdBase,
    },
    dispose: () => disposeObject3D(group),
  };
}
