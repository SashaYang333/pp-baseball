import type { ComicSlide } from "./types";

export const HIGHLIGHTS_COMIC_SLIDES: ComicSlide[] = [
  {
    id: "hits-homerun",
    step: 1,
    badge: "01 · 安打",
    title: "打出去安全上垒叫「安打」，轰出场外叫「全垒打」！",
    narration: [
      "安打分为",
      { text: "一垒、二垒、三垒安打", tone: "bold" },
      "和全垒打。要是直接打到墙外，打者和垒上的队友都能安全回家！根据得分分别称呼为「阳春炮、两分炮、三分炮、满贯炮」。",
    ],
    highlight: "打者敲出安打后，跑了几个垒包就是几垒安打；能跑回本垒就是全垒打！",
  },
  {
    id: "stealing",
    step: 2,
    badge: "02 · 盗垒",
    title: "趁投手启动投球，偷偷拔腿冲向下一个垒包！",
    narration: [
      "只要",
      { text: "投手开始投球动作", tone: "bold" },
      "，垒上的跑垒员就能快速冲向下一垒——这就是「盗垒」！但如果打者打成了[界外球|foul-ball]，",
      { text: "盗垒无效", tone: "bold" },
      "，跑垒员必须乖乖",
      { text: "退回原垒", tone: "bold" },
      "。",
    ],
    highlight: "现在投手投出球后，捕手立刻把球传给队友，尝试[触杀|tag-out]！",
  },
  {
    id: "tag-up",
    step: 3,
    badge: "03 · 回垒",
    title: "高飞球被接杀时，跑垒员必须先“踩回老家”！",
    narration: [
      "球被[接杀|fly-out]后，跑垒员必须先踩回原垒包才能继续推进，因此高飞球时常踩垒等待、",
      { text: "接球瞬间再起跑", tone: "bold" },
      "！",
    ],
    highlight: "要是不确定会不会被接杀，跑垒员会先跑一半观望，随时准备回到原先的垒包。",
  },
  {
    id: "catcher-signs",
    step: 4,
    badge: "04 · 捕手暗号",
    title: "捕手蹲在后面，在腿间比划啥？",
    narration: [
      "投球前，捕手都会把手伸在",
      { text: "双腿之间比划暗号", tone: "bold" },
      "——这是在",
      { text: "告诉投手如何投球", tone: "bold" },
      "，或者[牵制|pickoff]垒上的跑垒员！",
    ],
  },
  {
    id: "coach-signs",
    step: 5,
    badge: "05 · 垒指暗号",
    title: "界外三垒指导教练，一连套的动作是在干什么？",
    narration: [
      "站在三垒界外的垒指教练会连续做出摸帽檐、拍胸口、摸手臂等一串动作——这是在",
      { text: "传递战术暗号", tone: "bold" },
      "，用来通知打者和跑垒员「[盗垒|stolen-base]、[触击|bunt]还是强攻」！",
    ],
  },
  {
    id: "highlights-finale",
    step: 6,
    badge: "06 · 毕业",
    title: "全套 4 篇毕业！你已经是能看懂棒球比赛的准内行啦",
    narration: [
      "从两个人传接球，到 9v9 阵型、B-S-O 计数、四大出局，再到盗垒与战术暗号——现在打开",
      { text: "任意一场棒球直播", tone: "bold" },
      "，你都能看得津津有味！",
    ],
    link: {
      label: "试试棒球小游戏 →",
      href: "/games",
    },
  },
];
