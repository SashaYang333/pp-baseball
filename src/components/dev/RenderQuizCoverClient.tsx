"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import {
  createBaseball3D,
  createBaseballPawn,
  createBat3D,
  setPawnPose,
  updatePawnAnimation,
} from "@/components/characters/3d";
import { createStadiumBleachers3D } from "@/components/stadium/3d/StadiumBleachers";
import { FIELD_COORDS, createStadiumField3D } from "@/components/stadium/3d/StadiumField";
import { createStadiumScoreboard3D } from "@/components/stadium/3d/StadiumScoreboard";
import {
  createSafeWebGLRenderer,
  disposeObject3D,
  disposeRenderer,
} from "@/lib/three/dispose";

type CoverSceneMode = "quiz" | "games";

function faceAngle(from: [number, number, number], to: [number, number, number]): number {
  return Math.atan2(to[0] - from[0], to[2] - from[2]);
}

function evalFlyBallArc(u: number): THREE.Vector3 {
  const start = new THREE.Vector3(0, 0.88, -0.08);
  const end = new THREE.Vector3(4.65, 0.22, -14.15);
  const peakHeight = 2.45;
  const pos = new THREE.Vector3().lerpVectors(start, end, u);
  pos.y += Math.sin(u * Math.PI) * peakHeight;
  return pos;
}

