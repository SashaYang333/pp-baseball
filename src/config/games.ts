import type {
  GameCatalogItem,
  PitcherArchetypeId,
  PitcherProfile,
  PitchPhysicsSpec,
  PitchTypeId,
} from "@/lib/games/types";

/**
 * 3D Strike Zone & Field Reference Coordinates
 * Aligned with StadiumField's miniature ballpark scale (home=(0,0,0), mound=(0,0.17,-4.5))
 */
export const STRIKE_ZONE_CONFIG = {
  /** Strike zone center X/Y/Z in world coordinates */
  centerX: 0,
  centerY: 0.54,
  plateZ: 0.0,
  /** Strike zone width & height aligned with StadiumField home plate (0.56m) & batter torso */
  width: 0.56,
  height: 0.48,
  /** Half extents for quick bounds check */
  halfWidth: 0.28,
  halfHeight: 0.24,
  /** 3D baseball world radius (createBaseball3D(0.9) => 0.084 * 0.9) */
  ballRadius: 0.0756,
  /** Outer pitchable bounds (larger than strike zone so pitchers can throw balls) */
  pitchBoundsHalfWidth: 0.54,
  pitchBoundsHalfHeight: 0.46,
  /** Pitcher release position (mound + right-hand release point) */
  pitchReleasePos: [-0.24, 1.04, -4.2] as [number, number, number],
  /** Catcher mitt catch plane Z */
  catcherMittZ: 1.08,
} as const;

/**
 * 11 Pitch Types Physical & Visual Specs
 */
export const PITCH_PHYSICS_CONFIG: Record<PitchTypeId, PitchPhysicsSpec> = {
  "four-seam": {
    id: "four-seam",
    name: "直球",
    shortName: "直球",
    description: "球速最快、轨迹笔直，用来压迫打者或抢好球数。",
    flightDuration: 0.56,
    breakX: -0.02,
    breakY: 0.03,
    breakStartU: 0.55,
    speedKmh: 150,
    color: "#ef4444",
  },
  slurve: {
    id: "slurve",
    name: "滑曲球",
    shortName: "滑曲",
    description: "结合滑球横移与曲球大下坠，走斜向 1 点→7 点钟弧线。",
    flightDuration: 0.72,
    breakX: 0.28,
    breakY: -0.48,
    breakStartU: 0.36,
    speedKmh: 126,
    color: "#6366f1",
  },
  curve: {
    id: "curve",
    name: "曲球",
    shortName: "曲球",
    description: "经典 12-6 纵向大曲球，高抛后大幅度垂直下坠，制造极强高低落差。",
    flightDuration: 0.84,
    breakX: 0.04,
    breakY: -0.64,
    breakStartU: 0.24,
    speedKmh: 112,
    color: "#3b82f6",
  },
  slider: {
    id: "slider",
    name: "滑球",
    shortName: "滑球",
    description: "进垒前向手套侧（左）锐利滑移并略微下沉，最易诱使挥空。",
    flightDuration: 0.64,
    breakX: 0.14,
    breakY: -0.28,
    breakStartU: 0.46,
    speedKmh: 136,
    color: "#06b6d4",
  },
  sinker: {
    id: "sinker",
    name: "伸卡球",
    shortName: "伸卡",
    description: "球速接近直球，但在进垒瞬间向手臂侧（右）下沉。",
    flightDuration: 0.59,
    breakX: -0.56,
    breakY: -0.62,
    breakStartU: 0.3,
    speedKmh: 146,
    color: "#f97316",
  },
  cutter: {
    id: "cutter",
    name: "卡特球",
    shortName: "卡特",
    description: "高速切球，临近本垒板才突然向手套侧（左）小幅横向位移。",
    flightDuration: 0.58,
    breakX: 0.15,
    breakY: -0.05,
    breakStartU: 0.62,
    speedKmh: 144,
    color: "#8b5cf6",
  },
  splitter: {
    id: "splitter",
    name: "指叉球",
    shortName: "指叉",
    description: "前半段看似直球，进垒前急剧垂直下坠。",
    flightDuration: 0.63,
    breakX: -0.02,
    breakY: -0.36,
    breakStartU: 0.58,
    speedKmh: 138,
    color: "#10b981",
  },
  changeup: {
    id: "changeup",
    name: "变速球",
    shortName: "变速",
    description: "出手动作与直球相似但球速明显更慢，并向手臂侧（右）下沉。",
    flightDuration: 0.74,
    breakX: -0.22,
    breakY: -0.32,
    breakStartU: 0.42,
    speedKmh: 127,
    color: "#eab308",
  },
  sweeper: {
    id: "sweeper",
    name: "横扫滑球",
    shortName: "横扫",
    description: "向手套侧（左）超大横向滑移，横跨好球带制造极致视觉压迫。",
    flightDuration: 0.67,
    breakX: 0.42,
    breakY: -0.09,
    breakStartU: 0.45,
    speedKmh: 132,
    color: "#38bdf8",
  },
  knuckle: {
    id: "knuckle",
    name: "蝴蝶球",
    shortName: "蝴蝶",
    description: "球速极慢且空中飘忽不定，彻底打乱打者出棒节奏。",
    flightDuration: 0.84,
    breakX: 0,
    breakY: -0.26,
    breakStartU: 0.3,
    speedKmh: 108,
    color: "#c084fc",
  },
  screwball: {
    id: "screwball",
    name: "螺旋球",
    shortName: "螺旋",
    description: "向手臂侧（右）剧烈横向拐弯并下沉，轨迹与滑球、曲球相反。",
    flightDuration: 0.7,
    breakX: -0.24,
    breakY: -0.24,
    breakStartU: 0.4,
    speedKmh: 128,
    color: "#ec4899",
  },
};

