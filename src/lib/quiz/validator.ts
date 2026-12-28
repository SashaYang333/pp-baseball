import { isQuizAnchorName, QUIZ_CAMERA_PRESETS } from "./anchors";
import type { PositionRef, QuizQuestionItem } from "./types";

const VALID_LEVELS = new Set([1, 2, 3]);
const VALID_TAGS = new Set(["rules", "defense", "baserunning", "strategy"]);
const VALID_OPTION_IDS = new Set(["A", "B", "C", "D"]);
const VALID_PAWN_ROLES = new Set([
  "pitcher",
  "batter",
  "fielder",
  "catcher",
  "runner",
  "umpire",
  "spectator",
]);
const VALID_PAWN_TEAMS = new Set([
  "offense",
  "defense",
  "umpire",
  "spectator-red",
  "spectator-navy",
  "spectator-white",
]);
const VALID_BALL_KINDS = new Set(["pitch", "grounder", "fly", "liner", "throw"]);
const VALID_GUIDE_TYPES = new Set(["dashed_arc", "dashed_arrow", "ground_ring", "base_ring"]);

function isFiniteNonNeg(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v) && v >= 0;
}

function isFinitePos(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v) && v > 0;
}

function validateCameraConfig(
  cam: unknown,
  prefix: string,
  errors: string[]
) {
  if (cam === undefined) return;
  if (typeof cam !== "object" || cam === null) {
    errors.push(`${prefix} 必须为对象`);
    return;
  }
  const c = cam as Record<string, unknown>;
  if (c.preset !== undefined && !(String(c.preset) in QUIZ_CAMERA_PRESETS)) {
    errors.push(`${prefix}.preset 未知: ${String(c.preset)}`);
  }
  if (c.pos !== undefined && !isTuple3(c.pos)) {
    errors.push(`${prefix}.pos 必须是 [x, y, z]`);
  }
  if (c.target !== undefined && !isTuple3(c.target)) {
    errors.push(`${prefix}.target 必须是 [x, y, z]`);
  }
  if (c.mobilePos !== undefined && !isTuple3(c.mobilePos)) {
    errors.push(`${prefix}.mobilePos 必须是 [x, y, z]`);
  }
  if (c.mobileTarget !== undefined && !isTuple3(c.mobileTarget)) {
    errors.push(`${prefix}.mobileTarget 必须是 [x, y, z]`);
  }
}

function isTuple3(v: unknown): v is [number, number, number] {
  return (
    Array.isArray(v) &&
    v.length === 3 &&
    typeof v[0] === "number" &&
    Number.isFinite(v[0]) &&
    typeof v[1] === "number" &&
    Number.isFinite(v[1]) &&
    typeof v[2] === "number" &&
    Number.isFinite(v[2])
  );
}

function validatePositionRef(ref: unknown, label: string, errors: string[]): ref is PositionRef {
  if (isQuizAnchorName(ref) || isTuple3(ref)) {
    return true;
  }
  if (typeof ref === "object" && ref !== null && "anchor" in ref) {
    const obj = ref as { anchor: unknown; offset?: unknown };
    if (!isQuizAnchorName(obj.anchor)) {
      errors.push(`${label}: 未知锚点 "${String(obj.anchor)}"`);
      return false;
    }
    if (obj.offset !== undefined && !isTuple3(obj.offset)) {
      errors.push(`${label}.offset 必须是长度 3 的数字数组`);
      return false;
    }
    return true;
  }
  errors.push(`${label}: 无效坐标/锚点引用`);
  return false;
}

export type QuizValidationResult =
  | { valid: true; data: QuizQuestionItem; errors: [] }
  | { valid: false; errors: string[] };

