import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { createStadiumBleachers3D } from "@/components/stadium/3d/StadiumBleachers";
import { createStadiumField3D } from "@/components/stadium/3d/StadiumField";
import { createStadiumScoreboard3D } from "@/components/stadium/3d/StadiumScoreboard";
import {
  createSafeWebGLRenderer,
  disposeObject3D,
  disposeRenderer,
} from "@/lib/three/dispose";

export interface AdaptiveLensConfig {
  baseFov: number;
  maxMobileFov: number;
  refDesktopAspect: number;
  baseMaxDistance: number;
  minAspect: number;
  maxGain: number;
  gainExponent: number;
}

export interface AdaptiveLensResult {
  fov: number;
  distScale: number;
  maxDistance: number;
}

const DEFAULT_LENS_CONFIG: AdaptiveLensConfig = {
  baseFov: 42,
  maxMobileFov: 48,
  refDesktopAspect: 1.35,
  baseMaxDistance: 48,
  minAspect: 0.42,
  maxGain: 2.15,
  gainExponent: 0.78,
};

export function computeAdaptiveLens(
  aspect: number,
  config?: Partial<AdaptiveLensConfig>
): AdaptiveLensResult {
  const cfg = { ...DEFAULT_LENS_CONFIG, ...config };
  if (aspect >= cfg.refDesktopAspect) {
    return {
      fov: cfg.baseFov,
      distScale: 1,
      maxDistance: cfg.baseMaxDistance,
    };
  }
  const safeAspect = Math.max(cfg.minAspect, aspect);
  const t = Math.min(1, (cfg.refDesktopAspect - safeAspect) / (cfg.refDesktopAspect - 0.5));
  const fov = cfg.baseFov + t * (cfg.maxMobileFov - cfg.baseFov);
  const fovGain =
    Math.tan((fov * Math.PI) / 360) / Math.tan((cfg.baseFov * Math.PI) / 360);
  const rawRatio = cfg.refDesktopAspect / safeAspect;
  const desiredGain = Math.min(cfg.maxGain, Math.pow(rawRatio, cfg.gainExponent));
  const distScale = Math.max(1, desiredGain / fovGain);
  return {
    fov,
    distScale,
    maxDistance: Math.max(cfg.baseMaxDistance, Math.ceil(cfg.baseMaxDistance * distScale)),
  };
}

export function applyAdaptivePullback(
  basePos: THREE.Vector3,
  baseTarget: THREE.Vector3,
  distScale: number,
  out: THREE.Vector3
): THREE.Vector3 {
  return out.copy(basePos).sub(baseTarget).multiplyScalar(distScale).add(baseTarget);
}

export interface StadiumStageFrameContext {
  dt: number;
  elapsed: number;
  now: number;
  stage: StadiumStageHandle;
}

export interface CreateStadiumStageOptions {
  initialCameraPosition?: [number, number, number];
  defaultSize?: { width: number; height: number };
  minDistance?: number;
  lensConfig?: Partial<AdaptiveLensConfig>;
  controls?: {
    enabled?: boolean;
    enableRotate?: boolean;
    enablePan?: boolean;
    enableZoom?: boolean;
  };
  initialPaused?: boolean;
  showDefaultFallbackOverlay?: boolean;
  onUserDragStart?: () => void;
  onResize?: (
    width: number,
    height: number,
    aspect: number,
    lens: AdaptiveLensResult,
    stage: StadiumStageHandle
  ) => void;
  onFrame: (ctx: StadiumStageFrameContext) => void;
  onContextLost?: () => void;
  onContextRestored?: () => void;
  onError?: (err: unknown) => void;
}

export interface StadiumStageHandle {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  renderer: THREE.WebGLRenderer;
  controls: OrbitControls;
  stadiumGroup: THREE.Group;
  effectsGroup: THREE.Group;
  actorsGroup: THREE.Group;
  bleachers: ReturnType<typeof createStadiumBleachers3D>;
  scoreboard: ReturnType<typeof createStadiumScoreboard3D>;
  startLoop: () => void;
  stopLoop: () => void;
  setPaused: (paused: boolean) => void;
  syncSize: () => void;
  reobserveViewport: () => void;
  rebuildStadium: () => {
    field: ReturnType<typeof createStadiumField3D>;
    bleachers: ReturnType<typeof createStadiumBleachers3D>;
    scoreboard: ReturnType<typeof createStadiumScoreboard3D>;
  };
  dispose: () => void;
}

export interface CreateStadiumStageResult {
  stage: StadiumStageHandle | null;
  /** Safe to call unconditionally on unmount even when WebGL initialization failed. */
  dispose: () => void;
}

