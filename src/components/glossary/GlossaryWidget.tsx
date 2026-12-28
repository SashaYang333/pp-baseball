"use client";

import { Eye, Gauge, Play, RotateCcw } from "lucide-react";
import { PITCH_PHYSICS_CONFIG } from "@/config/games";
import type { GlossaryTerm, ScoreboardMetricKey } from "@/data/glossary";
import type { PitchTypeId } from "@/lib/games/types";
import type { PitchLabCameraAngle } from "./3d/Glossary3DCanvas";
import {
  buildScoreboardPayload,
  DEFAULT_STAT_SLIDERS,
  type StatSliderValues,
} from "./3d/scoreboardAnalytics";

export interface PitchLabControlsProps {
  pitchType: PitchTypeId;
  angle: PitchLabCameraAngle;
  onChangeAngle: (angle: PitchLabCameraAngle) => void;
  slowMo: boolean;
  onToggleSlowMo: () => void;
  embedded?: boolean;
}

export interface ScoreboardCalculatorWidgetProps {
  preset: ScoreboardMetricKey;
  statSliders: StatSliderValues;
  onChangeStatSliders: (updater: (prev: StatSliderValues) => StatSliderValues) => void;
  embedded?: boolean;
}

export interface ReplayTacticWidgetProps {
  onReplay: () => void;
  actionLabel?: string;
}

interface GlossaryWidgetProps {
  term: GlossaryTerm;
  pitchLabAngle: PitchLabCameraAngle;
  onChangePitchLabAngle: (angle: PitchLabCameraAngle) => void;
  pitchLabSlowMo: boolean;
  onTogglePitchLabSlowMo: () => void;
  statSliders: StatSliderValues;
  onChangeStatSliders: (updater: (prev: StatSliderValues) => StatSliderValues) => void;
  onReplay: () => void;
  embedded?: boolean;
}

function SliderRow({
  label,
  value,
  min,
  max,
  step = 1,
  format,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  format?: (v: number) => string;
  onChange: (val: number) => void;
}) {
  return (
    <label className="flex items-center gap-2 text-[11px] font-semibold text-slate-700">
      <span className="w-20 shrink-0">{label}</span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="h-1.5 min-w-0 flex-1 cursor-pointer accent-[#C81E1E]"
      />
      <span className="w-11 shrink-0 text-right font-mono font-bold text-[#1D3557]">
        {format ? format(value) : value}
      </span>
    </label>
  );
}

