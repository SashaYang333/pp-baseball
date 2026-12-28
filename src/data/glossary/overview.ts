import type { GlossaryOverviewConfig } from "./types";

export const GLOSSARY_OVERVIEW_CONFIG: GlossaryOverviewConfig = {
  curiosityHooks: [
    {
      id: "uncaught-third-strike",
      tag: "跑垒规则",
      tone: "green",
      question: "明明已经三振出局了，为什么打者还能拔腿跑上一垒？",
    },
    {
      id: "squeeze-play",
      tag: "奇袭战术",
      tone: "red",
      question: "投手刚抬腿，三垒跑者直接冲本垒，这是什么战术？",
    },
    {
      id: "infield-fly",
      tag: "防偷鸡规则",
      tone: "navy",
      question: "球还在天上没接住，裁判凭什么直接判打者出局？",
    },
    {
      id: "two-way-player",
      tag: "特殊规则",
      tone: "amber",
      question: "为什么 MLB 专门为大谷翔平改了一条规则？",
    },
  ],
  sceneGroups: [
    {
      title: "看懂转播记分板",
      tone: "navy",
      ids: ["broadcast-scorebug", "rhe", "bso", "avg", "ops", "era", "war"],
    },
    {
      title: "解说最常喊的高光词",
      tone: "red",
      ids: [
        "double-play",
        "grand-slam",
        "sacrifice-fly",
        "tag-up",
        "stolen-base",
        "rundown",
        "walk-off",
      ],
    },
    {
      title: "经常听懵的球场俗称",
      tone: "green",
      ids: ["dh", "risp", "bullpen", "wild-pitch", "fielders-choice", "balk", "lob"],
    },
  ],
};
