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
  { href: "/", label: "首页" },
  { href: "/rules", label: "规则" },
  { href: "/games", label: "小游戏" },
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
    badge: "敬请期待",
    description: "安打、保送、双杀、高飞牺牲打……把解说常念叨的棒球黑话翻译成人话，以后看球再也不用边看边搜。",
    image: "/images/home/module-glossary.png",
    status: "coming_soon",
  },
  {
    id: "quiz",
    href: "/quiz",
    title: "进阶场景题",
    badge: "敬请期待",
    description:
      "球一打出去，场上球员各忙各的是在干啥？通过真实比赛局面，带你读懂每一个 Play 。",
    image: "/images/home/module-quiz.png",
    status: "coming_soon",
  },
];
