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
}

export const NAV_ITEMS: NavItem[] = [
  { href: "/", label: "首页" },
  { href: "/rules", label: "规则" },
  { href: "/glossary", label: "术语" },
  { href: "/quiz", label: "闯关" },
  { href: "/games", label: "小游戏" },
];

export const MODULE_CARDS: ModuleCardConfig[] = [
  {
    id: "rules",
    href: "/rules",
    title: "规则启蒙",
    badge: "核心模块",
    description: "PPT 互动式渐进学习：先看懂基础总览，再解锁进攻方、防守方与看球进阶名场面。",
  },
  {
    id: "glossary",
    href: "/glossary",
    title: "棒球术语",
    badge: "新增模块",
    description: "常见看球与解说术语词典，按打击、投球、守备、跑垒分类速查（框架占位）。",
  },
  {
    id: "quiz",
    href: "/quiz",
    title: "跑垒闯关",
    badge: "二期规划",
    description: "一垒到本垒分阶段答题闯关，边学边测并记录学习进度（框架占位）。",
  },
  {
    id: "games",
    href: "/games",
    title: "小游戏实验室",
    badge: "三期规划",
    description: "2D 防守跑动战术板与 3D 主审好坏球挑战（框架占位）。",
  },
];
