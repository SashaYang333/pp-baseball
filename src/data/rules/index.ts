import { BASICS_COMIC_SLIDES } from "./01-basics";
import { FIELD_COMIC_SLIDES } from "./02-field";
import { OUTS_COUNT_COMIC_SLIDES } from "./03-outs-count";
import { HIGHLIGHTS_COMIC_SLIDES } from "./04-highlights";
import type { ComicChapter } from "./types";

export * from "./types";
export {
  BASICS_COMIC_SLIDES,
  FIELD_COMIC_SLIDES,
  OUTS_COUNT_COMIC_SLIDES,
  HIGHLIGHTS_COMIC_SLIDES,
};

export const COMIC_CHAPTERS: ComicChapter[] = [
  {
    id: "basics",
    order: 1,
    shortTitle: "01 核心玩法",
    title: "棒球是怎么玩起来的？",
    subtitle: "从两个无聊的人扔球，一步步推演出 9 局攻防大战",
    slides: BASICS_COMIC_SLIDES,
  },
  {
    id: "field",
    order: 2,
    shortTitle: "02 球场阵型",
    title: "球场长啥样 & 9v9 怎么站？",
    subtitle: "扇形界内外、四垒位置与强制进垒链条",
    slides: FIELD_COMIC_SLIDES,
  },
  {
    id: "outs-count",
    order: 3,
    shortTitle: "03 好坏球与出局",
    title: "好坏球与 4 种出局大法",
    subtitle: "看懂 B-S-O 记分牌，接杀 / 触杀 / 封杀 / 三振全解析",
    slides: OUTS_COUNT_COMIC_SLIDES,
  },
  {
    id: "highlights",
    order: 4,
    shortTitle: "04 名场面与暗号",
    title: "高光名场面与场边暗号",
    subtitle: "全垒打、盗垒、接杀回垒与神秘战术手势",
    slides: HIGHLIGHTS_COMIC_SLIDES,
  },
];