export function RenderQuizCoverClient() {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const [rendered, setRendered] = useState(false);
  const [webglError, setWebglError] = useState<string | null>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const params = new URLSearchParams(window.location.search);
    const mode: CoverSceneMode = params.get("scene") === "games" ? "games" : "quiz";

    const width = 1600;
    const height = 1000;

    const scene = new THREE.Scene();
    const bgHex = mode === "quiz" ? "#EDF3F8" : "#F2F6FA";
    scene.background = new THREE.Color(bgHex);
    scene.fog = new THREE.Fog(bgHex, 44, 96);

    const camera = new THREE.PerspectiveCamera(
      mode === "games" ? 33 : 40,
      width / height,
      0.1,
      160
    );

    let rafId = 0;
    let contextLost = false;
    const renderRef: { fn: (() => void) | null } = { fn: null };

    const safeRenderer = createSafeWebGLRenderer(
      host,
      {
        antialias: true,
        preserveDrawingBuffer: true,
        powerPreference: "high-performance",
      },
      {
        onContextLost: () => {
          contextLost = true;
          cancelAnimationFrame(rafId);
          rafId = 0;
          setWebglError("WebGL 上下文已中断，正在等待恢复…");
          setRendered(true);
        },
        onContextRestored: () => {
          contextLost = false;
          setWebglError(null);
          renderRef.fn?.();
        },
      }
    );

    if (!safeRenderer) {
      const errRaf = requestAnimationFrame(() => {
        setWebglError("当前浏览器环境暂不支持 WebGL 3D 渲染。");
        setRendered(true);
      });
      return () => cancelAnimationFrame(errRaf);
    }

    const { renderer, detachContextListeners } = safeRenderer;
    renderer.setPixelRatio(1);
    renderer.setSize(width, height, false);
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    renderer.domElement.style.display = "block";
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.04;
    host.appendChild(renderer.domElement);

    const hemiLight = new THREE.HemisphereLight("#FFFFFF", "#8DB596", 0.96);
    scene.add(hemiLight);

    const dirLight = new THREE.DirectionalLight("#FFF8EC", 1.38);
    dirLight.position.set(10, 19, 12);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.set(2048, 2048);
    dirLight.shadow.camera.near = 2;
    dirLight.shadow.camera.far = 55;
    const d = 19;
    dirLight.shadow.camera.left = -d;
    dirLight.shadow.camera.right = d;
    dirLight.shadow.camera.top = d;
    dirLight.shadow.camera.bottom = -d;
    dirLight.shadow.bias = -0.0005;
    scene.add(dirLight);

    const rimLight = new THREE.DirectionalLight("#BAE6FD", 0.48);
    rimLight.position.set(-12, 9, -14);
    scene.add(rimLight);

    const extraDisposers: Array<() => void> = [];

    if (mode === "games") {
      // Faithfully reproduces homepage module-games.png (1st-base side view of home plate vs pitcher's mound)
      camera.fov = 33;
      camera.updateProjectionMatrix();
      camera.position.set(8.05, 2.45, 2.15);
      camera.lookAt(-0.2, 0.56, -0.95);

      const field = createStadiumField3D();
      extraDisposers.push(() => field.dispose());
      // Keep clean open sky above right outfield wall (matching original module-games.png)
      field.group.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh;
          const geom = mesh.geometry;
          geom.computeBoundingBox();
          if (geom.boundingBox && geom.boundingBox.max.y - geom.boundingBox.min.y > 3.2) {
            mesh.visible = false;
          }
        }
      });
      scene.add(field.group);

      // Pitcher on mound releasing pitch toward home
      const pitcher = createBaseballPawn({
        role: "pitcher",
        team: "defense",
        pose: "action",
        hasBall: false,
        skinColor: "#E8A476",
      });
      pitcher.root.position.copy(FIELD_COORDS.mound);
      pitcher.root.rotation.y = 0;
      setPawnPose(pitcher, "action");
      pitcher.rightHandAnchor.position.set(-0.22, 0.48, 0.56);
      pitcher.leftHandAnchor.position.set(0.28, 0.44, 0.34);
      scene.add(pitcher.root);

      // Batter in right-handed batter's box facing home plate, head turned watching incoming pitch
      const batter = createBaseballPawn({
        role: "batter",
        team: "offense",
        pose: "idle",
        skinColor: "#E8A476",
      });
      batter.root.position.set(-0.74, 0, -0.05);
      batter.root.rotation.y = Math.PI * 0.5;
      setPawnPose(batter, "idle");
      batter.headGroup.rotation.y = 0.68;
      scene.add(batter.root);

      // Catcher crouched behind home plate receiving pitch
      const catcher = createBaseballPawn({
        role: "catcher",
        team: "defense",
        pose: "action",
        hasBall: false,
        skinColor: "#E8A476",
      });
      catcher.root.position.set(0, 0, 1.32);
      catcher.root.rotation.y = Math.PI;
      setPawnPose(catcher, "action");
      scene.add(catcher.root);

      // Plate umpire behind catcher
      const umpire = createBaseballPawn({
        role: "umpire",
        team: "umpire",
        pose: "idle",
        skinColor: "#DDA176",
      });
      umpire.root.position.set(0, 0, 2.08);
      umpire.root.rotation.y = Math.PI;
      setPawnPose(umpire, "idle");
      scene.add(umpire.root);

      // Incoming pitch + soft white trail dots + single crisp ground shadow
      const pitchBall = createBaseball3D(1.52);
      pitchBall.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          obj.castShadow = false;
        }
      });
      pitchBall.position.set(0, 0.86, -2.05);
      pitchBall.rotation.set(0.25, 0.5, 0.35);
      scene.add(pitchBall);

      const ballShadow = new THREE.Mesh(
        new THREE.CircleGeometry(0.13, 24),
        new THREE.MeshBasicMaterial({
          color: "#0F3D24",
          transparent: true,
          opacity: 0.48,
          depthWrite: false,
        })
      );
      ballShadow.rotation.x = -Math.PI / 2;
      ballShadow.position.set(0, 0.022, -2.05);
      scene.add(ballShadow);

      for (let i = 1; i <= 3; i++) {
        const dot = new THREE.Mesh(
          new THREE.SphereGeometry(0.056 - i * 0.008, 14, 10),
          new THREE.MeshBasicMaterial({
            color: "#F8FAFC",
            transparent: true,
            opacity: 0.54 - i * 0.14,
          })
        );
        dot.position.set(0, 0.86 + i * 0.015, -2.05 - i * 0.42);
        scene.add(dot);
      }
    } else {
      // High overhead view slightly tilted down ("球场俯瞰图，视角偏下一点点")
      camera.position.set(0, 12.3, 12.7);
      camera.lookAt(0, 0.72, -7.8);

      // Stadium field, bleachers & powered-on scoreboard (3-1 count, 1 Out)
      const field = createStadiumField3D();
      const bleachers = createStadiumBleachers3D();
      const scoreboard = createStadiumScoreboard3D();
      extraDisposers.push(
        () => field.dispose(),
        () => bleachers.dispose(),
        () => scoreboard.dispose()
      );
      scoreboard.setState({
        active: true,
        inning: 6,
        half: "BOT",
        balls: 3,
        strikes: 1,
        outs: 1,
        awayInnings: [0, 1, 0, 1, 0, 0, 0, 0, 0],
        homeInnings: [0, 0, 1, 0, 1, 0, 0, 0, 0],
        awayHits: 5,
        homeHits: 6,
        awayErrors: 0,
        homeErrors: 0,
      });
      bleachers.update(0.4);
      scene.add(field.group, bleachers.group, scoreboard.group);

      // Actors helper
      const spawnPawn = (opts: {
        role: "pitcher" | "catcher" | "fielder" | "batter" | "runner" | "umpire";
        team?: "offense" | "defense" | "umpire";
        pos: [number, number, number];
        lookTarget: [number, number, number];
        pose: "idle" | "action" | "run";
        runPhase?: number;
        skinColor?: string;
        headYaw?: number;
        headPitch?: number;
      }) => {
        const rig = createBaseballPawn({
          role: opts.role,
          team: opts.team,
          pose: opts.pose,
          skinColor: opts.skinColor,
        });
        setPawnPose(rig, opts.pose);
        if (opts.pose === "run" && opts.runPhase !== undefined) {
          updatePawnAnimation(rig, opts.runPhase, 0);
        }
        if (opts.headYaw !== undefined) rig.headGroup.rotation.y += opts.headYaw;
        if (opts.headPitch !== undefined) rig.headGroup.rotation.x += opts.headPitch;

        rig.root.position.set(...opts.pos);
        rig.root.rotation.y = faceAngle(opts.pos, opts.lookTarget);
        scene.add(rig.root);
        return rig;
      };

      const flyLanding: [number, number, number] = [4.65, 0, -14.15];
      const ballPosNow = evalFlyBallArc(0.62);

      // --- Offense: Runners on 1B & 3B + Batter running down 1B line ---
      // 3B Runner: tagging up right on 3B facing Home, head glancing toward right-center catch
      const r3 = spawnPawn({
        role: "runner",
        team: "offense",
        pos: [-4.5, 0, -4.5],
        lookTarget: [0, 0, 0],
        pose: "action",
        skinColor: "#E8A476",
        headYaw: 0.72,
        headPitch: -0.14,
      });
      r3.bodyPivot.rotation.x = 0.13;

      // 1B Runner: halfway read off 1B toward 2B watching the outfield catch
      spawnPawn({
        role: "runner",
        team: "offense",
        pos: [2.85, 0, -6.15],
        lookTarget: [ballPosNow.x, 0, ballPosNow.z],
        pose: "action",
        skinColor: "#DDA176",
        headPitch: -0.16,
      });

      // Batter: dropped bat + sprinting toward 1B
      spawnPawn({
        role: "batter",
        team: "offense",
        pos: [1.95, 0, -1.95],
        lookTarget: [4.5, 0, -4.5],
        pose: "run",
        runPhase: 0.18,
        skinColor: "#F3C19D",
        headYaw: 0.36,
        headPitch: -0.12,
      });

      const droppedBat = createBat3D();
      droppedBat.position.set(0.62, 0.035, -0.35);
      droppedBat.rotation.set(Math.PI * 0.5, 0, -Math.PI * 0.35);
      scene.add(droppedBat);

      // --- Home Umpire centered directly behind home plate ("本垒板正后方") ---
      spawnPawn({
        role: "umpire",
        team: "umpire",
        pos: [0, 0, 1.42],
        lookTarget: flyLanding,
        pose: "idle",
        skinColor: "#DDA176",
        headPitch: -0.1,
      });

      // --- Defense (9 fielders in proper fly-ball positioning) ---
      spawnPawn({
        role: "fielder",
        team: "defense",
        pos: [6.45, 0, -12.95],
        lookTarget: flyLanding,
        pose: "run",
        runPhase: 0.58,
        skinColor: "#E8A476",
        headPitch: -0.22,
      }); // RF converging
      spawnPawn({
        role: "fielder",
        team: "defense",
        pos: [1.85, 0, -14.1],
        lookTarget: flyLanding,
        pose: "run",
        runPhase: 0.24,
        skinColor: "#F3C19D",
        headPitch: -0.22,
      }); // CF backing up / converging
      spawnPawn({
        role: "fielder",
        team: "defense",
        pos: [-6.4, 0, -11.6],
        lookTarget: flyLanding,
        pose: "action",
        skinColor: "#C98757",
        headPitch: -0.14,
      }); // LF shifting inward

      spawnPawn({
        role: "fielder",
        team: "defense",
        pos: [2.75, 0, -9.85],
        lookTarget: flyLanding,
        pose: "action",
        skinColor: "#DDA176",
        headPitch: -0.15,
      }); // 2B as relay/cutoff man
      spawnPawn({
        role: "fielder",
        team: "defense",
        pos: [-0.15, 0, -8.85],
        lookTarget: flyLanding,
        pose: "action",
        skinColor: "#F3C19D",
        headPitch: -0.14,
      }); // SS covering 2B bag
      spawnPawn({
        role: "fielder",
        team: "defense",
        pos: [4.85, 0, -5.05],
        lookTarget: flyLanding,
        pose: "action",
        skinColor: "#E8A476",
        headPitch: -0.12,
      }); // 1B holding near 1st
      spawnPawn({
        role: "fielder",
        team: "defense",
        pos: [-3.45, 0, -5.15],
        lookTarget: flyLanding,
        pose: "action",
        skinColor: "#C98757",
        headPitch: -0.12,
      }); // 3B holding near 3rd
      spawnPawn({
        role: "pitcher",
        team: "defense",
        pos: [-1.45, 0, -3.55],
        lookTarget: flyLanding,
        pose: "action",
        skinColor: "#F3C19D",
        headPitch: -0.15,
      }); // Pitcher backing up 3B/Home line
      spawnPawn({
        role: "catcher",
        team: "defense",
        pos: [0, 0, -0.35],
        lookTarget: flyLanding,
        pose: "idle",
        skinColor: "#E8A476",
        headPitch: -0.12,
      }); // Catcher ready in front of home plate

      // --- Baseball in high flight + shadow + dotted flight arc ---
      const ball = createBaseball3D(1.75);
      ball.position.copy(ballPosNow);
      ball.rotation.set(0.4, 0.8, 0.25);
      scene.add(ball);

      const ballShadow = new THREE.Mesh(
        new THREE.CircleGeometry(0.26, 24),
        new THREE.MeshBasicMaterial({
          color: "#0F3D24",
          transparent: true,
          opacity: 0.44,
          depthWrite: false,
        })
      );
      ballShadow.rotation.x = -Math.PI / 2;
      ballShadow.position.set(ballPosNow.x, 0.025, ballPosNow.z);
      scene.add(ballShadow);

      for (let i = 0; i < 12; i++) {
        const frac = i / 11;
        const u = 0.12 + frac * 0.45;
        const pt = evalFlyBallArc(u);
        const r = 0.045 + frac * 0.04;
        const dot = new THREE.Mesh(
          new THREE.SphereGeometry(r, 14, 10),
          new THREE.MeshBasicMaterial({
            color: "#F59E0B",
            transparent: true,
            opacity: 0.16 + frac * 0.62,
          })
        );
        dot.position.copy(pt);
        scene.add(dot);
      }

      for (let i = 0; i < 6; i++) {
        const frac = i / 5;
        const u = 0.68 + frac * 0.28;
        const pt = evalFlyBallArc(u);
        const dot = new THREE.Mesh(
          new THREE.SphereGeometry(0.055, 12, 10),
          new THREE.MeshBasicMaterial({
            color: "#FFFFFF",
            transparent: true,
            opacity: 0.68 - frac * 0.28,
          })
        );
        dot.position.copy(pt);
        scene.add(dot);
      }

      const landingRing = new THREE.Mesh(
        new THREE.RingGeometry(0.42, 0.56, 36),
        new THREE.MeshBasicMaterial({
          color: "#FFFFFF",
          transparent: true,
          opacity: 0.65,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      landingRing.rotation.x = -Math.PI / 2;
      landingRing.position.set(flyLanding[0], 0.025, flyLanding[2]);
      scene.add(landingRing);
    }

    const renderCover = () => {
      if (contextLost) return;
      renderer.render(scene, camera);
      rafId = requestAnimationFrame(() => {
        if (contextLost) return;
        renderer.render(scene, camera);
        setRendered(true);
      });
    };
    renderRef.fn = renderCover;
    renderCover();

    return () => {
      cancelAnimationFrame(rafId);
      renderRef.fn = null;
      detachContextListeners();
      extraDisposers.forEach((disposeFn) => disposeFn());
      disposeObject3D(scene);
      disposeRenderer(renderer, host);
    };
  }, []);

  return (
    <div
      data-rendered={rendered ? "true" : "false"}
      className="fixed inset-0 z-[200] h-screen w-screen overflow-hidden bg-[#EDF3F8]"
    >
      <style>{`nextjs-portal { display: none !important; opacity: 0 !important; }`}</style>
      <div ref={hostRef} className="h-full w-full" />
      {webglError && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#EDF3F8]/95 px-6 text-center text-sm font-medium text-[#1D3557]">
          {webglError}
        </div>
      )}
    </div>
  );
}
