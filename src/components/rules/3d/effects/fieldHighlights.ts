import * as THREE from "three";
import { createStrikeZone3D } from "@/components/games/shared/StrikeZoneMesh";
import { FIELD_COORDS } from "@/components/stadium/3d/StadiumField";

export type StrikeZoneMode = boolean | "prism" | "grid";

export type HighlightedSpot =
  | [number, number, number]
  | { position: [number, number, number]; color?: string };

export interface FieldHighlightsHandle {
  setStrikeZoneVisible: (mode: StrikeZoneMode) => void;
  setFanFieldHighlight: (visible: boolean) => void;
  setHighlightedBases: (bases: ("home" | "first" | "second" | "third" | "mound")[]) => void;
  setHighlightedSpot: (pos: [number, number, number] | null) => void;
  setHighlightedSpots: (spots: HighlightedSpot[]) => void;
  update: (elapsed: number) => void;
  dispose: () => void;
}

function createBaseRing(
  pos: THREE.Vector3,
  innerRadius = 0.42,
  outerRadius = 0.58,
  y = 0.04
): THREE.Mesh {
  const geom = new THREE.RingGeometry(innerRadius, outerRadius, 40);
  geom.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    color: "#FACC15",
    transparent: true,
    opacity: 0.85,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(geom, mat);
  mesh.position.set(pos.x, y, pos.z);
  return mesh;
}

