"use client";

import { useState } from "react";
import Image from "next/image";
import {
  MlbBases3DGraphic,
  ScorebugAccent,
  ScorebugKey,
  ScorebugTerm,
  ScorebugWalkthroughShell,
  scorebugZoneClass,
  type ScorebugStepSpec,
} from "./ScorebugWalkthroughShell";

type MlbStepId =
  | "pitchClock"
  | "pitcher"
  | "pitchCount"
  | "pitchResult"
  | "batter"
  | "teams"
  | "score"
  | "inning"
  | "count"
  | "outs"
  | "bases"
  | "absChallenge";

const MLB_STEPS: readonly ScorebugStepSpec<MlbStepId>[] = [
  {
    id: "pitchClock",
    shortLabel: "投球计时",
    title: "投球计时器（Pitch Clock）",
    sampleReadout: ":02",
    sampleMeaning: "投手还剩最后 2 秒必须启动投球",
    summary: (
      <>
        MLB 规定垒上无人时投手必须在<ScorebugKey>15 秒</ScorebugKey>内出手，垒上有跑者时必须在
        <ScorebugKey>18 秒</ScorebugKey>内出手。倒计时临近归零时，左上角会亮起醒目的粉红底倒数提示；若超时未投，主审会直接判给打者一个
        <ScorebugAccent>自动坏球</ScorebugAccent>。
      </>
    ),
    pitfall: "「:02」既不是第 2 局也不是比分，而是投手还剩几秒钟必须出手。",
  },
  {
    id: "pitcher",
    shortLabel: "当前投手",
    title: "当前登板投手",
    sampleReadout: "MISIOROWSKI",
    sampleMeaning: "密尔沃基酿酒人队投手米西奥罗夫斯基正在投球",
    summary: (
      <>
        面板最上方的深蓝长条专门标示<ScorebugKey>防守方当前投手</ScorebugKey>
        的姓氏，底色通常会直接套用投手所在球队的代表深蓝色。
      </>
    ),
  },
  {
    id: "pitchCount",
    shortLabel: "累计用球数",
    title: "投手本场累计用球数",
    sampleReadout: "P: 74",
    sampleMeaning: "这位投手本场比赛已累计投出 74 颗球",
    summary: (
      <>
        字母<ScorebugKey>P</ScorebugKey>代表 Pitches（投球数）。现代棒球
        <ScorebugTerm label="先发投手" id="starter" />一般投到
        <ScorebugAccent>90~100 球</ScorebugAccent>左右体力就会下滑，看到 P: 85 以上时通常意味着
        <ScorebugTerm label="牛棚" id="bullpen" />快要热身换投了。
      </>
    ),
    pitfall: "P: 74 不是球速（球速单位是 MPH），也不是投手的球衣背号。",
  },
  {
    id: "pitchResult",
    shortLabel: "球种与球速",
    title: "投球后弹出的球种与球速",
    sampleReadout: "4-SEAM / 102 MPH",
    sampleMeaning: "刚投出一颗时速 102 英里（约 164 km/h）的四缝线速球",
    summary: (
      <>
        球进捕手手套的瞬间，左上角倒计时消失，原本右上角的「P: 74」会立刻切换为
        <ScorebugAccent>英里球速（MPH）</ScorebugAccent>，同时顶部弹出黑底
        <ScorebugKey>英文球种标签</ScorebugKey>（如 4-SEAM 四缝线、CUTTER 卡特球、SLIDER 滑球）。MPH 乘以
        <ScorebugKey>1.6</ScorebugKey>即约合公里每小时，几秒后再切回用球数。
      </>
    ),
    pitfall: "MLB 球速一律用英里（MPH），看到 95~100 就是非常快的火球了，别误会成 95 公里很慢。",
  },
  {
    id: "batter",
    shortLabel: "打者与打数",
    title: "当前打者棒次与本场表现",
    sampleReadout: "9. WALLS / 0 FOR 1",
    sampleMeaning: "第 9 棒打者沃尔斯，本场前面 1 打数 0 安打",
    summary: (
      <>
        <p>
          <ScorebugKey>9. WALLS</ScorebugKey>：正在打击区的进攻球员，姓氏前的数字代表今天排在
          <ScorebugKey>第 9 棒</ScorebugKey>。
        </p>
        <p>
          <ScorebugKey>0 FOR 1</ScorebugKey>：采用「<ScorebugTerm label="安打" id="hit" />数 FOR{" "}
          <ScorebugTerm label="打数" id="at-bat" />」记法，表示本场<ScorebugKey>1 打数、0 安打</ScorebugKey>
          （<ScorebugTerm label="保送" id="walk" />、<ScorebugTerm label="触身球" id="hbp" />
          等不计入打数）。
        </p>
        <p className="text-[13px] text-[#1D3557]/65">
          部分转播在此位置也会轮换显示赛季<ScorebugTerm label="打击率" id="avg" />（如 .265 AVG）。
        </p>
      </>
    ),
    pitfall: "「9.」不是球衣背号，「0 FOR 1」也不是 0 比 1 的比赛比分。",
  },
  {
    id: "teams",
    shortLabel: "队标与站位",
    title: "对阵球队队标与客主站位",
    sampleReadout: "TB（左）vs MIL（右）",
    sampleMeaning: "客队坦帕湾光芒在左侧，主队密尔沃基酿酒人在右侧",
    summary: (
      <>
        MLB 记分条严格遵循<ScorebugKey>客队在左、主队在右</ScorebugKey>
        的站位规则，左右底色各自采用球队主色和条纹纹理。
      </>
    ),
  },
  {
    id: "score",
    shortLabel: "当前比分",
    title: "当前比赛比分",
    sampleReadout: "1 比 2",
    sampleMeaning: "客队光芒 1 分，主队酿酒人 2 分暂时领先",
    summary: (
      <>
        左右两侧队标旁的大号白色数字，分别表示客队与主队各自的<ScorebugKey>当前得分</ScorebugKey>
        （对应<ScorebugTerm label="记分板 R / H / E" id="rhe" />中的 R）。
      </>
    ),
  },
  {
    id: "inning",
    shortLabel: "局数与箭头",
    title: "当前局数与上下半局",
    sampleReadout: "5▲",
    sampleMeaning: "第 5 局上半，由左侧客队光芒进攻",
    summary: (
      <>
        数字代表第几<ScorebugTerm label="局" id="inning" />；向上三角<ScorebugKey>▲</ScorebugKey>
        表示<ScorebugKey>上半局（客队打击）</ScorebugKey>，向下三角<ScorebugKey>▼</ScorebugKey>
        表示<ScorebugKey>下半局（主队打击）</ScorebugKey>。
      </>
    ),
    pitfall: "有的北美频道也会直接写成 TOP 5 或 BOT 5，和 ▲ / ▼ 完全同义。",
  },
  {
    id: "count",
    shortLabel: "好坏球数",
    title: "当前打者的好坏球数",
    sampleReadout: "2-2",
    sampleMeaning: "当前 2 坏球、2 好球",
    summary: (
      <>
        MLB 转播不用圆灯，而是直接用数字写成<ScorebugAccent>坏球数 - 好球数</ScorebugAccent>
        （永远坏球在前、好球在后）。坏球满<ScorebugKey>4 个</ScorebugKey>
        <ScorebugTerm label="保送" id="walk" />，好球满<ScorebugKey>3 个</ScorebugKey>
        <ScorebugTerm label="三振" id="strikeout" />；看到<ScorebugKey>3-2</ScorebugKey>
        就是最紧张的<ScorebugTerm label="满球数" id="count" />。
      </>
    ),
    pitfall: "不要和两侧的大比分 1 比 2 混淆，中间黑框里的「数字-数字」永远是当前打者的[球数|count]（好坏球计数）。",
  },
  {
    id: "outs",
    shortLabel: "出局人数",
    title: "本半局已抓到的出局人数",
    sampleReadout: "1 OUT",
    sampleMeaning: "本半局已有 1 人出局",
    summary: (
      <>
        这套面板直接用文字显示<ScorebugKey>0 OUTS / 1 OUT / 2 OUTS</ScorebugKey>
        （部分频道也会改用 2 颗圆点表示）。防守方一共抓满<ScorebugAccent>3 个出局数</ScorebugAccent>
        就会立刻结束这一半局、交换攻守。
      </>
    ),
  },
  {
    id: "bases",
    shortLabel: "垒包占垒",
    title: "内野垒包占垒情况",
    sampleReadout: "二垒亮黄灯",
    sampleMeaning: "二垒有光芒跑者（进入得点圈），一、三垒空着",
    summary: (
      <>
        底部伸出的三块立体垒包模拟真实内野俯视视角：右侧为<ScorebugKey>一垒</ScorebugKey>、正上方为
        <ScorebugKey>二垒</ScorebugKey>、左侧为<ScorebugKey>三垒</ScorebugKey>
        。亮起金黄色代表该垒有人；图中二垒有人意味着进攻方已进入
        <ScorebugTerm label="得点圈" id="risp" />。
      </>
    ),
  },
  {
    id: "absChallenge",
    shortLabel: "ABS 挑战次数",
    title: "ABS 好坏球挑战剩余次数",
    sampleReadout: "两队各 2 条黄条",
    sampleMeaning: "光芒与酿酒人本场各自剩余 2 次电子好球带挑战机会",
    summary: (
      <>
        MLB 自 2026 赛季引入<ScorebugKey>ABS 自动好坏球挑战系统</ScorebugKey>
        ，每队每场初始有<ScorebugKey>2 次</ScorebugKey>挑战机会，用队标下方的两条黄色短条表示。只有
        <ScorebugKey>投手、捕手或打者</ScorebugKey>
        可以在主审宣判后立刻轻拍帽子或头盔发起电子<ScorebugTerm label="好球带" id="strike-zone" />
        复核：<ScorebugAccent>挑战成功（改判）保留次数</ScorebugAccent>，黄条继续亮着；
        <ScorebugAccent>挑战失败（维持原判）扣除 1 次</ScorebugAccent>，对应黄条熄灭。
      </>
    ),
    pitfall: "这两条黄条不是暂停次数，也不是出局数，而是每支球队剩余的电子[好球带|strike-zone]挑战额度。",
  },
];

