"use client";

import { useState, type MutableRefObject } from "react";
import { Camera, Check, Copy, Trash2 } from "lucide-react";
import type { CameraPoseSnapshot } from "./Rules3DCanvas";

const DEV_VIEWS_STORAGE_KEY = "pp-baseball:dev-recorded-views";

function readStoredViews(): Record<string, CameraPoseSnapshot> {
  try {
    const raw = window.localStorage.getItem(DEV_VIEWS_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Record<string, CameraPoseSnapshot>) : {};
  } catch {
    return {};
  }
}

export function DevCameraRecorder({
  slideId,
  cameraReaderRef,
}: {
  slideId: string;
  cameraReaderRef: MutableRefObject<(() => CameraPoseSnapshot | null) | null>;
}) {
  const [recordedViews, setRecordedViews] =
    useState<Record<string, CameraPoseSnapshot>>(readStoredViews);
  const [collapsed, setCollapsed] = useState(false);
  const [copyFeedback, setCopyFeedback] = useState<string | null>(null);

  const showCopied = (label: string) => {
    setCopyFeedback(label);
    window.setTimeout(() => {
      setCopyFeedback((prev) => (prev === label ? null : prev));
    }, 1600);
  };

  const handleRecordCurrentView = () => {
    const snap = cameraReaderRef.current?.();
    if (!snap) return;
    setRecordedViews((prev) => {
      const next = { ...prev, [slideId]: snap };
      try {
        window.localStorage.setItem(DEV_VIEWS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage quota errors
      }
      return next;
    });
    showCopied("已记录本话");
  };

  const handleCopyCurrentView = async () => {
    const snap = cameraReaderRef.current?.();
    if (!snap) return;
    await navigator.clipboard.writeText(JSON.stringify({ [slideId]: snap }, null, 2));
    showCopied("已复制本话");
  };

  const handleCopyAllViews = async () => {
    await navigator.clipboard.writeText(JSON.stringify(recordedViews, null, 2));
    showCopied(`已复制全部 (${Object.keys(recordedViews).length})`);
  };

  const handleClearRecordedViews = () => {
    setRecordedViews({});
    try {
      window.localStorage.removeItem(DEV_VIEWS_STORAGE_KEY);
    } catch {
      // Ignore
    }
    showCopied("已清空");
  };

  const recordedCount = Object.keys(recordedViews).length;
  const currentRecorded = recordedViews[slideId];

  return (
    <div className="pointer-events-auto absolute top-20 right-4 z-20 flex w-[264px] flex-col rounded-2xl border border-white/85 bg-white/92 p-3 text-xs shadow-lg backdrop-blur-md sm:right-6">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 font-bold text-[#1D3557]">
          <Camera className="h-3.5 w-3.5 text-[#E63946]" />
          <span>视角录制</span>
          <span className="rounded-full bg-slate-100 px-2 py-0.5 font-mono text-[10px] text-slate-600">
            已录 {recordedCount}
          </span>
        </div>
        <button
          type="button"
          onClick={() => setCollapsed((v) => !v)}
          className="rounded-md px-1.5 py-0.5 text-[11px] font-semibold text-slate-500 hover:bg-slate-100 hover:text-[#1D3557]"
        >
          {collapsed ? "展开" : "收起"}
        </button>
      </div>

      {!collapsed && (
        <div className="mt-2 flex flex-col gap-2">
          <div className="flex items-center justify-between rounded-lg bg-slate-100/90 px-2.5 py-1.5 font-mono text-[11px] text-slate-700">
            <span className="truncate font-semibold">{slideId}</span>
            {currentRecorded ? (
              <span className="inline-flex items-center gap-0.5 font-sans text-[10px] font-bold text-emerald-700">
                <Check className="h-3 w-3" />
                已录
              </span>
            ) : (
              <span className="font-sans text-[10px] text-slate-400">未录</span>
            )}
          </div>

          {currentRecorded && (
            <div className="rounded-lg border border-emerald-200/80 bg-emerald-50/70 px-2 py-1 font-mono text-[10px] leading-relaxed text-emerald-900">
              <div>pos: [{currentRecorded.cameraPos.join(", ")}]</div>
              <div>tgt: [{currentRecorded.cameraTarget.join(", ")}]</div>
            </div>
          )}

          <button
            type="button"
            onClick={handleRecordCurrentView}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#1D3557] px-3 py-1.5 text-xs font-bold text-white transition hover:bg-[#162944]"
          >
            <Camera className="h-3.5 w-3.5" />
            {currentRecorded ? "更新本话视角" : "记录当前视角"}
          </button>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleCopyCurrentView}
              className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl border border-slate-200 bg-white px-2 py-1.5 text-[11px] font-semibold text-[#1D3557] transition hover:bg-slate-50"
            >
              <Copy className="h-3 w-3" />
              复制本话
            </button>
            <button
              type="button"
              onClick={handleCopyAllViews}
              disabled={recordedCount === 0}
              className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl bg-[#E63946] px-2 py-1.5 text-[11px] font-bold text-white transition hover:bg-[#d32f3d] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Copy className="h-3 w-3" />
              复制全部
            </button>
            {recordedCount > 0 && (
              <button
                type="button"
                onClick={handleClearRecordedViews}
                title="清空已记录视角"
                className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white p-1.5 text-slate-500 transition hover:bg-rose-50 hover:text-[#E63946]"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {copyFeedback && (
            <div className="text-center text-[11px] font-bold text-emerald-700">
              ✓ {copyFeedback}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