export const ALL_PITCH_TYPE_IDS: PitchTypeId[] = [
  "four-seam",
  "curve",
  "slider",
  "slurve",
  "sinker",
  "cutter",
  "splitter",
  "changeup",
  "sweeper",
  "knuckle",
  "screwball",
];

/**
 * 3 Playable Pitcher Archetypes for Game 3 (Pitching)
 */
export const PITCHER_ROSTER: Record<PitcherArchetypeId, PitcherProfile> = {
  power: {
    id: "power",
    name: "火球男",
    emoji: "🔥",
    roleLabel: "速球型投手",
    description: "极致球速正面对决，压迫感拉满！",
    accentColor: "#ff3b30",
    speedMultiplier: 1.067,
    breakMultiplier: 0.85,
    pitches: ["four-seam", "cutter", "sinker", "splitter"],
  },
  breaking: {
    id: "breaking",
    name: "七彩变化球",
    emoji: "🌈",
    roleLabel: "变化球投手",
    description: "魔球轨迹诡谲多变，专治各种不服！",
    accentColor: "#38bdf8",
    speedMultiplier: 0.94,
    breakMultiplier: 1.25,
    pitches: [
      "four-seam",
      "curve",
      "slider",
      "slurve",
      "changeup",
      "sweeper",
      "knuckle",
      "screwball",
    ],
  },
  "all-rounder": {
    id: "all-rounder",
    name: "全能王牌",
    emoji: "💎",
    roleLabel: "全能型投手",
    description: "速球变化全能兼备，掌控全场节奏！",
    accentColor: "#ffd700",
    speedMultiplier: 1.0,
    breakMultiplier: 0.96,
    pitchBreakMultipliers: { sinker: 0.72 },
    pitches: [
      "four-seam",
      "slider",
      "curve",
      "changeup",
      "sinker",
      "splitter",
    ],
  },
};

export const PITCHER_ARCHETYPE_LIST: PitcherProfile[] = [
  PITCHER_ROSTER.power,
  PITCHER_ROSTER.breaking,
  PITCHER_ROSTER["all-rounder"],
];

/**
 * Unified Difficulty Color Palette across Lobby, Intro, Countdown, and Result UIs
 * - easy: emerald
 * - hard: rose
 */
export const DIFFICULTY_THEME = {
  easy: {
    label: "简单模式",
    solidBg: "bg-emerald-500",
    pillClass: "bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-400/40",
    textClass: "text-emerald-400",
  },
  hard: {
    label: "困难模式",
    solidBg: "bg-rose-500",
    pillClass: "bg-rose-500/20 text-rose-300 ring-1 ring-rose-400/40",
    textClass: "text-rose-400",
  },
} as const;

/**
 * PS5-style Lobby Game Catalog
 */
