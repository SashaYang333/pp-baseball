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
        setPawnPose(actor.rig, "idle");
        actor.rig.root.rotation.y = Math.PI;
        actor.rig.bodyPivot.rotation.x = 0.08;
      } else if (seqPose === "walk") {
        // Point decisively toward 1st base for BALL FOUR!
        actor.rig.root.rotation.y = Math.atan2(
          FIELD_COORDS.first.x - FIELD_COORDS.umpire.x,
          FIELD_COORDS.first.z - FIELD_COORDS.umpire.z
        );
        const pt = Math.min(1, (pitchU - callStart) / 0.06);
        const s = pt * pt * (3 - 2 * pt);
        actor.rig.bodyPivot.rotation.set(-0.04 * s, 0, 0);
        actor.rig.rightHandAnchor.position.set(-0.38 + 0.1 * s, 0.35 + 0.34 * s, 0.1 + 0.34 * s);
      } else {
        // Raise both hands high for DEAD BALL (HBP)!
        actor.rig.root.rotation.y = Math.PI;
        const rt = Math.min(1, (pitchU - callStart) / 0.04);
        const s = rt * rt * (3 - 2 * rt);
        actor.rig.bodyPivot.rotation.set(-0.04 * s, 0, 0);
        actor.rig.headGroup.rotation.set(-0.1 * s, 0, 0);
        actor.rig.leftHandAnchor.position.set(0.38, 0.35 + 0.67 * s, 0.1 + 0.02 * s);
        actor.rig.leftHandAnchor.rotation.set(-0.2 * s, 0.2 * s, -0.25 * s);
        actor.rig.rightHandAnchor.position.set(-0.38, 0.35 + 0.67 * s, 0.1 + 0.02 * s);
        actor.rig.rightHandAnchor.rotation.set(-0.2 * s, -0.2 * s, 0.25 * s);
      }
    } else {
      actor.rig.root.rotation.y = Math.PI;
      const callStartU = flight.pitchSeqPitchEndU !== undefined ? flight.pitchSeqPitchEndU + 0.02 : 0.72;
      const strikeEndU = flight.pitchSeqStrikeoutCall ? callStartU + 0.22 : 0.92;
      const outEndU = 0.96;
      if (pitchU < callStartU || (flight.pitchSeqStrikeoutCall ? pitchU >= outEndU : pitchU >= strikeEndU)) {
        setPawnPose(actor.rig, "idle");
        actor.rig.bodyPivot.rotation.x = 0.08;
        actor.rig.headGroup.rotation.set(0, 0, 0);
      } else if (flight.pitchSeqStrikeoutCall && pitchU >= strikeEndU) {
        // Strike 3 -> Batter out! Chop right arm decisively downward like umpireOutCall
        actor.rig.headGroup.rotation.set(0, 0, 0);
        const raiseEnd = strikeEndU + 0.04;
        const chopEnd = raiseEnd + 0.07;
        if (pitchU < raiseEnd) {
          const rt = (pitchU - strikeEndU) / 0.04;
          const s = rt * rt * (3 - 2 * rt);
          actor.rig.rightHandAnchor.position.set(-0.38 - 0.04 * s, 0.35 + 0.69 * s, 0.1 + 0.04 * s);
          actor.rig.bodyPivot.rotation.x = -0.06 * s;
        } else {
          const ct = Math.min(1, (pitchU - raiseEnd) / (chopEnd - raiseEnd));
          const s = ct * ct * (3 - 2 * ct);
          actor.rig.rightHandAnchor.position.set(-0.42, 1.04 - 0.74 * s, 0.14 + 0.32 * s);
          actor.rig.bodyPivot.rotation.x = -0.06 + 0.2 * Math.sin(ct * Math.PI);
        }
      } else if (flight.pitchSeqIsStrike) {
        // Strike call: extend right arm up and to the right (右手向右上方伸一下)
        actor.rig.headGroup.rotation.set(0, 0, 0);
        const span = strikeEndU - callStartU;
        const ct = Math.min(1, (pitchU - callStartU) / Math.max(0.01, span));
        const extendT = Math.min(1, ct / 0.35);
        const s = extendT * extendT * (3 - 2 * extendT);
        actor.rig.rightHandAnchor.position.set(-0.38 - 0.3 * s, 0.35 + 0.69 * s, 0.1 + 0.12 * s);
        actor.rig.bodyPivot.rotation.x = -0.06 * s;
      } else {
        // Calm BALL call: upright stance with a clear left-right head shake
        setPawnPose(actor.rig, "idle");
        const bt = Math.min(1, (pitchU - callStartU) / 0.18);
        actor.rig.bodyPivot.rotation.x = 0;
        actor.rig.headGroup.rotation.x = 0;
        actor.rig.headGroup.rotation.y = Math.sin(bt * Math.PI * 3) * 0.28;
      }
    }
    return true;
  }

  if (flight.kind === "foul" && flight.foulCallU !== undefined) {
    if (u < flight.foulCallU) {
      setPawnPose(actor.rig, "idle");
      actor.rig.root.rotation.y = Math.PI;
    } else {
      // Turn slightly toward the 3B foul territory & raise both arms high for FOUL BALL!
      const targetX = flight.ballTarget?.[0] ?? -8.6;
      const targetZ = flight.ballTarget?.[2] ?? -5.8;
      actor.rig.root.rotation.y = Math.atan2(
        targetX - FIELD_COORDS.umpire.x,
        targetZ - FIELD_COORDS.umpire.z
      );
      const raiseT = Math.min(1, (u - flight.foulCallU) / 0.03);
      const s = raiseT * raiseT * (3 - 2 * raiseT);
      actor.rig.bodyPivot.rotation.set(-0.04 * s, 0, 0);
      actor.rig.headGroup.rotation.set(-0.1 * s, 0, 0);
      actor.rig.leftHandAnchor.position.set(0.38, 0.35 + 0.67 * s, 0.1 + 0.02 * s);
      actor.rig.leftHandAnchor.rotation.set(-0.2 * s, 0.2 * s, -0.25 * s);
      actor.rig.rightHandAnchor.position.set(-0.38, 0.35 + 0.67 * s, 0.1 + 0.02 * s);
      actor.rig.rightHandAnchor.rotation.set(-0.2 * s, -0.2 * s, 0.25 * s);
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
