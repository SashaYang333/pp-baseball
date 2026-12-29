export const HOME_CONTENT_SECTION_ID = "home-mission";
export const HOME_CONTENT_HREF = `/#${HOME_CONTENT_SECTION_ID}`;

const IMMERSIVE_PORTAL_PREFIXES = ["/rules", "/quiz/play"] as const;

export function isImmersivePortalRoute(pathname: string | null | undefined): boolean {
  if (!pathname) return false;
  return IMMERSIVE_PORTAL_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}

export interface NavItem {
  href: string;
  label: string;
}

export interface ModuleCardConfig {
  id: string;
  href: string;
  title: string;
  badge: string;
  description: string;
  ctaLabel?: string;
  image: string;
  status: "available" | "coming_soon";
}

export const NAV_ITEMS: NavItem[] = [
  { href: "/rules", label: "规则" },
  { href: "/games", label: "小游戏" },
  { href: "/glossary", label: "术语" },
  { href: "/contact", label: "联系我们" },
];

export const MODULE_CARDS: ModuleCardConfig[] = [
  {
    id: "rules",
    href: "/rules",
    title: "3分钟速通棒球规则",
    badge: "3D 沙盘",
    description: "棒球规则并没有那么复杂，进入 3D 沙盘，带你快速了解！",
    ctaLabel: "去看看 3D 沙盘",
    image: "/images/home/module-rules.png",
    status: "available",
  },
  {
    id: "games",
    href: "/games",
    title: "棒球小游戏",
    badge: "互动体验",
    description: "光看不练可不够，亲自上场体验打击、投球，甚至当一回主审裁判！",
    ctaLabel: "进去看看",
    image: "/images/home/module-games.png",
    status: "available",
  },
  {
    id: "glossary",
    href: "/glossary",
    title: "专业术语",
    badge: "3D 活体词典",
    description: "安打、保送、双杀、OPS……左侧目录一秒查词，3D 球场演示与大屏算分联动，以后看球再也不用边看边搜。",
    ctaLabel: "去查 3D 术语",
    image: "/images/home/module-glossary.png",
    status: "available",
  },
  {
    id: "quiz",
    href: "/quiz",
    title: "实战场景题",
    badge: "3D 场景",
    description:
      "球一打出去，场上球员各忙各的是在干啥？通过真实比赛局面与 3D 拆解，带你读懂每一个 Play。",
    ctaLabel: "进去练练",
    image: "/images/home/module-quiz.png",
    status: "coming_soon",
  },
  {
    id: "pitches",
    href: "/pitches",
    title: "球种图鉴",
    badge: "3D 球路",
    description:
      "四缝线、滑球、曲球、变速球、Sweeper……3D 拆解握法、旋转轴与变化轨迹，看懂投手手里每一颗魔球。",
    image: "/images/home/module-upcoming-mound.png",
    status: "coming_soon",
  },
];