export const GAMES_CATALOG: GameCatalogItem[] = [
  {
    id: "umpire",
    href: "/games/umpire",
    title: "我的👀就是📏",
    tagline: "好球坏球我说了算！",
    description: "判断好坏球，答对 10 球即可通关。",
    accentColor: "#f59e0b",
    bgGradient: "from-black/55 via-black/20 to-transparent",
  },
  {
    id: "batting",
    href: "/games/batting",
    title: "重棒甩轰💥",
    tagline: "全力击出全垒打吧！",
    description: "轰出 3 支全垒打即可通关。",
    accentColor: "#f97316",
    bgGradient: "from-black/55 via-black/20 to-transparent",
  },
  {
    id: "pitching",
    href: "/games/pitching",
    title: "对决时刻⚾️",
    tagline: "再来一个好球三振他！",
    description: "三振 3 名打者即可通关。",
    accentColor: "#0ea5e9",
    bgGradient: "from-black/55 via-black/20 to-transparent",
  },
];

/**
 * Shared Fullscreen Viewport Bounds
 */
export const GAME_VIEWPORT_BOUNDS_CLASS =
  "fixed inset-0 w-full overflow-hidden overscroll-none md:relative md:h-dvh md:max-h-screen md:min-h-[580px] md:max-w-screen md:min-w-[360px]";

/**
 * Lobby Idle Preview Timing
 */
export const LOBBY_CONFIG = {
  /** Delay in ms before switching static card highlight to live 3D demo animation */
  idleDemoDelayMs: 1500,
} as const;

/**
 * Game 1: Umpire Config
 */
export const UMPIRE_GAME_CONFIG = {
  decisionTimeoutSec: 3.0,
  maxMistakes: 3,
  targetCorrect: 10,
  /** Hard mode shows strike zone at start for 2s then hides it */
  hardZoneIntroMs: 2000,
  /** Brief feedback pause before next pitch starts */
  feedbackDurationMs: 1150,
  /** Probability that a generated pitch targets inside the strike zone */
  strikeProbability: 0.52,
  difficulty: {
    easy: {
      speedScale: 1.12,
      breakScale: 0.92,
    },
    hard: {
      speedScale: 1.26,
      breakScale: 1.05,
    },
  },
} as const;

/**
 * Game 2: Batting Config
 */
export const BATTING_GAME_CONFIG = {
  targetHomeRuns: 3,
  /** Outfield fence radius matching StadiumField (18.8 - 0.15) */
  outfieldWallRadius: 18.65,
  /** Bat sweet spot normalized width & height relative to strike zone */
  sweetSpotRadius: 0.165,
  /** Outer bat contact radius for singles/fouls/weak hits */
  batContactRadius: 0.35,
  /** Ideal swing timing window around ball crossing plateZ (seconds) */
  perfectTimingWindowSec: 0.18,
  goodTimingWindowSec: 0.28,
  maxSwingWindowSec: 0.36,
  /** Difficulty pitch behavior (hidden from player) */
  difficulty: {
    easy: {
      speedScale: 0.82,
      breakScale: 0.65,
      strikeProbability: 1.0,
      allowedPitches: ["four-seam", "changeup", "curve", "sinker"] as PitchTypeId[],
    },
    hard: {
      speedScale: 0.9,
      breakScale: 0.8,
      strikeProbability: 0.85,
      allowedPitches: ALL_PITCH_TYPE_IDS,
    },
  },
} as const;

/**
 * Game 3: Pitching Config
 */
export const PITCHING_GAME_CONFIG = {
  targetStrikeouts: 3,
  /** Hard mode shows strike zone at start before fading out (1700ms hold + 300ms fade = 2s) */
  hardZoneIntroMs: 1700,
  /** Concentric ring shrink duration in seconds */
  ringShrinkDurationSec: 1.25,
  /** Normalized ring radius error <= this counts as Perfect */
  perfectTolerance: 0.12,
  /** Normalized ring radius error <= this counts as Good */
  goodTolerance: 0.28,
  /** Max random scatter in meters when timing is completely off */
  maxScatterMeters: 0.36,
} as const;

export const BATTING_CAMERA_PRESETS = {
  pc: {
    position: [0, 0.65, 2.1] as [number, number, number],
    lookAt: [0, 0.74, -3.2] as [number, number, number],
    fov: 48,
  },
  mobile: {
    position: [0, 0.51, 2.92] as [number, number, number],
    lookAt: [0, 0.74, -3.2] as [number, number, number],
    fov: 48,
  },
} as const;

