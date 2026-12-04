import Link from "next/link";
import { ArrowRight, BookOpen, Compass, Gamepad2, Trophy } from "lucide-react";
import { MODULE_CARDS, SITE_CONFIG } from "@/config";

const MODULE_ACCENTS = [
  {
    inning: "INNING 01",
    stripe: "bg-[#C81E1E]",
    badge: "bg-[#C81E1E]/10 text-[#C81E1E]",
    hoverBorder: "hover:border-[#C81E1E]",
    icon: BookOpen,
  },
  {
    inning: "INNING 02",
    stripe: "bg-[#1D3557]",
    badge: "bg-[#1D3557]/10 text-[#1D3557]",
    hoverBorder: "hover:border-[#1D3557]",
    icon: Compass,
  },
  {
    inning: "INNING 03",
    stripe: "bg-[#F59E0B]",
    badge: "bg-[#FEF3C7] text-[#92400E]",
    hoverBorder: "hover:border-[#F59E0B]",
    icon: Trophy,
  },
  {
    inning: "INNING 04",
    stripe: "bg-[#1E40AF]",
    badge: "bg-[#DBEAFE] text-[#1E3A8A]",
    hoverBorder: "hover:border-[#1E40AF]",
    icon: Gamepad2,
  },
] as const;

export default function HomePage() {
  return (
    <div className="bg-white text-[#1D3557]">
      {/* Full-bleed Baseball Hero Banner (No Topbar) */}
      <section className="relative overflow-hidden border-b-4 border-[#C81E1E] bg-white">
        {/* Subtle chalk field grid */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-35"
          style={{
            backgroundImage:
              "linear-gradient(to right, rgba(29,53,87,0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(29,53,87,0.06) 1px, transparent 1px)",
            backgroundSize: "48px 48px",
          }}
        />

        {/* Decorative Baseball Seam SVG Arcs */}
        <svg
          aria-hidden="true"
          viewBox="0 0 420 420"
          className="pointer-events-none absolute -right-24 -top-20 h-[440px] w-[440px] text-[#C81E1E]/15 sm:-right-12 sm:top-0 sm:h-[540px] sm:w-[540px]"
          fill="none"
        >
          <path
            d="M70 20 C 170 110, 170 310, 70 400"
            stroke="currentColor"
            strokeWidth="3"
            strokeDasharray="10 10"
            strokeLinecap="round"
          />
          <path
            d="M350 20 C 250 110, 250 310, 350 400"
            stroke="currentColor"
            strokeWidth="3"
            strokeDasharray="10 10"
            strokeLinecap="round"
          />
        </svg>

        <div className="relative mx-auto max-w-6xl px-4 pb-14 pt-8 sm:px-6 sm:pb-20 sm:pt-10">
          {/* Minimal Brand Crest Bar (Replaces Topbar on Home) */}
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#1D3557]/10 pb-6">
            <div className="flex items-center gap-3">
              <span className="relative flex h-11 w-11 items-center justify-center rounded-xl bg-[#C81E1E] text-base font-black tracking-tighter text-white shadow-sm">
                PP
                <span className="absolute -right-1 -top-1 h-3 w-3 rounded-full border-2 border-white bg-[#FACC15]" />
              </span>
              <div>
                <div className="text-lg font-black tracking-tight text-[#1D3557]">
                  {SITE_CONFIG.name}
                </div>
                <div className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-[#C81E1E]">
                  {SITE_CONFIG.englishName}
                </div>
              </div>
            </div>

            {/* B-S-O Indicator Pill */}
            <div className="inline-flex items-center gap-3 rounded-full border border-[#1D3557]/15 bg-[#FAF8F5] px-4 py-1.5 text-xs font-bold tracking-wider text-[#1D3557]">
              <span className="font-mono uppercase">PLAY BALL</span>
              <span className="h-3 w-px bg-[#1D3557]/20" />
              <span className="flex items-center gap-1.5 font-mono text-[11px]">
                <span className="h-2.5 w-2.5 rounded-full bg-[#1E40AF]" title="Ball" />
                <span className="h-2.5 w-2.5 rounded-full bg-[#FACC15]" title="Strike" />
                <span className="h-2.5 w-2.5 rounded-full bg-[#C81E1E]" title="Out" />
              </span>
            </div>
          </div>

          {/* Main Banner Grid */}
          <div className="mt-10 grid items-center gap-10 lg:mt-14 lg:grid-cols-12 lg:gap-12">
            <div className="lg:col-span-7">
              <div className="inline-flex items-center gap-2 rounded-md bg-[#FEF3C7] px-3 py-1 text-xs font-extrabold uppercase tracking-wider text-[#92400E]">
                <span className="h-2 w-2 rounded-full bg-[#C81E1E]" />
                零基础棒球启蒙站 · ROOKIE GUIDE
              </div>

              <h1 className="mt-5 text-4xl font-black leading-[1.12] tracking-tight text-[#1D3557] sm:text-5xl lg:text-6xl">
                从零看懂
                <span className="relative mx-2 inline-block text-[#C81E1E]">
                  每一记好球
                  <span className="absolute -bottom-1 left-0 h-2 w-full bg-[#FACC15]/50 -z-10" />
                </span>
              </h1>

              <p className="mt-6 max-w-xl text-base leading-relaxed text-[#1D3557]/75 sm:text-lg">
                {SITE_CONFIG.description}
              </p>

              {/* Quick Key Metrics / Tags */}
              <div className="mt-6 flex flex-wrap gap-2.5 text-xs font-bold">
                <span className="rounded-md border border-[#C81E1E]/25 bg-[#C81E1E]/5 px-3 py-1.5 text-[#C81E1E]">
                  图解规则
                </span>
                <span className="rounded-md border border-[#1D3557]/20 bg-[#1D3557]/5 px-3 py-1.5 text-[#1D3557]">
                  中英术语对照
                </span>
                <span className="rounded-md border border-[#F59E0B]/40 bg-[#FEF3C7]/60 px-3 py-1.5 text-[#92400E]">
                  跑垒闯关测验
                </span>
                <span className="rounded-md border border-[#1E40AF]/25 bg-[#DBEAFE]/60 px-3 py-1.5 text-[#1E3A8A]">
                  轻量化互动游戏
                </span>
              </div>

              {/* Primary CTAs */}
              <div className="mt-9 flex flex-wrap items-center gap-4">
                <Link
                  href="/rules"
                  className="inline-flex h-12 items-center gap-2.5 rounded-lg bg-[#C81E1E] px-6 text-sm font-bold text-white shadow-sm transition-colors hover:bg-[#991B1B]"
                >
                  开始规则启蒙
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/glossary"
                  className="inline-flex h-12 items-center gap-2 rounded-lg border-2 border-[#1D3557] bg-white px-6 text-sm font-bold text-[#1D3557] transition-colors hover:bg-[#1D3557] hover:text-white"
                >
                  速查棒球术语
                </Link>
              </div>
            </div>

            {/* Right Visual: Baseball Diamond + Scoreboard Widget */}
            <div className="lg:col-span-5">
              <div className="relative rounded-2xl border-2 border-[#1D3557] bg-[#FAF8F5] p-5 shadow-[6px_6px_0px_0px_#C81E1E]">
                {/* Scoreboard Header Strip */}
                <div className="flex items-center justify-between rounded-lg bg-[#1D3557] px-4 py-2.5 text-white">
                  <span className="font-mono text-xs font-bold tracking-widest text-[#FACC15]">
                    FIELD OVERVIEW
                  </span>
                  <span className="font-mono text-xs font-semibold text-white/80">
                    9 INNINGS · 3 OUTS
                  </span>
                </div>

                {/* SVG Baseball Diamond */}
                <div className="my-5 flex items-center justify-center">
                  <svg
                    viewBox="0 0 260 220"
                    className="h-48 w-full max-w-[260px]"
                    role="img"
                    aria-label="棒球内野菱形示意图"
                  >
                    {/* Outfield arc */}
                    <path
                      d="M 24 126 A 120 120 0 0 1 236 126"
                      fill="none"
                      stroke="#1D3557"
                      strokeOpacity="0.18"
                      strokeWidth="2"
                      strokeDasharray="6 6"
                    />
                    {/* Foul lines */}
                    <line
                      x1="130"
                      y1="196"
                      x2="26"
                      y2="92"
                      stroke="#1D3557"
                      strokeOpacity="0.25"
                      strokeWidth="2"
                    />
                    <line
                      x1="130"
                      y1="196"
                      x2="234"
                      y2="92"
                      stroke="#1D3557"
                      strokeOpacity="0.25"
                      strokeWidth="2"
                    />
                    {/* Infield Diamond */}
                    <polygon
                      points="130,44 206,120 130,196 54,120"
                      fill="#FFFFFF"
                      stroke="#C81E1E"
                      strokeWidth="3"
                    />
                    {/* Pitcher's Mound */}
                    <circle
                      cx="130"
                      cy="120"
                      r="12"
                      fill="#FAF8F5"
                      stroke="#1D3557"
                      strokeWidth="2"
                    />
                    <rect x="124" y="118.5" width="12" height="3" fill="#C81E1E" />

                    {/* 2B */}
                    <rect
                      x="123"
                      y="37"
                      width="14"
                      height="14"
                      transform="rotate(45 130 44)"
                      fill="#FACC15"
                      stroke="#1D3557"
                      strokeWidth="2"
                    />
                    {/* 1B */}
                    <rect
                      x="199"
                      y="113"
                      width="14"
                      height="14"
                      transform="rotate(45 206 120)"
                      fill="#FFFFFF"
                      stroke="#1D3557"
                      strokeWidth="2"
                    />
                    {/* 3B */}
                    <rect
                      x="47"
                      y="113"
                      width="14"
                      height="14"
                      transform="rotate(45 54 120)"
                      fill="#FFFFFF"
                      stroke="#1D3557"
                      strokeWidth="2"
                    />
                    {/* Home Plate Pentagon */}
                    <polygon
                      points="123,190 137,190 137,197 130,203 123,197"
                      fill="#C81E1E"
                      stroke="#1D3557"
                      strokeWidth="2"
                    />

                    {/* Labels */}
                    <text
                      x="130"
                      y="24"
                      textAnchor="middle"
                      className="fill-[#1D3557] font-mono text-[10px] font-bold"
                    >
                      2B 二垒
                    </text>
                    <text
                      x="224"
                      y="124"
                      textAnchor="start"
                      className="fill-[#1D3557] font-mono text-[10px] font-bold"
                    >
                      1B
                    </text>
                    <text
                      x="36"
                      y="124"
                      textAnchor="end"
                      className="fill-[#1D3557] font-mono text-[10px] font-bold"
                    >
                      3B
                    </text>
                    <text
                      x="130"
                      y="216"
                      textAnchor="middle"
                      className="fill-[#C81E1E] font-mono text-[10px] font-bold"
                    >
                      HOME 本垒
                    </text>
                  </svg>
                </div>

                {/* Mini B-S-O Count Strip */}
                <div className="grid grid-cols-3 gap-2 rounded-lg border border-[#1D3557]/15 bg-white p-3 font-mono text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-[#1E40AF]">B</span>
                    <span className="flex gap-1">
                      <span className="h-2.5 w-2.5 rounded-full bg-[#1E40AF]" />
                      <span className="h-2.5 w-2.5 rounded-full bg-[#1E40AF]" />
                      <span className="h-2.5 w-2.5 rounded-full bg-[#1D3557]/15" />
                    </span>
                  </div>
                  <div className="flex items-center justify-between border-x border-[#1D3557]/10 px-2">
                    <span className="font-bold text-[#B45309]">S</span>
                    <span className="flex gap-1">
                      <span className="h-2.5 w-2.5 rounded-full bg-[#FACC15]" />
                      <span className="h-2.5 w-2.5 rounded-full bg-[#1D3557]/15" />
                    </span>
                  </div>
                  <div className="flex items-center justify-between pl-1">
                    <span className="font-bold text-[#C81E1E]">O</span>
                    <span className="flex gap-1">
                      <span className="h-2.5 w-2.5 rounded-full bg-[#C81E1E]" />
                      <span className="h-2.5 w-2.5 rounded-full bg-[#1D3557]/15" />
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Station Intro Section (Game Day Program) */}
      <section className="border-b border-[#1D3557]/10 bg-[#FAF8F5]">
        <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
          <div className="grid gap-8 lg:grid-cols-12 lg:items-start">
            <div className="lg:col-span-5">
              <p className="font-mono text-xs font-bold uppercase tracking-[0.2em] text-[#C81E1E]">
                ABOUT THE CLUB · 站内介绍
              </p>
              <h2 className="mt-2 text-2xl font-black tracking-tight text-[#1D3557] sm:text-3xl">
                为什么做 PP 棒球社？
              </h2>
              <p className="mt-4 text-sm leading-relaxed text-[#1D3557]/75 sm:text-base">
                棒球比赛节奏独特、术语密集，很多新手在打开直播或踏上球场时容易被“好坏球、安打、高飞牺牲打”劝退。我们把复杂规则拆成看得懂、玩得起来的轻量模块，让你用一局比赛的时间真正入门。
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-3 lg:col-span-7">
              <div className="rounded-xl border border-[#1D3557]/15 bg-white p-5">
                <div className="font-mono text-xs font-black text-[#C81E1E]">
                  STEP 01
                </div>
                <h3 className="mt-2 text-base font-extrabold text-[#1D3557]">
                  先看懂局势
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-[#1D3557]/70">
                  从攻防轮换、好坏球计数到内野守备站位，用直观图解建立全局概念。
                </p>
              </div>
              <div className="rounded-xl border border-[#1D3557]/15 bg-white p-5">
                <div className="font-mono text-xs font-black text-[#1E40AF]">
                  STEP 02
                </div>
                <h3 className="mt-2 text-base font-extrabold text-[#1D3557]">
                  听懂解说词
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-[#1D3557]/70">
                  把常见英文简写与中文解说词放在一起对照，看比赛不再一头雾水。
                </p>
              </div>
              <div className="rounded-xl border border-[#1D3557]/15 bg-white p-5">
                <div className="font-mono text-xs font-black text-[#B45309]">
                  STEP 03
                </div>
                <h3 className="mt-2 text-base font-extrabold text-[#1D3557]">
                  实战跑垒感
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-[#1D3557]/70">
                  通过趣味问答与互动小游戏巩固判断力，真正形成比赛直觉。
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Four Core Modules Showcase */}
      <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-18">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="font-mono text-xs font-bold uppercase tracking-[0.2em] text-[#C81E1E]">
              CLUB MODULES · 四大板块
            </p>
            <h2 className="mt-2 text-2xl font-black tracking-tight text-[#1D3557] sm:text-3xl">
              选择你的入门局数
            </h2>
          </div>
          <span className="font-mono text-xs font-semibold text-[#1D3557]/60">
            4 MODULES AVAILABLE
          </span>
        </div>

        <div className="mt-8 grid gap-5 sm:grid-cols-2">
          {MODULE_CARDS.map((card, index) => {
            const accent = MODULE_ACCENTS[index % MODULE_ACCENTS.length];
            const Icon = accent.icon;
            return (
              <Link
                key={card.id}
                href={card.href}
                className={`group relative flex flex-col overflow-hidden rounded-xl border-2 border-[#1D3557]/15 bg-white transition-all hover:-translate-y-0.5 hover:shadow-md ${accent.hoverBorder}`}
              >
                <div className={`h-1.5 w-full ${accent.stripe}`} />
                <div className="flex flex-1 flex-col justify-between p-6">
                  <div>
                    <div className="flex items-center justify-between gap-3">
                      <span className="font-mono text-xs font-black tracking-wider text-[#1D3557]/60">
                        {accent.inning}
                      </span>
                      <span
                        className={`rounded-md px-2.5 py-0.5 text-xs font-bold ${accent.badge}`}
                      >
                        {card.badge}
                      </span>
                    </div>

                    <div className="mt-4 flex items-center gap-3">
                      <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#FAF8F5] text-[#1D3557]">
                        <Icon className="h-5 w-5" />
                      </span>
                      <h3 className="text-lg font-extrabold text-[#1D3557] group-hover:text-[#C81E1E]">
                        {card.title}
                      </h3>
                    </div>

                    <p className="mt-3 text-sm leading-relaxed text-[#1D3557]/75">
                      {card.description}
                    </p>
                  </div>

                  <div className="mt-5 flex items-center gap-1.5 text-xs font-bold text-[#C81E1E]">
                    <span>进入板块</span>
                    <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      </section>
    </div>
  );
}
