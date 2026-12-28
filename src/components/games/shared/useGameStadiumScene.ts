"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import {
  createBaseball3D,
  createBaseballPawn,
  setPawnPose,
  type PawnRig,
} from "@/components/characters/3d";
import { createStadiumField3D, FIELD_COORDS } from "@/components/stadium/3d/StadiumField";
import { createStadiumBleachers3D } from "@/components/stadium/3d/StadiumBleachers";
import {
  createFireworksEffect,
  type FireworksEffectHandle,
} from "@/components/rules/3d/effects/fireworks";
import {
  GAME_CAMERA_PRESETS,
  getBattingCameraPreset,
  getPitchingCameraPreset,
  getUmpireCameraPreset,
} from "@/config/games";
import {
  isCameraDebugQueryEnabled,
  registerCameraDebugController,
  syncCameraDebugValues,
} from "@/lib/games/cameraDebug";
import {
  createSafeWebGLRenderer,
  disposeObject3D,
  disposeRenderer,
} from "@/lib/three/dispose";
import { createStrikeZone3D, type StrikeZoneHandles } from "./StrikeZoneMesh";

export type GameSceneMode = keyof typeof GAME_CAMERA_PRESETS;

export interface GameSceneContext {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  pitcher: PawnRig;
  catcher: PawnRig;
  umpire: PawnRig;
  batter: PawnRig;
  ball: THREE.Group;
  pitcherHandBall: THREE.Group;
  catcherGloveBall: THREE.Group;
  strikeZone: StrikeZoneHandles;
  fireworks: FireworksEffectHandle;
}

interface UseGameStadiumSceneOptions {
  mode: GameSceneMode;
  showBatter?: boolean;
  showCatcher?: boolean;
  showUmpire?: boolean;
  showStrikeZoneGrid?: boolean;
  onReady?: () => void;
  onError?: (err: unknown) => void;
  onFrame: (dt: number, elapsed: number, ctx: GameSceneContext) => void;
}

/**
 * Reusable 3D stadium + actors + ball + strike-zone Three.js scene hook.
 * Caps DPR at 2 for mobile thermal/battery safety and cleans up resources on unmount.
 */
