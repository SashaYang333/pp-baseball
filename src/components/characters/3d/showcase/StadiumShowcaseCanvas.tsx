"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { Sparkles, Waves } from "lucide-react";
import { PAWN_MODEL_HMR_KEY } from "../index";
import { createStadiumBleachers3D } from "@/components/stadium/3d/StadiumBleachers";
import {
  STADIUM_HMR_KEY,
  createStadiumField3D,
} from "@/components/stadium/3d/StadiumField";
import {
  createStadiumScoreboard3D,
  type StadiumScoreboardHandle,
} from "@/components/stadium/3d/StadiumScoreboard";
import {
  createSafeWebGLRenderer,
  disposeObject3D,
  disposeRenderer,
} from "@/lib/three/dispose";

type StadiumViewPreset = "overview" | "home" | "scoreboard";

const VIEW_PRESETS: Record<
  StadiumViewPreset,
  { label: string; pos: [number, number, number]; target: [number, number, number] }
> = {
  overview: { label: "全场俯瞰", pos: [0, 15.5, 13.5], target: [0, 0.4, -7.0] },
  home: { label: "本垒打击区特写", pos: [2.6, 2.4, 3.6], target: [0, 0.2, 0.4] },
  scoreboard: { label: "外野记分板与标杆柱", pos: [0, 5.2, -5.5], target: [0, 3.4, -19.8] },
};

