export type ComicChapterId = "basics" | "field" | "outs-count" | "highlights";

export type ComicPanelId =
  // Chapter 1: 棒球是怎么玩起来的
  | "catch"
  | "intruder"
  | "hit-far"
  | "duel"
  | "helpers"
  | "square-run"
  | "three-bases"
  | "teammate-drive"
  | "uniforms"
  | "nine-innings"
  | "offense-vs-defense"
  | "win-and-mercy"
  | "finale"
  // Chapter 2: 球场长啥样 & 9v9 怎么站
  | "fan-field"
  | "four-bases"
  | "lineup-9v4"
  | "force-play"
  | "field-finale"
  // Chapter 3: 好坏球与 4 种出局大法
  | "strike-zone"
  | "foul-battle"
  | "walk-hbp"
  | "three-outs"
  | "strikeout"
  | "fly-out"
  | "force-double-play"
  | "tag-out"
  | "outs-finale"
  // Chapter 4: 高光名场面与场边暗号
  | "hits-homerun"
  | "stealing"
  | "tag-up"
  | "catcher-signs"
  | "coach-signs"
  | "highlights-finale";

export type RuleTextTone =
  | "strike"
  | "ball"
  | "out"
  | "bold"
  | "defense"
  | "offense"
  | "foul";

export type RuleTextPart =
  | string
  | {
      text: string;
      tone: RuleTextTone;
    };

export type RuleRichContent = string | RuleTextPart[];

export interface ComicSlide {
  id: ComicPanelId;
  step: number;
  badge: string;
  title: string;
  narration: RuleRichContent;
  highlight?: RuleRichContent;
  link?: {
    label: string;
    href: string;
  };
}

export interface ComicChapter {
  id: ComicChapterId;
  order: number;
  shortTitle: string;
  title: string;
  subtitle: string;
  slides: ComicSlide[];
}

// Legacy compatibility types
export type RuleModuleId = "basics" | "offense" | "defense" | "advanced";

export type RuleChapterId = "basics" | "count" | "positions" | "faq";

export interface DefensePosition {
  number: number;
  code: string;
  name: string;
  englishName: string;
  zone: "battery" | "infield" | "outfield";
  duty: string;
  beginnerTip: string;
}

export interface RuleStep {
  step: number;
  title: string;
  description: string;
  highlight?: string;
}

export interface FaqItem {
  id: string;
  question: string;
  shortAnswer: string;
  detail: string;
  tag: string;
}

export interface RuleChapterMeta {
  id: RuleChapterId;
  order: number;
  title: string;
  subtitle: string;
  estimatedMinutes: number;
}
