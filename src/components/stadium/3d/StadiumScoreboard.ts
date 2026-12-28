import * as THREE from "three";
import { disposeObject3D } from "@/lib/three/dispose";
import { createMatteMaterial } from "@/lib/three/materials";
import type { ScoreboardAnalyticsDisplay, ScoreboardCountState } from "@/types/baseball";

export type { ScoreboardAnalyticsDisplay, ScoreboardCountState };

export interface StadiumScoreboardHandle {
  group: THREE.Group;
  setState: (state: ScoreboardCountState) => void;
  setHomeRunAnimation: (elapsed: number | null, isGrandSlam?: boolean) => void;
  setCelebrationBanner: (elapsed: number, mainText: string, subText: string) => void;
  setAnalyticsDisplay: (display: ScoreboardAnalyticsDisplay | null) => void;
  dispose: () => void;
}

const DEFAULT_AWAY_INNINGS = [0, 1, 0, 0, 1, 0, 0, 1, 0];
const DEFAULT_HOME_INNINGS = [1, 0, 0, 2, 0, 0, 1, 0, 1];

/**
 * Classic Ballpark Center-Field Scoreboard (中外野标准棒球记分板):
 * - Powered off (`active: false`) by default on non-count/non-score slides
 * - Computes exact R (total runs) strictly by summing the played inning boxes (TOP / BOT accurate)
 * - Standard B (3 lights), S (2 lights), O (2 lights) indicator bulbs
 */
