"use client";

import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import * as THREE from "three";
import { createBaseballPawn } from "@/components/characters/3d";
import { createBaseball3D } from "@/components/characters/3d/props/baseball";
import { applyBatterSwingPose } from "@/components/rules/3d/canvas/poses";
import { HOME_CONTENT_SECTION_ID, SITE_CONFIG } from "@/config";
import {
  createSafeWebGLRenderer,
  disposeObject3D,
  disposeRenderer,
} from "@/lib/three/dispose";
import { BrandLogoMark } from "./BrandLogoMark";

type IntroPhase = "swinging" | "ball_landed" | "unfolding" | "settled";

function smoothstep(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

/**
 * Fullscreen cream-canvas (#FAF8F5) hero:
 * - Plays once on every visit:
 *   1) Close on batter's bat -> visible incoming pitch -> towering home run
 *   2) Single continuous tracking shot follows the soaring ball
 *   3) Ball smoothly aligns its 3D ')(' red seams to match the Logo's "a" baseball (-8deg)
 *   4) Logo unfolds organically left & right from the landed baseball
 */
export function HeroSwingIntro() {
  const canvasHostRef = useRef<HTMLDivElement>(null);
  const logoBaseballRef = useRef<SVGCircleElement>(null);
  const [{ phase, animateUnfold }, setIntroState] = useState<{
    phase: IntroPhase;
    animateUnfold: boolean;
  }>({ phase: "swinging", animateUnfold: true });

  useEffect(() => {
    const targetHash = `#${HOME_CONTENT_SECTION_ID}`;
    const scrollToMissionAndCleanHash = (behavior: ScrollBehavior) => {
      document.getElementById(HOME_CONTENT_SECTION_ID)?.scrollIntoView({ behavior });
      if (window.location.hash === targetHash) {
        window.history.replaceState(
          window.history.state,
          "",
          `${window.location.pathname}${window.location.search}`
        );
      }
    };

    let rafId = 0;
    if (window.location.hash === targetHash) {
      rafId = requestAnimationFrame(() => {
        scrollToMissionAndCleanHash("auto");
      });
    }

    const onHashChange = () => {
      if (window.location.hash === targetHash) {
        scrollToMissionAndCleanHash("smooth");
      }
    };

    window.addEventListener("hashchange", onHashChange);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("hashchange", onHashChange);
    };
  }, []);

  useEffect(() => {
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const landedOnSecondScreen =
      typeof window !== "undefined" &&
      window.location.hash === `#${HOME_CONTENT_SECTION_ID}`;

    if (prefersReduced || landedOnSecondScreen) {
      const raf = requestAnimationFrame(() => {
        setIntroState({ phase: "settled", animateUnfold: false });
      });
      return () => cancelAnimationFrame(raf);
    }

    const host = canvasHostRef.current;
    if (!host) {
      const raf = requestAnimationFrame(() => {
        setIntroState({ phase: "settled", animateUnfold: false });
      });
      return () => cancelAnimationFrame(raf);
    }

    let rafId = 0;
    let cleanedUp = false;
    let detachContextListeners = () => {};
    const scene = new THREE.Scene();
    let rendererRef: THREE.WebGLRenderer | null = null;

    const cleanup = () => {
      if (cleanedUp) return;
      cleanedUp = true;
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", handleResize);
      detachContextListeners();
      disposeObject3D(scene);
      if (rendererRef) {
        disposeRenderer(rendererRef, host);
        rendererRef = null;
      }
    };

    const safeRenderer = createSafeWebGLRenderer(
      host,
      {
        antialias: true,
        alpha: true,
        powerPreference: "high-performance",
      },
      {
        onContextLost: () => {
          cleanup();
          setIntroState({ phase: "settled", animateUnfold: false });
        },
      }
    );

    if (!safeRenderer) {
      const raf = requestAnimationFrame(() => {
        setIntroState({ phase: "settled", animateUnfold: false });
      });
      return () => cancelAnimationFrame(raf);
    }

    const renderer = safeRenderer.renderer;
    rendererRef = renderer;
    detachContextListeners = safeRenderer.detachContextListeners;

    const width = host.clientWidth || window.innerWidth;
    const height = host.clientHeight || window.innerHeight;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    host.innerHTML = "";
    host.appendChild(renderer.domElement);

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.08, 140);

    // Bright, crisp editorial daylight studio lighting
    const hemi = new THREE.HemisphereLight("#ffffff", "#e5dfd5", 1.15);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight("#fffaf0", 1.9);
    keyLight.position.set(2.8, 5.4, 3.4);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 0.5;
    keyLight.shadow.camera.far = 16;
    keyLight.shadow.camera.left = -2.5;
    keyLight.shadow.camera.right = 2.5;
    keyLight.shadow.camera.top = 2.5;
    keyLight.shadow.camera.bottom = -2.5;
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight("#e0f2fe", 0.65);
    fillLight.position.set(-3.0, 2.4, -2.0);
    scene.add(fillLight);

    // Warm baseball red-clay infield dirt disc (matches StadiumField.ts #D99B66)
    const clayMat = new THREE.MeshStandardMaterial({
      color: "#D99B66",
      roughness: 0.92,
      metalness: 0.0,
    });
    const ground = new THREE.Mesh(new THREE.CircleGeometry(2.35, 64), clayMat);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);

    // Subtle soft outer clay dust ring blending into the cream canvas
    const outerClayRing = new THREE.Mesh(
      new THREE.RingGeometry(2.34, 3.15, 64),
      new THREE.MeshBasicMaterial({
        color: "#E5C19B",
        transparent: true,
        opacity: 0.32,
        depthWrite: false,
      })
    );
    outerClayRing.rotation.x = -Math.PI / 2;
    outerClayRing.position.y = 0.002;
    scene.add(outerClayRing);

    // Project's 3D Batter Pawn facing +X
    const batter = createBaseballPawn({ role: "batter", pose: "idle" });
    batter.root.position.set(-0.62, 0, 0.05);
    batter.root.rotation.y = Math.PI / 2;
    scene.add(batter.root);

    // Project's 3D Baseball (base radius = 0.084, upright ')(' seam on +Z)
    const BASE_BALL_RADIUS = 0.084;
    const ball = createBaseball3D(1.38);
    // Start well beyond the right edge of the viewport so the pitch flies in cleanly from off-screen right
    const pitchStart = new THREE.Vector3(3.85, 1.12, -2.35);
    const impactPos = new THREE.Vector3(0.02, 0.68, -0.02);
    ball.position.copy(pitchStart);
    scene.add(ball);

    // Subtle trail spheres (slate-blue on pitch-in, warm gold-red parabolic arc on home run)
    const TRAIL_COUNT = 24;
    const trailHistory: THREE.Vector3[] = [];
    const trailMeshes: THREE.Mesh[] = [];
    const trailGeom = new THREE.SphereGeometry(0.068, 12, 10);
    for (let i = 0; i < TRAIL_COUNT; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: "#94A3B8",
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const m = new THREE.Mesh(trailGeom, mat);
      m.visible = false;
      scene.add(m);
      trailMeshes.push(m);
    }

    // Subtle golden impact flash ring
    const flashRing = new THREE.Mesh(
      new THREE.RingGeometry(0.06, 0.12, 32),
      new THREE.MeshBasicMaterial({
        color: "#F59E0B",
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
      })
    );
    flashRing.position.copy(impactPos);
    scene.add(flashRing);

    // Responsive camera framing for portrait mobile (narrow horizontal FOV) vs desktop
    const getPortraitFactor = (w: number, h: number) =>
      THREE.MathUtils.clamp((1.0 - w / Math.max(1, h)) / 0.5, 0, 1);

    let portrait = getPortraitFactor(width, height);
    let baseFov = 40 + portrait * 12;
    let zoomFov = 24 + portrait * 6;

    // Broadcast-style home-run camera choreography:
    // 1) Start: batter's box framing (pulled back & centered on portrait mobile)
    // 2) Impact: subtle push-in + tactile micro-recoil
    // 3) Ascent: crane-up & right pan tracking the towering moonshot (batter & clay exit below)
    // 4) Descent: settle into pure sky + telephoto zoom-in as ball drops parabolically onto "a"
    const camStartPos = new THREE.Vector3();
    const camStartLook = new THREE.Vector3();
    const camImpactPos = new THREE.Vector3();
    const camCraneMidPos = new THREE.Vector3();
    const camEndPos = new THREE.Vector3();
    const camEndLook = new THREE.Vector3();

    const endCamera = new THREE.PerspectiveCamera(zoomFov, width / height, 0.08, 140);
    const finalLogoPos = new THREE.Vector3();
    let finalTargetScale = 1.5;

    const tmpVec = new THREE.Vector3();
    const tmpDir = new THREE.Vector3();

    // Compute exact fixed 3D world target & scale matching the "a" baseball at the final camera pose
    const computeFinalLogoTarget = (
      cam: THREE.PerspectiveCamera,
      hostEl: HTMLElement
    ): { worldPos: THREE.Vector3; targetScale: number } => {
      const hostRect = hostEl.getBoundingClientRect();
      const ballEl = logoBaseballRef.current;
      const dist = 5.6;

      let ndcX = 0.36;
      let ndcY = 0.08;
      let desiredPixelRadius = 24;

      if (ballEl && hostRect.width > 0 && hostRect.height > 0) {
        const bRect = ballEl.getBoundingClientRect();
        if (bRect.width > 0) {
          const cx = bRect.left + bRect.width / 2 - hostRect.left;
          const cy = bRect.top + bRect.height / 2 - hostRect.top;
          ndcX = (cx / hostRect.width) * 2 - 1;
          ndcY = -((cy / hostRect.height) * 2 - 1);
          desiredPixelRadius = bRect.width / 2;
        }
      }

      cam.updateMatrixWorld();
      tmpVec.set(ndcX, ndcY, 0.5).unproject(cam);
      tmpDir.copy(tmpVec).sub(cam.position).normalize();
      const worldPos = cam.position.clone().addScaledVector(tmpDir, dist);

      const vFovRad = THREE.MathUtils.degToRad(cam.fov);
      const visibleHeightAtDist = 2 * Math.tan(vFovRad / 2) * dist;
      const worldRadius =
        (desiredPixelRadius / (hostRect.height / 2)) * (visibleHeightAtDist / 2);
      const targetScale = worldRadius / BASE_BALL_RADIUS;

      return { worldPos, targetScale };
    };

    const syncResponsiveFraming = (w: number, h: number) => {
      portrait = getPortraitFactor(w, h);
      baseFov = 40 + portrait * 12;
      zoomFov = 24 + portrait * 6;
      const xScale = 1 - portrait * 0.26;

      camStartPos.set(
        0.45 - portrait * 0.34,
        1.04 + portrait * 0.1,
        1.95 + portrait * 1.15
      );
      camStartLook.set(
        -0.2 - portrait * 0.24,
        0.72 - portrait * 0.04,
        -0.35 + portrait * 0.2
      );
      camImpactPos.set(
        0.08 - portrait * 0.16,
        0.98 + portrait * 0.08,
        2.05 + portrait * 0.95
      );
      camCraneMidPos.set(1.9 * xScale, 4.1, 3.6 + portrait * 0.5);
      // Pure high-sky final framing: pitch ~+20.5deg upward so batter & clay are 100% below frame
      camEndPos.set(4.2 * xScale, 7.6, 3.4);
      camEndLook.set(6.4 * xScale, 13.4, -12.0);

      endCamera.fov = zoomFov;
      endCamera.aspect = w / Math.max(1, h);
      endCamera.position.copy(camEndPos);
      endCamera.lookAt(camEndLook);
      endCamera.updateProjectionMatrix();
      endCamera.updateMatrixWorld();

      const target = computeFinalLogoTarget(endCamera, host);
      finalLogoPos.copy(target.worldPos);
      finalTargetScale = target.targetScale;
    };
    syncResponsiveFraming(width, height);
    camera.fov = baseFov;
    camera.updateProjectionMatrix();

    const curCamPos = new THREE.Vector3().copy(camStartPos);
    const curCamLook = new THREE.Vector3().copy(camStartLook);
    const baseLookVec = new THREE.Vector3();
    const trackLookVec = new THREE.Vector3();
    const ballNdcVec = new THREE.Vector3();

    // Exact quaternion alignment: SVG rotate(-8deg) == Three.js +8deg CCW around camera +Z
    const seamTiltQuat = new THREE.Quaternion().setFromAxisAngle(
      new THREE.Vector3(0, 0, 1),
      THREE.MathUtils.degToRad(8)
    );
    const targetBallQuat = new THREE.Quaternion();
    const spinOffsetQuat = new THREE.Quaternion();
    const spinEuler = new THREE.Euler(0, 0, 0, "YXZ");
    const impactBallQuat = new THREE.Quaternion();
    let capturedImpactQuat = false;

    const handleResize = () => {
      const w = host.clientWidth || window.innerWidth;
      const h = host.clientHeight || window.innerHeight;
      syncResponsiveFraming(w, h);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener("resize", handleResize);

    const startTime = performance.now();
    let landedTriggered = false;
    let unfoldTriggered = false;
    let settledTriggered = false;

    const IMPACT_SEC = 0.66;
    const LAND_SEC = 2.24;
    const UNFOLD_SEC = 2.34;
    const END_WEBGL_SEC = 2.54;

    const tick = (now: number) => {
      const elapsed = (now - startTime) / 1000;

      // 1. Batter kinetic swing
      let uSwing = 0.14;
      if (elapsed < 0.4) {
        uSwing = 0.14 + 0.16 * smoothstep(elapsed / 0.4);
      } else if (elapsed < IMPACT_SEC) {
        uSwing = 0.3 + 0.12 * smoothstep((elapsed - 0.4) / (IMPACT_SEC - 0.4));
      } else {
        uSwing = Math.min(0.68, 0.42 + 0.26 * smoothstep((elapsed - IMPACT_SEC) / 0.34));
      }
      applyBatterSwingPose(batter, uSwing);

      // 2. Ball trajectory & 3. Broadcast crane-pan + telephoto zoom camera
      if (elapsed < IMPACT_SEC) {
        const p = elapsed / IMPACT_SEC;
        ball.position.lerpVectors(pitchStart, impactPos, p);
        ball.scale.setScalar(1.38);
        ball.rotation.x += 0.28;

        // Subtle incoming pitch streak
        trailHistory.unshift(ball.position.clone());
        if (trailHistory.length > 8) trailHistory.pop();
        for (let i = 0; i < trailMeshes.length; i++) {
          const m = trailMeshes[i];
          const pos = i < 8 ? trailHistory[i] : undefined;
          if (!pos) {
            m.visible = false;
            continue;
          }
          m.visible = true;
          m.position.copy(pos);
          const falloff = 1 - i / 8;
          m.scale.setScalar(Math.max(0.22, falloff * 0.85));
          const mat = m.material as THREE.MeshBasicMaterial;
          mat.color.set("#94A3B8");
          mat.opacity = falloff * 0.28;
        }

        // Gentle push-in toward sweet-spot contact
        const c0 = smoothstep(p);
        curCamPos.lerpVectors(camStartPos, camImpactPos, c0 * 0.65);
        curCamLook.lerpVectors(camStartLook, impactPos, c0 * 0.7);
        if (Math.abs(camera.fov - baseFov) > 0.01) {
          camera.fov = baseFov;
          camera.updateProjectionMatrix();
        }
        camera.position.copy(curCamPos);
        camera.lookAt(curCamLook);
      } else {
        const ft = Math.min(1, (elapsed - IMPACT_SEC) / (LAND_SEC - IMPACT_SEC));

        // Explosive launch off the bat -> graceful hang-time near apex -> crisp parabolic drop into "a"
        const u = 0.65 * ft + 0.35 * (1 - Math.pow(1 - ft, 2.2));
        const arc = 4 * u * (1 - u); // Pure gravity parabola peaking at u = 0.5
        const arcHeight = 5.4;
        const arcDepth = -3.0;

        ball.position.lerpVectors(impactPos, finalLogoPos, u);
        ball.position.y += arc * arcHeight;
        ball.position.z += arc * arcDepth;

        // Instant broadcast cameraman reaction on launch, then smooth crane-up & right pan
        const camT = 1 - Math.pow(1 - ft, 1.85);
        const omtC = 1 - camT;
        curCamPos
          .set(0, 0, 0)
          .addScaledVector(camImpactPos, omtC * omtC)
          .addScaledVector(camCraneMidPos, 2 * omtC * camT)
          .addScaledVector(camEndPos, camT * camT);

        // Tactile micro-recoil right at bat-ball contact (first 0.11s)
        const hitAge = elapsed - IMPACT_SEC;
        if (hitAge < 0.11) {
          const st = hitAge / 0.11;
          const shake = (1 - st) * Math.sin(st * Math.PI * 3) * 0.028;
          curCamPos.y += shake;
          curCamPos.x -= shake * 0.5;
        }

        // Camera actively tracks the soaring moonshot so the ball stays in-frame across the entire arc,
        // then smoothly hands off to the steady sky framing for the final drop onto the Logo
        const baseLookT = 1 - Math.pow(1 - ft, 1.75);
        baseLookVec.lerpVectors(impactPos, camEndLook, baseLookT);
        const settleOut = 1 - smoothstep((ft - 0.58) / 0.38);
        const followWeight = 0.86 * Math.sin(Math.min(1, ft / 0.96) * Math.PI) * settleOut;
        trackLookVec.copy(ball.position);
        trackLookVec.y -= 0.72; // Frame the soaring ball proudly in the upper-third with generous sky headroom
        curCamLook.lerpVectors(baseLookVec, trackLookVec, followWeight);

        // Keep wide FOV during towering ascent, then smoothly telephoto zoom-in during parabolic descent
        const zoomT = smoothstep((ft - 0.48) / 0.52);
        const nextFov = baseFov + (zoomFov - baseFov) * zoomT;
        if (Math.abs(camera.fov - nextFov) > 0.01) {
          camera.fov = nextFov;
          camera.updateProjectionMatrix();
        }
        camera.position.copy(curCamPos);
        camera.lookAt(curCamLook);
        camera.updateMatrixWorld();

        // Viewport safety guard: guarantee the soaring baseball never clips outside the hero screen
        ballNdcVec.copy(ball.position).project(camera);
        const yOver = Math.max(0, ballNdcVec.y - 0.62, -0.7 - ballNdcVec.y);
        const xOver = Math.max(0, Math.abs(ballNdcVec.x) - 0.74);
        const maxOver = Math.max(yOver, xOver);
        if (maxOver > 0 && ft < 0.96) {
          const guardPull = Math.min(0.85, maxOver * 1.45) * (1 - smoothstep((ft - 0.86) / 0.1));
          curCamLook.lerp(ball.position, guardPull);
          camera.lookAt(curCamLook);
        }

        // Ball scale: slight natural perspective dip at distant apex, then smooth lock to exact Logo "a" size
        const baseScale = 1.38 * (1 - smoothstep(ft)) + finalTargetScale * smoothstep(ft);
        const apexDip = 1 - 0.12 * arc;
        const s = baseScale * apexDip;
        ball.scale.setScalar(s);

        // Realistic home-run backspin: brisk off the bat (~5.2 rev/s), then progressively slows
        // along the parabola (~1 rev/s at apex -> slow glide -> exact -8deg ')(' seam lock)
        if (!capturedImpactQuat) {
          impactBallQuat.copy(ball.quaternion);
          capturedImpactQuat = true;
        }
        const spinDecay = Math.pow(1 - ft, 3.4);
        const backspinRad = -Math.PI * 2 * 2.4 * spinDecay;
        const yawUnwindRad = Math.PI * 0.32 * spinDecay;
        spinEuler.set(backspinRad, yawUnwindRad, 0, "YXZ");
        spinOffsetQuat.setFromEuler(spinEuler);
        targetBallQuat.copy(camera.quaternion).multiply(seamTiltQuat).multiply(spinOffsetQuat);

        if (ft < 0.06) {
          ball.quaternion.slerpQuaternions(
            impactBallQuat,
            targetBallQuat,
            smoothstep(ft / 0.06)
          );
        } else {
          ball.quaternion.copy(targetBallQuat);
        }

        // Gold-red parabolic home-run comet trail (fades cleanly before landing)
        trailHistory.unshift(ball.position.clone());
        if (trailHistory.length > TRAIL_COUNT) trailHistory.pop();
        const trailFadeOut = ft > 0.76 ? 1 - (ft - 0.76) / 0.24 : 1;
        for (let i = 0; i < trailMeshes.length; i++) {
          const m = trailMeshes[i];
          const pos = trailHistory[i];
          if (!pos || trailFadeOut <= 0.01) {
            m.visible = false;
            continue;
          }
          m.visible = true;
          m.position.copy(pos);
          const falloff = 1 - i / TRAIL_COUNT;
          m.scale.setScalar(Math.max(0.2, falloff * s * 0.76));
          const mat = m.material as THREE.MeshBasicMaterial;
          mat.color.set(i / TRAIL_COUNT < 0.45 ? "#F59E0B" : "#DC2626");
          mat.opacity = falloff * 0.44 * trailFadeOut;
        }

        // Crisp golden impact shockwave ring
        if (hitAge < 0.32) {
          const fp = hitAge / 0.32;
          flashRing.lookAt(camera.position);
          flashRing.scale.setScalar(1 + fp * 5.8);
          (flashRing.material as THREE.MeshBasicMaterial).opacity = (1 - fp) * 0.82;
        } else {
          (flashRing.material as THREE.MeshBasicMaterial).opacity = 0;
        }
      }

      if (elapsed >= LAND_SEC && !landedTriggered) {
        landedTriggered = true;
        setIntroState((prev) => ({ ...prev, phase: "ball_landed" }));
      }

      if (elapsed >= UNFOLD_SEC && !unfoldTriggered) {
        unfoldTriggered = true;
        setIntroState((prev) => ({ ...prev, phase: "unfolding" }));
      }

      if (elapsed >= END_WEBGL_SEC) {
        if (!settledTriggered) {
          settledTriggered = true;
          setIntroState((prev) => ({ ...prev, phase: "settled" }));
        }
        cleanup();
        return;
      }

      renderer.render(scene, camera);
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return cleanup;
  }, []);

  const showBall = phase === "ball_landed" || phase === "unfolding" || phase === "settled";
  const unfolded = phase === "unfolding" || phase === "settled";
  const showWebGL = phase !== "settled";

  const scrollToContent = () => {
    const el = document.getElementById(HOME_CONTENT_SECTION_ID);
    el?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <section
      id="home-hero"
      className="relative flex min-h-[100svh] w-full flex-col items-center justify-center overflow-hidden bg-[#FAF8F5] px-4 text-[#1D3557]"
    >
      {/* 3D Batter Swing WebGL Stage (crossfades smoothly out right as the 2D ball takes over) */}
      {showWebGL && (
        <div
          ref={canvasHostRef}
          aria-hidden="true"
          className={`pointer-events-none absolute inset-0 transition-opacity duration-220 ${
            phase === "ball_landed" || phase === "unfolding" ? "opacity-0" : "opacity-100"
          }`}
        />
      )}

      {/* Centered Black-Ink Logo (unfolds left & right organically from the landed "a" baseball) */}
      <div className="relative z-10 flex w-full max-w-3xl flex-col items-center text-center">
        <BrandLogoMark
          showBall={showBall}
          unfolded={unfolded}
          animateUnfold={animateUnfold}
          baseballRef={logoBaseballRef}
          className="h-auto w-full max-w-[340px] sm:max-w-[520px]"
        />

        <motion.p
          initial={false}
          animate={unfolded ? { opacity: 1, y: 0 } : { opacity: 0, y: 8 }}
          transition={{
            duration: 0.45,
            delay: animateUnfold && unfolded ? 0.48 : 0,
            ease: [0.22, 1, 0.36, 1],
          }}
          className="mt-6 text-sm font-medium tracking-[0.18em] text-[#1D3557]/70 sm:text-base"
        >
          {SITE_CONFIG.slogan}
        </motion.p>
      </div>

      {/* Home Plate Scroll Down Prompt */}
      <motion.button
        type="button"
        onClick={scrollToContent}
        initial={false}
        animate={unfolded ? { opacity: 1 } : { opacity: 0 }}
        transition={{ duration: 0.45, delay: animateUnfold && unfolded ? 0.72 : 0 }}
        className={`group absolute bottom-[calc(2rem+env(safe-area-inset-bottom))] left-1/2 z-10 -translate-x-1/2 text-xs font-medium tracking-[0.2em] text-[#1D3557]/55 transition-colors hover:text-[#1D3557] ${
          unfolded ? "cursor-pointer" : "pointer-events-none"
        }`}
      >
        <motion.span
          animate={{ y: [0, 5, 0] }}
          transition={{ duration: 1.8, repeat: Infinity, ease: "easeInOut" }}
          className="flex flex-col items-center gap-2"
        >
          <span>向下滑动</span>
          <svg
            viewBox="0 0 24 24"
            className="h-5 w-5 transition-transform group-hover:scale-110"
            aria-hidden="true"
          >
            <polygon
              points="3.5,3 20.5,3 20.5,12.5 12,21 3.5,12.5"
              fill="#FFFFFF"
              stroke="#1D3557"
              strokeWidth="1.9"
              strokeLinejoin="round"
            />
          </svg>
        </motion.span>
      </motion.button>
    </section>
  );
}