export function StadiumShowcaseCanvas() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [webglError, setWebglError] = useState<string | null>(null);
  const [viewPreset, setViewPreset] = useState<StadiumViewPreset>("overview");
  const [balls, setBalls] = useState(2);
  const [strikes, setStrikes] = useState(1);
  const [outs, setOuts] = useState(1);

  const camTargetRef = useRef<{
    pos: THREE.Vector3;
    target: THREE.Vector3;
    lerping: boolean;
  }>({
    pos: new THREE.Vector3(...VIEW_PRESETS.overview.pos),
    target: new THREE.Vector3(...VIEW_PRESETS.overview.target),
    lerping: false,
  });

  const sceneCtrlRef = useRef<{
    stadiumGroup: THREE.Group;
    bleachers: ReturnType<typeof createStadiumBleachers3D>;
    scoreboard: StadiumScoreboardHandle;
  } | null>(null);
  const lastHmrRef = useRef<{ stadium: object; pawn: object } | null>(null);

  const rebuildStadium = useCallback((hmrStadium: object, hmrPawn: object) => {
    void hmrStadium;
    void hmrPawn;
    const ctrl = sceneCtrlRef.current;
    if (!ctrl) return;

    ctrl.bleachers.dispose();
    ctrl.scoreboard.dispose();
    disposeObject3D(ctrl.stadiumGroup, { removeChildren: true });

    const field = createStadiumField3D();
    const bleachers = createStadiumBleachers3D();
    const scoreboard = createStadiumScoreboard3D();

    ctrl.stadiumGroup.add(field.group, bleachers.group, scoreboard.group);
    ctrl.bleachers = bleachers;
    ctrl.scoreboard = scoreboard;
  }, []);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const width = container.clientWidth || 960;
    const height = container.clientHeight || 540;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#E8F2F8");
    scene.fog = new THREE.Fog("#E8F2F8", 34, 72);

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 140);
    camera.position.set(...VIEW_PRESETS.overview.pos);

    let rafId = 0;
    let contextLost = false;
    let prev = performance.now();
    const animateRef: { fn: ((now: number) => void) | null } = { fn: null };

    const safeRenderer = createSafeWebGLRenderer(
      container,
      { antialias: true, powerPreference: "high-performance" },
      {
        onContextLost: () => {
          contextLost = true;
          cancelAnimationFrame(rafId);
          rafId = 0;
          setWebglError("3D 画面上下文已中断，正在等待恢复…");
        },
        onContextRestored: () => {
          contextLost = false;
          setWebglError(null);
          prev = performance.now();
          if (!rafId && animateRef.fn) {
            rafId = requestAnimationFrame(animateRef.fn);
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
    controls.target.set(...VIEW_PRESETS.overview.target);
    controls.maxPolarAngle = Math.PI * 0.48;
    controls.minDistance = 2.0;
    controls.maxDistance = 36;

    const onStart = () => {
      camTargetRef.current.lerping = false;
    };
    controls.addEventListener("start", onStart);

    scene.add(new THREE.HemisphereLight("#FFFFFF", "#8DB596", 0.98));
    const dirLight = new THREE.DirectionalLight("#FFF8EC", 1.35);
    dirLight.position.set(10, 18, 12);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.set(2048, 2048);
    const d = 18;
    dirLight.shadow.camera.left = -d;
    dirLight.shadow.camera.right = d;
    dirLight.shadow.camera.top = d;
    dirLight.shadow.camera.bottom = -d;
    dirLight.shadow.bias = -0.0005;
    scene.add(dirLight);

    const rimLight = new THREE.DirectionalLight("#BAE6FD", 0.45);
    rimLight.position.set(-12, 8, -14);
    scene.add(rimLight);

    const stadiumGroup = new THREE.Group();
    scene.add(stadiumGroup);

    const field = createStadiumField3D();
    const bleachers = createStadiumBleachers3D();
    const scoreboard = createStadiumScoreboard3D();
    stadiumGroup.add(field.group, bleachers.group, scoreboard.group);

    sceneCtrlRef.current = { stadiumGroup, bleachers, scoreboard };
    lastHmrRef.current = { stadium: STADIUM_HMR_KEY, pawn: PAWN_MODEL_HMR_KEY };

    const ro = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const w = entry.contentRect.width;
      const h = entry.contentRect.height;
      if (w <= 0 || h <= 0) return;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    ro.observe(container);

    const start = prev;
    const animate = (now: number) => {
      if (contextLost) {
        rafId = 0;
        return;
      }
      rafId = requestAnimationFrame(animate);
      const dt = Math.min((now - prev) / 1000, 0.05);
      const elapsed = (now - start) / 1000;
      prev = now;

      if (camTargetRef.current.lerping) {
        const a = 1 - Math.exp(-5 * dt);
        camera.position.lerp(camTargetRef.current.pos, a);
        controls.target.lerp(camTargetRef.current.target, a);
        if (
          camera.position.distanceTo(camTargetRef.current.pos) < 0.03 &&
          controls.target.distanceTo(camTargetRef.current.target) < 0.03
        ) {
          camTargetRef.current.lerping = false;
        }
      }

      sceneCtrlRef.current?.bleachers.update(elapsed);
      controls.update();
      renderer.render(scene, camera);
    };
    animateRef.fn = animate;
    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      animateRef.fn = null;
      ro.disconnect();
      controls.removeEventListener("start", onStart);
      controls.dispose();
      detachContextListeners();
      sceneCtrlRef.current?.bleachers.dispose();
      sceneCtrlRef.current?.scoreboard.dispose();
      disposeObject3D(scene);
      disposeRenderer(renderer, container);
      sceneCtrlRef.current = null;
      lastHmrRef.current = null;
    };
  }, []);

  const hmrStadium = STADIUM_HMR_KEY;
  const hmrPawn = PAWN_MODEL_HMR_KEY;
  useEffect(() => {
    const prev = lastHmrRef.current;
    if (prev && Object.is(prev.stadium, hmrStadium) && Object.is(prev.pawn, hmrPawn)) {
      return;
    }
    lastHmrRef.current = { stadium: hmrStadium, pawn: hmrPawn };
    rebuildStadium(hmrStadium, hmrPawn);
  }, [rebuildStadium, hmrStadium, hmrPawn]);

  useEffect(() => {
    sceneCtrlRef.current?.scoreboard.setState({
      active: true,
      balls,
      strikes,
      outs,
      inning: 7,
      half: "BOT",
    });
  }, [balls, strikes, outs, hmrStadium]);

  const handleSelectView = (preset: StadiumViewPreset) => {
    setViewPreset(preset);
    const p = VIEW_PRESETS[preset];
    camTargetRef.current = {
      pos: new THREE.Vector3(...p.pos),
      target: new THREE.Vector3(...p.target),
      lerping: true,
    };
  };

  return (
    <div className="space-y-3">
      {/* Stadium Inspector Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-2.5 shadow-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          {(Object.keys(VIEW_PRESETS) as StadiumViewPreset[]).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => handleSelectView(k)}
              className={`rounded-full px-3 py-1 text-xs font-bold transition ${
                viewPreset === k
                  ? "bg-[#1D3557] text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              {VIEW_PRESETS[k].label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <button
            type="button"
            onClick={() => setBalls((b) => (b + 1) % 4)}
            className="rounded-full bg-emerald-50 px-2.5 py-1 font-bold text-emerald-700 hover:bg-emerald-100"
          >
            B: {balls}/3
          </button>
          <button
            type="button"
            onClick={() => setStrikes((s) => (s + 1) % 3)}
            className="rounded-full bg-amber-50 px-2.5 py-1 font-bold text-amber-700 hover:bg-amber-100"
          >
            S: {strikes}/2
          </button>
          <button
            type="button"
            onClick={() => setOuts((o) => (o + 1) % 3)}
            className="rounded-full bg-rose-50 px-2.5 py-1 font-bold text-rose-700 hover:bg-rose-100"
          >
            O: {outs}/2
          </button>
          <button
            type="button"
            onClick={() => sceneCtrlRef.current?.bleachers.triggerWave()}
            className="inline-flex items-center gap-1 rounded-full bg-[#E63946] px-3 py-1 font-bold text-white hover:bg-[#d32f3d]"
          >
            <Waves className="h-3.5 w-3.5" />
            触发看台人浪
          </button>
        </div>
      </div>

      {/* 3D Stadium Viewport */}
      <div className="relative h-[540px] w-full overflow-hidden rounded-3xl border border-slate-200 bg-sky-50 shadow-md sm:h-[600px]">
        <div ref={containerRef} className="h-full w-full cursor-grab active:cursor-grabbing" />
        {webglError && (
          <div className="absolute inset-0 z-20 flex items-center justify-center bg-sky-50/95 px-6 text-center text-sm font-medium text-[#1D3557]">
            {webglError}
          </div>
        )}
        <div className="pointer-events-none absolute top-3.5 left-3.5 inline-flex items-center gap-1.5 rounded-full border border-slate-200/80 bg-white/90 px-3 py-1 text-xs font-semibold text-[#1D3557] backdrop-blur-xs">
          <Sparkles className="h-3.5 w-3.5 text-[#E63946]" />
          3D 棒球场独立建模检视：竖向修剪草纹 · 红土警戒道 · 五边形本垒与捕手区 · 两侧本垒打柱 · 记分板 BSO
        </div>
      </div>
    </div>
  );
}