export function useGameStadiumScene(
  containerRef: React.RefObject<HTMLDivElement | null>,
  options: UseGameStadiumSceneOptions
) {
  const ctxRef = useRef<GameSceneContext | null>(null);
  const onFrameRef = useRef(options.onFrame);
  const onReadyRef = useRef(options.onReady);
  const onErrorRef = useRef(options.onError);
  useEffect(() => {
    onFrameRef.current = options.onFrame;
  }, [options.onFrame]);
  useEffect(() => {
    onReadyRef.current = options.onReady;
  }, [options.onReady]);
  useEffect(() => {
    onErrorRef.current = options.onError;
  }, [options.onError]);

  const { mode, showBatter = true, showCatcher = true, showUmpire = true, showStrikeZoneGrid = false } =
    options;

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let teardown: (() => void) | null = null;
    // Defer WebGL & geometry construction by 1 frame so loading UI paints & composites smoothly
    // and React StrictMode's immediate dev unmount skips duplicate WebGLRenderer creation.
    const initRafId = requestAnimationFrame(() => {
      const width = container.clientWidth || 800;
      const height = container.clientHeight || 500;
      const preset =
        mode === "umpire"
          ? getUmpireCameraPreset(width)
          : mode === "batting"
            ? getBattingCameraPreset(width)
            : mode === "pitching"
              ? getPitchingCameraPreset(width)
              : GAME_CAMERA_PRESETS[mode];

      let fallbackEl: HTMLDivElement | null = null;
      const showFallback = (msg: string) => {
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

      const scene = new THREE.Scene();
      scene.background = new THREE.Color("#E8F2F8");
      scene.fog = new THREE.Fog("#E8F2F8", 34, 72);

      const camera = new THREE.PerspectiveCamera(preset.fov, width / height, 0.1, 140);
      camera.position.set(...preset.position);
      camera.lookAt(...preset.lookAt);

      let rafId = 0;
      let fadeInRafId = 0;
      let readyNotified = false;
      let contextLost = false;
      let lastTime = performance.now();
      const tickRef: { fn: ((now: number) => void) | null } = { fn: null };

      const safeRenderer = createSafeWebGLRenderer(
        container,
        {
          antialias: true,
          powerPreference: "high-performance",
        },
        {
          onContextLost: () => {
            contextLost = true;
            cancelAnimationFrame(rafId);
            rafId = 0;
            showFallback("3D 画面上下文已中断，正在等待恢复…");
            if (!readyNotified) {
              readyNotified = true;
              onReadyRef.current?.();
            }
            onErrorRef.current?.(new Error("WebGL context lost"));
          },
          onContextRestored: () => {
            contextLost = false;
            hideFallback();
            lastTime = performance.now();
            if (!rafId && tickRef.fn) {
              rafId = requestAnimationFrame(tickRef.fn);
            }
          },
        }
      );

      if (!safeRenderer) {
        container.innerHTML = "";
        showFallback("当前浏览器环境暂不支持 WebGL 3D 渲染，请刷新或开启硬件加速。");
        onErrorRef.current?.(new Error("WebGL initialization failed"));
        onReadyRef.current?.();
        teardown = () => {
          hideFallback();
        };
        return;
      }

      const { renderer, detachContextListeners } = safeRenderer;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(width, height);
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.05;
      container.innerHTML = "";
      // Start transparent; cross-fade in after the first frame renders (paired with loading fade-out)
      renderer.domElement.style.opacity = "0";
      renderer.domElement.style.transition = "opacity 0.45s ease-out";
      container.appendChild(renderer.domElement);

      let controls: OrbitControls | null = null;
      let unregisterDebug: (() => void) | null = null;
      let observer: ResizeObserver | null = null;

      try {
        // Match rules 3D stadium lighting & brightness
        const hemi = new THREE.HemisphereLight("#FFFFFF", "#8DB596", 0.95);
        scene.add(hemi);

        const sun = new THREE.DirectionalLight("#FFF8EC", 1.35);
        sun.position.set(10, 18, 12);
        sun.castShadow = true;
        sun.shadow.mapSize.set(1024, 1024);
        sun.shadow.camera.near = 2;
        sun.shadow.camera.far = 52;
        const d = 18;
        sun.shadow.camera.left = -d;
        sun.shadow.camera.right = d;
        sun.shadow.camera.top = d;
        sun.shadow.camera.bottom = -d;
        sun.shadow.bias = -0.0005;
        scene.add(sun);

        const rimLight = new THREE.DirectionalLight("#BAE6FD", 0.45);
        rimLight.position.set(-12, 8, -14);
        scene.add(rimLight);

        // Stadium field & bleachers
        const field = createStadiumField3D();
        scene.add(field.group);
        const bleachers = createStadiumBleachers3D();
        scene.add(bleachers.group);

        // Actors (hasBall: false so hand/glove balls are explicitly controlled per-frame)
        const pitcher = createBaseballPawn({
          role: "pitcher",
          team: "defense",
          pose: "idle",
          hasBall: false,
        });
        pitcher.root.position.copy(FIELD_COORDS.mound);
        pitcher.root.rotation.y = 0; // faces +Z toward home plate
        scene.add(pitcher.root);

        const pitcherHandBall = createBaseball3D(0.9);
        pitcherHandBall.position.set(0, 0.015, 0.09);
        pitcherHandBall.visible = true;
        pitcher.rightHandAnchor.add(pitcherHandBall);

        const catcher = createBaseballPawn({
          role: "catcher",
          team: "defense",
          pose: "idle",
          hasBall: false,
        });
        catcher.root.position.copy(FIELD_COORDS.catcher);
        catcher.root.rotation.y = Math.PI; // faces -Z toward mound
        catcher.root.visible = showCatcher;
        scene.add(catcher.root);

        const catcherGloveBall = createBaseball3D(0.9);
        catcherGloveBall.position.set(0.006, -0.004, 0.052);
        catcherGloveBall.visible = false;
        catcher.leftHandAnchor.add(catcherGloveBall);

        const umpire = createBaseballPawn({ role: "umpire", team: "umpire", pose: "idle" });
        umpire.root.position.copy(FIELD_COORDS.umpire);
        umpire.root.rotation.y = Math.PI;
        umpire.root.visible = showUmpire;
        scene.add(umpire.root);

        const batter = createBaseballPawn({ role: "batter", team: "offense", pose: "idle" });
        batter.root.position.copy(FIELD_COORDS.batterRightBox);
        batter.root.rotation.y = Math.PI / 2; // faces home plate
        batter.root.visible = showBatter;
        setPawnPose(batter, "idle");
        scene.add(batter.root);

        // Flying baseball (matches 0.9 hand/glove scale)
        const ball = createBaseball3D(0.9);
        ball.visible = false;
        scene.add(ball);

        // 3D Strike zone
        const strikeZone = createStrikeZone3D({ showGrid: showStrikeZoneGrid });
        scene.add(strikeZone.group);

        // Fireworks for Home Runs / Victory
        const fxGroup = new THREE.Group();
        scene.add(fxGroup);
        const fireworks = createFireworksEffect(fxGroup);

        const ctx: GameSceneContext = {
          scene,
          camera,
          pitcher,
          catcher,
          umpire,
          batter,
          ball,
          pitcherHandBall,
          catcherGloveBall,
          strikeZone,
          fireworks,
        };
        ctxRef.current = ctx;

        const debugEnabled = isCameraDebugQueryEnabled();

        if (debugEnabled) {
          controls = new OrbitControls(camera, renderer.domElement);
          controls.target.set(...preset.lookAt);
          controls.enableDamping = true;
          controls.dampingFactor = 0.08;
          controls.update();

          const handleControlsChange = () => {
            if (!controls) return;
            syncCameraDebugValues(
              [camera.position.x, camera.position.y, camera.position.z],
              [controls.target.x, controls.target.y, controls.target.z],
              camera.fov
            );
          };
          controls.addEventListener("change", handleControlsChange);

          unregisterDebug = registerCameraDebugController({
            mode,
            position: [...preset.position],
            lookAt: [...preset.lookAt],
            fov: preset.fov,
            onUpdate: (pos, lookAt, fov) => {
              camera.position.set(...pos);
              if (controls) {
                controls.target.set(...lookAt);
                controls.update();
              } else {
                camera.lookAt(...lookAt);
              }
              if (camera.fov !== fov) {
                camera.fov = fov;
                camera.updateProjectionMatrix();
              }
            },
            onReset: () => {
              const viewportWidth = container.clientWidth || window.innerWidth;
              const currentPreset =
                mode === "umpire"
                  ? getUmpireCameraPreset(viewportWidth)
                  : mode === "batting"
                    ? getBattingCameraPreset(viewportWidth)
                    : mode === "pitching"
                      ? getPitchingCameraPreset(viewportWidth)
                      : preset;
              camera.position.set(...currentPreset.position);
              camera.fov = currentPreset.fov;
              camera.updateProjectionMatrix();
              if (controls) {
                controls.target.set(...currentPreset.lookAt);
                controls.update();
              } else {
                camera.lookAt(...currentPreset.lookAt);
              }
              syncCameraDebugValues(
                [...currentPreset.position],
                [...currentPreset.lookAt],
                currentPreset.fov
              );
            },
          });
        }

        const handleResize = () => {
          if (!container) return;
          const w = container.clientWidth || 800;
          const h = container.clientHeight || 500;
          camera.aspect = w / h;
          camera.updateProjectionMatrix();
          renderer.setSize(w, h);
        };

        observer = new ResizeObserver(handleResize);
        observer.observe(container);

        const startTime = lastTime;

        const tick = (now: number) => {
          if (contextLost) {
            rafId = 0;
            return;
          }
          const dt = Math.min(0.05, (now - lastTime) / 1000);
          lastTime = now;
          const elapsed = (now - startTime) / 1000;

          try {
            fireworks.update(dt);
            onFrameRef.current(dt, elapsed, ctx);
            controls?.update();
            renderer.render(scene, camera);
          } catch (err) {
            cancelAnimationFrame(rafId);
            rafId = 0;
            showFallback("3D 渲染出现异常，请刷新页面重试。");
            if (!readyNotified) {
              readyNotified = true;
              onReadyRef.current?.();
            }
            onErrorRef.current?.(err);
            return;
          }

          if (!readyNotified) {
            readyNotified = true;
            // Commit opacity:0 first, then fade in on the next frame so the transition always plays
            fadeInRafId = requestAnimationFrame(() => {
              renderer.domElement.style.opacity = "1";
            });
            onReadyRef.current?.();
          }
          rafId = requestAnimationFrame(tick);
        };
        tickRef.fn = tick;
        rafId = requestAnimationFrame(tick);

        teardown = () => {
          cancelAnimationFrame(rafId);
          cancelAnimationFrame(fadeInRafId);
          tickRef.fn = null;
          observer?.disconnect();
          unregisterDebug?.();
          controls?.dispose();
          detachContextListeners();
          bleachers.dispose();
          field.dispose();
          fireworks.dispose();
          disposeObject3D(scene);
          disposeRenderer(renderer, container);
          hideFallback();
          ctxRef.current = null;
        };
      } catch (err) {
        cancelAnimationFrame(rafId);
        cancelAnimationFrame(fadeInRafId);
        tickRef.fn = null;
        observer?.disconnect();
        unregisterDebug?.();
        controls?.dispose();
        detachContextListeners();
        disposeObject3D(scene);
        disposeRenderer(renderer, container);
        showFallback("3D 场景初始化失败，请刷新页面重试。");
        if (!readyNotified) {
          readyNotified = true;
          onReadyRef.current?.();
        }
        onErrorRef.current?.(err);
        teardown = () => {
          hideFallback();
          ctxRef.current = null;
        };
      }
    });

    return () => {
      cancelAnimationFrame(initRafId);
      teardown?.();
    };
  }, [containerRef, mode, showBatter, showCatcher, showUmpire, showStrikeZoneGrid]);

  return ctxRef;
}
