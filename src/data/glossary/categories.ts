import type { GlossaryCategoryMeta } from "./types";

export const GLOSSARY_CATEGORIES: GlossaryCategoryMeta[] = [
  {
    id: "general",
    order: 1,
    title: "赛制与场地",
    shortTitle: "赛制场地",
    description: "看懂一场比赛怎么分胜负、球场区域与常见场边俗称",
  },
  {
    id: "pitching",
    order: 2,
    title: "投球与判罚",
    shortTitle: "投球判罚",
    description: "好球带、球数博弈、三振保送与投手角色分工",
  },
  {
    id: "batting",
    order: 3,
    title: "打击与击球",
    shortTitle: "打击击球",
    description: "各类安打、本垒打、牺牲打与击球质量术语",
  },
  {
    id: "defense",
    order: 4,
    title: "守备与出局",
    shortTitle: "守备出局",
    description: "1~9 号守备编号、出局判定、双杀链条与失误",
  },
  {
    id: "baserunning",
    order: 5,
    title: "跑垒与战术",
    shortTitle: "跑垒战术",
    description: "盗垒、牵制、夹杀、返垒与高阶进攻战术",
  },
  {
    id: "stats",
    order: 6,
    title: "数据与记分板",
    shortTitle: "数据记分",
    description: "看懂转播记分板、R/H/E 与核心攻防数据",
  },
];
