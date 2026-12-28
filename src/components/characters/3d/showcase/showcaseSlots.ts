import type { PawnRole, PawnTeam } from "../types";

export interface ShowcaseSlot {
  id: string;
  kind:
    | "pawn"
    | "spectator-pair"
    | "offense-cap"
    | "defense-cap"
    | "fielder-glove"
    | "catcher-mitt"
    | "catcher-mask"
    | "baseball-prop";
  role?: PawnRole;
  team?: PawnTeam;
  skinColor?: string;
  hasCap?: boolean;
  hasBall?: boolean;
  title: string;
  badge: string;
  badgeColor: string;
  desc: string;
  x: number;
  z: number;
  rotY: number;
}

export const SHOWCASE_SLOTS: ShowcaseSlot[] = [
  // Back Row: 7 Character Pawns (including Black-Uniform Umpire)
  {
    id: "pitcher",
    kind: "pawn",
    role: "pitcher",
    team: "defense",
    skinColor: "#E8A476",
    hasCap: true,
    hasBall: true,
    title: "投手 Pitcher",
    badge: "防守方",
    badgeColor: "#1D3557",
    desc: "无缝贴合藏青球帽 + 左手直接展示极简野手手套 + 右手持球",
    x: -4.2,
    z: -0.95,
    rotY: 0.16,
  },
  {
    id: "batter",
    kind: "pawn",
    role: "batter",
    team: "offense",
    skinColor: "#F3C19D",
    hasCap: true,
    title: "击球员 Batter",
    badge: "进攻方",
    badgeColor: "#E63946",
    desc: "双侧圆形镂空护耳打击头盔 + 木质球棒",
    x: -2.8,
    z: -0.95,
    rotY: 0.1,
  },
  {
    id: "fielder",
    kind: "pawn",
    role: "fielder",
    team: "defense",
    skinColor: "#C98757",
    hasCap: true,
    hasBall: false,
    title: "野手 Fielder",
    badge: "防守方",
    badgeColor: "#1D3557",
    desc: "戴手套一侧直接以极简立体野手手套作为悬浮手",
    x: -1.4,
    z: -0.95,
    rotY: 0.05,
  },
  {
    id: "catcher",
    kind: "pawn",
    role: "catcher",
    team: "defense",
    skinColor: "#EDA879",
    hasCap: true,
    hasBall: false,
    title: "捕手 Catcher",
    badge: "防守方",
    badgeColor: "#1D3557",
    desc: "无后带简洁护面罩 + 反戴贴合帽 + 护胸 + 极简捕手手套",
    x: 0,
    z: -0.95,
    rotY: 0,
  },
  {
    id: "runner",
    kind: "pawn",
    role: "runner",
    team: "offense",
    skinColor: "#E8A476",
    hasCap: true,
    title: "跑垒员 Runner",
    badge: "进攻方",
    badgeColor: "#E63946",
    desc: "双侧圆形镂空护耳打击头盔，前倾冲刺跑垒与上垒欢呼",
    x: 1.4,
    z: -0.95,
    rotY: -0.05,
  },
  {
    id: "umpire",
    kind: "pawn",
    role: "umpire",
    team: "umpire",
    skinColor: "#E2A073",
    hasCap: true,
    title: "裁判 Umpire",
    badge: "裁判",
    badgeColor: "#181A20",
    desc: "纯黑主审制服 + 短帽檐主审黑帽 + 主审护面罩（含护喉挡板）+ 举手判罚动作",
    x: 2.8,
    z: -0.95,
    rotY: -0.1,
  },
  {
    id: "spectators",
    kind: "spectator-pair",
    title: "观众席组合",
    badge: "看台席",
    badgeColor: "#475569",
    desc: "无帽光头观众与戴帽观众混排组合",
    x: 4.25,
    z: -0.95,
    rotY: -0.16,
  },

  // Front Row: 6 Standalone Minimalist 3D Equipment Models
  {
    id: "offense-cap",
    kind: "offense-cap",
    title: "进攻打击头盔",
    badge: "独立帽子",
    badgeColor: "#E63946",
    desc: "帽檐无缝贴合 + 双侧圆形镂空护耳 + 顶部 2×2 镂空通风孔",
    x: -3.75,
    z: 1.05,
    rotY: -1.02,
  },
  {
    id: "defense-cap",
    kind: "defense-cap",
    title: "防守棒球帽",
    badge: "独立帽子",
    badgeColor: "#1D3557",
    desc: "弧形帽檐与帽冠底沿 100% 严丝合缝贴合、圆润光滑",
    x: -2.25,
    z: 1.05,
    rotY: -0.35,
  },
  {
    id: "fielder-glove",
    kind: "fielder-glove",
    title: "3D野手手套",
    badge: "独立手套",
    badgeColor: "#B45309",
    desc: "上宽下窄收敛式掌跟：大拇指与小拇指向底部掌跟自然围合收敛 + 镂空工字球挡",
    x: -0.75,
    z: 1.05,
    rotY: -0.28,
  },
  {
    id: "catcher-mitt",
    kind: "catcher-mitt",
    title: "3D捕手手套",
    badge: "独立手套",
    badgeColor: "#9A3412",
    desc: "极简厚实环形外圈 + 凹陷球窝 + 纯净圆润无多余细节背面",
    x: 0.75,
    z: 1.05,
    rotY: 0.25,
  },
  {
    id: "catcher-mask",
    kind: "catcher-mask",
    title: "3D捕手面罩",
    badge: "独立护具",
    badgeColor: "#475569",
    desc: "省略脑后半圈绑带杂线，保留内侧减震软垫与护面金属网架",
    x: 2.25,
    z: 1.05,
    rotY: -0.22,
  },
  {
    id: "baseball-prop",
    kind: "baseball-prop",
    title: "3D红线棒球",
    badge: "独立球具",
    badgeColor: "#E63946",
    desc: "保留标准 )( 双马蹄光滑红线走向，去除细碎针脚纹理",
    x: 3.75,
    z: 1.05,
    rotY: 0,
  },
];

export const SHOWCASE_HIGHLIGHTS = [
  "野手手套改为大拇指与小拇指向底部掌跟U形收敛（取消圆形掌垫，还原四格镂空球挡）",
  "主审裁判佩戴护面罩（最外层银白铁网+垂挂护喉挡板）+ 正戴短帽檐主审帽",
  "进攻打击头盔双侧圆形镂空护耳 + 顶部 4 孔通风 + 内衬减震层，全局打者与跑垒员已同步",
  "捕手手套背面极简光滑 + 护面罩无脑后杂线",
];
