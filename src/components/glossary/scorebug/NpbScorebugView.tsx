"use client";

import { useState } from "react";
import Image from "next/image";
import {
  ScorebugAccent,
  ScorebugKey,
  ScorebugTerm,
  ScorebugWalkthroughShell,
  scorebugZoneClass,
  type ScorebugStepSpec,
} from "./ScorebugWalkthroughShell";

type NpbStepId = "bso" | "inning" | "bases" | "teams" | "score" | "pitchSpeed";

const NPB_STEPS: readonly ScorebugStepSpec<NpbStepId>[] = [
  {
    id: "bso",
    shortLabel: "BSO 信号灯",
    title: "B / S / O 三色信号灯",
    sampleReadout: "B 1 绿 / S 2 黄 / O 2 红",
    sampleMeaning: "当前 1 坏球、2 好球、2 出局",
    summary: (
      <>
        日本职棒最标志性的计数方式是<ScorebugTerm label="B - S - O 指示灯" id="bso" />
        ，用三排圆灯直读当前<ScorebugTerm label="球数" id="count" />与出局数：第一排
        <strong className="px-0.5 font-semibold text-emerald-600">B（坏球，绿灯）</strong>亮 1 颗、第二排
        <strong className="px-0.5 font-semibold text-amber-600">S（好球，黄灯）</strong>亮 2 颗、第三排
        <strong className="px-0.5 font-semibold text-rose-600">O（出局，红灯）</strong>
        亮 2 颗。两好两出局时
        <strong className="px-0.5 font-semibold text-amber-600">黄灯</strong>与
        <strong className="px-0.5 font-semibold text-rose-600">红灯</strong>同时亮满，紧张感一眼可见。
      </>
    ),
    pitfall:
      "2011 年以前日本长期把好球 S 放在最上面写成「S-B-O」，刷到早年录像发现黄灯在最顶排时不必奇怪，现代已统一改成 B-S-O。",
  },
  {
    id: "inning",
    shortLabel: "局数与表裏",
    title: "当前局数与上下半局",
    sampleReadout: "8 表",
    sampleMeaning: "第 8 局上半，由客队日本火腿斗士进攻",
    summary: (
      <>
        日职转播习惯用汉字<ScorebugKey>表 / 裏</ScorebugKey>（或片假名
        <ScorebugKey>オモテ / ウラ</ScorebugKey>）区分每一<ScorebugTerm label="局" id="inning" />
        的上下半局：<ScorebugAccent>表 = 上半局（客队先攻）</ScorebugAccent>、
        <ScorebugAccent>裏 / ウラ = 下半局（主队后攻）</ScorebugAccent>。
      </>
    ),
    pitfall: "很多观众第一次看日职会把「表 / 裏」当成特殊状态，记住表就是上半局、裏就是下半局即可。",
  },
  {
    id: "bases",
    shortLabel: "垒包占垒",
    title: "内野垒包占垒情况",
    sampleReadout: "三块菱形全暗（灰色）",
    sampleMeaning: "目前垒上无人，一、二、三垒皆空",
    summary: (
      <>
        俯视内野三块菱形分别对应<ScorebugKey>一垒（右）</ScorebugKey>、
        <ScorebugKey>二垒（上）</ScorebugKey>与<ScorebugKey>三垒（左）</ScorebugKey>
        。灰色表示空垒，一旦有跑者上垒，对应菱形就会<ScorebugAccent>亮起黄色</ScorebugAccent>。
      </>
    ),
  },
  {
    id: "teams",
    shortLabel: "队标与进攻框",
    title: "球队徽标与进攻方高亮框",
    sampleReadout: "F（火腿，红框高亮）/ Sh（软银）",
    sampleMeaning: "客队日本火腿在上且当前正在进攻，主队福冈软银鹰在下",
    summary: (
      <>
        遵循<ScorebugKey>客队在上、主队在下</ScorebugKey>的通则，不同频道会用队徽字母（如 F、Sh）或单个汉字（如 巨、神）代表球队。外围套着醒目
        <ScorebugAccent>红色边框</ScorebugAccent>的一方（有的频道用白框或小箭头），即表示当前正在进攻。
      </>
    ),
  },
  {
    id: "score",
    shortLabel: "当前比分",
    title: "当前比赛比分",
    sampleReadout: "火腿 5 比 软银 5",
    sampleMeaning: "第 8 局上半双方战成 5 比 5 平手",
    summary: (
      <>
        队标右侧白底黑字的大号数字，分别表示上下两队各自的<ScorebugKey>当前得分</ScorebugKey>
        （对应<ScorebugTerm label="记分板 R / H / E" id="rhe" />中的 R）。
      </>
    ),
  },
  {
    id: "pitchSpeed",
    shortLabel: "球速与球种",
    title: "投球后的公里球速与日文球种",
    sampleReadout: "133 km/h / スライダー",
    sampleMeaning: "刚投出一颗时速 133 公里的滑球",
    summary: (
      <>
        投手出手进捕手手套后，画面左下角会弹出<ScorebugAccent>公里球速（km/h）</ScorebugAccent>
        与日文球种（常见如<ScorebugKey>ストレート</ScorebugKey>直球、
        <ScorebugKey>スライダー</ScorebugKey>滑球、<ScorebugKey>フォーク</ScorebugKey>指叉球、
        <ScorebugKey>カーブ</ScorebugKey>曲球），方便立刻看懂这球靠速度还是变化球解决打者。
      </>
    ),
    pitfall:
      "和 MLB 用英里（MPH）不同，日本职棒一律使用公里每小时（km/h），150 km/h 以上就是相当快的速球。",
  },
];