export function validateQuizQuestion(raw: unknown): QuizValidationResult {
  const errors: string[] = [];
  if (typeof raw !== "object" || raw === null) {
    return { valid: false, errors: ["题目根节点必须为 JSON 对象"] };
  }

  const q = raw as Record<string, unknown>;

  if (q.schemaVersion !== "1.0") {
    errors.push(`schemaVersion 必须为 "1.0"，当前为 ${String(q.schemaVersion)}`);
  }
  if (typeof q.id !== "string" || !q.id.trim()) {
    errors.push("缺少有效的题目 id");
  }
  if (typeof q.level !== "number" || !VALID_LEVELS.has(q.level)) {
    errors.push(`level 必须为 1 | 2 | 3，当前为 ${String(q.level)}`);
  }
  if (
    !Array.isArray(q.tags) ||
    q.tags.length === 0 ||
    q.tags.some((t) => !VALID_TAGS.has(String(t)))
  ) {
    errors.push("tags 必须为非空数组且仅包含 rules / defense / baserunning / strategy");
  }
  if (typeof q.title !== "string" || !q.title.trim()) {
    errors.push("缺少 title");
  }
  if (typeof q.situationSummary !== "string" || !q.situationSummary.trim()) {
    errors.push("缺少 situationSummary");
  }

  const sit = q.situation as Record<string, unknown> | undefined;
  if (!sit || typeof sit !== "object") {
    errors.push("缺少 situation 对象");
  } else {
    if (
      typeof sit.inning !== "number" ||
      !Number.isFinite(sit.inning) ||
      sit.inning < 1 ||
      sit.inning > 12
    ) {
      errors.push("situation.inning 应为 1..12 的数字");
    }
    if (sit.half !== "TOP" && sit.half !== "BOT") {
      errors.push('situation.half 必须为 "TOP" 或 "BOT"');
    }
    if (!isFiniteNonNeg(sit.awayScore)) {
      errors.push("situation.awayScore 必须为非负有限数字");
    }
    if (!isFiniteNonNeg(sit.homeScore)) {
      errors.push("situation.homeScore 必须为非负有限数字");
    }
    if (typeof sit.balls !== "number" || !Number.isFinite(sit.balls) || sit.balls < 0 || sit.balls > 3) {
      errors.push("situation.balls 应为 0..3");
    }
    if (
      typeof sit.strikes !== "number" ||
      !Number.isFinite(sit.strikes) ||
      sit.strikes < 0 ||
      sit.strikes > 2
    ) {
      errors.push("situation.strikes 应为 0..2");
    }
    if (typeof sit.outs !== "number" || !Number.isFinite(sit.outs) || sit.outs < 0 || sit.outs > 2) {
      errors.push("situation.outs 应为 0..2");
    }
    const bases = sit.bases as Record<string, unknown> | undefined;
    if (
      !bases ||
      typeof bases !== "object" ||
      typeof bases.first !== "boolean" ||
      typeof bases.second !== "boolean" ||
      typeof bases.third !== "boolean"
    ) {
      errors.push("situation.bases.{first, second, third} 必须均为布尔值");
    }
  }

  const question = q.question as Record<string, unknown> | undefined;
  if (!question || typeof question !== "object") {
    errors.push("缺少 question 对象");
  } else {
    if (typeof question.perspectiveRole !== "string" || !question.perspectiveRole.trim()) {
      errors.push("缺少 question.perspectiveRole");
    }
    if (typeof question.prompt !== "string" || !question.prompt.trim()) {
      errors.push("缺少 question.prompt");
    }
    if (!Array.isArray(question.options) || question.options.length !== 4) {
      errors.push("question.options 必须严格包含 4 个选项");
    } else {
      const correctCount = question.options.filter(
        (opt) =>
          typeof opt === "object" && opt !== null && (opt as { isCorrect?: unknown }).isCorrect === true
      ).length;
      if (correctCount !== 1) {
        errors.push(`question.options 必须且只能有 1 个正确选项（当前 ${correctCount} 个）`);
      }
      const seenOptionIds = new Set<string>();
      question.options.forEach((opt, idx) => {
        const o = opt as Record<string, unknown>;
        if (!o || typeof o.id !== "string" || !VALID_OPTION_IDS.has(o.id)) {
          errors.push(`options[${idx}].id 必须为 "A" | "B" | "C" | "D"`);
        } else if (seenOptionIds.has(o.id)) {
          errors.push(`options[${idx}].id ("${o.id}") 重复`);
        } else {
          seenOptionIds.add(o.id);
        }
        if (!o || typeof o.text !== "string" || !o.text.trim()) {
          errors.push(`options[${idx}].text 不能为空`);
        }
        if (!o || typeof o.rebuttal !== "string" || !o.rebuttal.trim()) {
          errors.push(`options[${idx}].rebuttal 不能为空`);
        }
      });
    }
  }

  const explanation = q.explanation as Record<string, unknown> | undefined;
  const scene = q.scene as Record<string, unknown> | undefined;

  if (!explanation || typeof explanation !== "object") {
    errors.push("缺少 explanation 对象");
  } else {
    if (typeof explanation.summary !== "string" || !explanation.summary.trim()) {
      errors.push("缺少 explanation.summary");
    }
    if (typeof explanation.keyTakeaway !== "string" || !explanation.keyTakeaway.trim()) {
      errors.push("缺少 explanation.keyTakeaway");
    }
    if (typeof explanation.pitfall !== "string" || !explanation.pitfall.trim()) {
      errors.push("缺少 explanation.pitfall");
    }
    if (!Array.isArray(explanation.steps) || explanation.steps.length === 0) {
      errors.push("explanation.steps 不能为空");
    } else {
      explanation.steps.forEach((expStep, idx) => {
        const s = expStep as Record<string, unknown>;
        if (!s || typeof s.title !== "string" || !s.title.trim()) {
          errors.push(`explanation.steps[${idx}].title 不能为空`);
        }
        if (!s || typeof s.detail !== "string" || !s.detail.trim()) {
          errors.push(`explanation.steps[${idx}].detail 不能为空`);
        }
      });
    }
  }

  if (!scene || typeof scene !== "object") {
    errors.push("缺少 scene 对象");
  } else {
    validateCameraConfig(scene.defaultCamera, "scene.defaultCamera", errors);

    if (Array.isArray(scene.actors)) {
      scene.actors.forEach((a, i) => {
        const actor = a as Record<string, unknown>;
        if (!actor || typeof actor.id !== "string" || !actor.id) {
          errors.push(`scene.actors[${i}] 缺少 id`);
        }
        if (!actor || typeof actor.role !== "string" || !VALID_PAWN_ROLES.has(actor.role)) {
          errors.push(`scene.actors[${i}].role 无效: ${String(actor?.role)}`);
        }
        if (!actor || typeof actor.team !== "string" || !VALID_PAWN_TEAMS.has(actor.team)) {
          errors.push(`scene.actors[${i}].team 无效: ${String(actor?.team)}`);
        }
        validatePositionRef(actor?.at, `scene.actors[${i}].at`, errors);
        if (actor?.faceTo !== undefined) {
          validatePositionRef(actor.faceTo, `scene.actors[${i}].faceTo`, errors);
        }
      });
    }

    const promptPhase = scene.promptPhase as Record<string, unknown> | undefined;
    if (!promptPhase || typeof promptPhase !== "object") {
      errors.push("缺少 scene.promptPhase");
    } else {
      if (promptPhase.mode !== "freeze_play" && promptPhase.mode !== "static_diagram") {
        errors.push('scene.promptPhase.mode 必须为 "freeze_play" 或 "static_diagram"');
      }
      if (promptPhase.mode === "freeze_play") {
        if (!isFinitePos(promptPhase.durationSec)) {
          errors.push("scene.promptPhase.durationSec 在 freeze_play 模式下必须为 > 0 的有限数字");
        }
      } else if (!isFiniteNonNeg(promptPhase.durationSec)) {
        errors.push("scene.promptPhase.durationSec 必须为非负有限数字");
      }
      if (
        !isFiniteNonNeg(promptPhase.freezeAtSec) ||
        (isFiniteNonNeg(promptPhase.durationSec) &&
          promptPhase.freezeAtSec > promptPhase.durationSec + 0.001)
      ) {
        errors.push("scene.promptPhase.freezeAtSec 必须位于 [0, durationSec] 范围内");
      }
      validatePhaseCollections(promptPhase, "scene.promptPhase", errors);
    }

    const resolutionPhase = scene.resolutionPhase as Record<string, unknown> | undefined;
    if (
      !resolutionPhase ||
      !Array.isArray(resolutionPhase.steps) ||
      resolutionPhase.steps.length === 0
    ) {
      errors.push("scene.resolutionPhase.steps 不能为空");
    } else {
      resolutionPhase.steps.forEach((step, idx) => {
        const s = step as Record<string, unknown>;
        if (!s || typeof s.stepId !== "string" || !s.stepId) {
          errors.push(`resolutionPhase.steps[${idx}] 缺少 stepId`);
        }
        if (!isFinitePos(s?.durationSec)) {
          errors.push(`resolutionPhase.steps[${idx}].durationSec 必须为 > 0 的有限数字`);
        }
        validateCameraConfig(s?.camera, `resolutionPhase.steps[${idx}].camera`, errors);
        if (s?.umpireCall !== undefined && typeof s.umpireCall === "object" && s.umpireCall !== null) {
          const uc = s.umpireCall as Record<string, unknown>;
          if (uc.atSec !== undefined && !isFiniteNonNeg(uc.atSec)) {
            errors.push(`resolutionPhase.steps[${idx}].umpireCall.atSec 必须为非负有限数字`);
          }
        }
        if (
          s?.scoreboardPatch !== undefined &&
          typeof s.scoreboardPatch === "object" &&
          s.scoreboardPatch !== null
        ) {
          const sp = s.scoreboardPatch as Record<string, unknown>;
          if (
            sp.balls !== undefined &&
            (typeof sp.balls !== "number" || !Number.isFinite(sp.balls) || sp.balls < 0 || sp.balls > 3)
          ) {
            errors.push(`resolutionPhase.steps[${idx}].scoreboardPatch.balls 应为 0..3`);
          }
          if (
            sp.strikes !== undefined &&
            (typeof sp.strikes !== "number" || !Number.isFinite(sp.strikes) || sp.strikes < 0 || sp.strikes > 2)
          ) {
            errors.push(`resolutionPhase.steps[${idx}].scoreboardPatch.strikes 应为 0..2`);
          }
          if (
            sp.outs !== undefined &&
            (typeof sp.outs !== "number" || !Number.isFinite(sp.outs) || sp.outs < 0 || sp.outs > 2)
          ) {
            errors.push(`resolutionPhase.steps[${idx}].scoreboardPatch.outs 应为 0..2`);
          }
          if (sp.awayScore !== undefined && !isFiniteNonNeg(sp.awayScore)) {
            errors.push(`resolutionPhase.steps[${idx}].scoreboardPatch.awayScore 必须为非负有限数字`);
          }
          if (sp.homeScore !== undefined && !isFiniteNonNeg(sp.homeScore)) {
            errors.push(`resolutionPhase.steps[${idx}].scoreboardPatch.homeScore 必须为非负有限数字`);
          }
        }
        validatePhaseCollections(s, `resolutionPhase.steps[${idx}]`, errors);
      });

      if (explanation && Array.isArray(explanation.steps)) {
        const stepIds = new Set(
          resolutionPhase.steps.map((s) => (s as { stepId?: string }).stepId)
        );
        explanation.steps.forEach((expStep, idx) => {
          const id = (expStep as { stepId?: string }).stepId;
          if (!id || !stepIds.has(id)) {
            errors.push(
              `explanation.steps[${idx}].stepId ("${String(id)}") 在 resolutionPhase.steps 中不存在`
            );
          }
        });
      }
    }
  }

  if (errors.length > 0) {
    return { valid: false, errors };
  }
  return { valid: true, data: raw as QuizQuestionItem, errors: [] };
}

