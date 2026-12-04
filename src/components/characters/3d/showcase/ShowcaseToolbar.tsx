import Link from "next/link";
import { ArrowLeft, CheckCircle2, LandPlot, Play, RotateCcw, Users } from "lucide-react";
import type { PawnPose } from "../types";
import { SHOWCASE_HIGHLIGHTS } from "./showcaseSlots";

export type ShowcaseTab = "characters" | "stadium";

const POSE_OPTIONS: Array<{ id: PawnPose; label: string }> = [
  { id: "action", label: "招牌动作" },
  { id: "idle", label: "待命" },
  { id: "run", label: "跑垒" },
  { id: "celebrate", label: "SAFE欢呼" },
];

interface ShowcaseToolbarProps {
  activeTab: ShowcaseTab;
  onTabChange: (tab: ShowcaseTab) => void;
  pose: PawnPose;
  onPoseChange: (pose: PawnPose) => void;
  onResetView: () => void;
}

export function ShowcaseToolbar({
  activeTab,
  onTabChange,
  pose,
  onPoseChange,
  onResetView,
}: ShowcaseToolbarProps) {
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link
            href="/rules"
            className="mb-1.5 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 transition hover:text-[#1D3557]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            返回当前规则页
          </Link>
          <h1 className="text-xl font-extrabold tracking-tight text-[#1D3557] sm:text-2xl">
            Web3D 棒球角色、球具与球场模型库
          </h1>
          <p className="mt-0.5 text-xs text-slate-600 sm:text-sm">
            {activeTab === "characters" ? (
              <>
                后排展示{" "}
                <span className="font-semibold text-[#1D3557]">
                  投手 · 击球员 · 野手 · 捕手 · 跑垒员 · 黑色制服裁判 · 观众
                </span>
                ，前排展示{" "}
                <span className="font-semibold text-[#E63946]">
                  无缝贴合帽 · 极简手套 · 护面罩 · 红线棒球
                </span>
              </>
            ) : (
              "完整 3D 微缩棒球场资产：标准草纹与警戒道、本垒五边形与打击/捕手区、两侧看台、本垒打标杆柱与计分板"
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 rounded-full border border-slate-200 bg-white p-1 shadow-xs">
            <button
              type="button"
              onClick={() => onTabChange("characters")}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold transition ${
                activeTab === "characters"
                  ? "bg-[#1D3557] text-white"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              <Users className="h-3.5 w-3.5" />
              角色与球具
            </button>
            <button
              type="button"
              onClick={() => onTabChange("stadium")}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold transition ${
                activeTab === "stadium"
                  ? "bg-[#1D3557] text-white"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              <LandPlot className="h-3.5 w-3.5" />
              3D棒球场建模
            </button>
          </div>

          {activeTab === "characters" && (
            <>
              <div className="flex items-center gap-1.5 rounded-full border border-slate-200 bg-white p-1 shadow-xs">
                <span className="inline-flex items-center gap-1 pl-2.5 pr-1 text-xs font-bold text-[#1D3557]">
                  <Play className="h-3.5 w-3.5 text-[#E63946]" />
                  动作:
                </span>
                {POSE_OPTIONS.map((opt) => {
                  const active = pose === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onPoseChange(opt.id)}
                      className={`rounded-full px-3 py-1 text-xs font-bold transition ${
                        active
                          ? "bg-[#E63946] text-white"
                          : "text-slate-600 hover:bg-slate-100"
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={onResetView}
                className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-[#1D3557] shadow-xs transition hover:bg-slate-50"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                重置全景
              </button>
            </>
          )}
        </div>
      </div>

      {activeTab === "characters" && (
        <div className="mb-4 flex flex-wrap gap-2 rounded-2xl border border-slate-200/90 bg-white px-4 py-2.5 text-xs text-slate-700 shadow-xs">
          {SHOWCASE_HIGHLIGHTS.map((item) => (
            <span
              key={item}
              className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 font-medium text-[#1D3557]"
            >
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
              {item}
            </span>
          ))}
        </div>
      )}
    </>
  );
}