function LedGroup({
  letter,
  lit,
  total,
  litClass,
}: {
  letter: string;
  lit: number;
  total: number;
  litClass: string;
}) {
  return (
    <div className="flex items-center gap-2 leading-none">
      <span className="w-3.5 text-center font-sans text-xs font-black text-white">
        {letter}
      </span>
      <div className="flex items-center gap-1.5">
        {Array.from({ length: total }).map((_, i) => (
          <span
            key={i}
            className={`h-4 w-4 rounded-full ${
              i < lit ? litClass : "bg-[#4A4D48]"
            }`}
          />
        ))}
      </div>
    </div>
  );
}

function PlBasesDiamond() {
  return (
    <svg viewBox="0 0 92 40" className="h-9 w-[86px] shrink-0" aria-hidden="true">
      {/* 2B top-center (empty) */}
      <polygon
        points="46,3 63,15 46,27 29,15"
        fill="#757774"
        stroke="#1D1F1B"
        strokeWidth="1.6"
      />
      {/* 3B bottom-left (empty) */}
      <polygon
        points="26,17 43,29 26,39 9,29"
        fill="#757774"
        stroke="#1D1F1B"
        strokeWidth="1.6"
      />
      {/* 1B bottom-right (empty) */}
      <polygon
        points="66,17 83,29 66,39 49,29"
        fill="#757774"
        stroke="#1D1F1B"
        strokeWidth="1.6"
      />
    </svg>
  );
}

