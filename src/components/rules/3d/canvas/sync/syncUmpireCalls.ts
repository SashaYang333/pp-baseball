import {
  applyUmpireBallPose,
  applyUmpireFoulPose,
  applyUmpireIdlePose,
  applyUmpireStrikeoutPose,
  applyUmpireStrikePose,
  applyUmpireWalkPose,
} from "@/components/shared/3d/umpirePose";
import { setPawnPose } from "@/components/characters/3d";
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
      if (pitchU < callStart || pitchU >= 0.92) {
        applyUmpireIdlePose(actor.rig);
      } else if (seqPose === "walk") {
        // Point decisively toward 1st base for BALL FOUR!
        applyUmpireWalkPose(actor.rig, (pitchU - callStart) / 0.06);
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
      if (u < flight.relayEndU) {
        setPawnPose(actor.rig, "idle");
        actor.rig.root.rotation.y = Math.PI;
      } else if (u < flight.relay2EndU) {
        // Out #1 at 2nd base: face 2B and chop right arm for OUT!
        actor.rig.root.rotation.y = Math.atan2(
          FIELD_COORDS.second.x - FIELD_COORDS.umpire.x,
          FIELD_COORDS.second.z - FIELD_COORDS.umpire.z
        );
        applyUmpireOutGesture(actor.rig, u, flight.relayEndU, 0.04, 0.07);
      } else {
        // Out #2 at 1st base: turn to face 1B and chop right arm for DOUBLE PLAY!
        actor.rig.root.rotation.y = Math.atan2(
          4.15 - FIELD_COORDS.umpire.x,
          -4.55 - FIELD_COORDS.umpire.z
        );
        applyUmpireOutGesture(actor.rig, u, flight.relay2EndU, 0.04, 0.08);
      }
    } else if (u < flight.relayEndU + (flight.kind === "caught-stealing" ? 0.08 : 0)) {
      setPawnPose(actor.rig, "idle");
      actor.rig.root.rotation.y = Math.PI;
    } else {
      const callStartU = flight.relayEndU + (flight.kind === "caught-stealing" ? 0.08 : 0);
      const lookX = flight.kind === "caught-stealing" ? FIELD_COORDS.second.x : 4.5;
      const lookZ = flight.kind === "caught-stealing" ? FIELD_COORDS.second.z : -4.5;
      actor.rig.root.rotation.y = Math.atan2(
        lookX - FIELD_COORDS.umpire.x,
        lookZ - FIELD_COORDS.umpire.z
      );
      applyUmpireOutGesture(actor.rig, u, callStartU, 0.06, 0.1);
    }
    return true;
  }

  if (umpireSafeCall) {
    const callStartU = flight.relayEndU + 0.08;
    if (u < callStartU) {
      setPawnPose(actor.rig, "idle");
      actor.rig.root.rotation.y = Math.PI;
    } else {
      // Turn toward 2nd base and spread both arms wide horizontally for SAFE!
      actor.rig.root.rotation.y = Math.atan2(
        FIELD_COORDS.second.x - FIELD_COORDS.umpire.x,
        FIELD_COORDS.second.z - FIELD_COORDS.umpire.z
      );
      applyUmpireSafeGesture(actor.rig, u, callStartU);
    }
    return true;
  }

  return false;
}
