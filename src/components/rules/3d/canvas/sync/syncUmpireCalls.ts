import {
  applyUmpireBallPose,
  applyUmpireFoulPose,
  applyUmpireIdlePose,
  applyUmpireInfieldFlyPose,
  applyUmpireStrikeoutPose,
  applyUmpireStrikePose,
  applyUmpireWalkPose,
} from "@/components/shared/3d/umpirePose";
import { FIELD_COORDS } from "@/components/stadium/3d/StadiumField";
import {
  applyUmpireOutGesture,
  applyUmpireSafeGesture,
} from "../../actorMotionPresets";
import type { ActiveActorHandle, SyncActorsContext } from "../types";

export function syncUmpireCalls(
  actor: ActiveActorHandle,
  ctx: SyncActorsContext
): boolean {
  if (actor.rig.role !== "umpire") return false;

  const { flight, u, umpireOutCall, umpireSafeCall } = ctx;
  const pitchU = flight.pitchSeqSubU ?? u;

  if (flight.pitchSeqSubU !== undefined) {
    const seqPose = flight.pitchSeqUmpirePose;
    if (seqPose === "walk" || seqPose === "hbp") {
      const callStart = (flight.pitchSeqPitchEndU ?? 0.2) + (seqPose === "hbp" ? 0.04 : 0.02);
      const followUpStart = callStart + 0.22;
      if (pitchU < callStart || pitchU >= 0.92) {
        applyUmpireIdlePose(actor.rig);
      } else if (flight.pitchSeqFollowUpCall && pitchU >= followUpStart) {
        // Point toward 1st base for TAKE YOUR BASE!
        applyUmpireWalkPose(actor.rig, (pitchU - followUpStart) / 0.06);
      } else if (seqPose === "walk") {
        // Calm upright stance with head shake for BALL FOUR!
        applyUmpireBallPose(actor.rig, (pitchU - callStart) / 0.18);
      } else {
        // Raise both hands high for DEAD BALL (HBP)!
        applyUmpireFoulPose(actor.rig, (pitchU - callStart) / 0.04, Math.PI);
      }
    } else {
      const callStartU = flight.pitchSeqPitchEndU !== undefined ? flight.pitchSeqPitchEndU + 0.02 : 0.72;
      const strikeEndU = flight.pitchSeqStrikeoutCall ? callStartU + 0.22 : 0.92;
      const outEndU = 0.96;
      if (pitchU < callStartU || (flight.pitchSeqStrikeoutCall ? pitchU >= outEndU : pitchU >= strikeEndU)) {
        applyUmpireIdlePose(actor.rig);
      } else if (flight.pitchSeqStrikeoutCall && pitchU >= strikeEndU) {
        // Strike 3 -> Batter out! Chop right arm decisively downward
        applyUmpireStrikeoutPose(actor.rig, (pitchU - strikeEndU) / 0.11);
      } else if (flight.pitchSeqIsStrike) {
        // Strike call: extend right arm up and to the right
        const span = strikeEndU - callStartU;
        const ct = Math.min(1, (pitchU - callStartU) / Math.max(0.01, span));
        applyUmpireStrikePose(actor.rig, ct / 0.35);
      } else {
        // Calm BALL call: upright stance with a clear left-right head shake
        applyUmpireBallPose(actor.rig, (pitchU - callStartU) / 0.18);
      }
    }
    return true;
  }

  if (flight.kind === "foul" && flight.foulCallU !== undefined) {
    if (u < flight.foulCallU) {
      applyUmpireIdlePose(actor.rig);
    } else {
      // Turn slightly toward the 3B foul territory & raise both arms high for FOUL BALL!
      const targetX = flight.ballTarget?.[0] ?? -8.6;
      const targetZ = flight.ballTarget?.[2] ?? -5.8;
      const facing = Math.atan2(
        targetX - FIELD_COORDS.umpire.x,
        targetZ - FIELD_COORDS.umpire.z
      );
      applyUmpireFoulPose(actor.rig, (u - flight.foulCallU) / 0.03, facing);
    }
    return true;
  }

  if (umpireOutCall) {
    if (flight.relay2EndU !== undefined) {
      const out2EndU = Math.min(0.92, flight.relay2EndU + 0.26);
      if (flight.singleOutAtRelay2) {
        const hasTag2 = Boolean(
          ctx.actorPaths && Object.values(ctx.actorPaths).some((p) => p.tagAtRelay2End)
        );
        const callStartU = flight.relay2EndU + (hasTag2 ? 0.075 : 0);
        const callEndU = Math.min(0.92, callStartU + 0.22);
        if (u < callStartU || u >= callEndU) {
          applyUmpireIdlePose(actor.rig);
        } else {
          const is3BPlay = Boolean(ctx.actorPaths?.["def-3B"]?.catchAtRelay2End);
          const isHomePlay = Boolean(ctx.actorPaths?.["def-C"]?.catchAtRelay2End);
          const lookX = is3BPlay
            ? FIELD_COORDS.third.x
            : isHomePlay
              ? FIELD_COORDS.home.x
              : 4.15;
          const lookZ = is3BPlay
            ? FIELD_COORDS.third.z
            : isHomePlay
              ? FIELD_COORDS.home.z
              : -4.55;
          actor.rig.root.rotation.y = Math.atan2(
            lookX - FIELD_COORDS.umpire.x,
            lookZ - FIELD_COORDS.umpire.z
          );
          applyUmpireOutGesture(actor.rig, u, callStartU, 0.04, 0.08);
        }
      } else if (u < flight.relayEndU || u >= out2EndU) {
        applyUmpireIdlePose(actor.rig);
      } else if (u < flight.relay2EndU) {
        // Out #1 at 2nd base: face 2B and chop right arm for OUT!
        actor.rig.root.rotation.y = Math.atan2(
          FIELD_COORDS.second.x - FIELD_COORDS.umpire.x,
          FIELD_COORDS.second.z - FIELD_COORDS.umpire.z
        );
        applyUmpireOutGesture(actor.rig, u, flight.relayEndU, 0.04, 0.07);
      } else if (umpireSafeCall) {
        // Batter beats the 2nd relay to 1st base (Fielder's Choice): face 1B and call SAFE!
        actor.rig.root.rotation.y = Math.atan2(
          4.15 - FIELD_COORDS.umpire.x,
          -4.55 - FIELD_COORDS.umpire.z
        );
        applyUmpireSafeGesture(actor.rig, u, flight.relay2EndU, 0.07);
      } else {
        // Out #2 at 1st base: turn to face 1B and chop right arm for DOUBLE PLAY!
        actor.rig.root.rotation.y = Math.atan2(
          4.15 - FIELD_COORDS.umpire.x,
          -4.55 - FIELD_COORDS.umpire.z
        );
        applyUmpireOutGesture(actor.rig, u, flight.relay2EndU, 0.04, 0.08);
      }
    } else if (flight.catchOutFirst) {
      const out2EndU = Math.min(0.92, flight.relayEndU + 0.28);
      if (u < flight.flyEndU || u >= out2EndU) {
        applyUmpireIdlePose(actor.rig);
      } else if (u < flight.relayEndU) {
        // Out #1: air catch (lineout/flyout)
        const targetX = flight.ballTarget?.[0] ?? -2.1;
        const targetZ = flight.ballTarget?.[2] ?? -8.1;
        actor.rig.root.rotation.y = Math.atan2(
          targetX - FIELD_COORDS.umpire.x,
          targetZ - FIELD_COORDS.umpire.z
        );
        applyUmpireOutGesture(actor.rig, u, flight.flyEndU, 0.04, 0.07);
      } else {
        // Out #2: relay back to 1st base doubling off runner
        actor.rig.root.rotation.y = Math.atan2(
          4.15 - FIELD_COORDS.umpire.x,
          -4.55 - FIELD_COORDS.umpire.z
        );
        applyUmpireOutGesture(actor.rig, u, flight.relayEndU, 0.04, 0.08);
      }
    } else if (flight.infieldFlyCallU !== undefined) {
      const callStartU = flight.infieldFlyCallU;
      const callEndU = Math.min(0.9, callStartU + 0.44);
      if (u < callStartU || u >= callEndU) {
        applyUmpireIdlePose(actor.rig);
      } else {
        const targetX = flight.ballTarget?.[0] ?? -2.4;
        const targetZ = flight.ballTarget?.[2] ?? -6.9;
        const facing = Math.atan2(
          targetX - FIELD_COORDS.umpire.x,
          targetZ - FIELD_COORDS.umpire.z
        );
        applyUmpireInfieldFlyPose(actor.rig, (u - callStartU) / 0.06, facing);
      }
    } else if (flight.kind === "caught-stealing" && flight.batterSwingMiss) {
      const kStartU = flight.pickupEndU - 0.015;
      const csStartU = flight.relayEndU + 0.08;
      const csEndU = Math.min(0.92, csStartU + 0.26);
      if (u < kStartU || u >= csEndU) {
        applyUmpireIdlePose(actor.rig);
      } else if (u < csStartU) {
        // Out #1: Strike 3 strikeout punch-out facing home plate
        actor.rig.root.rotation.y = Math.PI;
        applyUmpireStrikeoutPose(actor.rig, (u - kStartU) / 0.08);
      } else {
        // Out #2: Turn toward 2B and call runner out caught stealing
        actor.rig.root.rotation.y = Math.atan2(
          FIELD_COORDS.second.x - FIELD_COORDS.umpire.x,
          FIELD_COORDS.second.z - FIELD_COORDS.umpire.z
        );
        applyUmpireOutGesture(actor.rig, u, csStartU, 0.05, 0.09);
      }
    } else {
      const hasTag = Boolean(
        ctx.actorPaths && Object.values(ctx.actorPaths).some((p) => Boolean(p.tagAtRelayEnd))
      );
      const tagOffset = flight.kind === "caught-stealing" || hasTag ? 0.08 : 0;
      const callStartU = flight.relayEndU + tagOffset;
      const callEndU = Math.min(
        0.92,
        flight.relayEndU + (tagOffset || 0.02) + 0.24
      );
      if (u < callStartU || u >= callEndU) {
        applyUmpireIdlePose(actor.rig);
      } else {
        const is2BPlay =
          flight.kind === "caught-stealing" || Boolean(ctx.actorPaths?.["def-2B"]?.catchAtRelayEnd);
        const lookX = is2BPlay ? FIELD_COORDS.second.x : 4.5;
        const lookZ = is2BPlay ? FIELD_COORDS.second.z : -4.5;
        actor.rig.root.rotation.y = Math.atan2(
          lookX - FIELD_COORDS.umpire.x,
          lookZ - FIELD_COORDS.umpire.z
        );
        applyUmpireOutGesture(actor.rig, u, callStartU, 0.06, 0.1);
      }
    }
    return true;
  }

  if (umpireSafeCall) {
    const isHomePlay = Boolean(
      ctx.actorPaths?.["def-C"]?.catchAtRelayEnd || ctx.actorPaths?.["def-C"]?.catchAtRelay2End
    );
    const is1BPlay =
      Boolean(
        ctx.actorPaths?.["def-1B"]?.catchAtRelayEnd ||
          ctx.actorPaths?.["def-1B"]?.catchAtRelay2End
      ) ||
      (flight.kind === "throw-to-1b" && !flight.roundTrip);
    const is3BPlay = Boolean(
      ctx.actorPaths?.["def-3B"]?.catchAtRelayEnd || ctx.actorPaths?.["def-3B"]?.catchAtRelay2End
    );
    const hasTag = Boolean(
      ctx.actorPaths &&
        Object.values(ctx.actorPaths).some((p) => Boolean(p.tagAtRelayEnd || p.tagAtRelay2End))
    );
    const playEndU = flight.relay2EndU ?? flight.relayEndU;
    const callStartU = isHomePlay
      ? playEndU
      : hasTag
        ? playEndU + 0.085
        : playEndU + 0.015;
    const callEndU = Math.min(0.92, callStartU + 0.22);
    if (u < callStartU || u >= callEndU) {
      applyUmpireIdlePose(actor.rig);
    } else {
      const lookTarget = isHomePlay
        ? FIELD_COORDS.home
        : is1BPlay
          ? FIELD_COORDS.first
          : is3BPlay
            ? FIELD_COORDS.third
            : FIELD_COORDS.second;
      actor.rig.root.rotation.y = Math.atan2(
        lookTarget.x - FIELD_COORDS.umpire.x,
        lookTarget.z - FIELD_COORDS.umpire.z
      );
      applyUmpireSafeGesture(actor.rig, u, callStartU);
    }
    return true;
  }

  return false;
}