export function NpbScorebugView() {
  const [activeStep, setActiveStep] = useState<NpbStepId>("bso");
  const [pitchPhase, setPitchPhase] = useState<"pre" | "post">("pre");

  const handleSelectStep = (id: NpbStepId) => {
    setActiveStep(id);
    if (id === "pitchSpeed") {
      setPitchPhase("post");
    } else if (id === "bso" || id === "inning") {
      setPitchPhase("pre");
    }
  };

  const handlePhaseChange = (phase: "pre" | "post") => {
    setPitchPhase(phase);
    if (phase === "post") {
      setActiveStep("pitchSpeed");
    } else if (activeStep === "pitchSpeed") {
      setActiveStep("bso");
    }
  };

  const isPostPitch = pitchPhase === "post";

  return (
    <ScorebugWalkthroughShell
      leagueBadge="日本职棒 NPB 转播面板"
      realImageSrc="/images/glossary/npb-pl-compact-hd.png"
      realImageWidth={1010}
      realImageHeight={568}
      realImageAlt="日本职棒太平洋联盟 TV 真实转播画面截图，右下角显示 8 表、垒包菱形、火腿 5 比 软银 5、B 1 绿 S 2 黄 O 2 红三色指示灯，左下角显示 133 km/h 滑球"
      realImageCaption="来源：日本职棒太平洋联盟官方频道（日本火腿 vs 福冈软银鹰）实况画面，右下角为经典紧凑型日职记分板（B 绿 / S 黄 / O 红）。"
      steps={NPB_STEPS}
      activeStepId={activeStep}
      onSelectStep={handleSelectStep}
      pitchPhase={pitchPhase}
      onPitchPhaseChange={handlePhaseChange}
    >
      {/* 1:1 Compact NPB Broadcast Scorebug Replica (matching bottom-right of npb-pl-compact-hd.png) */}
      <div className="flex w-full max-w-[330px] flex-col items-center gap-3 font-sans text-white select-none">
        {/* Core Compact Box (no overflow-hidden so active rings never clip) */}
        <div className="w-[296px] border border-[#3E4139] bg-[#1E201B] shadow-2xl">
          {/* Top Bar: 8 表 + Base Diamond */}
          <div className="flex items-center justify-between border-b border-[#3E4139] px-3 py-1">
            <button
              type="button"
              onClick={() => handleSelectStep("inning")}
              className={`flex items-baseline gap-1.5 rounded px-2 py-0.5 leading-none transition-[outline-color,opacity] duration-150 ${scorebugZoneClass(
                activeStep === "inning"
              )}`}
            >
              <span className="font-sans text-2xl font-black text-white tabular-nums">8</span>
              <span className="text-sm font-bold text-white/95">表</span>
            </button>

            <button
              type="button"
              onClick={() => handleSelectStep("bases")}
              aria-label="查看垒包状态说明"
              className={`rounded px-1 py-0.5 transition-[outline-color,opacity] duration-150 ${scorebugZoneClass(
                activeStep === "bases"
              )}`}
            >
              <PlBasesDiamond />
            </button>
          </div>

          {/* Bottom Area: Teams & Scores (Left) | BSO LEDs (Right) */}
          <div className="flex items-stretch">
            {/* Left: Away (F 5 with red batting border) & Home (Sh 5) */}
            <div className="flex w-[142px] shrink-0 flex-col border-r border-[#3E4139]">
              {/* Away Row: F (red frame) | 5 */}
              <div className="flex h-[42px] items-stretch border-b border-[#3E4139]">
                <button
                  type="button"
                  onClick={() => handleSelectStep("teams")}
                  aria-label="客队日本火腿斗士，当前进攻方"
                  className={`flex w-[70px] shrink-0 items-center justify-center border-2 border-[#B91C1C] bg-black transition-[outline-color,opacity] duration-150 ${scorebugZoneClass(
                    activeStep === "teams"
                  )}`}
                >
                  <Image
                    src="/images/glossary/team-npb-fighters.svg"
                    alt="日本火腿斗士官方队标"
                    width={42}
                    height={35}
                    unoptimized
                    className="h-8 w-auto object-contain"
                  />
                </button>
                <button
                  type="button"
                  onClick={() => handleSelectStep("score")}
                  className={`flex flex-1 items-center justify-center bg-white font-sans text-[28px] leading-none font-black text-slate-950 tabular-nums transition-[outline-color,opacity] duration-150 ${scorebugZoneClass(
                    activeStep === "score"
                  )}`}
                >
                  5
                </button>
              </div>

              {/* Home Row: Sh | 5 */}
              <div className="flex h-[42px] items-stretch">
                <button
                  type="button"
                  onClick={() => handleSelectStep("teams")}
                  aria-label="主队福冈软银鹰"
                  className={`flex w-[70px] shrink-0 items-center justify-center bg-[#0E0E0E] transition-[outline-color,opacity] duration-150 ${scorebugZoneClass(
                    activeStep === "teams"
                  )}`}
                >
                  <Image
                    src="/images/glossary/team-npb-hawks.svg"
                    alt="福冈软银鹰官方队标"
                    width={36}
                    height={36}
                    unoptimized
                    className="h-9 w-9 object-contain"
                  />
                </button>
                <button
                  type="button"
                  onClick={() => handleSelectStep("score")}
                  className={`flex flex-1 items-center justify-center bg-white font-sans text-[28px] leading-none font-black text-slate-950 tabular-nums transition-[outline-color,opacity] duration-150 ${scorebugZoneClass(
                    activeStep === "score"
                  )}`}
                >
                  5
                </button>
              </div>
            </div>

            {/* Right: B / S / O 3-Color Lights */}
            <button
              type="button"
              onClick={() => handleSelectStep("bso")}
              className={`flex flex-1 flex-col justify-center gap-2 px-3 py-2 text-left transition-[outline-color,opacity] duration-150 ${scorebugZoneClass(
                activeStep === "bso"
              )}`}
            >
              <LedGroup letter="B" lit={1} total={3} litClass="bg-[#10DC5A]" />
              <LedGroup letter="S" lit={2} total={2} litClass="bg-[#F9EE16]" />
              <LedGroup letter="O" lit={2} total={2} litClass="bg-[#E01822]" />
            </button>
          </div>
        </div>

        {/* Fixed-Height Post-Pitch Velocity & Pitch-Type Bar (matching bottom-left of real broadcast) */}
        <div className="flex h-8 items-center justify-center">
          {isPostPitch && (
            <button
              type="button"
              onClick={() => handleSelectStep("pitchSpeed")}
              className={`inline-flex items-center gap-2.5 rounded border border-[#4D5247] bg-black px-3 py-1 text-xs shadow-md transition-[outline-color,opacity] duration-150 ${scorebugZoneClass(
                activeStep === "pitchSpeed"
              )}`}
            >
              <span className="font-mono text-sm font-black text-[#FACC15] tabular-nums">
                133 <span className="text-[11px] font-bold text-white/90">km/h</span>
              </span>
              <span className="h-3.5 w-px bg-white/20" />
              <span className="inline-flex items-center gap-1 font-bold text-white">
                <span className="text-[10px] text-[#22C55E]">◀</span>
                スライダー（滑球）
              </span>
            </button>
          )}
        </div>
      </div>
    </ScorebugWalkthroughShell>
  );
}
