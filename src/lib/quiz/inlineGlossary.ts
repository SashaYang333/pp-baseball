export interface InlineGlossaryEntry {
  id: string;
  term: string;
  englishTerm: string;
  abbreviation?: string;
  summary: string;
}

/**
 * Fallback glossary entries for quiz-specific tactical/rule terms not yet in `GLOSSARY_TERMS`.
 * Standard dictionary terms (e.g. `force-out`, `tag-out`, `cutoff-relay`, `infield-fly`, etc.)
 * are resolved directly from `GLOSSARY_TERMS` via `glossaryTerms` / `InlineGlossaryTermsProvider`.
 */
export const QUIZ_INLINE_GLOSSARY: Record<string, InlineGlossaryEntry> = {
  "infield-in": {
    id: "infield-in",
    term: "内野趋前守备",
    englishTerm: "Infield In",
    summary:
      "三垒有人、胜负分差极小时，内野手全体向前贴近内野红土内缘站位，牺牲覆盖范围来换取接球后立刻传本垒阻挡得分的时间。",
  },
  "double-steal": {
    id: "double-steal",
    term: "双盗垒",
    englishTerm: "Double Steal",
    summary:
      "两名垒上跑者同时配合盗垒。常见“一三垒双盗”：一垒跑者故意起跑诱使捕手传二垒，三垒跑者伺机趁传球瞬间偷本垒得分。",
  },
  appeal: {
    id: "appeal",
    term: "申诉",
    englishTerm: "Appeal Play",
    summary:
      "对于漏踩垒包或飞球接杀提前离垒等违规，裁判通常不会主动叫停，需要守方在活球或规定时机内持球踩对应垒包（或触跑者）向裁判提出判出局。",
  },
  "time-play": {
    id: "time-play",
    term: "时间出局",
    englishTerm: "Time Play",
    summary:
      "两出局时，若第 3 个出局不是强迫出局（也不是打者未上一垒前出局），先一步跑回本垒踩垒的队友得分依然有效，以“踩本垒”与“触杀”的时间先后为准。",
  },
  "fourth-out": {
    id: "fourth-out",
    term: "第四出局",
    englishTerm: "Fourth Out",
    summary:
      "三出局后守方若发现另一名强迫推进或提前离垒的跑者有违规且该出局可取消已得分数，仍可在退场前补提申诉，用更有利的第四出局替换原第三出局。",
  },
  obstruction: {
    id: "obstruction",
    term: "防守阻挡",
    englishTerm: "Obstruction",
    abbreviation: "OBS",
    summary:
      "防守方在“未持球且未处于正在接击球的过程中”时，身体挡住跑者合法跑垒路线导致跑者减速或碰撞，裁判会按情况给予跑者应得的安全垒位。",
  },
  interference: {
    id: "interference",
    term: "进攻妨碍",
    englishTerm: "Interference",
    abbreviation: "INT",
    summary:
      "打者或跑者阻挡防守方接球、传球或破坏双杀的非法行为（含离垒后被未过内野的界内击球直接打中），通常会判违规者出局并成死球。",
  },
  "blocking-the-plate": {
    id: "blocking-the-plate",
    term: "本垒无球封堵",
    englishTerm: "Blocking the Plate",
    summary:
      "本垒冲撞规则明确禁止捕手在尚未持球、且不是因为接传球轨迹不得不移动的情况下，提前站死在本垒板前切断跑者的滑垒路线。",
  },
};
