import { setPawnPose, updatePawnAnimation } from "@/components/characters/3d";
import { FIELD_COORDS } from "@/components/stadium/3d/StadiumField";
import { RULE_ANIM_DEFAULTS, calcSwingU } from "../../actorMotionPresets";
import {
  applyBatterSwingPose,
  applyThrowPose,
  setRunnerIdlePose,
  updateDroppedBatToss,
} from "../poses";
import {
  tmpCapVisorVec,
  tmpV3,
  tmpV4,
  type ActiveActorHandle,
  type SyncActorsContext,
} from "../types";

export function syncPitchDuelAndFielders(
  actor: ActiveActorHandle,
  idx: number,
  ctx: SyncActorsContext
): void {
  const { flight, u, elapsed, runnerStartU, actorDroppedBat, isBatSlide } = ctx;
  const pitchU = flight.pitchSeqSubU ?? u;

  if (actor.rig.role === "pitcher") {
    actor.gloveBall.visible = false;
    if (actor.rig.capGroup) {
      actor.rig.capGroup.position.set(0, 0, 0);
      actor.rig.capGroup.rotation.set(-0.04, 0, 0);
    }
    if (flight.pitchSeqCapTip && pitchU >= 0.26 && pitchU < 0.88) {
      setPawnPose(actor.rig, "idle");
      actor.handBall.visible = false;
      const ct = (pitchU - 0.26) / 0.62;
      const smooth = (t: number) => {
        const c = Math.max(0, Math.min(1, t));
        return c * c * (3 - 2 * c);
      };
      const syncHandToVisorTip = () => {
        if (!actor.rig.capGroup) return;
        // Outermost edge of the 0.465m visor + 0.07m clearance for the 0.082m hand sphere
        tmpCapVisorVec
          .set(0, -0.01, 0.535)
          .applyEuler(actor.rig.capGroup.rotation)
          .add(actor.rig.capGroup.position);
        actor.rig.rightHandAnchor.position.set(
          tmpCapVisorVec.x,
          0.837 + tmpCapVisorVec.y,
          tmpCapVisorVec.z
        );
      };

      if (ct < 0.16) {
        // 1. Reach right hand up to the outermost edge of the front visor
        const s = smooth(ct / 0.16);
        actor.rig.rightHandAnchor.position.set(
          -0.38 + 0.38 * s,
          0.35 + 0.48 * s,
          0.1 + 0.435 * s
        );
      } else if (ct < 0.36) {
        // 2. Lift cap UP clear of head and flip forward & down (no Y spin)
        const p = (ct - 0.16) / 0.2;
        const s = smooth(p);
        const arcY = Math.sin(p * Math.PI) * 0.26;
        if (actor.rig.capGroup) {
          actor.rig.capGroup.position.set(-0.28 * s, -0.02 * s + arcY, 0.28 * s);
          actor.rig.capGroup.rotation.set(-0.04 + (1.05 + 0.04) * s, 0, 0);
        }
        syncHandToVisorTip();
      } else if (ct < 0.82) {
        // 3. Hold cap forward-down by the visor outer edge and bow politely 3 times
        const bowPhase = ((ct - 0.36) / 0.46) * Math.PI * 3;
        const bow = Math.pow(Math.abs(Math.sin(bowPhase)), 1.4);
        actor.rig.bodyPivot.rotation.x = 0.28 * bow;
        actor.rig.headGroup.rotation.x = 0.14 * bow;
        if (actor.rig.capGroup) {
          actor.rig.capGroup.position.set(-0.28, -0.02, 0.28);
          actor.rig.capGroup.rotation.set(1.05, 0, 0);
        }
        syncHandToVisorTip();
      } else if (ct < 0.94) {
        // 4a. Lift cap back up clear of head and place upright back on head
        const p = (ct - 0.82) / 0.12;
        const s = 1 - smooth(p);
        const arcY = Math.sin(p * Math.PI) * 0.26;
        if (actor.rig.capGroup) {
          actor.rig.capGroup.position.set(-0.28 * s, -0.02 * s + arcY, 0.28 * s);
          actor.rig.capGroup.rotation.set(-0.04 + (1.05 + 0.04) * s, 0, 0);
        }
        syncHandToVisorTip();
      } else {
        // 4b. Lower right hand back down from visor outer edge to idle
        const s = 1 - smooth((ct - 0.94) / 0.06);
        actor.rig.rightHandAnchor.position.set(
          -0.38 + 0.38 * s,
          0.35 + 0.48 * s,
          0.1 + 0.435 * s
        );
      }
    } else if (flight.pitchSeqPitchStartU !== undefined && flight.pitchSeqPitchStartU >= 1) {
      // Static pre-pitch set stance (no pitch delivered in this loop)
      if (actor.rig.pose !== "idle") setPawnPose(actor.rig, "idle");
      actor.rig.root.position.copy(actor.homePosition);
      actor.rig.root.rotation.y = actor.homeRotationY;
      actor.handBall.visible = true;
    } else if (flight.kind === "throw-to-1b" && !flight.roundTrip && flight.pitchThrowPhase !== undefined) {
      // Lightning jump-pivot pickoff throw to 1B: hold set facing home, snap spin to 1B, release & stay watching 1B
      const releaseU = flight.pitchReleaseU ?? 0.28;
      const turnStartU = Math.max(0.04, releaseU - 0.055);
      const turnEndU = Math.max(turnStartU + 0.02, releaseU - 0.015);
      const pickoffYaw = Math.atan2(4.12 - actor.homePosition.x, -4.54 - actor.homePosition.z);
      if (u < turnStartU) {
        if (actor.rig.pose !== "idle") setPawnPose(actor.rig, "idle");
        actor.rig.root.position.copy(actor.homePosition);
        actor.rig.root.rotation.y = actor.homeRotationY;
        actor.handBall.visible = true;
      } else {
        const turnT = Math.min(1, (u - turnStartU) / Math.max(0.01, turnEndU - turnStartU));
        const turnS = turnT * turnT * (3 - 2 * turnT);
        actor.rig.root.position.copy(actor.homePosition);
        actor.rig.root.rotation.y =
          actor.homeRotationY + (pickoffYaw - actor.homeRotationY) * turnS;
        applyThrowPose(actor, flight.pitchThrowPhase, 0.24, true);
      }
    } else if (flight.pitchThrowPhase !== undefined) {
      applyThrowPose(actor, flight.pitchThrowPhase, 0.24, true);
      if (flight.kind === "caught-stealing") {
        const duckStart = flight.pickupEndU - 0.04;
        const duckEnd = flight.relayEndU + 0.06;
        if (u < duckStart) {
          actor.rig.root.position.x = actor.homePosition.x;
        } else if (u <= duckEnd) {
          const dtDuck = (u - duckStart) / Math.max(0.01, duckEnd - duckStart);
          const stepT = Math.min(1, dtDuck / 0.45);
          const stepS = stepT * stepT * (3 - 2 * stepT);
          const duckS = Math.sin(dtDuck * Math.PI);
          actor.rig.root.position.x = actor.homePosition.x - 0.75 * stepS;
          actor.rig.torsoGroup.scale.set(
            1 + 0.06 * duckS,
            1 - 0.28 * duckS,
            1 + 0.06 * duckS
          );
          actor.rig.torsoGroup.rotation.x = 0.22 * duckS;
          actor.rig.headGroup.position.set(0, 0.837 - 0.16 * duckS, 0.06 * duckS);
          actor.rig.headGroup.rotation.set(0.18 * duckS, 0.25 * duckS, 0);
          actor.rig.leftHandAnchor.position.set(0.32, 0.42, 0.24);
          actor.rig.rightHandAnchor.position.set(-0.32, 0.44, 0.2);
        } else {
          // Stay off the mound on the 3B side after dodging until next cycle
          actor.rig.root.position.x = actor.homePosition.x - 0.75;
        }
      }
    } else {
      applyThrowPose(
        actor,
        pitchU,
        flight.pitchReleaseU ?? flight.pitchSeqPitchStartU ?? (isBatSlide ? 0.16 : 0.24),
        true
      );
    }
    return;
  }

  if (actor.rig.role === "batter" && isBatSlide) {
    if (flight.noBatterSwing) {
      actor.rig.root.visible = true;
      applyBatterSwingPose(actor.rig, 0);
    } else if (runnerStartU !== undefined && u >= runnerStartU) {
      actor.rig.root.visible = false;
    } else {
      actor.rig.root.visible = true;
      const swingU = calcSwingU(u, flight.hitU, flight.cycleDuration);
      applyBatterSwingPose(actor.rig, swingU);
    }
    return;
  }

  if (actor.rig.role === "batter" && flight.kind === "caught-stealing") {
    if (flight.batterSwingMiss) {
      const exitStartU = 0.42;
      const sx = actor.homePosition.x;
      const sy = actor.homePosition.y;
      const sz = actor.homePosition.z;
      const tx = -5.8;
      const tz = 0.2;
      const exitDist = Math.hypot(tx - sx, tz - sz);
      const exitEndU = exitStartU + exitDist / (3.0 * flight.cycleDuration);
      if (u < exitStartU) {
        actor.rig.root.visible = true;
        actor.rig.root.position.copy(actor.homePosition);
        actor.rig.root.rotation.y = actor.homeRotationY;
        if (actor.rig.batGroup) actor.rig.batGroup.visible = true;
        const swingU = calcSwingU(u, flight.hitU, flight.cycleDuration);
        applyBatterSwingPose(actor.rig, swingU);
      } else if (u < exitEndU) {
        actor.rig.root.visible = true;
        if (actor.rig.batGroup) actor.rig.batGroup.visible = true;
        const t = (u - exitStartU) / Math.max(0.01, exitEndU - exitStartU);
        actor.rig.root.position.set(sx + (tx - sx) * t, sy * (1 - t), sz + (tz - sz) * t);
        actor.rig.root.rotation.y = Math.atan2(tx - sx, tz - sz);
        if (actor.rig.pose !== "run") setPawnPose(actor.rig, "run");
        updatePawnAnimation(actor.rig, elapsed * 1.4, idx * 0.35);
      } else {
        actor.rig.root.visible = false;
      }
    } else {
      actor.rig.root.visible = true;
      actor.rig.root.position.copy(actor.homePosition);
      actor.rig.root.rotation.y = actor.homeRotationY;
      applyBatterSwingPose(actor.rig, 0);
    }
    return;
  }

  if (actor.rig.role === "batter" && flight.batterSwingMiss) {
    if (flight.pitchSeqStrikeoutCall && pitchU >= 0.7) {
      if (pitchU >= 0.96) {
        actor.rig.root.visible = false;
      } else {
        actor.rig.root.visible = true;
        if (actor.rig.batGroup) actor.rig.batGroup.visible = true;
        const t = (pitchU - 0.7) / 0.26;
        const sx = actor.homePosition.x;
        const sy = actor.homePosition.y;
        const sz = actor.homePosition.z;
        const tx = -5.8;
        const tz = 0.2;
        actor.rig.root.position.set(sx + (tx - sx) * t, sy * (1 - t), sz + (tz - sz) * t);
        actor.rig.root.rotation.y = Math.atan2(tx - sx, tz - sz);
        if (actor.rig.pose !== "run") setPawnPose(actor.rig, "run");
        updatePawnAnimation(actor.rig, elapsed * 1.15, idx * 0.35);
      }
    } else {
      if (actor.rig.pose !== "action") setPawnPose(actor.rig, "action");
      actor.rig.root.visible = true;
      actor.rig.root.position.copy(actor.homePosition);
      actor.rig.root.rotation.y = actor.homeRotationY;
      if (actor.rig.batGroup) actor.rig.batGroup.visible = true;
      // Swing slightly late behind the fastball (ball crosses plate ~pitchEndU, swing peaks ~0.42)
      const swingShift = flight.pitchSeqPitchEndU !== undefined ? flight.pitchSeqPitchEndU - 0.42 : 0.19;
      const rawU = (pitchU - swingShift + 1) % 1;
      const swingU = calcSwingU(
        rawU,
        RULE_ANIM_DEFAULTS.SWING_IMPACT_U,
        flight.pitchSeqStepDuration ?? flight.cycleDuration
      );
      applyBatterSwingPose(actor.rig, swingU);
    }
    return;
  }

  if (
    actor.rig.role === "batter" &&
    (flight.pitchSeqUmpirePose === "walk" || flight.pitchSeqUmpirePose === "hbp")
  ) {
    const seqIdx = flight.pitchSeqIndex ?? 0;
    const moveRunner = (
      from: [number, number, number],
      to: [number, number, number],
      t: number
    ) => {
      const s = Math.max(0, Math.min(1, t));
      actor.rig.root.position.set(
        from[0] + (to[0] - from[0]) * s,
        from[1] + (to[1] - from[1]) * s,
        from[2] + (to[2] - from[2]) * s
      );
      actor.rig.root.rotation.y = Math.atan2(to[0] - from[0], to[2] - from[2]);
      setPawnPose(actor.rig, "run");
      if (actor.rig.batGroup) actor.rig.batGroup.visible = false;
      updatePawnAnimation(actor.rig, elapsed * 1.25, idx * 0.35);
    };

    if (actor.id === "batter") {
      actor.rig.root.visible = true;
      if (seqIdx === 0 && flight.pitchSeqHitBatter) {
        updateDroppedBatToss(actorDroppedBat, pitchU, 0.42, 0.94);
        if (pitchU < 0.19) {
          actor.rig.root.position.copy(actor.homePosition);
          actor.rig.root.rotation.y = actor.homeRotationY;
          applyBatterSwingPose(actor.rig, 0);
        } else if (pitchU < 0.42) {
          const recoil = Math.sin(((pitchU - 0.19) / 0.23) * Math.PI);
          applyBatterSwingPose(actor.rig, 0);
          actor.rig.root.position.set(
            actor.homePosition.x - 0.18 * recoil,
            actor.homePosition.y,
            actor.homePosition.z
          );
          actor.rig.bodyPivot.rotation.z = 0.24 * recoil;
        } else if (pitchU < 0.9) {
          const rt = (pitchU - 0.42) / 0.48;
          if (rt < 0.16) {
            moveRunner(
              [actor.homePosition.x, actor.homePosition.y, actor.homePosition.z],
              [FIELD_COORDS.home.x, 0, FIELD_COORDS.home.z],
              rt / 0.16
            );
          } else {
            moveRunner(
              [FIELD_COORDS.home.x, 0, FIELD_COORDS.home.z],
              [FIELD_COORDS.first.x, 0, FIELD_COORDS.first.z],
              (rt - 0.16) / 0.84
            );
          }
        } else {
          actor.rig.root.position.set(FIELD_COORDS.first.x, 0, FIELD_COORDS.first.z);
          actor.rig.root.rotation.y = -Math.PI * 0.75;
          setRunnerIdlePose(actor.rig);
        }
      } else if (seqIdx === 0) {
        updateDroppedBatToss(actorDroppedBat, pitchU, 0.3, 0.94);
        if (pitchU < 0.3) {
          actor.rig.root.position.copy(actor.homePosition);
          actor.rig.root.rotation.y = actor.homeRotationY;
          applyBatterSwingPose(actor.rig, 0);
        } else if (pitchU < 0.86) {
          const rt = (pitchU - 0.3) / 0.56;
          if (rt < 0.16) {
            moveRunner(
              [actor.homePosition.x, actor.homePosition.y, actor.homePosition.z],
              [FIELD_COORDS.home.x, 0, FIELD_COORDS.home.z],
              rt / 0.16
            );
          } else {
            moveRunner(
              [FIELD_COORDS.home.x, 0, FIELD_COORDS.home.z],
              [FIELD_COORDS.first.x, 0, FIELD_COORDS.first.z],
              (rt - 0.16) / 0.84
            );
          }
        } else {
          actor.rig.root.position.set(FIELD_COORDS.first.x, 0, FIELD_COORDS.first.z);
          actor.rig.root.rotation.y = -Math.PI * 0.75;
          setRunnerIdlePose(actor.rig);
        }
      } else {
        if (pitchU < 0.42) {
          actor.rig.root.position.set(FIELD_COORDS.first.x, 0, FIELD_COORDS.first.z);
          actor.rig.root.rotation.y = -Math.PI * 0.75;
          setRunnerIdlePose(actor.rig);
        } else if (pitchU < 0.9) {
          moveRunner(
            [FIELD_COORDS.first.x, 0, FIELD_COORDS.first.z],
            [FIELD_COORDS.second.x, 0, FIELD_COORDS.second.z],
            (pitchU - 0.42) / 0.48
          );
        } else {
          actor.rig.root.position.set(FIELD_COORDS.second.x, 0, FIELD_COORDS.second.z);
          actor.rig.root.rotation.y = Math.atan2(
            FIELD_COORDS.mound.x - FIELD_COORDS.second.x,
            FIELD_COORDS.mound.z - FIELD_COORDS.second.z
          );
          setRunnerIdlePose(actor.rig);
        }
      }
    } else if (actor.id === "batter-2") {
      if (seqIdx === 0) {
        actor.rig.root.visible = false;
      } else {
        updateDroppedBatToss(actorDroppedBat, pitchU, 0.42, 0.94);
        actor.rig.root.visible = true;
        if (pitchU < 0.19) {
          actor.rig.root.position.copy(actor.homePosition);
          actor.rig.root.rotation.y = actor.homeRotationY;
          applyBatterSwingPose(actor.rig, 0);
        } else if (pitchU < 0.42) {
          const recoil = Math.sin(((pitchU - 0.19) / 0.23) * Math.PI);
          applyBatterSwingPose(actor.rig, 0);
          actor.rig.root.position.set(
            actor.homePosition.x - 0.18 * recoil,
            actor.homePosition.y,
            actor.homePosition.z
          );
          actor.rig.bodyPivot.rotation.z = 0.24 * recoil;
        } else if (pitchU < 0.9) {
          const rt = (pitchU - 0.42) / 0.48;
          if (rt < 0.16) {
            moveRunner(
              [actor.homePosition.x, actor.homePosition.y, actor.homePosition.z],
              [FIELD_COORDS.home.x, 0, FIELD_COORDS.home.z],
              rt / 0.16
            );
          } else {
            moveRunner(
              [FIELD_COORDS.home.x, 0, FIELD_COORDS.home.z],
              [FIELD_COORDS.first.x, 0, FIELD_COORDS.first.z],
              (rt - 0.16) / 0.84
            );
          }
        } else {
          actor.rig.root.position.set(FIELD_COORDS.first.x, 0, FIELD_COORDS.first.z);
          actor.rig.root.rotation.y = -Math.PI * 0.75;
          setRunnerIdlePose(actor.rig);
        }
      }
    }
    return;
  }

  if (actor.rig.role === "batter" && flight.pitchSeqSubU !== undefined) {
    if (actor.rig.pose !== "action") setPawnPose(actor.rig, "action");
    actor.rig.root.visible = true;
    actor.rig.root.position.copy(actor.homePosition);
    actor.rig.root.rotation.y = actor.homeRotationY;
    if (actor.rig.batGroup) actor.rig.batGroup.visible = true;
    applyBatterSwingPose(actor.rig, 0);
    return;
  }

  if (actor.rig.role === "catcher" && flight.kind === "caught-stealing") {
    // Catcher receives pitch crouched, stands up & steps forward toward 2B, transfers ball, and fires throw
    const catchU = flight.hitU;
    const throwReleaseU = flight.pickupEndU;
    const stepToX = 0.12;
    const stepToZ = 0.35;
    const setStandingPose = (standS: number) => {
      actor.rig.bodyPivot.position.y = 0.015 * (1 - standS);
      actor.rig.torsoGroup.scale.set(
        1.06 - 0.06 * standS,
        0.76 + 0.24 * standS,
        1.08 - 0.08 * standS
      );
      actor.rig.torsoGroup.rotation.x = 0.16 * (1 - standS);
      actor.rig.headGroup.position.set(
        0,
        0.701 + (0.837 - 0.701) * standS,
        0.05 * (1 - standS)
      );
      actor.rig.headGroup.rotation.x = -0.06 * (1 - standS);
    };
    if (u < catchU) {
      setPawnPose(actor.rig, "action");
      actor.rig.root.position.copy(actor.homePosition);
      actor.rig.root.rotation.y = Math.PI;
      actor.rig.leftHandAnchor.position.set(0.18, 0.47, 0.4);
      actor.gloveBall.visible = false;
      actor.handBall.visible = false;
    } else if (u < throwReleaseU) {
      const popT = Math.min(1, (u - catchU) / Math.max(0.01, throwReleaseU - catchU));
      const s = popT * popT * (3 - 2 * popT);
      const standT = Math.min(1, popT / 0.32);
      const standS = standT * standT * (3 - 2 * standT);
      setStandingPose(standS);
      actor.rig.root.position.set(
        actor.homePosition.x + (stepToX - actor.homePosition.x) * s,
        actor.homePosition.y,
        actor.homePosition.z + (stepToZ - actor.homePosition.z) * s
      );
      actor.rig.root.rotation.y = Math.atan2(0.18 - stepToX, -9.05 - stepToZ);
      if (popT < 0.24) {
        // 1. Catch recoil while beginning to stand up
        const ct = popT / 0.24;
        const recoil = Math.sin(ct * Math.PI) * 0.07;
        actor.rig.leftHandAnchor.position.set(0.18, 0.47 + 0.14 * ct, 0.4 - recoil);
        actor.rig.rightHandAnchor.position.set(-0.34, 0.42 + 0.1 * ct, 0.18);
        actor.gloveBall.visible = true;
        actor.handBall.visible = false;
      } else if (popT < 0.62) {
        // 2. Ball transfer ("导手"): bring glove and throwing hand together at chest/ear while upright
        const tt = (popT - 0.24) / 0.38;
        const meet = Math.sin(tt * Math.PI);
        actor.rig.leftHandAnchor.position.set(
          0.18 - 0.14 * meet,
          0.61 + 0.1 * meet,
          0.38 - 0.06 * meet
        );
        actor.rig.rightHandAnchor.position.set(
          -0.34 + 0.3 * meet,
          0.52 + 0.19 * meet,
          0.18 + 0.14 * meet
        );
        actor.rig.bodyPivot.rotation.set(0, -0.18 * tt, 0);
        const transferred = tt >= 0.5;
        actor.gloveBall.visible = !transferred;
        actor.handBall.visible = transferred;
      } else {
        // 3. Separate hands & cock throwing arm smoothly into release at throwReleaseU
        const ct = (popT - 0.62) / 0.38;
        const throwPhase = 0.08 + 0.16 * ct;
        applyThrowPose(actor, throwPhase, 0.24, true);
        actor.gloveBall.visible = false;
      }
    } else if (u < 0.72) {
      setStandingPose(1);
      actor.rig.root.position.set(stepToX, actor.homePosition.y, stepToZ);
      actor.rig.root.rotation.y = Math.atan2(0.18 - stepToX, -9.05 - stepToZ);
      const throwPhase = Math.max(
        0,
        Math.min(1, 0.24 + (u - throwReleaseU) * (flight.cycleDuration / 1.16))
      );
      applyThrowPose(actor, throwPhase, 0.24, true);
      actor.gloveBall.visible = false;
    } else {
      const backT = Math.min(1, (u - 0.72) / 0.16);
      const s = backT * backT * (3 - 2 * backT);
      actor.rig.root.position.set(
        stepToX + (actor.homePosition.x - stepToX) * s,
        actor.homePosition.y,
        stepToZ + (actor.homePosition.z - stepToZ) * s
      );
      actor.rig.root.rotation.y = Math.PI;
      setPawnPose(actor.rig, "action");
      setStandingPose(1 - s);
      actor.gloveBall.visible = false;
      actor.handBall.visible = false;
    }
    return;
  }

  if (actor.rig.role === "catcher" && flight.catcherBlockInDirt) {
    // Catcher drops onto knees & tilts chest forward to block a pitch in the dirt
    const smooth = (t: number) => {
      const c = Math.max(0, Math.min(1, t));
      return c * c * (3 - 2 * c);
    };
    const dropStart = Math.max(0.02, flight.hitU - 0.08);
    const dropEnd = flight.hitU + 0.02;
    const riseStart = 0.84;
    const riseEnd = 0.96;
    const k =
      u < dropStart
        ? 0
        : u < dropEnd
          ? smooth((u - dropStart) / Math.max(0.01, dropEnd - dropStart))
          : u < riseStart
            ? 1
            : u < riseEnd
              ? 1 - smooth((u - riseStart) / Math.max(0.01, riseEnd - riseStart))
              : 0;
    const impactU = flight.flyEndU;
    const impactRecoil =
      u >= impactU && u <= impactU + 0.11
        ? Math.sin(((u - impactU) / 0.11) * Math.PI) * 0.06
        : 0;

    setPawnPose(actor.rig, "action");
    actor.rig.root.position.copy(actor.homePosition);
    actor.rig.root.rotation.y = Math.PI;
    // Stay flush on ground (y >= 0), gently compress kneeling posture & lean forward
    actor.rig.bodyPivot.position.y = 0.015 * (1 - k);
    actor.rig.torsoGroup.scale.set(
      1.06 + 0.05 * k,
      0.76 - 0.1 * k,
      1.08 + 0.04 * k
    );
    actor.rig.torsoGroup.rotation.x = 0.16 + 0.16 * k + impactRecoil;
    actor.rig.headGroup.position.set(0, 0.701 - 0.085 * k, 0.05 + 0.06 * k);
    actor.rig.headGroup.rotation.x = -0.06 + 0.24 * k;
    // Flip mitt upside-down (natural inward turn) slightly forward of chest protector
    actor.rig.leftHandAnchor.position.set(
      0.18 * (1 - k),
      0.47 - 0.3 * k,
      0.4 + 0.08 * k - impactRecoil * 0.35
    );
    actor.rig.leftHandAnchor.rotation.set(
      0.04 - 0.26 * k,
      -0.22 * (1 - k),
      -Math.PI * k
    );
    actor.rig.rightHandAnchor.position.set(
      -0.34 + 0.2 * k,
      0.42 - 0.22 * k,
      0.18 + 0.18 * k
    );
    actor.gloveBall.visible = false;
    actor.handBall.visible = false;
    return;
  }

  if (actor.rig.role === "catcher" && flight.kind === "throw-to-1b") {
    if (actor.rig.pose !== "action") setPawnPose(actor.rig, "action");
    actor.rig.root.position.copy(actor.homePosition);
    actor.rig.root.rotation.y = Math.PI;
    actor.gloveBall.visible = false;
    actor.handBall.visible = false;
    return;
  }

  if (actor.rig.role === "catcher" && !isBatSlide) {
    const seqPitchEnd = flight.pitchSeqPitchEndU ?? 0.72;
    const recoil =
      !flight.pitchSeqHitBatter && pitchU >= seqPitchEnd && pitchU <= seqPitchEnd + 0.14
        ? Math.sin(((pitchU - seqPitchEnd) / 0.14) * Math.PI) * 0.07
        : 0;
    const offsetX = flight.pitchSeqTargetOffsetX ?? 0;
    const offsetY = flight.pitchSeqTargetOffsetY ?? 0;
    actor.rig.root.position.x = actor.homePosition.x + offsetX * 0.45;
    // Catcher faces -Z (rotationY = Math.PI), so local -X shifts glove toward world +X
    actor.rig.leftHandAnchor.position.set(0.18 - offsetX * 0.55, 0.47 + offsetY, 0.4 - recoil);
    actor.gloveBall.visible = !flight.pitchSeqHitBatter && pitchU >= seqPitchEnd;
    actor.handBall.visible = false;
    return;
  }

  if (
    flight.pickupTarget &&
    (flight.pickupActorId === actor.id || flight.chaseActorIds?.includes(actor.id))
  ) {
    // Fielder(s) sprint to the bounced ball; designated pickupActorId bends & holds it
    const isPickupActor = flight.pickupActorId === actor.id;
    const chaserCount = flight.chaseActorIds?.length ?? 1;
    const chaserIdx = flight.chaseActorIds?.indexOf(actor.id) ?? 0;

    tmpV3.set(...flight.pickupTarget);
    if (chaserCount > 1 && chaserIdx >= 0) {
      tmpV3.x += chaserIdx === 0 ? -0.45 : 0.45;
    }
    tmpV4.copy(actor.homePosition).sub(tmpV3);
    tmpV4.y = 0;
    const isFoulChase = flight.kind === "foul";
    const stopDist = isFoulChase ? 1.15 : 0.32;
    if (tmpV4.lengthSq() > 0.001) {
      tmpV4.normalize().multiplyScalar(stopDist);
    }
    const stopPos = tmpV3.clone().add(tmpV4);
    stopPos.y = actor.homePosition.y;
    const lookYaw = Math.atan2(
      flight.pickupTarget[0] - actor.homePosition.x,
      flight.pickupTarget[2] - actor.homePosition.z
    );

    const chaseStartU = flight.hitU;
    const chaseEndU = isFoulChase
      ? Math.min(flight.bounceEndU, (flight.foulCallU ?? flight.bounceEndU) + 0.08)
      : flight.bounceEndU;
    const pickupEndU = flight.pickupEndU;

    if (u < chaseStartU) {
      setPawnPose(actor.rig, "idle");
      actor.rig.root.position.copy(actor.homePosition);
      actor.rig.root.rotation.y = actor.homeRotationY;
      actor.handBall.visible = false;
      actor.gloveBall.visible = false;
    } else if (u < chaseEndU) {
      if (actor.rig.pose !== "run") setPawnPose(actor.rig, "run");
      const t = (u - chaseStartU) / Math.max(0.01, chaseEndU - chaseStartU);
      const s = t * t * (3 - 2 * t);
      actor.rig.root.position.lerpVectors(actor.homePosition, stopPos, s);
      actor.rig.root.rotation.y = lookYaw;
      updatePawnAnimation(actor.rig, elapsed * 1.4, idx * 0.35);
      actor.handBall.visible = false;
      actor.gloveBall.visible = false;
    } else if (isPickupActor && u < pickupEndU) {
      if (actor.rig.pose !== "idle") setPawnPose(actor.rig, "idle");
      const b = (u - chaseEndU) / Math.max(0.01, pickupEndU - chaseEndU);
      actor.rig.root.position.copy(stopPos);
      actor.rig.root.rotation.y = lookYaw;
      actor.rig.bodyPivot.rotation.set(0.28 * Math.sin(b * Math.PI), 0, 0);
      actor.rig.rightHandAnchor.position.set(-0.28, 0.24, 0.34);
      actor.handBall.visible = false;
      actor.gloveBall.visible = false;
    } else {
      if (actor.rig.pose !== "idle") setPawnPose(actor.rig, "idle");
      const homeYaw = Math.atan2(-stopPos.x, -stopPos.z);
      actor.rig.root.position.copy(stopPos);
      actor.rig.root.rotation.y = homeYaw;
      if (isPickupActor) {
        actor.rig.rightHandAnchor.position.set(-0.42, 0.64, 0.24);
        actor.handBall.visible = true;
      } else {
        actor.handBall.visible = false;
      }
      actor.gloveBall.visible = false;
    }
    return;
  }

  if (flight.ballTarget && flight.watchActorIds?.includes(actor.id)) {
    // Outfielders jog/sprint toward the homerun trajectory and then stop & look up watching it clear the fence
    tmpV3.set(...flight.ballTarget);
    tmpV4.copy(tmpV3).sub(actor.homePosition);
    tmpV4.y = 0;
    const dist = tmpV4.length();
    if (dist > 0.001) {
      tmpV4.divideScalar(dist).multiplyScalar(Math.min(2.6, dist * 0.45));
    }
    const runSpot = actor.homePosition.clone().add(tmpV4);
    // Keep outfielders inside the warning track (r <= 17.0)
    const rXZ = Math.hypot(runSpot.x, runSpot.z);
    if (rXZ > 17.0) {
      runSpot.x *= 17.0 / rXZ;
      runSpot.z *= 17.0 / rXZ;
    }
    const lookYaw = Math.atan2(
      tmpV3.x - actor.homePosition.x,
      tmpV3.z - actor.homePosition.z
    );

    if (u < flight.hitU) {
      setPawnPose(actor.rig, "idle");
      actor.rig.root.position.copy(actor.homePosition);
      actor.rig.root.rotation.y = actor.homeRotationY;
    } else if (u < flight.flyEndU) {
      if (actor.rig.pose !== "run") setPawnPose(actor.rig, "run");
      const t = (u - flight.hitU) / Math.max(0.01, flight.flyEndU - flight.hitU);
      const s = t * t * (3 - 2 * t);
      actor.rig.root.position.lerpVectors(actor.homePosition, runSpot, s);
      actor.rig.root.rotation.y = lookYaw;
      updatePawnAnimation(actor.rig, elapsed * 1.4, idx * 0.35);
    } else {
      if (actor.rig.pose !== "idle") setPawnPose(actor.rig, "idle");
      actor.rig.root.position.copy(runSpot);
      actor.rig.root.rotation.y = lookYaw;
      actor.rig.headGroup.rotation.x = -0.24;
    }
    return;
  }

  if (flight.kind === "foul" && actor.rig.role === "fielder") {
    if (actor.rig.pose !== "idle") setPawnPose(actor.rig, "idle");
    actor.rig.root.position.copy(actor.homePosition);
    if (u < flight.hitU) {
      actor.rig.root.rotation.y = actor.homeRotationY;
    } else {
      const target = flight.pickupTarget ?? flight.ballTarget ?? [-8.6, 0.06, -5.8];
      actor.rig.root.rotation.y = Math.atan2(
        target[0] - actor.homePosition.x,
        target[2] - actor.homePosition.z
      );
    }
  }
}
