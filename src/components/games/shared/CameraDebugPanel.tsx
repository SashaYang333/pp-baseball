"use client";

import { useState } from "react";
import { Camera, Check, Copy, Move, RotateCcw, ChevronDown, ChevronUp } from "lucide-react";
import {
  applyCameraDebugValues,
  resetCameraDebugValues,
  setCameraDebugDragEnabled,
  useCameraDebug,
} from "@/lib/games/cameraDebug";

const AXIS_LABELS = ["X", "Y", "Z"] as const;

export function CameraDebugPanel() {
  const debug = useCameraDebug();
  const [collapsed, setCollapsed] = useState(false);
  const [copied, setCopied] = useState(false);

  if (!debug.enabled) return null;

  const updatePos = (axisIdx: number, val: number) => {
    const next: [number, number, number] = [...debug.position];
    next[axisIdx] = val;
    applyCameraDebugValues(next, debug.lookAt, debug.fov);
  };

  const updateLookAt = (axisIdx: number, val: number) => {
    const next: [number, number, number] = [...debug.lookAt];
    next[axisIdx] = val;
    applyCameraDebugValues(debug.position, next, debug.fov);
  };

  const updateFov = (val: number) => {
    applyCameraDebugValues(debug.position, debug.lookAt, val);
  };

  const copyParams = async () => {
    const payload = JSON.stringify(
      {
        mode: debug.mode,
        position: debug.position,
        lookAt: debug.lookAt,
        fov: debug.fov,
      },
      null,
      2
    );
    try {
      await navigator.clipboard.writeText(payload);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      // Fallback ignored if clipboard blocked
    }
  };

  return (
    <aside className="pointer-events-auto fixed right-3 top-16 z-50 w-72 rounded-2xl border border-cyan-400/40 bg-slate-950/90 p-3 text-xs text-slate-100 shadow-2xl backdrop-blur-md">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 font-bold text-cyan-300">
          <Camera className="h-4 w-4" />
          <span>视角调试 ({debug.mode})</span>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={resetCameraDebugValues}
            title="重置默认视角"
            className="rounded-lg border border-white/15 bg-white/10 p-1.5 text-slate-200 transition hover:bg-white/20"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            className="rounded-lg border border-white/15 bg-white/10 p-1.5 text-slate-200 transition hover:bg-white/20"
          >
            {collapsed ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronUp className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>

      {!collapsed && (
        <div className="mt-2.5 space-y-2.5">
          <button
            type="button"
            onClick={() => setCameraDebugDragEnabled(!debug.dragEnabled)}
            className={`flex w-full items-center justify-center gap-1.5 rounded-xl border px-3 py-1.5 font-semibold transition ${
              debug.dragEnabled
                ? "border-cyan-400/60 bg-cyan-500/20 text-cyan-200"
                : "border-white/15 bg-white/5 text-slate-300"
            }`}
          >
            <Move className="h-3.5 w-3.5" />
            <span>{debug.dragEnabled ? "鼠标拖拽旋转: 开启" : "鼠标拖拽旋转: 关闭"}</span>
          </button>

          {/* Position */}
          <div className="space-y-1">
            <div className="text-[11px] font-semibold text-slate-400">相机位置 (Position)</div>
            {AXIS_LABELS.map((axis, idx) => (
              <div key={`pos-${axis}`} className="flex items-center gap-2">
                <span className="w-3 font-mono text-slate-400">{axis}</span>
                <input
                  type="range"
                  min={-12}
                  max={12}
                  step={0.05}
                  value={debug.position[idx]}
                  onChange={(e) => updatePos(idx, parseFloat(e.target.value))}
                  className="h-1.5 flex-1 accent-cyan-400"
                />
                <input
                  type="number"
                  step={0.05}
                  value={debug.position[idx]}
                  onChange={(e) => updatePos(idx, parseFloat(e.target.value) || 0)}
                  className="w-14 rounded border border-white/15 bg-slate-900 px-1.5 py-0.5 font-mono text-[11px] text-white"
                />
              </div>
            ))}
          </div>

          {/* LookAt */}
          <div className="space-y-1">
            <div className="text-[11px] font-semibold text-slate-400">观察目标 (LookAt)</div>
            {AXIS_LABELS.map((axis, idx) => (
              <div key={`look-${axis}`} className="flex items-center gap-2">
                <span className="w-3 font-mono text-slate-400">{axis}</span>
                <input
                  type="range"
                  min={-12}
                  max={12}
                  step={0.05}
                  value={debug.lookAt[idx]}
                  onChange={(e) => updateLookAt(idx, parseFloat(e.target.value))}
                  className="h-1.5 flex-1 accent-amber-400"
                />
                <input
                  type="number"
                  step={0.05}
                  value={debug.lookAt[idx]}
                  onChange={(e) => updateLookAt(idx, parseFloat(e.target.value) || 0)}
                  className="w-14 rounded border border-white/15 bg-slate-900 px-1.5 py-0.5 font-mono text-[11px] text-white"
                />
              </div>
            ))}
          </div>

          {/* FOV */}
          <div className="flex items-center gap-2">
            <span className="w-8 text-[11px] font-semibold text-slate-400">FOV</span>
            <input
              type="range"
              min={20}
              max={90}
              step={1}
              value={debug.fov}
              onChange={(e) => updateFov(parseFloat(e.target.value))}
              className="h-1.5 flex-1 accent-emerald-400"
            />
            <span className="w-8 text-right font-mono text-[11px] text-emerald-300">
              {debug.fov}°
            </span>
          </div>

          {/* Copy JSON */}
          <button
            type="button"
            onClick={copyParams}
            className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-cyan-500 px-3 py-2 font-bold text-slate-950 transition hover:bg-cyan-400"
          >
            {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            <span>{copied ? "已复制视角参数！" : "复制视角参数"}</span>
          </button>
        </div>
      )}
    </aside>
  );
}
