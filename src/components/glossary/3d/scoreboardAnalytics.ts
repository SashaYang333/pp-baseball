import type {
  ScoreboardAnalyticsDisplay,
  ScoreboardCountState,
} from "@/components/stadium/3d/StadiumScoreboard";
import type { ScoreboardMetricKey } from "@/data/glossary";

export interface StatSliderValues {
  // Hitting stats (1 season sample)
  ab: number; // At bats
  h: number; // Hits
  doubles: number; // 2B
  triples: number; // 3B
  hr: number; // HR
  bb: number; // Walks + HBP
  sf: number; // Sac flies
  rbi: number;
  // Pitching stats
  ip: number; // Innings pitched
  er: number; // Earned runs
  hitsAllowed: number;
  walksAllowed: number;
  sv: number;
  bs: number; // Blown saves
  qs: number;
  starts: number;
  war: number;
  // Classic Scoreboard R/H/E & BSO
  balls: number;
  strikes: number;
  outs: number;
  awayRuns: number;
  homeRuns: number;
  awayHits: number;
  homeHits: number;
  awayErrors: number;
  homeErrors: number;
}

export const DEFAULT_STAT_SLIDERS: StatSliderValues = {
  ab: 500,
  h: 156,
  doubles: 32,
  triples: 4,
  hr: 28,
  bb: 68,
  sf: 5,
  rbi: 94,
  ip: 180,
  er: 52,
  hitsAllowed: 142,
  walksAllowed: 46,
  sv: 34,
  bs: 3,
  qs: 21,
  starts: 30,
  war: 5.6,
  balls: 2,
  strikes: 1,
  outs: 1,
  awayRuns: 3,
  homeRuns: 4,
  awayHits: 7,
  homeHits: 8,
  awayErrors: 1,
  homeErrors: 0,
};

function fmtThreeDecimal(val: number): string {
  const fixed = val.toFixed(3);
  return val < 1 ? fixed.slice(1) : fixed;
}