/**
 * Unified WebGL stadium stage builder shared by Glossary, Rules, and Quiz 3D canvases.
 * Encapsulates:
 * - `createSafeWebGLRenderer` with `try/catch` + `webglcontextlost`/`webglcontextrestored`
 * - `IntersectionObserver` + `visibilitychange` background sleep
 * - `ResizeObserver` + adaptive lens projection
 * - OrbitControls, 3-point stadium lighting, field/bleachers/scoreboard, and full GPU disposal
 */
export function createStadiumStage(
  container: HTMLElement,
  options: CreateStadiumStageOptions
): CreateStadiumStageResult {
  const defaultW = options.defaultSize?.width ?? 1080;
  const defaultH = options.defaultSize?.height ?? 640;
  const width = container.clientWidth || defaultW;
  const height = container.clientHeight || defaultH;

  let fallbackEl: HTMLDivElement | null = null;
  const showDefaultOverlay = options.showDefaultFallbackOverlay !== false;

  const showFallback = (msg: string) => {
    if (!showDefaultOverlay) return;
    if (!fallbackEl) {
      fallbackEl = document.createElement("div");
      fallbackEl.className =
        "absolute inset-0 z-10 flex items-center justify-center bg-sky-50/95 px-6 text-center text-sm font-medium text-[#1D3557]";
      container.appendChild(fallbackEl);
    }
    fallbackEl.textContent = msg;
  };

  const hideFallback = () => {
    if (fallbackEl && fallbackEl.parentElement === container) {
      container.removeChild(fallbackEl);
    }
    fallbackEl = null;
  };

  let rafId = 0;
  let isRunning = false;
  let isInViewport = true;
  let isPageVisible =
    typeof document === "undefined" ? true : document.visibilityState !== "hidden";
  let isPaused = Boolean(options.initialPaused);
  let contextLost = false;
  let prevTime = performance.now();
  const startTime = prevTime;
  const animateRef: { fn: ((now: number) => void) | null } = { fn: null };

  const stopLoop = () => {
    if (!isRunning) return;
    isRunning = false;
    cancelAnimationFrame(rafId);
    rafId = 0;
  };

  const startLoop = () => {
    if (
      isRunning ||
      contextLost ||
      !isInViewport ||
      !isPageVisible ||
      isPaused ||
      !animateRef.fn
    ) {
      return;
    }
    isRunning = true;
    prevTime = performance.now();
    rafId = requestAnimationFrame(animateRef.fn);
  };

  const safeRenderer = createSafeWebGLRenderer(
    container,
    { antialias: true, powerPreference: "high-performance" },
    {
      onContextLost: () => {
        contextLost = true;
        stopLoop();
        showFallback("3D 画面上下文已中断，正在等待恢复…");
        options.onContextLost?.();
        options.onError?.(new Error("WebGL context lost"));
      },
      onContextRestored: () => {
        contextLost = false;
        hideFallback();
        options.onContextRestored?.();
        startLoop();
      },
    }
  );

  if (!safeRenderer) {
    showFallback("当前浏览器环境暂不支持 WebGL 3D 渲染，请刷新或开启硬件加速。");
    options.onError?.(new Error("WebGL initialization failed"));
    return {
      stage: null,
      dispose: () => {
        hideFallback();
      },
    };
  }

  const { renderer, detachContextListeners } = safeRenderer;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(width, height);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#E8F2F8");
  scene.fog = new THREE.Fog("#E8F2F8", 42, 92);

  const initialAspect = width / height;
  const initialLens = computeAdaptiveLens(initialAspect, options.lensConfig);
  const camera = new THREE.PerspectiveCamera(initialLens.fov, initialAspect, 0.1, 160);
  const initCam = options.initialCameraPosition ?? [0, 11, 10];
  camera.position.set(initCam[0], initCam[1], initCam[2]);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.enabled = options.controls?.enabled ?? true;
  controls.enableRotate = options.controls?.enableRotate ?? true;
  controls.enablePan = options.controls?.enablePan ?? true;
  controls.enableZoom = options.controls?.enableZoom ?? true;
  controls.maxPolarAngle = Math.PI * 0.47;
  controls.minDistance = options.minDistance ?? 1.8;
  controls.maxDistance = initialLens.maxDistance;

  const handleDragStart = () => {
    options.onUserDragStart?.();
  };
  controls.addEventListener("start", handleDragStart);

  const hemiLight = new THREE.HemisphereLight("#FFFFFF", "#8DB596", 0.95);
  scene.add(hemiLight);

  const dirLight = new THREE.DirectionalLight("#FFF8EC", 1.35);
  dirLight.position.set(10, 18, 12);
  dirLight.castShadow = true;
  dirLight.shadow.mapSize.set(2048, 2048);
  dirLight.shadow.camera.near = 2;
  dirLight.shadow.camera.far = 52;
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
  let bleachers = createStadiumBleachers3D();
  let scoreboard = createStadiumScoreboard3D();
  stadiumGroup.add(field.group, bleachers.group, scoreboard.group);

  const effectsGroup = new THREE.Group();
  scene.add(effectsGroup);

  const actorsGroup = new THREE.Group();
  scene.add(actorsGroup);

  const applyContainerSize = (w: number, h: number) => {
    if (w <= 0 || h <= 0) return;
    const aspect = w / h;
    const lens = computeAdaptiveLens(aspect, options.lensConfig);
    camera.aspect = aspect;
    camera.fov = lens.fov;
    camera.updateProjectionMatrix();
    controls.maxDistance = lens.maxDistance;
    renderer.setSize(w, h);
    options.onResize?.(w, h, aspect, lens, stage);
  };

  const intersectionObserver =
    typeof IntersectionObserver !== "undefined"
      ? new IntersectionObserver(
          (entries) => {
            const entry = entries[0];
            if (!entry) return;
            isInViewport = entry.isIntersecting;
            if (isInViewport) {
              startLoop();
            } else {
              stopLoop();
            }
          },
          { rootMargin: "120px 0px" }
        )
      : null;
  intersectionObserver?.observe(container);

  const handleVisibilityChange = () => {
    isPageVisible = document.visibilityState !== "hidden";
    if (isPageVisible) {
      startLoop();
    } else {
      stopLoop();
    }
  };
  document.addEventListener("visibilitychange", handleVisibilityChange);

  const resizeObserver = new ResizeObserver((entries) => {
    const entry = entries[0];
    if (!entry) return;
    applyContainerSize(entry.contentRect.width, entry.contentRect.height);
  });
  resizeObserver.observe(container);

  const dispose = () => {
    stopLoop();
    animateRef.fn = null;
    intersectionObserver?.disconnect();
    document.removeEventListener("visibilitychange", handleVisibilityChange);
    resizeObserver.disconnect();
    controls.removeEventListener("start", handleDragStart);
    controls.dispose();
    detachContextListeners();
    bleachers.dispose();
    scoreboard.dispose();
    disposeObject3D(scene);
    disposeRenderer(renderer, container);
    hideFallback();
  };

  const stage: StadiumStageHandle = {
    scene,
    camera,
    renderer,
    controls,
    stadiumGroup,
    effectsGroup,
    actorsGroup,
    get bleachers() {
      return bleachers;
    },
    get scoreboard() {
      return scoreboard;
    },
    startLoop,
    stopLoop,
    setPaused: (nextPaused: boolean) => {
      isPaused = nextPaused;
      if (isPaused) {
        stopLoop();
      } else {
        applyContainerSize(container.clientWidth, container.clientHeight);
        stage.reobserveViewport();
        startLoop();
      }
    },
    syncSize: () => {
      applyContainerSize(container.clientWidth, container.clientHeight);
    },
    reobserveViewport: () => {
      isInViewport = true;
      if (intersectionObserver) {
        intersectionObserver.disconnect();
        intersectionObserver.observe(container);
      }
    },
    rebuildStadium: () => {
      bleachers.dispose();
      scoreboard.dispose();
      disposeObject3D(stadiumGroup, { removeChildren: true });
      const nextField = createStadiumField3D();
      const nextBleachers = createStadiumBleachers3D();
      const nextScoreboard = createStadiumScoreboard3D();
      stadiumGroup.add(nextField.group, nextBleachers.group, nextScoreboard.group);
      bleachers = nextBleachers;
      scoreboard = nextScoreboard;
      return {
        field: nextField,
        bleachers: nextBleachers,
        scoreboard: nextScoreboard,
      };
    },
    dispose,
  };

  animateRef.fn = (now: number) => {
    if (!isRunning || contextLost) {
      isRunning = false;
      rafId = 0;
      return;
    }
    rafId = requestAnimationFrame(animateRef.fn!);
    const dt = Math.min((now - prevTime) / 1000, 0.05);
    const elapsed = (now - startTime) / 1000;
    prevTime = now;

    options.onFrame({ dt, elapsed, now, stage });
  };

  startLoop();

  return { stage, dispose };
}