export function getBattingCameraPreset(viewportWidth?: number) {
  const isMobile =
    typeof viewportWidth === "number"
      ? viewportWidth < 768
      : typeof window !== "undefined" && window.innerWidth < 768;
  return isMobile ? BATTING_CAMERA_PRESETS.mobile : BATTING_CAMERA_PRESETS.pc;
}

export const PITCHING_CAMERA_PRESETS = {
  pc: {
    position: [0.03, 2.23, -7.34] as [number, number, number],
    lookAt: [0, 0.72, 0.2] as [number, number, number],
    fov: 44,
  },
  mobile: {
    /** Behind pitcher on mobile */
    position: [0.03, 2.23, -7.34] as [number, number, number],
    lookAt: [0, 0.72, 0.2] as [number, number, number],
    fov: 44,
  },
} as const;

export function getPitchingCameraPreset(viewportWidth?: number) {
  const isMobile =
    typeof viewportWidth === "number"
      ? viewportWidth < 768
      : typeof window !== "undefined" && window.innerWidth < 768;
  return isMobile ? PITCHING_CAMERA_PRESETS.mobile : PITCHING_CAMERA_PRESETS.pc;
}

export const UMPIRE_CAMERA_PRESETS = {
  pc: {
    /** Fixed behind umpire, turned slightly left for clear plate & pitcher view */
    position: [-0.84, 1.44, 3.76] as [number, number, number],
    lookAt: [0.39, 0.31, -2.08] as [number, number, number],
    fov: 46,
  },
  mobile: {
    /** Pulled slightly back along the same sightline for comfortable mobile portrait framing */
    position: [-1.02, 1.60, 4.65] as [number, number, number],
    lookAt: [0.39, 0.31, -2.08] as [number, number, number],
    fov: 46,
  },
} as const;

export function getUmpireCameraPreset(viewportWidth?: number) {
  const isMobile =
    typeof viewportWidth === "number"
      ? viewportWidth < 768
      : typeof window !== "undefined" && window.innerWidth < 768;
  return isMobile ? UMPIRE_CAMERA_PRESETS.mobile : UMPIRE_CAMERA_PRESETS.pc;
}

/**
 * Shared Camera Presets per Scene Mode
 */
export const GAME_CAMERA_PRESETS = {
  lobby: {
    position: [2.8, 2.2, 5.2] as [number, number, number],
    lookAt: [0, 0.75, -2.5] as [number, number, number],
    fov: 44,
  },
  umpire: UMPIRE_CAMERA_PRESETS.pc,
  batting: BATTING_CAMERA_PRESETS.pc,
  pitching: PITCHING_CAMERA_PRESETS.pc,
} as const;

/**
 * Lobby 3D Preview Camera Presets (all actors visible, so batting uses a clear 1B-side broadcast angle)
 */
export const LOBBY_CAMERA_PRESETS = {
  umpire: GAME_CAMERA_PRESETS.umpire,
  batting: {
    position: [2.15, 1.45, 2.65] as [number, number, number],
    lookAt: [-0.25, 0.65, -1.6] as [number, number, number],
    fov: 45,
  },
  pitching: {
    position: [0.03, 2.23, -7.34] as [number, number, number],
    lookAt: [0, 0.72, 0.2] as [number, number, number],
    fov: 44,
  },
} as const;

export const LOBBY_MOBILE_CAMERA_PRESETS = {
  umpire: {
    position: [-0.95, 1.82, 5.15] as [number, number, number],
    lookAt: [-0.05, 0.38, 0.45] as [number, number, number],
    fov: 54,
  },
  batting: {
    position: [1.95, 1.45, 2.35] as [number, number, number],
    lookAt: [-0.55, 0.55, -0.1] as [number, number, number],
    fov: 50,
  },
  pitching: {
    position: [0.03, 2.23, -7.34] as [number, number, number],
    lookAt: [0, 0.72, 0.2] as [number, number, number],
    fov: 44,
  },
} as const;

export interface LobbyCameraPreset {
  position: readonly [number, number, number];
  lookAt: readonly [number, number, number];
  fov: number;
}

export function getLobbyCameraPreset(
  gameId: keyof typeof LOBBY_CAMERA_PRESETS,
  viewportWidth?: number
): LobbyCameraPreset {
  const isMobile =
    typeof viewportWidth === "number"
      ? viewportWidth < 768
      : typeof window !== "undefined" && window.innerWidth < 768;
  return isMobile ? LOBBY_MOBILE_CAMERA_PRESETS[gameId] : LOBBY_CAMERA_PRESETS[gameId];
}