export function buildScoreboardPayload(
  metricKey: ScoreboardMetricKey,
  vals: StatSliderValues
):
  | { kind: "classic"; state: ScoreboardCountState }
  | { kind: "analytics"; display: ScoreboardAnalyticsDisplay } {
  if (metricKey === "bso") {
    return {
      kind: "classic",
      state: {
        active: true,
        balls: 2,
        strikes: 1,
        outs: 1,
        inning: 7,
        half: "BOT",
        awayInnings: [0, 1, 0, 0, 2, 0, 0, 0, 0],
        homeInnings: [1, 0, 1, 0, 0, 2, 0, 0, 0],
        awayHits: 6,
        homeHits: 8,
        awayErrors: 0,
        homeErrors: 0,
      },
    };
  }

  if (metricKey === "rhe") {
    return {
      kind: "classic",
      state: {
        active: true,
        balls: 1,
        strikes: 2,
        outs: 2,
        inning: 8,
        half: "TOP",
        awayInnings: [0, 1, 0, 0, 2, 0, 1, 0, 0],
        homeInnings: [1, 0, 0, 2, 0, 0, 0, 0, 0],
        awayHits: 4,
        homeHits: 7,
        awayErrors: 0,
        homeErrors: 2,
      },
    };
  }

  const safeAb = Math.max(1, vals.ab);
  const clampedH = Math.min(safeAb, vals.h);
  const totalExtraHits = vals.doubles + vals.triples + vals.hr;
  const singles = Math.max(0, clampedH - totalExtraHits);
  const effectiveHits = Math.max(clampedH, Math.min(safeAb, totalExtraHits));
  const totalBases = singles + vals.doubles * 2 + vals.triples * 3 + vals.hr * 4;

  const avg = effectiveHits / safeAb;
  const obpDenom = Math.max(1, safeAb + vals.bb + vals.sf);
  const obp = (effectiveHits + vals.bb) / obpDenom;
  const slg = totalBases / safeAb;
  const ops = obp + slg;

  switch (metricKey) {
    case "avg": {
      const tier =
        avg >= 0.3
          ? { label: "打击王水准", color: "#FBBF24" }
          : avg >= 0.26
            ? { label: "优秀主力", color: "#34D399" }
            : { label: "联盟平均以下", color: "#94A3B8" };
      return {
        kind: "analytics",
        display: {
          code: "AVG",
          title: "打击率 (Batting Average)",
          valueText: fmtThreeDecimal(avg),
          formulaText: `${effectiveHits} 安打 ÷ ${safeAb} 打数 = ${fmtThreeDecimal(avg)}`,
          tierLabel: tier.label,
          tierColor: tier.color,
          benchmarkText: "参考线：.250 及格 / .280 优秀 / .300+ 三成顶级",
          accentColor: "#E63946",
        },
      };
    }

    case "obp": {
      const tier =
        obp >= 0.39
          ? { label: "魔球神级", color: "#FBBF24" }
          : obp >= 0.34
            ? { label: "上垒好手", color: "#34D399" }
            : { label: "有待提升", color: "#94A3B8" };
      return {
        kind: "analytics",
        display: {
          code: "OBP",
          title: "上垒率 (On-Base %)",
          valueText: fmtThreeDecimal(obp),
          formulaText: `(${effectiveHits}安打 + ${vals.bb}保送) ÷ ${obpDenom}打席 = ${fmtThreeDecimal(obp)}`,
          tierLabel: tier.label,
          tierColor: tier.color,
          benchmarkText: "参考线：.320 平均 / .350 优秀 / .400+ 顶级选球眼",
          accentColor: "#10B981",
        },
      };
    }

    case "slg": {
      const tier =
        slg >= 0.52
          ? { label: "恐怖重炮", color: "#FBBF24" }
          : slg >= 0.43
            ? { label: "长打好手", color: "#38BDF8" }
            : { label: "短枪型打者", color: "#94A3B8" };
      return {
        kind: "analytics",
        display: {
          code: "SLG",
          title: "长打率 (Slugging %)",
          valueText: fmtThreeDecimal(slg),
          formulaText: `${totalBases} 总垒打 ÷ ${safeAb} 打数 = ${fmtThreeDecimal(slg)}`,
          tierLabel: tier.label,
          tierColor: tier.color,
          benchmarkText: "参考线：.400 平均 / .450 优良 / .550+ 超级重炮",
          accentColor: "#F59E0B",
        },
      };
    }

    case "ops": {
      const tier =
        ops >= 0.95
          ? { label: "MVP 怪物级", color: "#FBBF24" }
          : ops >= 0.85
            ? { label: "全明星水准", color: "#34D399" }
            : ops >= 0.73
              ? { label: "联盟主力", color: "#38BDF8" }
              : { label: "替补边缘", color: "#94A3B8" };
      return {
        kind: "analytics",
        display: {
          code: "OPS",
          title: "攻击指数 (OBP + SLG)",
          valueText: fmtThreeDecimal(ops),
          formulaText: `OBP ${fmtThreeDecimal(obp)} + SLG ${fmtThreeDecimal(slg)} = ${fmtThreeDecimal(ops)}`,
          tierLabel: tier.label,
          tierColor: tier.color,
          benchmarkText: "参考线：.730 平均 / .800 优秀 / .900 明星 / 1.000+ MVP",
          accentColor: "#F97316",
        },
      };
    }

    case "rbi": {
      const tier =
        vals.rbi >= 100
          ? { label: "百分打点巨星", color: "#FBBF24" }
          : vals.rbi >= 75
            ? { label: "中心棒次火力", color: "#34D399" }
            : { label: "常规输出", color: "#38BDF8" };
      return {
        kind: "analytics",
        display: {
          code: "RBI",
          title: "打点 (Runs Batted In)",
          valueText: `${vals.rbi}`,
          formulaText: `单季送回 ${vals.rbi} 分（含全垒打 ${vals.hr} 轰）`,
          tierLabel: tier.label,
          tierColor: tier.color,
          benchmarkText: "参考线：70+ 称职中心棒 / 100+ 顶级强打标杆",
          accentColor: "#E63946",
        },
      };
    }

    case "era": {
      const safeIp = Math.max(1, vals.ip);
      const era = (vals.er * 9) / safeIp;
      const tier =
        era <= 2.5
          ? { label: "赛扬奖统治级", color: "#FBBF24" }
          : era <= 3.5
            ? { label: "王牌先发级", color: "#34D399" }
            : era <= 4.3
              ? { label: "合格轮值", color: "#38BDF8" }
              : { label: "容易被打爆", color: "#F87171" };
      return {
        kind: "analytics",
        display: {
          code: "ERA",
          title: "自责分率 (Earned Run Avg)",
          valueText: era.toFixed(2),
          formulaText: `(${vals.er} 自责分 × 9) ÷ ${safeIp} 局 = ${era.toFixed(2)}`,
          tierLabel: tier.label,
          tierColor: tier.color,
          benchmarkText: "越低越好：2.00 统治级 / 3.00 王牌 / 4.00 及格线",
          accentColor: "#3B82F6",
        },
      };
    }

    case "whip": {
      const safeIp = Math.max(1, vals.ip);
      const whip = (vals.hitsAllowed + vals.walksAllowed) / safeIp;
      const tier =
        whip <= 1.0
          ? { label: "极其稳健", color: "#FBBF24" }
          : whip <= 1.2
            ? { label: "优秀控球", color: "#34D399" }
            : whip <= 1.38
              ? { label: "联盟平均", color: "#38BDF8" }
              : { label: "垒包堆太多", color: "#F87171" };
      return {
        kind: "analytics",
        display: {
          code: "WHIP",
          title: "每局被上垒率",
          valueText: whip.toFixed(2),
          formulaText: `(${vals.hitsAllowed} 被安打 + ${vals.walksAllowed} 保送) ÷ ${safeIp} 局 = ${whip.toFixed(2)}`,
          tierLabel: tier.label,
          tierColor: tier.color,
          benchmarkText: "越低越好：1.00 以下神级 / 1.20 优秀 / 1.40+ 危机四伏",
          accentColor: "#06B6D4",
        },
      };
    }

    case "sv": {
      const totalOpps = Math.max(1, vals.sv + vals.bs);
      const pct = Math.round((vals.sv / totalOpps) * 100);
      const tier =
        vals.sv >= 35 && pct >= 85
          ? { label: "联盟顶级守护神", color: "#FBBF24" }
          : vals.sv >= 20
            ? { label: "称职终结者", color: "#34D399" }
            : { label: "布局/轮换救援", color: "#38BDF8" };
      return {
        kind: "analytics",
        display: {
          code: "SV",
          title: "救援成功 (Saves)",
          valueText: `${vals.sv}`,
          formulaText: `${vals.sv} 救援成功 / ${totalOpps} 次机会（成功率 ${pct}%）`,
          tierLabel: tier.label,
          tierColor: tier.color,
          benchmarkText: "参考线：20+ 主力终结者 / 35+ 联盟救援王热门",
          accentColor: "#8B5CF6",
        },
      };
    }

    case "qs": {
      const safeStarts = Math.max(1, vals.starts);
      const clampedQs = Math.min(safeStarts, vals.qs);
      const qsRate = Math.round((clampedQs / safeStarts) * 100);
      const tier =
        qsRate >= 65
          ? { label: "铁人王牌先发", color: "#FBBF24" }
          : qsRate >= 45
            ? { label: "稳定先发轮值", color: "#34D399" }
            : { label: "局数较吃紧", color: "#94A3B8" };
      return {
        kind: "analytics",
        display: {
          code: "QS",
          title: "优质先发 (Quality Starts)",
          valueText: `${clampedQs}`,
          formulaText: `${safeStarts} 场先发中投出 ${clampedQs} 场优质先发（${qsRate}%）`,
          tierLabel: tier.label,
          tierColor: tier.color,
          benchmarkText: "达标条件：单场投满 ≥6 局 且 自责失分 ≤3 分",
          accentColor: "#3B82F6",
        },
      };
    }

    case "war": {
      const tier =
        vals.war >= 7.5
          ? { label: "MVP 历史级", color: "#FBBF24" }
          : vals.war >= 4.5
            ? { label: "全明星核心", color: "#34D399" }
            : vals.war >= 2.0
              ? { label: "合格主力", color: "#38BDF8" }
              : { label: "替补边缘", color: "#94A3B8" };
      return {
        kind: "analytics",
        display: {
          code: "WAR",
          title: "胜场贡献值 (Wins Above Replacement)",
          valueText: vals.war.toFixed(1),
          formulaText: `比普通替补球员多帮球队赢下 ${vals.war.toFixed(1)} 场胜利`,
          tierLabel: tier.label,
          tierColor: tier.color,
          benchmarkText: "参考线：2.0 主力 / 5.0 全明星 / 8.0+ MVP 级别",
          accentColor: "#F59E0B",
        },
      };
    }
  }
}