export function createStadiumScoreboard3D(): StadiumScoreboardHandle {
  const group = new THREE.Group();
  group.position.set(0, 0, -19.8);

  const navyMat = createMatteMaterial("#1E293B", 0.78);
  const trimMat = createMatteMaterial("#0F172A", 0.82);
  const goldMat = createMatteMaterial("#FBBF24", 0.55);

  const boardW = 10.6;
  const boardH = 4.6;
  const boardCenterY = 4.15;

  for (const x of [-3.6, 3.6]) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.36, 4.2, 0.36), navyMat);
    pillar.position.set(x, 2.0, -0.24);
    pillar.castShadow = true;
    group.add(pillar);
  }

  const cabinet = new THREE.Mesh(new THREE.BoxGeometry(boardW, boardH, 0.42), trimMat);
  cabinet.position.set(0, boardCenterY, 0);
  cabinet.castShadow = true;
  group.add(cabinet);

  const goldTrim = new THREE.Mesh(new THREE.BoxGeometry(boardW + 0.18, 0.12, 0.48), goldMat);
  goldTrim.position.set(0, boardCenterY + boardH * 0.5 + 0.04, 0);
  group.add(goldTrim);

  const canvas = document.createElement("canvas");
  canvas.width = 1400;
  canvas.height = 608;
  const ctx = canvas.getContext("2d")!;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;

  const faceMat = new THREE.MeshBasicMaterial({ map: texture });
  const faceMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(boardW - 0.36, boardH - 0.36),
    faceMat
  );
  faceMesh.position.set(0, boardCenterY, 0.22);
  group.add(faceMesh);

  const bulbGeom = new THREE.SphereGeometry(0.16, 18, 14);
  const makeBulbGroup = (
    startX: number,
    y: number,
    count: number,
    onColor: string,
    offColor: string
  ) => {
    const bulbs: Array<{ mat: THREE.MeshStandardMaterial; on: string; off: string }> = [];
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshStandardMaterial({
        color: offColor,
        emissive: offColor,
        emissiveIntensity: 0.04,
        roughness: 0.35,
      });
      const mesh = new THREE.Mesh(bulbGeom, mat);
      mesh.position.set(startX + i * 0.52, y, 0.25);
      group.add(mesh);
      bulbs.push({ mat, on: onColor, off: offColor });
    }
    return bulbs;
  };

  const bulbY = 2.68;
  const ballBulbs = makeBulbGroup(-3.2, bulbY, 3, "#22C55E", "#141B26");
  const strikeBulbs = makeBulbGroup(0.15, bulbY, 2, "#FACC15", "#141B26");
  const outBulbs = makeBulbGroup(2.9, bulbY, 2, "#EF4444", "#141B26");

  const drawFace = (state: ScoreboardCountState) => {
    const isActive = Boolean(state.active);

    if (!isActive) {
      // Powered-off standby display (screen & LEDs turned off)
      ctx.fillStyle = "#060911";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.strokeStyle = "#141C2B";
      ctx.lineWidth = 4;
      ctx.strokeRect(20, 20, canvas.width - 40, canvas.height - 40);

      const colStart = 210;
      const innW = 84;
      const rheStart = colStart + 9 * innW + 24;
      const rheW = 92;

      ctx.fillStyle = "#1E293B";
      ctx.font = "bold 34px monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      for (let i = 0; i < 9; i++) {
        ctx.fillText(String(i + 1), colStart + i * innW + innW * 0.5, 78);
      }
      ["R", "H", "E"].forEach((lbl, idx) => {
        ctx.fillText(lbl, rheStart + idx * rheW + rheW * 0.5, 78);
      });

      [174, 276].forEach((rowY) => {
        ctx.font = "bold 36px monospace";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        for (let i = 0; i < 9; i++) {
          const bx = colStart + i * innW + 6;
          const bw = innW - 12;
          ctx.fillStyle = "#0A101C";
          ctx.fillRect(bx, rowY - 37, bw, 74);
          ctx.strokeStyle = "#162032";
          ctx.lineWidth = 2;
          ctx.strokeRect(bx, rowY - 37, bw, 74);
          ctx.fillStyle = "#334155";
          ctx.fillText("-", bx + bw * 0.5, rowY + 2);
        }
        for (let i = 0; i < 3; i++) {
          const bx = rheStart + i * rheW + 6;
          const bw = rheW - 12;
          ctx.fillStyle = "#0A101C";
          ctx.fillRect(bx, rowY - 37, bw, 74);
          ctx.strokeStyle = "#162032";
          ctx.lineWidth = 2;
          ctx.strokeRect(bx, rowY - 37, bw, 74);
          ctx.fillStyle = "#334155";
          ctx.fillText("-", bx + bw * 0.5, rowY + 2);
        }
      });

      ctx.font = "bold 64px monospace";
      ctx.textAlign = "right";
      ctx.fillStyle = "#1E293B";
      ctx.fillText("B", 232, 470);
      ctx.fillText("S", 686, 470);
      ctx.fillText("O", 1054, 470);

      texture.needsUpdate = true;
      return;
    }

    ctx.fillStyle = "#0B1220";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.strokeStyle = "#334155";
    ctx.lineWidth = 4;
    ctx.strokeRect(20, 20, canvas.width - 40, canvas.height - 40);

    const inn = Math.min(9, Math.max(1, state.inning ?? 1));
    const half = state.half ?? "TOP";

    const colStart = 210;
    const innW = 84;
    const rheStart = colStart + 9 * innW + 24;
    const rheW = 92;

    ctx.font = "bold 34px monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (let i = 0; i < 9; i++) {
      const cx = colStart + i * innW + innW * 0.5;
      ctx.fillStyle = i + 1 === inn ? "#FBBF24" : "#94A3B8";
      ctx.fillText(String(i + 1), cx, 78);
    }

    ["R", "H", "E"].forEach((lbl, idx) => {
      ctx.fillStyle = idx === 0 ? "#FBBF24" : "#CBD5E1";
      ctx.fillText(lbl, rheStart + idx * rheW + rheW * 0.5, 78);
    });

    const awayInns = state.awayInnings ?? DEFAULT_AWAY_INNINGS;
    const homeInns = state.homeInnings ?? DEFAULT_HOME_INNINGS;

    const awayPlayedCount = inn;
    const homePlayedCount = half === "BOT" ? inn : inn - 1;

    const awayRuns = awayInns.slice(0, awayPlayedCount).reduce((s, v) => s + (v || 0), 0);
    const homeRuns = homeInns.slice(0, homePlayedCount).reduce((s, v) => s + (v || 0), 0);

    const drawTeamRow = (
      rowY: number,
      label: string,
      teamColor: string,
      isCurrentHalf: boolean,
      playedCount: number,
      inns: number[],
      runs: number,
      hits: number,
      errors: number
    ) => {
      if (isCurrentHalf) {
        ctx.fillStyle = "#FACC15";
        ctx.font = "bold 28px system-ui, sans-serif";
        ctx.textAlign = "left";
        ctx.fillText(half === "TOP" ? "▲" : "▼", 36, rowY);
      }

      // Team color indicator bar (Away = Red, Home = Blue)
      ctx.fillStyle = teamColor;
      ctx.fillRect(68, rowY - 22, 8, 44);

      ctx.fillStyle = isCurrentHalf ? teamColor : "#94A3B8";
      ctx.font = "bold 36px system-ui, sans-serif";
      ctx.textAlign = "left";
      ctx.fillText(label, 86, rowY);

      ctx.textAlign = "center";
      ctx.font = "bold 36px monospace";
      for (let i = 0; i < 9; i++) {
        const bx = colStart + i * innW + 6;
        const bw = innW - 12;
        const bh = 74;
        const isCurrentCell = i + 1 === inn && isCurrentHalf;
        ctx.fillStyle = isCurrentCell ? "#1E3A5F" : "#151F32";
        ctx.fillRect(bx, rowY - bh * 0.5, bw, bh);
        ctx.strokeStyle = isCurrentCell ? "#FBBF24" : "#283548";
        ctx.lineWidth = 2.5;
        ctx.strokeRect(bx, rowY - bh * 0.5, bw, bh);

        const played = i < playedCount;
        ctx.fillStyle = played ? "#F8FAFC" : "#475569";
        ctx.fillText(played ? String(inns[i] ?? 0) : "-", bx + bw * 0.5, rowY + 2);
      }

      [runs, hits, errors].forEach((val, idx) => {
        const bx = rheStart + idx * rheW + 6;
        const bw = rheW - 12;
        const bh = 74;
        ctx.fillStyle = idx === 0 ? "#1F2937" : "#151F32";
        ctx.fillRect(bx, rowY - bh * 0.5, bw, bh);
        ctx.strokeStyle = idx === 0 ? "#FBBF24" : "#334155";
        ctx.lineWidth = 2.5;
        ctx.strokeRect(bx, rowY - bh * 0.5, bw, bh);

        ctx.fillStyle = idx === 0 ? "#FACC15" : "#E2E8F0";
        ctx.fillText(String(val), bx + bw * 0.5, rowY + 2);
      });
    };

    drawTeamRow(
      174,
      "客队",
      "#EF4444",
      half === "TOP",
      awayPlayedCount,
      awayInns,
      awayRuns,
      Math.max(awayRuns, state.awayHits ?? awayRuns + 2),
      state.awayErrors ?? 0
    );
    drawTeamRow(
      276,
      "主队",
      "#3B82F6",
      half === "BOT",
      homePlayedCount,
      homeInns,
      homeRuns,
      Math.max(homeRuns, state.homeHits ?? homeRuns + 2),
      state.homeErrors ?? 0
    );

    ctx.strokeStyle = "#334155";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(42, 360);
    ctx.lineTo(canvas.width - 42, 360);
    ctx.stroke();

    ctx.font = "bold 64px monospace";
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";

    ctx.fillStyle = "#4ADE80";
    ctx.fillText("B", 232, 470);

    ctx.fillStyle = "#FACC15";
    ctx.fillText("S", 686, 470);

    ctx.fillStyle = "#F87171";
    ctx.fillText("O", 1054, 470);

    texture.needsUpdate = true;
  };

  const setState = (state: ScoreboardCountState) => {
    drawFace(state);
    const active = Boolean(state.active);
    const balls = active ? Math.min(3, Math.max(0, state.balls)) : 0;
    const strikes = active ? Math.min(2, Math.max(0, state.strikes)) : 0;
    const outs = active ? Math.min(2, Math.max(0, state.outs)) : 0;

    ballBulbs.forEach((b, idx) => {
      const lit = active && idx < balls;
      b.mat.color.set(lit ? b.on : b.off);
      b.mat.emissive.set(lit ? b.on : b.off);
      b.mat.emissiveIntensity = lit ? 1.25 : 0.03;
    });
    strikeBulbs.forEach((b, idx) => {
      const lit = active && idx < strikes;
      b.mat.color.set(lit ? b.on : b.off);
      b.mat.emissive.set(lit ? b.on : b.off);
      b.mat.emissiveIntensity = lit ? 1.25 : 0.03;
    });
    outBulbs.forEach((b, idx) => {
      const lit = active && idx < outs;
      b.mat.color.set(lit ? b.on : b.off);
      b.mat.emissive.set(lit ? b.on : b.off);
      b.mat.emissiveIntensity = lit ? 1.25 : 0.03;
    });
  };

  const setHomeRunAnimation = (elapsed: number | null, isGrandSlam = false) => {
    if (elapsed === null) return;

    const w = canvas.width;
    const h = canvas.height;
    const pulse = 0.5 + 0.5 * Math.sin(elapsed * 8.0);
    const flash = Math.floor(elapsed * 6) % 2 === 0;

    // Glowing stadium jumbotron background
    const bgGrad = ctx.createLinearGradient(0, 0, w, h);
    bgGrad.addColorStop(0, "#0B162C");
    bgGrad.addColorStop(0.5, flash ? "#1D3557" : "#24193B");
    bgGrad.addColorStop(1, "#0B162C");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    // Animated marquee border lights
    ctx.strokeStyle = flash ? "#F59E0B" : "#E63946";
    ctx.lineWidth = 8;
    ctx.strokeRect(14, 14, w - 28, h - 28);

    const bulbStep = 48;
    for (let x = 28; x <= w - 28; x += bulbStep) {
      const lit = (Math.floor(x / bulbStep) + Math.floor(elapsed * 10)) % 2 === 0;
      ctx.fillStyle = lit ? "#FBBF24" : "#E63946";
      ctx.beginPath();
      ctx.arc(x, 26, 5.5, 0, Math.PI * 2);
      ctx.arc(x, h - 26, 5.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Radiating celebration streaks
    ctx.save();
    ctx.translate(w * 0.5, h * 0.46);
    for (let i = 0; i < 12; i++) {
      const ang = (i / 12) * Math.PI * 2 + elapsed * 0.6;
      ctx.strokeStyle = i % 2 === 0 ? "rgba(251, 191, 36, 0.25)" : "rgba(230, 57, 70, 0.25)";
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(Math.cos(ang) * 90, Math.sin(ang) * 45);
      ctx.lineTo(Math.cos(ang) * (220 + pulse * 60), Math.sin(ang) * (110 + pulse * 30));
      ctx.stroke();
    }
    ctx.restore();

    const headline = isGrandSlam ? "GRAND SLAM!" : "HOME RUN!";
    const chars = isGrandSlam ? ["满", "贯", "炮"] : ["全", "垒", "打"];

    // Crisp White / Gold headline with dark outline so it never clashes with background characters
    ctx.save();
    ctx.translate(w * 0.5, h * 0.48);
    const scale = 1 + pulse * 0.06;
    ctx.scale(scale, scale);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "900 136px sans-serif";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#081020";
    ctx.lineWidth = 16;
    ctx.strokeText(headline, 0, 0);
    ctx.fillStyle = flash ? "#FBBF24" : "#FFFFFF";
    ctx.fillText(headline, 0, 0);
    ctx.restore();

    // Animated glowing highlight wave for "本 垒 打" / "满 贯 炮"
    const activeChar = Math.floor(elapsed * 4.5) % 3;
    ctx.save();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "900 240px sans-serif";
    chars.forEach((ch, idx) => {
      const isLit = idx === activeChar;
      ctx.shadowColor = isLit ? "#FBBF24" : "#E63946";
      ctx.shadowBlur = isLit ? 38 : 16;
      ctx.fillStyle = isLit
        ? `rgba(251, 191, 36, ${0.42 + 0.18 * pulse})`
        : `rgba(255, 255, 255, ${0.18 + 0.1 * pulse})`;
      ctx.fillText(ch, w * 0.5 + (idx - 1) * 340, h * 0.48);
    });
    ctx.restore();

    texture.needsUpdate = true;

    // Chase-light animation on B-S-O bulbs
    const step = Math.floor(elapsed * 8);
    ballBulbs.forEach((b, idx) => {
      const lit = (idx + step) % 2 === 0;
      b.mat.color.set(lit ? b.on : b.off);
      b.mat.emissive.set(lit ? b.on : b.off);
      b.mat.emissiveIntensity = lit ? 1.4 : 0.05;
    });
    strikeBulbs.forEach((b, idx) => {
      const lit = (idx + step + 1) % 2 === 0;
      b.mat.color.set(lit ? b.on : b.off);
      b.mat.emissive.set(lit ? b.on : b.off);
      b.mat.emissiveIntensity = lit ? 1.4 : 0.05;
    });
    outBulbs.forEach((b, idx) => {
      const lit = (idx + step) % 2 === 0;
      b.mat.color.set(lit ? b.on : b.off);
      b.mat.emissive.set(lit ? b.on : b.off);
      b.mat.emissiveIntensity = lit ? 1.4 : 0.05;
    });
  };

  const setCelebrationBanner = (elapsed: number, mainText: string, subText: string) => {
    const w = canvas.width;
    const h = canvas.height;
    const pulse = 0.5 + 0.5 * Math.sin(elapsed * 7.0);
    const flash = Math.floor(elapsed * 5) % 2 === 0;

    const bgGrad = ctx.createLinearGradient(0, 0, w, h);
    bgGrad.addColorStop(0, "#0B162C");
    bgGrad.addColorStop(0.5, flash ? "#1D3557" : "#172B4D");
    bgGrad.addColorStop(1, "#0B162C");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = flash ? "#F59E0B" : "#10B981";
    ctx.lineWidth = 8;
    ctx.strokeRect(14, 14, w - 28, h - 28);

    const bulbStep = 48;
    for (let x = 28; x <= w - 28; x += bulbStep) {
      const lit = (Math.floor(x / bulbStep) + Math.floor(elapsed * 10)) % 2 === 0;
      ctx.fillStyle = lit ? "#FBBF24" : "#34D399";
      ctx.beginPath();
      ctx.arc(x, 26, 5.5, 0, Math.PI * 2);
      ctx.arc(x, h - 26, 5.5, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.save();
    ctx.translate(w * 0.5, h * 0.42);
    for (let i = 0; i < 12; i++) {
      const ang = (i / 12) * Math.PI * 2 + elapsed * 0.5;
      ctx.strokeStyle = i % 2 === 0 ? "rgba(251, 191, 36, 0.22)" : "rgba(52, 211, 153, 0.22)";
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(Math.cos(ang) * 90, Math.sin(ang) * 45);
      ctx.lineTo(Math.cos(ang) * (220 + pulse * 55), Math.sin(ang) * (110 + pulse * 28));
      ctx.stroke();
    }
    ctx.restore();

    ctx.save();
    ctx.translate(w * 0.5, h * 0.4);
    const scale = 1 + pulse * 0.05;
    ctx.scale(scale, scale);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "900 124px sans-serif";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#081020";
    ctx.lineWidth = 14;
    ctx.strokeText(mainText, 0, 0);
    ctx.fillStyle = flash ? "#FBBF24" : "#FFFFFF";
    ctx.fillText(mainText, 0, 0);
    ctx.restore();

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "bold 46px sans-serif";
    ctx.fillStyle = "#A7F3D0";
    ctx.fillText(subText, w * 0.5, h * 0.72);

    texture.needsUpdate = true;

    const step = Math.floor(elapsed * 8);
    ballBulbs.forEach((b, idx) => {
      const lit = (idx + step) % 2 === 0;
      b.mat.color.set(lit ? b.on : b.off);
      b.mat.emissive.set(lit ? b.on : b.off);
      b.mat.emissiveIntensity = lit ? 1.4 : 0.05;
    });
    strikeBulbs.forEach((b, idx) => {
      const lit = (idx + step + 1) % 2 === 0;
      b.mat.color.set(lit ? b.on : b.off);
      b.mat.emissive.set(lit ? b.on : b.off);
      b.mat.emissiveIntensity = lit ? 1.4 : 0.05;
    });
    outBulbs.forEach((b, idx) => {
      const lit = (idx + step) % 2 === 0;
      b.mat.color.set(lit ? b.on : b.off);
      b.mat.emissive.set(lit ? b.on : b.off);
      b.mat.emissiveIntensity = lit ? 1.4 : 0.05;
    });
  };

  const setAnalyticsDisplay = (display: ScoreboardAnalyticsDisplay | null) => {
    if (!display) {
      setState({ active: false, balls: 0, strikes: 0, outs: 0 });
      return;
    }

    const w = canvas.width;
    const h = canvas.height;
    const accent = display.accentColor ?? "#38BDF8";

    const bgGrad = ctx.createLinearGradient(0, 0, w, h);
    bgGrad.addColorStop(0, "#081020");
    bgGrad.addColorStop(0.55, "#0F1E38");
    bgGrad.addColorStop(1, "#081020");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = "#334155";
    ctx.lineWidth = 5;
    ctx.strokeRect(20, 20, w - 40, h - 40);

    // Top Header Bar
    ctx.fillStyle = "#152542";
    ctx.fillRect(36, 36, w - 72, 92);
    ctx.fillStyle = accent;
    ctx.fillRect(36, 36, 12, 92);

    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.font = "bold 36px monospace";
    ctx.fillStyle = accent;
    ctx.fillText(display.code, 72, 82);

    const codeWidth = ctx.measureText(display.code).width;
    ctx.font = "bold 40px system-ui, sans-serif";
    ctx.fillStyle = "#F8FAFC";
    ctx.fillText(display.title, 96 + codeWidth, 82);

    // Tier Pill on Top-Right
    ctx.font = "bold 30px system-ui, sans-serif";
    const tierW = Math.max(210, ctx.measureText(display.tierLabel).width + 56);
    const tierX = w - 60 - tierW;
    ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
    ctx.fillRect(tierX, 52, tierW, 60);
    ctx.strokeStyle = display.tierColor;
    ctx.lineWidth = 3;
    ctx.strokeRect(tierX, 52, tierW, 60);
    ctx.fillStyle = display.tierColor;
    ctx.textAlign = "center";
    ctx.fillText(display.tierLabel, tierX + tierW * 0.5, 83);

    // Huge LED Numeric Readout
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "900 176px monospace";
    ctx.shadowColor = display.tierColor;
    ctx.shadowBlur = 24;
    ctx.fillStyle = "#FFFFFF";
    ctx.fillText(display.valueText, w * 0.5, 282);
    ctx.shadowBlur = 0;

    // Formula Strip
    ctx.fillStyle = "#0A1426";
    ctx.fillRect(60, 404, w - 120, 74);
    ctx.strokeStyle = "#1E3A5F";
    ctx.lineWidth = 2;
    ctx.strokeRect(60, 404, w - 120, 74);
    ctx.font = "bold 32px system-ui, monospace";
    ctx.fillStyle = "#E2E8F0";
    ctx.fillText(display.formulaText, w * 0.5, 442);

    // Benchmark Footer
    ctx.font = "bold 28px system-ui, sans-serif";
    ctx.fillStyle = "#94A3B8";
    ctx.fillText(display.benchmarkText, w * 0.5, 536);

    texture.needsUpdate = true;

    // Light bulbs softly reflect tier accent
    ballBulbs.forEach((b) => {
      b.mat.color.set("#22C55E");
      b.mat.emissive.set("#22C55E");
      b.mat.emissiveIntensity = 0.65;
    });
    strikeBulbs.forEach((b) => {
      b.mat.color.set("#FACC15");
      b.mat.emissive.set("#FACC15");
      b.mat.emissiveIntensity = 0.65;
    });
    outBulbs.forEach((b) => {
      b.mat.color.set("#EF4444");
      b.mat.emissive.set("#EF4444");
      b.mat.emissiveIntensity = 0.65;
    });
  };

  // Default off until a scoreboard-relevant slide or inspector turns it on
  setState({ active: false, balls: 0, strikes: 0, outs: 0 });

  return {
    group,
    setState,
    setHomeRunAnimation,
    setCelebrationBanner,
    setAnalyticsDisplay,
    dispose: () => {
      disposeObject3D(group);
      texture.dispose();
    },
  };
}