function StepperButton({
  label,
  value,
  max,
  colorClass,
  onClick,
}: {
  label: string;
  value: number;
  max: number;
  colorClass: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex flex-1 items-center justify-between rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-[#1D3557] shadow-2xs transition hover:bg-slate-50 active:scale-95"
    >
      <span>{label}</span>
      <span className={`rounded-full px-2 py-0.5 font-mono text-[11px] font-black ${colorClass}`}>
        {value}/{max}
      </span>
    </button>
  );
}

export function ScoreboardCalculatorWidget({
  preset,
  statSliders,
  onChangeStatSliders,
  embedded = false,
}: ScoreboardCalculatorWidgetProps) {
  const payload = buildScoreboardPayload(preset, statSliders);

  return (
    <div
      data-no-drag
      className={
        embedded
          ? "space-y-2.5"
          : "mt-2.5 rounded-xl border border-slate-200/90 bg-slate-50/90 p-2.5"
      }
    >
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1 text-[11px] font-extrabold text-[#1D3557]">
          <Gauge className="h-3.5 w-3.5 text-[#C81E1E]" />
          实时联动 3D 外野大记分牌
        </span>
        <button
          type="button"
          onClick={() => onChangeStatSliders(() => DEFAULT_STAT_SLIDERS)}
          className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-600 transition hover:text-[#1D3557]"
        >
          <RotateCcw className="h-2.5 w-2.5" />
          重置
        </button>
      </div>

      {payload.kind === "analytics" && (
        <div className="mb-2 flex items-baseline justify-between rounded-lg bg-[#0F1E38] px-3 py-1.5 text-white">
          <span className="font-mono text-xs font-bold text-sky-300">{payload.display.code}</span>
          <span className="font-mono text-lg font-black tracking-tight">
            {payload.display.valueText}
          </span>
          <span
            className="rounded-full px-2 py-0.5 text-[10px] font-bold"
            style={{
              backgroundColor: "rgba(255,255,255,0.1)",
              color: payload.display.tierColor,
            }}
          >
            {payload.display.tierLabel}
          </span>
        </div>
      )}

      {preset === "bso" && (
        <div className="flex gap-1.5">
          <StepperButton
            label="坏球 B"
            value={statSliders.balls}
            max={3}
            colorClass="bg-emerald-100 text-emerald-700"
            onClick={() =>
              onChangeStatSliders((s) => ({ ...s, balls: (s.balls + 1) % 4 }))
            }
          />
          <StepperButton
            label="好球 S"
            value={statSliders.strikes}
            max={2}
            colorClass="bg-amber-100 text-amber-800"
            onClick={() =>
              onChangeStatSliders((s) => ({ ...s, strikes: (s.strikes + 1) % 3 }))
            }
          />
          <StepperButton
            label="出局 O"
            value={statSliders.outs}
            max={2}
            colorClass="bg-rose-100 text-rose-700"
            onClick={() =>
              onChangeStatSliders((s) => ({ ...s, outs: (s.outs + 1) % 3 }))
            }
          />
        </div>
      )}

      {preset === "rhe" && (
        <div className="space-y-1.5">
          <SliderRow
            label="客队得分 R"
            value={statSliders.awayRuns}
            min={0}
            max={12}
            onChange={(v) => onChangeStatSliders((s) => ({ ...s, awayRuns: v }))}
          />
          <SliderRow
            label="主队得分 R"
            value={statSliders.homeRuns}
            min={0}
            max={12}
            onChange={(v) => onChangeStatSliders((s) => ({ ...s, homeRuns: v }))}
          />
          <SliderRow
            label="主队失误 E"
            value={statSliders.homeErrors}
            min={0}
            max={5}
            onChange={(v) => onChangeStatSliders((s) => ({ ...s, homeErrors: v }))}
          />
        </div>
      )}

      {(preset === "avg" || preset === "obp" || preset === "slg" || preset === "ops") && (
        <div className="space-y-1.5">
          <SliderRow
            label="安打 H"
            value={statSliders.h}
            min={60}
            max={220}
            onChange={(v) => onChangeStatSliders((s) => ({ ...s, h: v }))}
          />
          <SliderRow
            label="打数 AB"
            value={statSliders.ab}
            min={300}
            max={650}
            step={10}
            onChange={(v) => onChangeStatSliders((s) => ({ ...s, ab: v }))}
          />
          {(preset === "obp" || preset === "ops") && (
            <SliderRow
              label="保送+触身"
              value={statSliders.bb}
              min={10}
              max={130}
              onChange={(v) => onChangeStatSliders((s) => ({ ...s, bb: v }))}
            />
          )}
          {(preset === "slg" || preset === "ops") && (
            <SliderRow
              label="全垒打 HR"
              value={statSliders.hr}
              min={0}
              max={60}
              onChange={(v) => onChangeStatSliders((s) => ({ ...s, hr: v }))}
            />
          )}
        </div>
      )}

      {preset === "rbi" && (
        <div className="space-y-1.5">
          <SliderRow
            label="打点 RBI"
            value={statSliders.rbi}
            min={15}
            max={145}
            onChange={(v) => onChangeStatSliders((s) => ({ ...s, rbi: v }))}
          />
          <SliderRow
            label="全垒打 HR"
            value={statSliders.hr}
            min={0}
            max={60}
            onChange={(v) => onChangeStatSliders((s) => ({ ...s, hr: v }))}
          />
        </div>
      )}

      {preset === "era" && (
        <div className="space-y-1.5">
          <SliderRow
            label="自责失分 ER"
            value={statSliders.er}
            min={15}
            max={110}
            onChange={(v) => onChangeStatSliders((s) => ({ ...s, er: v }))}
          />
          <SliderRow
            label="投球局数 IP"
            value={statSliders.ip}
            min={60}
            max={230}
            step={5}
            onChange={(v) => onChangeStatSliders((s) => ({ ...s, ip: v }))}
          />
        </div>
      )}

      {preset === "whip" && (
        <div className="space-y-1.5">
          <SliderRow
            label="被安打 H"
            value={statSliders.hitsAllowed}
            min={60}
            max={230}
            onChange={(v) => onChangeStatSliders((s) => ({ ...s, hitsAllowed: v }))}
          />
          <SliderRow
            label="四坏保送 BB"
            value={statSliders.walksAllowed}
            min={10}
            max={100}
            onChange={(v) => onChangeStatSliders((s) => ({ ...s, walksAllowed: v }))}
          />
          <SliderRow
            label="投球局数 IP"
            value={statSliders.ip}
            min={60}
            max={230}
            step={5}
            onChange={(v) => onChangeStatSliders((s) => ({ ...s, ip: v }))}
          />
        </div>
      )}

      {preset === "sv" && (
        <div className="space-y-1.5">
          <SliderRow
            label="救援成功 SV"
            value={statSliders.sv}
            min={0}
            max={55}
            onChange={(v) => onChangeStatSliders((s) => ({ ...s, sv: v }))}
          />
          <SliderRow
            label="救援失败 BS"
            value={statSliders.bs}
            min={0}
            max={12}
            onChange={(v) => onChangeStatSliders((s) => ({ ...s, bs: v }))}
          />
        </div>
      )}

      {preset === "qs" && (
        <div className="space-y-1.5">
          <SliderRow
            label="优质先发 QS"
            value={statSliders.qs}
            min={0}
            max={statSliders.starts}
            onChange={(v) => onChangeStatSliders((s) => ({ ...s, qs: v }))}
          />
          <SliderRow
            label="先发场次 GS"
            value={statSliders.starts}
            min={10}
            max={35}
            onChange={(v) =>
              onChangeStatSliders((s) => ({
                ...s,
                starts: v,
                qs: Math.min(s.qs, v),
              }))
            }
          />
        </div>
      )}

      {preset === "war" && (
        <SliderRow
          label="胜场贡献"
          value={statSliders.war}
          min={-1}
          max={11}
          step={0.1}
          format={(v) => v.toFixed(1)}
          onChange={(v) => onChangeStatSliders((s) => ({ ...s, war: v }))}
        />
      )}
    </div>
  );
}

export function PitchLabControls({
  pitchType,
  angle,
  onChangeAngle,
  slowMo,
  onToggleSlowMo,
  embedded = false,
}: PitchLabControlsProps) {
  const spec = PITCH_PHYSICS_CONFIG[pitchType];
  const angles: Array<{ id: PitchLabCameraAngle; label: string }> = [
    { id: "catcher", label: "捕手视角" },
    { id: "side", label: "侧面落差" },
    { id: "pitcher", label: "投手视角" },
  ];

  return (
    <div
      data-no-drag
      className={
        embedded
          ? "space-y-2.5"
          : "mt-2.5 rounded-xl border border-sky-200/90 bg-sky-50/75 p-2.5"
      }
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span
            className="h-2.5 w-2.5 rounded-full shadow-xs"
            style={{ backgroundColor: spec.color }}
          />
          <span className="text-xs font-extrabold text-[#1D3557]">
            3D 球路实验室（均速 {spec.speedKmh} km/h）
          </span>
        </div>
        <button
          type="button"
          onClick={onToggleSlowMo}
          className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold transition active:scale-95 ${
            slowMo
              ? "border-amber-400 bg-amber-300/90 text-[#1D3557]"
              : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
          }`}
        >
          {slowMo ? "0.35× 慢放中" : "开启慢放"}
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <Eye className="h-3.5 w-3.5 shrink-0 text-slate-500" />
        {angles.map((a) => (
          <button
            key={a.id}
            type="button"
            onClick={() => onChangeAngle(a.id)}
            className={`flex-1 rounded-lg px-2.5 py-1.5 text-xs font-bold transition active:scale-95 ${
              angle === a.id
                ? "bg-[#1D3557] text-white shadow-2xs"
                : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
            }`}
          >
            {a.label}
          </button>
        ))}
      </div>

      {pitchType !== "four-seam" && (
        <p className="text-xs text-slate-500">
          彩色实线为当前球路，白色虚线为「四缝线直球」基准对比。
        </p>
      )}
    </div>
  );
}

export function ReplayTacticWidget({
  onReplay,
  actionLabel = "重播",
}: ReplayTacticWidgetProps) {
  return (
    <div data-no-drag className="mt-2.5">
      <button
        type="button"
        onClick={onReplay}
        className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#1D3557] px-3 py-1.5 text-xs font-bold text-white shadow-2xs transition hover:bg-[#162944] active:scale-[0.98]"
      >
        <Play className="h-3.5 w-3.5 fill-current" />
        <span>{actionLabel}</span>
      </button>
    </div>
  );
}

export function GlossaryWidget({
  term,
  pitchLabAngle,
  onChangePitchLabAngle,
  pitchLabSlowMo,
  onTogglePitchLabSlowMo,
  statSliders,
  onChangeStatSliders,
  onReplay,
  embedded = false,
}: GlossaryWidgetProps) {
  if (!term.widget) return null;

  if (term.widget.type === "pitch-lab") {
    return (
      <PitchLabControls
        pitchType={term.widget.pitchType}
        angle={pitchLabAngle}
        onChangeAngle={onChangePitchLabAngle}
        slowMo={pitchLabSlowMo}
        onToggleSlowMo={onTogglePitchLabSlowMo}
        embedded={embedded}
      />
    );
  }

  if (term.widget.type === "calculator") {
    return (
      <ScoreboardCalculatorWidget
        preset={term.widget.preset}
        statSliders={statSliders}
        onChangeStatSliders={onChangeStatSliders}
        embedded={embedded}
      />
    );
  }

  if (embedded) {
    return null;
  }

  return (
    <ReplayTacticWidget
      onReplay={onReplay}
      actionLabel={term.widget.actionLabel}
    />
  );
}