export function MlbScorebugView() {
  const [activeStep, setActiveStep] = useState<MlbStepId>("pitchClock");
  const [pitchPhase, setPitchPhase] = useState<"pre" | "post">("pre");

  const handleSelectStep = (id: MlbStepId) => {
    setActiveStep(id);
    if (id === "pitchResult") {
      setPitchPhase("post");
    } else if (id === "pitchClock" || id === "pitchCount") {
      setPitchPhase("pre");
    }
  };

  const handlePhaseChange = (phase: "pre" | "post") => {
    setPitchPhase(phase);
    if (phase === "post") {
      setActiveStep("pitchResult");
    } else if (activeStep === "pitchResult") {
      setActiveStep("pitchClock");
    }
  };

  const isPostPitch = pitchPhase === "post";

  return (
    <ScorebugWalkthroughShell
      leagueBadge="MLB 转播面板"
      realImageSrc="/images/glossary/mlb-ws-game1.png"
      realImageWidth={896}
      realImageHeight={503}
      realImageAlt="MLB 世界大赛第一战真实转播画面截图，右下角显示投球计时 :02、投手 MISIOROWSKI P: 74、打者 9. WALLS 0 FOR 1、光芒 1 比 酿酒人 2、5▲ 2-2 1 OUT 及二垒亮灯"
      realImageCaption="来源：MLB 世界大赛第一战实况画面（光芒 vs 酿酒人），右下角为正在进行投打对决的转播面板。"
      steps={MLB_STEPS}
      activeStepId={activeStep}
      onSelectStep={handleSelectStep}
      pitchPhase={pitchPhase}
      onPitchPhaseChange={handlePhaseChange}
    >
      {/* 1:1 World Series Scorebug Replica (matching mlb-ws-game1-zoom.png) */}
      <div className="flex w-[328px] shrink-0 flex-col font-sans text-white select-none sm:w-[366px]">
        {/* Top Reserve (22px) + Tier 1 (26px): Pre-pitch (:02 + MISIOROWSKI + P: 74) <-> Post-pitch (MISIOROWSKI + merged 4-SEAM / 102 MPH) */}
        <div className="relative pt-[22px]">
          <div className="flex h-[26px] items-stretch justify-between border-b border-white/15 bg-[#0B1A3A]">
            <div className="flex items-stretch">
              {!isPostPitch && (
                <button
                  type="button"
                  onClick={() => handleSelectStep("pitchClock")}
                  className={`flex items-center justify-center bg-[#E49B97] px-2 font-mono text-sm font-black tracking-tighter text-[#1E1414] tabular-nums transition-[outline-color,opacity] duration-150 ${scorebugZoneClass(
                    activeStep === "pitchClock"
                  )}`}
                >
                  :02
                </button>
              )}
              <button
                type="button"
                onClick={() => handleSelectStep("pitcher")}
                className={`flex items-center px-2.5 text-left font-sans text-sm font-black tracking-wide text-white uppercase transition-[outline-color,opacity] duration-150 ${scorebugZoneClass(
                  activeStep === "pitcher"
                )}`}
              >
                MISIOROWSKI
              </button>
            </div>

            {!isPostPitch && (
              <button
                type="button"
                onClick={() => handleSelectStep("pitchCount")}
                className={`flex items-center px-2.5 font-mono text-sm font-black text-white tabular-nums transition-[outline-color,opacity] duration-150 ${scorebugZoneClass(
                  activeStep === "pitchCount"
                )}`}
              >
                P: 74
              </button>
            )}
          </div>

          {isPostPitch && (
            <button
              type="button"
              onClick={() => handleSelectStep("pitchResult")}
              aria-label="查看球种 4-SEAM 与球速 102 MPH 说明"
              className={`absolute top-0 right-0 flex flex-col items-stretch rounded-[3px] transition-[outline-color,opacity] duration-150 ${scorebugZoneClass(
                activeStep === "pitchResult",
                true
              )}`}
            >
              <span className="flex h-[22px] items-center justify-center rounded-t-[2px] border border-b-0 border-white/25 bg-black px-2.5 font-mono text-[11px] font-extrabold tracking-wider text-[#FACC15]">
                4-SEAM
              </span>
              <span className="flex h-[25px] items-center justify-center rounded-b-[2px] bg-[#0B1A3A] px-2.5 font-mono text-sm font-black text-[#FACC15] tabular-nums">
                102 <span className="ml-1 text-[10px] font-bold text-white">MPH</span>
              </span>
            </button>
          )}
        </div>

        {/* Tier 2: Batter Order & Game Stat Bar */}
        <button
          type="button"
          onClick={() => handleSelectStep("batter")}
          className={`flex items-center justify-between border-b-[1.5px] border-white/65 bg-[#0C1C42] px-3 py-0.5 text-left transition-[outline-color,opacity] duration-150 ${scorebugZoneClass(
            activeStep === "batter"
          )}`}
        >
          <span className="font-sans text-sm font-black tracking-wide text-white">
            9. WALLS
          </span>
          <span className="font-mono text-xs font-extrabold tracking-tight text-white tabular-nums">
            0 <span className="text-[10px] font-bold text-white/85">FOR</span> 1
          </span>
        </button>

        {/* Tier 3: Diagonal-Striped Navy Team+Score Panels | Crisp White Dividers | Jet Black Center */}
        <div className="flex items-stretch bg-black shadow-2xl">
          {/* Left Panel: Away Team (TB) + White Score 1 + Sky-Blue Bottom Bar */}
          <div
            className="flex flex-1 flex-col"
            style={{
              backgroundImage:
                "repeating-linear-gradient(-45deg, #0D2B63 0px, #0D2B63 4px, #113578 4px, #113578 8px)",
            }}
          >
            <div className="flex flex-1 items-center justify-between px-2.5 py-1.5">
              <button
                type="button"
                onClick={() => handleSelectStep("teams")}
                aria-label="查看坦帕湾光芒队标说明"
                className={`flex h-11 w-12 items-center justify-center rounded transition-[outline-color,opacity] duration-150 ${scorebugZoneClass(
                  activeStep === "teams"
                )}`}
              >
                <Image
                  src="/images/glossary/team-mlb-tb.svg"
                  alt="坦帕湾光芒官方队标"
                  width={40}
                  height={40}
                  unoptimized
                  className="h-9 w-9 object-contain"
                />
              </button>

              <button
                type="button"
                onClick={() => handleSelectStep("score")}
                className={`flex h-11 w-11 items-center justify-center rounded font-sans text-[42px] leading-none font-black text-white tabular-nums transition-[outline-color,opacity] duration-150 ${scorebugZoneClass(
                  activeStep === "score"
                )}`}
              >
                1
              </button>
            </div>
            <div className="h-[4px] w-full bg-[#7CC4EB]" />
          </div>

          {/* Center Core: 5▲ 2-2 / 1 OUT flanked by crisp 2px white borders */}
          <div className="flex w-[98px] shrink-0 flex-col items-center justify-start border-x-2 border-white/90 bg-black px-1.5 pt-2 pb-4 sm:w-[108px]">
            <div className="flex items-center gap-1.5 font-sans text-[17px] leading-none font-black tabular-nums">
              <button
                type="button"
                onClick={() => handleSelectStep("inning")}
                className={`rounded px-1 py-0.5 text-white transition-[outline-color,opacity] duration-150 ${scorebugZoneClass(
                  activeStep === "inning"
                )}`}
              >
                5<span className="ml-0.5 text-xs">▲</span>
              </button>
              <button
                type="button"
                onClick={() => handleSelectStep("count")}
                className={`rounded px-1 py-0.5 text-white transition-[outline-color,opacity] duration-150 ${scorebugZoneClass(
                  activeStep === "count"
                )}`}
              >
                2-2
              </button>
            </div>

            <button
              type="button"
              onClick={() => handleSelectStep("outs")}
              className={`mt-1.5 rounded px-1.5 py-0.5 font-sans text-xs font-black tracking-wide text-white transition-[outline-color,opacity] duration-150 ${scorebugZoneClass(
                activeStep === "outs"
              )}`}
            >
              1 <span className="text-[11px] font-extrabold">OUT</span>
            </button>
          </div>

          {/* Right Panel: White Score 2 + Home Team (Brewers Glove) + Gold Bottom Bar */}
          <div
            className="flex flex-1 flex-col"
            style={{
              backgroundImage:
                "repeating-linear-gradient(45deg, #0A1E44 0px, #0A1E44 4px, #102B5C 4px, #102B5C 8px)",
            }}
          >
            <div className="flex flex-1 items-center justify-between px-2.5 py-1.5">
              <button
                type="button"
                onClick={() => handleSelectStep("score")}
                className={`flex h-11 w-11 items-center justify-center rounded font-sans text-[42px] leading-none font-black text-white tabular-nums transition-[outline-color,opacity] duration-150 ${scorebugZoneClass(
                  activeStep === "score"
                )}`}
              >
                2
              </button>

              <button
                type="button"
                onClick={() => handleSelectStep("teams")}
                aria-label="查看密尔沃基酿酒人队标说明"
                className={`flex h-11 w-12 items-center justify-center rounded transition-[outline-color,opacity] duration-150 ${scorebugZoneClass(
                  activeStep === "teams"
                )}`}
              >
                <Image
                  src="/images/glossary/team-mlb-mil.svg"
                  alt="密尔沃基酿酒人官方队标"
                  width={40}
                  height={40}
                  unoptimized
                  className="h-9 w-9 object-contain"
                />
              </button>
            </div>
            <div className="h-[4px] w-full bg-[#FACC15]" />
          </div>
        </div>

        {/* Tier 4: Protruding 3D Base Cushions Flanked by 2+2 Yellow ABS Challenge Bars */}
        <div className="-mt-3 flex items-start justify-between px-1">
          <button
            type="button"
            onClick={() => handleSelectStep("absChallenge")}
            aria-label="查看客队 ABS 好坏球挑战次数说明"
            className={`mt-3 flex items-center gap-1.5 rounded px-1 py-1 transition-[outline-color,opacity] duration-150 ${scorebugZoneClass(
              activeStep === "absChallenge"
            )}`}
          >
            <span className="h-2 w-5 bg-[#F5C518]" />
            <span className="h-2 w-5 bg-[#F5C518]" />
          </button>

          <button
            type="button"
            onClick={() => handleSelectStep("bases")}
            aria-label="查看二垒占垒图解"
            className={`rounded-lg px-1 py-0.5 transition-[outline-color,opacity] duration-150 ${scorebugZoneClass(
              activeStep === "bases"
            )}`}
          >
            <MlbBases3DGraphic bases={[false, true, false]} highlighted={activeStep === "bases"} />
          </button>

          <button
            type="button"
            onClick={() => handleSelectStep("absChallenge")}
            aria-label="查看主队 ABS 好坏球挑战次数说明"
            className={`mt-3 flex items-center gap-1.5 rounded px-1 py-1 transition-[outline-color,opacity] duration-150 ${scorebugZoneClass(
              activeStep === "absChallenge"
            )}`}
          >
            <span className="h-2 w-5 bg-[#F5C518]" />
            <span className="h-2 w-5 bg-[#F5C518]" />
          </button>
        </div>
      </div>
    </ScorebugWalkthroughShell>
  );
}