function validatePhaseCollections(
  container: Record<string, unknown>,
  prefix: string,
  errors: string[]
) {
  if (Array.isArray(container.ballEvents)) {
    container.ballEvents.forEach((ev, idx) => {
      const e = ev as Record<string, unknown>;
      if (!e || !VALID_BALL_KINDS.has(String(e.kind))) {
        errors.push(`${prefix}.ballEvents[${idx}].kind 无效`);
      }
      validatePositionRef(e?.from, `${prefix}.ballEvents[${idx}].from`, errors);
      validatePositionRef(e?.to, `${prefix}.ballEvents[${idx}].to`, errors);
      if (!isFiniteNonNeg(e?.startSec)) {
        errors.push(`${prefix}.ballEvents[${idx}].startSec 必须为 >= 0 的有限数字`);
      }
      if (!isFinitePos(e?.durationSec)) {
        errors.push(`${prefix}.ballEvents[${idx}].durationSec 必须为 > 0 的有限数字`);
      }
      if (e?.apex !== undefined && (typeof e.apex !== "number" || !Number.isFinite(e.apex))) {
        errors.push(`${prefix}.ballEvents[${idx}].apex 必须为有限数字`);
      }
      if (e?.bounces !== undefined && !isFiniteNonNeg(e.bounces)) {
        errors.push(`${prefix}.ballEvents[${idx}].bounces 必须为非负有限数字`);
      }
    });
  }

  if (Array.isArray(container.actorMoves)) {
    container.actorMoves.forEach((mv, idx) => {
      const m = mv as Record<string, unknown>;
      if (!m || typeof m.actorId !== "string" || !m.actorId) {
        errors.push(`${prefix}.actorMoves[${idx}] 缺少 actorId`);
      }
      if (!isFiniteNonNeg(m?.startSec)) {
        errors.push(`${prefix}.actorMoves[${idx}].startSec 必须 >= 0`);
      }
      if (!isFinitePos(m?.durationSec)) {
        errors.push(`${prefix}.actorMoves[${idx}].durationSec 必须 > 0`);
      }
      if (m?.cadence !== undefined && !isFinitePos(m.cadence)) {
        errors.push(`${prefix}.actorMoves[${idx}].cadence 必须为 > 0 的有限数字`);
      }
      if (m?.from !== undefined) validatePositionRef(m.from, `${prefix}.actorMoves[${idx}].from`, errors);
      if (m?.to !== undefined) validatePositionRef(m.to, `${prefix}.actorMoves[${idx}].to`, errors);
      if (Array.isArray(m?.waypoints)) {
        m.waypoints.forEach((wp, wi) =>
          validatePositionRef(wp, `${prefix}.actorMoves[${idx}].waypoints[${wi}]`, errors)
        );
      }
      if (m?.faceTo !== undefined) {
        validatePositionRef(m.faceTo, `${prefix}.actorMoves[${idx}].faceTo`, errors);
      }
    });
  }

  if (Array.isArray(container.guides)) {
    container.guides.forEach((g, idx) => {
      const guide = g as Record<string, unknown>;
      if (!guide || !VALID_GUIDE_TYPES.has(String(guide.type))) {
        errors.push(`${prefix}.guides[${idx}].type 无效`);
      }
      if (guide?.from !== undefined) validatePositionRef(guide.from, `${prefix}.guides[${idx}].from`, errors);
      if (guide?.to !== undefined) validatePositionRef(guide.to, `${prefix}.guides[${idx}].to`, errors);
      if (guide?.at !== undefined) validatePositionRef(guide.at, `${prefix}.guides[${idx}].at`, errors);
      if (
        guide?.apex !== undefined &&
        (typeof guide.apex !== "number" || !Number.isFinite(guide.apex))
      ) {
        errors.push(`${prefix}.guides[${idx}].apex 必须为有限数字`);
      }
    });
  }
}
