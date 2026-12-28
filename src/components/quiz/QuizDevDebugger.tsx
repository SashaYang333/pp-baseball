"use client";

import { useState, type RefObject } from "react";
import {
  Bug,
  Camera,
  Check,
  Copy,
  Grid3X3,
  Pause,
  Play,
  Upload,
} from "lucide-react";
import { validateQuizQuestion } from "@/lib/quiz/validator";
import type { QuizQuestionItem } from "@/lib/quiz/types";
import type { Quiz3DHandle, QuizPlaybackTelemetry } from "./3d/Quiz3DCanvas";

interface QuizDevDebuggerProps {
  question: QuizQuestionItem;
  telemetry: QuizPlaybackTelemetry | null;
  canvasRef: RefObject<Quiz3DHandle | null>;
  showGrid: boolean;
  onToggleGrid: () => void;
  pickedCoord: [number, number, number] | null;
  onApplyOverrideQuestion: (q: QuizQuestionItem) => void;
}

export function QuizDevDebugger({
  question,
  telemetry,
  canvasRef,
  showGrid,
  onToggleGrid,
  pickedCoord,
  onApplyOverrideQuestion,
}: QuizDevDebuggerProps) {
  const [collapsed, setCollapsed] = useState(false);
  const [slowMo, setSlowMo] = useState(false);
  const [copiedMsg, setCopiedMsg] = useState<string | null>(null);
  const [jsonOpen, setJsonOpen] = useState(false);
  const [jsonDraft, setJsonDraft] = useState(() => JSON.stringify(question, null, 2));
  const [jsonErrors, setJsonErrors] = useState<string[]>([]);

  const flashMsg = (msg: string) => {
    setCopiedMsg(msg);
    window.setTimeout(() => {
      setCopiedMsg((prev) => (prev === msg ? null : prev));
    }, 1800);
  };

  const handleCopyCamera = async () => {
    const snap = canvasRef.current?.readCameraSnapshot();
    if (!snap) return;
    await navigator.clipboard.writeText(
      JSON.stringify({ pos: snap.cameraPos, target: snap.cameraTarget })
    );
    flashMsg("已复制镜头坐标");
  };

  const handleApplyJson = () => {
    try {
      const parsed = JSON.parse(jsonDraft);
      const res = validateQuizQuestion(parsed);
      if (!res.valid) {
        setJsonErrors(res.errors);
        return;
      }
      setJsonErrors([]);
      onApplyOverrideQuestion(res.data);
      flashMsg("已热加载 JSON 剧本");
    } catch (err) {
      setJsonErrors([err instanceof Error ? err.message : "JSON 语法错误"]);
    }
  };

  const phase = telemetry?.phase ?? "prompt";
  const maxSec = Math.max(0.1, telemetry?.durationSec ?? 2);
  const curSec = Math.min(maxSec, telemetry?.localSec ?? 0);
  const isPaused = Boolean(telemetry?.paused);

  return (
    <div className="pointer-events-auto absolute bottom-14 left-4 z-30 w-[310px] rounded-2xl border border-slate-300/90 bg-white/95 p-3 text-xs text-[#1D3557] shadow-xl backdrop-blur-md">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 font-extrabold">
          <Bug className="h-3.5 w-3.5 text-[#C81E1E]" />
          <span>3D 剧本调试器 (?dev=1)</span>
        </div>
        <button
          type="button"
          onClick={() => setCollapsed((v) => !v)}
          className="rounded-md px-1.5 py-0.5 text-[11px] font-bold text-slate-500 hover:bg-slate-100"
        >
          {collapsed ? "展开" : "收起"}
        </button>
      </div>

      {!collapsed && (
        <div className="mt-2.5 space-y-2.5">
          {/* Phase Switch + Scrub Bar */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/90 p-2">
            <div className="flex items-center justify-between gap-1.5">
              <div className="inline-flex rounded-lg bg-white p-0.5 shadow-2xs ring-1 ring-slate-200">
                <button
                  type="button"
                  onClick={() => canvasRef.current?.playPrompt()}
                  className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${
                    phase === "prompt" ? "bg-[#1D3557] text-white" : "text-slate-600"
                  }`}
                >
                  前戏
                </button>
                <button
                  type="button"
                  onClick={() => canvasRef.current?.playResolution()}
                  className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${
                    phase === "resolution" ? "bg-emerald-600 text-white" : "text-slate-600"
                  }`}
                >
                  正解
                </button>
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => canvasRef.current?.setPaused(!isPaused)}
                  className="inline-flex h-6 w-6 items-center justify-center rounded-md border border-slate-200 bg-white hover:bg-slate-100"
                  title={isPaused ? "继续" : "暂停"}
                >
                  {isPaused ? <Play className="h-3 w-3" /> : <Pause className="h-3 w-3" />}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const next = !slowMo;
                    setSlowMo(next);
                    canvasRef.current?.setPlaybackRate(next ? 0.5 : 1);
                  }}
                  className={`rounded-md border px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                    slowMo
                      ? "border-amber-400 bg-amber-100 text-amber-900"
                      : "border-slate-200 bg-white text-slate-600"
                  }`}
                >
                  0.5x
                </button>
              </div>
            </div>

            <div className="mt-2 flex items-center gap-2">
              <input
                type="range"
                min={0}
                max={maxSec}
                step={0.02}
                value={curSec}
                onChange={(e) => {
                  const val = Number.parseFloat(e.target.value);
                  canvasRef.current?.seek(phase, val, true);
                }}
                className="h-1.5 flex-1 accent-[#C81E1E]"
              />
              <span className="w-16 text-right font-mono text-[10px] font-bold tabular-nums text-slate-600">
                {curSec.toFixed(2)}s/{maxSec.toFixed(1)}s
              </span>
            </div>
          </div>

          {/* Grid & Camera Actions */}
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={onToggleGrid}
              className={`inline-flex items-center justify-center gap-1 rounded-xl border px-2 py-1.5 text-[11px] font-bold ${
                showGrid
                  ? "border-amber-400 bg-amber-50 text-amber-900"
                  : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              <Grid3X3 className="h-3.5 w-3.5" />
              {showGrid ? "隐藏标尺网格" : "显示标尺/取点"}
            </button>

            <button
              type="button"
              onClick={handleCopyCamera}
              className="inline-flex items-center justify-center gap-1 rounded-xl border border-slate-200 bg-white px-2 py-1.5 text-[11px] font-bold text-[#1D3557] hover:bg-slate-50"
            >
              <Camera className="h-3.5 w-3.5" />
              复制镜头
            </button>
          </div>

          {pickedCoord && (
            <div className="flex items-center justify-between rounded-lg border border-amber-200 bg-amber-50/80 px-2 py-1 font-mono text-[10px] text-amber-950">
              <span>取点: [{pickedCoord.join(", ")}]</span>
              <button
                type="button"
                onClick={async () => {
                  await navigator.clipboard.writeText(JSON.stringify(pickedCoord));
                  flashMsg("已复制地面坐标");
                }}
                className="inline-flex items-center gap-0.5 rounded bg-white px-1.5 py-0.5 font-sans font-bold text-amber-900 shadow-2xs"
              >
                <Copy className="h-2.5 w-2.5" />
                复制
              </button>
            </div>
          )}

          {/* Hot JSON Paste & Schema Validator */}
          <div>
            <button
              type="button"
              onClick={() => {
                if (!jsonOpen) setJsonDraft(JSON.stringify(question, null, 2));
                setJsonOpen((v) => !v);
              }}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#1D3557] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-[#162944]"
            >
              <Upload className="h-3.5 w-3.5" />
              {jsonOpen ? "收起 JSON 热预览" : "粘贴 / 编辑题库 JSON 热校验"}
            </button>

            {jsonOpen && (
              <div className="mt-2 space-y-1.5">
                <textarea
                  value={jsonDraft}
                  onChange={(e) => setJsonDraft(e.target.value)}
                  rows={7}
                  spellCheck={false}
                  className="w-full rounded-xl border border-slate-200 bg-slate-950 p-2 font-mono text-[10px] leading-relaxed text-emerald-300 outline-none focus:border-[#C81E1E]"
                />
                {jsonErrors.length > 0 && (
                  <ul className="max-h-24 space-y-0.5 overflow-y-auto rounded-lg border border-rose-200 bg-rose-50 p-2 text-[10px] font-semibold text-rose-700">
                    {jsonErrors.map((err, i) => (
                      <li key={i}>• {err}</li>
                    ))}
                  </ul>
                )}
                <button
                  type="button"
                  onClick={handleApplyJson}
                  className="w-full rounded-lg bg-emerald-600 py-1.5 text-[11px] font-bold text-white hover:bg-emerald-700"
                >
                  校验并立即加载到 3D 沙盘
                </button>
              </div>
            )}
          </div>

          {copiedMsg && (
            <div className="flex items-center justify-center gap-1 text-[11px] font-bold text-emerald-700">
              <Check className="h-3.5 w-3.5" />
              {copiedMsg}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