export function createFieldHighlights(group: THREE.Group): FieldHighlightsHandle {
  // 1. Translucent Glowing 3D Pentagonal Strike Zone Prism above home plate (knees to chest)
  const strikeZoneGroup = new THREE.Group();
  strikeZoneGroup.position.set(FIELD_COORDS.home.x, 0.22, FIELD_COORDS.home.z);
  strikeZoneGroup.visible = false;

  const szShape = new THREE.Shape();
  szShape.moveTo(-0.28, 0.24);
  szShape.lineTo(0.28, 0.24);
  szShape.lineTo(0.28, 0.0);
  szShape.lineTo(0, -0.26);
  szShape.lineTo(-0.28, 0.0);
  szShape.closePath();

  const szHeight = 0.35;
  const szGeom = new THREE.ExtrudeGeometry(szShape, { depth: szHeight, bevelEnabled: false });
  szGeom.rotateX(-Math.PI / 2);

  const szFillMat = new THREE.MeshBasicMaterial({
    color: "#38BDF8",
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  strikeZoneGroup.add(new THREE.Mesh(szGeom, szFillMat));

  const szEdges = new THREE.EdgesGeometry(szGeom, 12);
  const szLineMat = new THREE.LineBasicMaterial({
    color: "#7DD3FC",
    transparent: true,
    opacity: 0.92,
  });
  strikeZoneGroup.add(new THREE.LineSegments(szEdges, szLineMat));

  // Subtle vertical corner guides linking the 3D pentagonal prism to the 5 corners of home plate
  const plateCorners: Array<[number, number]> = [
    [-0.28, -0.24],
    [0.28, -0.24],
    [0.28, 0.0],
    [0, 0.26],
    [-0.28, 0.0],
  ];
  const guidePts: THREE.Vector3[] = [];
  plateCorners.forEach(([cx, cz]) => {
    guidePts.push(new THREE.Vector3(cx, -0.185, cz), new THREE.Vector3(cx, 0, cz));
  });
  const guideGeom = new THREE.BufferGeometry().setFromPoints(guidePts);
  const guideMat = new THREE.LineDashedMaterial({
    color: "#7DD3FC",
    dashSize: 0.05,
    gapSize: 0.04,
    transparent: true,
    opacity: 0.65,
  });
  const guideLines = new THREE.LineSegments(guideGeom, guideMat);
  guideLines.computeLineDistances();
  strikeZoneGroup.add(guideLines);

  group.add(strikeZoneGroup);

  // 1b. Game-style 3x3 Rectangular Grid Strike Zone (used for pitching/strikeout slides)
  const gridStrikeZone = createStrikeZone3D({ showGrid: true });
  gridStrikeZone.setOpacity(1);
  gridStrikeZone.group.visible = false;
  group.add(gridStrikeZone.group);

  // 2. Highlighted Base & Mound Rings
  const baseRings: Record<"home" | "first" | "second" | "third" | "mound", THREE.Mesh> = {
    home: createBaseRing(FIELD_COORDS.home),
    first: createBaseRing(FIELD_COORDS.first),
    second: createBaseRing(FIELD_COORDS.second),
    third: createBaseRing(FIELD_COORDS.third),
    mound: createBaseRing(FIELD_COORDS.mound, 1.24, 1.46, 0.04),
  };
  Object.values(baseRings).forEach((ring) => {
    ring.visible = false;
    group.add(ring);
  });
  const spotlightRing = createBaseRing(new THREE.Vector3(0, 0, 0), 0.44, 0.64, 0.04);
  spotlightRing.visible = false;
  group.add(spotlightRing);
  const spotlightPool = Array.from({ length: 16 }, () => {
    const r = createBaseRing(new THREE.Vector3(0, 0, 0), 0.44, 0.64, 0.04);
    r.visible = false;
    group.add(r);
    return r;
  });

  // 2b. 90° Fair-Territory Fan Sector Highlight (for 2-1 "fan-field")
  // Split into distinct Infield (amber) and Outfield (sky-blue) zones along the exact infield dirt arc
  const fanFieldGroup = new THREE.Group();
  fanFieldGroup.position.set(0, 0.032, 0);
  fanFieldGroup.visible = false;

  const fanRadius = 18.65;
  const fanAngStart = Math.PI * 0.25;
  const fanAngEnd = Math.PI * 0.75;

  // Exact intersection of infield dirt arc (center (0, 4.5), r = 6.2) with 45° foul lines y = ±x
  const infieldArcCenterY = 4.5;
  const infieldArcR = 6.2;
  const arcX = (9 + Math.sqrt(81 + 8 * (infieldArcR * infieldArcR - infieldArcCenterY * infieldArcCenterY))) / 4;
  const arcAng1B = Math.atan2(arcX - infieldArcCenterY, arcX);
  const arcAng3B = Math.PI - arcAng1B;

  const infieldShape = new THREE.Shape();
  infieldShape.moveTo(0, 0);
  infieldShape.lineTo(arcX, arcX);
  infieldShape.absarc(0, infieldArcCenterY, infieldArcR, arcAng1B, arcAng3B, false);
  infieldShape.lineTo(0, 0);
  infieldShape.closePath();

  const infieldGeom = new THREE.ShapeGeometry(infieldShape, 40);
  infieldGeom.rotateX(-Math.PI / 2);
  const infieldFillMat = new THREE.MeshBasicMaterial({
    color: "#F59E0B",
    transparent: true,
    opacity: 0.32,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  fanFieldGroup.add(new THREE.Mesh(infieldGeom, infieldFillMat));

  const outfieldShape = new THREE.Shape();
  outfieldShape.moveTo(arcX, arcX);
  outfieldShape.lineTo(fanRadius * Math.cos(fanAngStart), fanRadius * Math.sin(fanAngStart));
  outfieldShape.absarc(0, 0, fanRadius, fanAngStart, fanAngEnd, false);
  outfieldShape.lineTo(-arcX, arcX);
  outfieldShape.absarc(0, infieldArcCenterY, infieldArcR, arcAng3B, arcAng1B, true);
  outfieldShape.closePath();

  const outfieldGeom = new THREE.ShapeGeometry(outfieldShape, 48);
  outfieldGeom.rotateX(-Math.PI / 2);
  const outfieldFillMat = new THREE.MeshBasicMaterial({
    color: "#38BDF8",
    transparent: true,
    opacity: 0.24,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  fanFieldGroup.add(new THREE.Mesh(outfieldGeom, outfieldFillMat));

  // Crisp dividing arc along the infield/outfield boundary
  const dividerArcGeom = new THREE.RingGeometry(
    infieldArcR - 0.08,
    infieldArcR + 0.08,
    40,
    1,
    arcAng1B,
    arcAng3B - arcAng1B
  );
  dividerArcGeom.rotateX(-Math.PI / 2);
  const dividerArcMat = new THREE.MeshBasicMaterial({
    color: "#FFFFFF",
    transparent: true,
    opacity: 0.9,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const dividerArcMesh = new THREE.Mesh(dividerArcGeom, dividerArcMat);
  dividerArcMesh.position.set(0, 0.007, -infieldArcCenterY);
  fanFieldGroup.add(dividerArcMesh);

  const fanEdgeMat = new THREE.MeshBasicMaterial({
    color: "#FEF08A",
    transparent: true,
    opacity: 0.88,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  // Glowing boundary rays along 1B (+45°) and 3B (-45°) foul lines
  const rayGeom = new THREE.PlaneGeometry(0.18, fanRadius);
  rayGeom.rotateX(-Math.PI / 2);
  const rayHalf = fanRadius * 0.5;
  const ray1B = new THREE.Mesh(rayGeom, fanEdgeMat);
  ray1B.position.set(Math.sin(Math.PI * 0.25) * rayHalf, 0.006, -Math.cos(Math.PI * 0.25) * rayHalf);
  ray1B.rotation.y = -Math.PI * 0.25;
  const ray3B = new THREE.Mesh(rayGeom, fanEdgeMat);
  ray3B.position.set(-Math.sin(Math.PI * 0.25) * rayHalf, 0.006, -Math.cos(Math.PI * 0.25) * rayHalf);
  ray3B.rotation.y = Math.PI * 0.25;
  fanFieldGroup.add(ray1B, ray3B);

  // Crisp 90° right-angle symbol at home plate vertex
  const rightAngleGroup = new THREE.Group();
  rightAngleGroup.rotation.y = Math.PI * 0.25;
  const raDist = 1.65;
  const raThickness = 0.13;
  const raGeom1 = new THREE.PlaneGeometry(raThickness, raDist + raThickness);
  raGeom1.rotateX(-Math.PI / 2);
  const raSeg1 = new THREE.Mesh(raGeom1, fanEdgeMat);
  raSeg1.position.set(raDist, 0.008, -raDist * 0.5);

  const raGeom2 = new THREE.PlaneGeometry(raDist + raThickness, raThickness);
  raGeom2.rotateX(-Math.PI / 2);
  const raSeg2 = new THREE.Mesh(raGeom2, fanEdgeMat);
  raSeg2.position.set(raDist * 0.5, 0.008, -raDist);

  rightAngleGroup.add(raSeg1, raSeg2);
  fanFieldGroup.add(rightAngleGroup);

  group.add(fanFieldGroup);

  const update = (elapsed: number) => {
    if (strikeZoneGroup.visible) {
      szFillMat.opacity = 0.18 + Math.sin(elapsed * 3.2) * 0.06;
    }

    if (fanFieldGroup.visible) {
      infieldFillMat.opacity = 0.29 + Math.sin(elapsed * 2.8) * 0.05;
      outfieldFillMat.opacity = 0.21 + Math.sin(elapsed * 2.8) * 0.05;
      fanEdgeMat.opacity = 0.78 + Math.sin(elapsed * 2.8) * 0.15;
    }

    Object.values(baseRings).forEach((ring) => {
      if (ring.visible) {
        const s = 1 + Math.sin(elapsed * 4.0) * 0.1;
        ring.scale.set(s, s, 1);
      }
    });
    if (spotlightRing.visible) {
      const s = 1 + Math.sin(elapsed * 4.0) * 0.1;
      spotlightRing.scale.set(s, s, 1);
    }
    spotlightPool.forEach((ring) => {
      if (ring.visible) {
        const s = 1 + Math.sin(elapsed * 4.0) * 0.1;
        ring.scale.set(s, s, 1);
      }
    });
  };

  const dispose = () => {
    szGeom.dispose();
    szFillMat.dispose();
    szEdges.dispose();
    szLineMat.dispose();
    guideGeom.dispose();
    guideMat.dispose();
    gridStrikeZone.group.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.Line) {
        obj.geometry.dispose();
        const mat = obj.material;
        if (Array.isArray(mat)) {
          mat.forEach((m) => m.dispose());
        } else {
          mat.dispose();
        }
      }
    });
    Object.values(baseRings).forEach((r) => {
      r.geometry.dispose();
      (r.material as THREE.Material).dispose();
    });
    spotlightRing.geometry.dispose();
    (spotlightRing.material as THREE.Material).dispose();
    spotlightPool.forEach((ring) => {
      ring.geometry.dispose();
      (ring.material as THREE.Material).dispose();
    });
    infieldGeom.dispose();
    infieldFillMat.dispose();
    outfieldGeom.dispose();
    outfieldFillMat.dispose();
    dividerArcGeom.dispose();
    dividerArcMat.dispose();
    fanEdgeMat.dispose();
    rayGeom.dispose();
    raGeom1.dispose();
    raGeom2.dispose();
  };

  return {
    setStrikeZoneVisible: (mode: StrikeZoneMode) => {
      strikeZoneGroup.visible = mode === true || mode === "prism";
      gridStrikeZone.group.visible = mode === "grid";
    },
    setFanFieldHighlight: (visible: boolean) => {
      fanFieldGroup.visible = visible;
    },
    setHighlightedBases: (bases) => {
      (Object.keys(baseRings) as Array<keyof typeof baseRings>).forEach((k) => {
        baseRings[k].visible = bases.includes(k);
      });
    },
    setHighlightedSpot: (pos) => {
      if (pos) {
        spotlightRing.position.set(pos[0], pos[1] + 0.04, pos[2]);
        spotlightRing.visible = true;
      } else {
        spotlightRing.visible = false;
      }
    },
    setHighlightedSpots: (spots) => {
      spotlightPool.forEach((ring, i) => {
        const spot = spots[i];
        if (spot) {
          const pos = Array.isArray(spot) ? spot : spot.position;
          const color = Array.isArray(spot) ? "#FACC15" : (spot.color ?? "#FACC15");
          ring.position.set(pos[0], pos[1] + 0.04, pos[2]);
          (ring.material as THREE.MeshBasicMaterial).color.set(color);
          ring.visible = true;
        } else {
          ring.visible = false;
        }
      });
    },
    update,
    dispose,
  };
}
