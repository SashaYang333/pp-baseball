"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { Sparkles } from "lucide-react";
import {
  createSafeWebGLRenderer,
  disposeObject3D,
  disposeRenderer,
} from "@/lib/three/dispose";
import {
  PAWN_MODEL_HMR_KEY,
  createBaseball3D,
  createBaseballPawn,
  createCatcherMask3D,
  createCatcherMitt3D,
  createDefenseCap3D,
  createFielderGlove3D,
  createMatteMaterial,
  createOffenseHelmet3D,
  setPawnPose,
  updatePawnAnimation,
  type PawnPose,
  type PawnRig,
} from "../index";
import { SHOWCASE_SLOTS } from "./showcaseSlots";

interface ShowcaseCanvasProps {
  pose: PawnPose;
  focusedId: string;
  resetSignal: number;
  onSelectFocus: (id: string) => void;
}

export function ShowcaseCanvas({
  pose,
  focusedId,
  resetSignal,
  onSelectFocus,
}: ShowcaseCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [webglError, setWebglError] = useState<string | null>(null);
  const labelElsRef = useRef<Record<string, HTMLButtonElement | null>>({});

  const cameraTargetRef = useRef<{ pos: THREE.Vector3; lookAt: THREE.Vector3 }>({
    pos: new THREE.Vector3(0, 3.25, 7.9),
    lookAt: new THREE.Vector3(0, 0.45, 0.1),
  });
  const resetTriggerRef = useRef(0);
  const poseRef = useRef<PawnPose>(pose);
  const modelsGroupRef = useRef<THREE.Group | null>(null);
  const lastHmrRef = useRef<object | null>(null);
  const rigsRef = useRef<Array<{ rig: PawnRig; defaultActionPose: PawnPose }>>([]);
  const floatingPropsRef = useRef<
    Array<{ group: THREE.Group; baseRotY: number; baseY: number; phase: number }>
  >([]);

  const rebuildModels = useCallback((hmrToken: object) => {
    void hmrToken;
    const modelsGroup = modelsGroupRef.current;
    if (!modelsGroup) return;

    disposeObject3D(modelsGroup, { removeChildren: true });

    const rigs: Array<{ rig: PawnRig; defaultActionPose: PawnPose }> = [];
    const floatingProps: Array<{
      group: THREE.Group;
      baseRotY: number;
      baseY: number;
      phase: number;
    }> = [];
    const currentPose = poseRef.current;

    const addStandPedestal = (x: number, z: number) => {
      const standGeom = new THREE.CylinderGeometry(0.055, 0.135, 0.2, 24);
      const stand = new THREE.Mesh(standGeom, createMatteMaterial("#CBD5E1", 0.78));
      stand.position.set(x, 0.12, z);
      stand.castShadow = true;
      stand.receiveShadow = true;
      modelsGroup.add(stand);
    };

    SHOWCASE_SLOTS.forEach((slot, idx) => {
      const isProp = slot.kind !== "pawn" && slot.kind !== "spectator-pair";
      const padColor =
        slot.badge === "进攻方"
          ? "#E09F67"
          : slot.badge === "裁判"
            ? "#94A3B8"
            : slot.badge === "看台席"
              ? "#CBD5E1"
              : isProp
                ? "#F8FAFC"
                : "#38B26B";

      const padRadius = slot.kind === "spectator-pair" ? 0.58 : 0.48;
      const padGeom = new THREE.CylinderGeometry(padRadius, padRadius + 0.03, 0.03, 32);
      const pad = new THREE.Mesh(padGeom, createMatteMaterial(padColor, 0.86));
      pad.position.set(slot.x, 0.005, slot.z);
      pad.receiveShadow = true;
      modelsGroup.add(pad);

      const ringGeom = new THREE.RingGeometry(padRadius - 0.01, padRadius + 0.02, 36);
      ringGeom.rotateX(-Math.PI / 2);
      const ring = new THREE.Mesh(
        ringGeom,
        new THREE.MeshBasicMaterial({ color: "#FFFFFF", transparent: true, opacity: 0.65 })
      );
      ring.position.set(slot.x, 0.022, slot.z);
      modelsGroup.add(ring);

      if (slot.kind === "pawn" && slot.role) {
        const defaultActionPose: PawnPose = slot.role === "runner" ? "run" : "action";
        const rig = createBaseballPawn({
          role: slot.role,
          team: slot.team,
          skinColor: slot.skinColor,
          hasCap: slot.hasCap,
          hasBall: slot.hasBall,
          pose: currentPose === "action" ? defaultActionPose : currentPose,
        });
        rig.root.position.set(slot.x, 0.02, slot.z);
        rig.root.rotation.y = slot.rotY;
        modelsGroup.add(rig.root);
        rigs.push({ rig, defaultActionPose });
      } else if (slot.kind === "spectator-pair") {
        const bareSpec = createBaseballPawn({
          role: "spectator",
          team: "spectator-white",
          skinColor: "#F3C19D",
          hasCap: false,
          pose: currentPose === "action" ? "idle" : currentPose,
        });
        bareSpec.root.position.set(slot.x - 0.24, 0.02, slot.z + 0.12);
        bareSpec.root.rotation.y = slot.rotY + 0.12;
        modelsGroup.add(bareSpec.root);
        rigs.push({ rig: bareSpec, defaultActionPose: "idle" });

        const cappedSpec = createBaseballPawn({
          role: "spectator",
          team: "spectator-red",
          skinColor: "#DDA176",
          hasCap: true,
          pose: currentPose === "action" ? "celebrate" : currentPose,
        });
        cappedSpec.root.scale.setScalar(0.94);
        cappedSpec.root.position.set(slot.x + 0.25, 0.02, slot.z - 0.12);
        cappedSpec.root.rotation.y = slot.rotY - 0.1;
        modelsGroup.add(cappedSpec.root);
        rigs.push({ rig: cappedSpec, defaultActionPose: "celebrate" });
      } else if (slot.kind === "offense-cap") {
        addStandPedestal(slot.x, slot.z);
        const helmet = createOffenseHelmet3D({ scale: 1.6 });
        helmet.position.set(slot.x, 0.56, slot.z - 0.04);
        helmet.rotation.set(0.16, slot.rotY, 0);
        modelsGroup.add(helmet);
        floatingProps.push({ group: helmet, baseRotY: slot.rotY, baseY: 0.56, phase: idx * 0.7 });
      } else if (slot.kind === "defense-cap") {
        addStandPedestal(slot.x, slot.z);
        const cap = createDefenseCap3D({ scale: 1.6 });
        cap.position.set(slot.x, 0.56, slot.z - 0.04);
        cap.rotation.set(0.16, slot.rotY, 0);
        modelsGroup.add(cap);
        floatingProps.push({ group: cap, baseRotY: slot.rotY, baseY: 0.56, phase: idx * 0.7 });
      } else if (slot.kind === "fielder-glove") {
        addStandPedestal(slot.x, slot.z);
        const fg = createFielderGlove3D(1.85);
        fg.position.set(slot.x, 0.56, slot.z);
        fg.rotation.set(-0.08, slot.rotY, 0);
        modelsGroup.add(fg);
        floatingProps.push({ group: fg, baseRotY: slot.rotY, baseY: 0.56, phase: idx * 0.7 });
      } else if (slot.kind === "catcher-mitt") {
        addStandPedestal(slot.x, slot.z);
        const cm = createCatcherMitt3D(1.85);
        cm.position.set(slot.x, 0.58, slot.z);
        cm.rotation.set(-0.08, slot.rotY, 0);
        modelsGroup.add(cm);
        floatingProps.push({ group: cm, baseRotY: slot.rotY, baseY: 0.58, phase: idx * 0.7 });
      } else if (slot.kind === "catcher-mask") {
        addStandPedestal(slot.x, slot.z);
        const mask = createCatcherMask3D(1.55);
        mask.position.set(slot.x, 0.58, slot.z - 0.06);
        mask.rotation.set(0.06, slot.rotY, 0);
        modelsGroup.add(mask);
        floatingProps.push({ group: mask, baseRotY: slot.rotY, baseY: 0.58, phase: idx * 0.7 });
      } else if (slot.kind === "baseball-prop") {
        addStandPedestal(slot.x, slot.z);
        const bigBall = createBaseball3D(3.5);
        bigBall.position.set(slot.x, 0.56, slot.z);
        modelsGroup.add(bigBall);
        floatingProps.push({ group: bigBall, baseRotY: slot.rotY, baseY: 0.56, phase: idx * 0.7 });
      }
    });

    rigsRef.current = rigs;
    floatingPropsRef.current = floatingProps;
  }, []);

  useEffect(() => {
    if (focusedId === "all") {
      cameraTargetRef.current = {
        pos: new THREE.Vector3(0, 3.25, 7.9),
        lookAt: new THREE.Vector3(0, 0.45, 0.1),
      };
    } else {
      const slot = SHOWCASE_SLOTS.find((s) => s.id === focusedId);
      if (slot) {
        const isProp = slot.kind !== "pawn" && slot.kind !== "spectator-pair";
        const dist = isProp ? 1.8 : 2.45;
        cameraTargetRef.current = {
          pos: new THREE.Vector3(slot.x, isProp ? 1.12 : 1.38, slot.z + dist),
          lookAt: new THREE.Vector3(slot.x, 0.56, slot.z),
        };
      }
    }
    resetTriggerRef.current += 1;
  }, [focusedId, resetSignal]);

  useEffect(() => {
    poseRef.current = pose;
    rigsRef.current.forEach(({ rig, defaultActionPose }) => {
      setPawnPose(rig, pose === "action" ? defaultActionPose : pose);
    });
  }, [pose]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const width = container.clientWidth || 960;
    const height = container.clientHeight || 540;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#F4F7FA");

    const camera = new THREE.PerspectiveCamera(35, width / height, 0.1, 100);
    camera.position.copy(cameraTargetRef.current.pos);

    let animId = 0;
    let contextLost = false;

    const animateRef: { fn: (() => void) | null } = { fn: null };
    const safeRenderer = createSafeWebGLRenderer(
      container,
      {
        antialias: true,
        powerPreference: "high-performance",
      },
      {
        onContextLost: () => {
          contextLost = true;
          cancelAnimationFrame(animId);
          animId = 0;
          setWebglError("3D 画面上下文已中断，正在等待恢复…");
        },
        onContextRestored: () => {
          contextLost = false;
          setWebglError(null);
          if (!animId && animateRef.fn) {
            animId = requestAnimationFrame(animateRef.fn);
          }
        },
      }
    );

    if (!safeRenderer) {
      const errRaf = requestAnimationFrame(() => {
        setWebglError("当前浏览器环境暂不支持 WebGL 3D 渲染，请刷新或开启硬件加速。");
      });
      return () => cancelAnimationFrame(errRaf);
    }

    const { renderer, detachContextListeners } = safeRenderer;
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.outputColorSpace = THREE.SRGBColorSpace;

    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.target.copy(cameraTargetRef.current.lookAt);
    controls.minDistance = 0.95;
    controls.maxDistance = 15;
    controls.maxPolarAngle = Math.PI * 0.56;
    controls.minPolarAngle = 0.1;

    let userInteracting = false;
    let lerpFramesLeft = 36;
    let lastTriggerSeen = resetTriggerRef.current;

    controls.addEventListener("start", () => {
      userInteracting = true;
      lerpFramesLeft = 0;
    });
    controls.addEventListener("end", () => {
      userInteracting = false;
    });

    const hemiLight = new THREE.HemisphereLight("#FFFFFF", "#E2ECE0", 1.25);
    scene.add(hemiLight);

    const dirLight = new THREE.DirectionalLight("#FFF9F0", 1.38);
    dirLight.position.set(5.8, 9.8, 7.2);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.set(2048, 2048);
    dirLight.shadow.camera.left = -6;
    dirLight.shadow.camera.right = 6;
    dirLight.shadow.camera.top = 5;
    dirLight.shadow.camera.bottom = -5;
    dirLight.shadow.bias = -0.0005;
    scene.add(dirLight);

    const rimLight = new THREE.DirectionalLight("#DBEAFE", 0.52);
    rimLight.position.set(-6, 4.5, -5.5);
    scene.add(rimLight);

    const stageGroup = new THREE.Group();
    scene.add(stageGroup);

    const baseGeom = new THREE.CylinderGeometry(6.05, 6.2, 0.24, 64);
    baseGeom.scale(1.0, 1.0, 0.54);
    const baseMesh = new THREE.Mesh(baseGeom, createMatteMaterial("#1D3557", 0.82));
    baseMesh.position.y = -0.14;
    baseMesh.receiveShadow = true;
    stageGroup.add(baseMesh);

    const turfGeom = new THREE.CylinderGeometry(5.88, 5.95, 0.08, 64);
    turfGeom.scale(1.0, 1.0, 0.52);
    const turfMesh = new THREE.Mesh(turfGeom, createMatteMaterial("#2E9E5B", 0.85));
    turfMesh.position.y = -0.04;
    turfMesh.receiveShadow = true;
    stageGroup.add(turfMesh);

    const modelsGroup = new THREE.Group();
    scene.add(modelsGroup);
    modelsGroupRef.current = modelsGroup;

    lastHmrRef.current = PAWN_MODEL_HMR_KEY;
    rebuildModels(PAWN_MODEL_HMR_KEY);

    const startTimeMs = performance.now();
    const projVec = new THREE.Vector3();
    let frameCount = 0;

    const animate = () => {
      if (contextLost) {
        animId = 0;
        return;
      }
      animId = requestAnimationFrame(animate);
      const elapsed = (performance.now() - startTimeMs) * 0.001;

      if (resetTriggerRef.current !== lastTriggerSeen) {
        lastTriggerSeen = resetTriggerRef.current;
        lerpFramesLeft = 42;
      }

      if (!userInteracting && lerpFramesLeft > 0) {
        camera.position.lerp(cameraTargetRef.current.pos, 0.11);
        controls.target.lerp(cameraTargetRef.current.lookAt, 0.11);
        lerpFramesLeft -= 1;
      }

      rigsRef.current.forEach(({ rig }, idx) => {
        updatePawnAnimation(rig, elapsed, idx * 0.65);
      });

      floatingPropsRef.current.forEach((fp) => {
        fp.group.rotation.y = fp.baseRotY + Math.sin(elapsed * 0.72 + fp.phase) * 0.55;
        fp.group.position.y = fp.baseY + Math.sin(elapsed * 2.0 + fp.phase) * 0.016;
      });

      controls.update();
      renderer.render(scene, camera);

      frameCount += 1;
      if (frameCount % 2 === 0) {
        const w = container.clientWidth || width;
        const h = container.clientHeight || height;
        for (const slot of SHOWCASE_SLOTS) {
          const el = labelElsRef.current[slot.id];
          if (!el) continue;
          projVec.set(slot.x, -0.14, slot.z + 0.42);
          projVec.project(camera);
          const x = (projVec.x * 0.5 + 0.5) * w;
          const y = (-projVec.y * 0.5 + 0.5) * h;
          const visible = projVec.z < 1 && x > 20 && x < w - 20 && y > 20 && y < h - 10;
          if (visible) {
            el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, 0)`;
            el.style.opacity = "1";
            el.style.pointerEvents = "auto";
            el.style.visibility = "visible";
          } else {
            el.style.opacity = "0";
            el.style.pointerEvents = "none";
            el.style.visibility = "hidden";
          }
        }
      }
    };
    animateRef.fn = animate;
    animId = requestAnimationFrame(animate);

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (w === 0 || h === 0) return;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener("resize", handleResize);

    return () => {
      modelsGroupRef.current = null;
      lastHmrRef.current = null;
      animateRef.fn = null;
      cancelAnimationFrame(animId);
      window.removeEventListener("resize", handleResize);
      detachContextListeners();
      controls.dispose();
      disposeObject3D(scene);
      disposeRenderer(renderer, container);
    };
  }, [rebuildModels]);

  // Automatic WebGL 3D Hot-Reload (HMR) whenever character/prop modules change
  const hmrStamp = PAWN_MODEL_HMR_KEY;
  useEffect(() => {
    if (Object.is(lastHmrRef.current, hmrStamp)) return;
    lastHmrRef.current = hmrStamp;
    rebuildModels(hmrStamp);
  }, [rebuildModels, hmrStamp]);

  return (
    <div className="relative h-[480px] w-full overflow-hidden rounded-3xl border border-slate-200 bg-[#F4F7FA] shadow-md sm:h-[540px]">
      <div ref={containerRef} className="h-full w-full cursor-grab active:cursor-grabbing" />

      {webglError && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#F4F7FA]/95 px-6 text-center text-sm font-medium text-[#1D3557]">
          {webglError}
        </div>
      )}

      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        {SHOWCASE_SLOTS.map((slot) => {
          const isSelected = focusedId === slot.id;
          return (
            <button
              key={slot.id}
              ref={(el) => {
                labelElsRef.current[slot.id] = el;
                if (el && !el.dataset.initialized) {
                  el.dataset.initialized = "1";
                  el.style.opacity = "0";
                  el.style.pointerEvents = "none";
                  el.style.visibility = "hidden";
                }
              }}
              type="button"
              onClick={() => onSelectFocus(isSelected ? "all" : slot.id)}
              className={`absolute top-0 left-0 flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-bold whitespace-nowrap shadow-xs transition-colors ${
                isSelected
                  ? "border-[#E63946] bg-[#1D3557] text-white"
                  : "border-slate-300/90 bg-white/95 text-[#1D3557] hover:border-[#1D3557]"
              }`}
            >
              <span
                className="inline-block h-2 w-2 rounded-full"
                style={{ backgroundColor: slot.badgeColor }}
              />
              {slot.title.split(" ")[0]}
            </button>
          );
        })}
      </div>

      <div className="pointer-events-none absolute top-3.5 left-3.5 inline-flex items-center gap-1.5 rounded-full border border-slate-200/80 bg-white/90 px-3 py-1 text-xs font-semibold text-[#1D3557] backdrop-blur-xs">
        <Sparkles className="h-3.5 w-3.5 text-[#E63946]" />
        点击标签或下方卡片可拉近特写，拖拽可 360° 旋转查看正背面与贴合细节
      </div>
    </div>
  );
}
