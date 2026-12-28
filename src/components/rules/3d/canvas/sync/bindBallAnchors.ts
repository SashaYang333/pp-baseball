import type { BallFlightSample, StadiumEffectsHandle } from "../../StadiumEffects";
import type { ActorPathPreset } from "../../slideChoreography";
import {
  tmpRelay2From,
  tmpRelay2To,
  tmpRelayFrom,
  tmpRelayTo,
  tmpV1,
  tmpV2,
  type ActiveActorHandle,
} from "../types";

export function bindBallAnchors(
  actors: ActiveActorHandle[],
  flight: BallFlightSample,
  effects: StadiumEffectsHandle,
  actorPaths?: Record<string, ActorPathPreset>
): void {
  if (!flight.active || flight.roundTrip) return;

  // Bind non-round-trip release & glove endpoints cleanly
  const u =
    flight.battedBallSubU ??
    flight.highlightSubU ??
    flight.flyOutSubU ??
    flight.pitchSeqSubU ??
    flight.cyclePhase;
  const pitcher = actors.find((a) => a.rig.role === "pitcher");
  const catcher = actors.find((a) => a.rig.role === "catcher");
  const primaryReceiver =
    flight.kind === "throw-to-1b" && !flight.roundTrip
      ? actors.find((a) => a.id === "def-1B")
      : catcher;
  if (pitcher && primaryReceiver) {
    pitcher.rig.root.updateMatrixWorld(true);
    primaryReceiver.rig.root.updateMatrixWorld(true);
    const releaseU =
      flight.battedBallSubU !== undefined
        ? 0.06
        : flight.flyOutSubU !== undefined || flight.highlightSubU !== undefined
          ? 0.04
          : (flight.pitchReleaseU ??
            (flight.kind === "hit" ||
            flight.kind === "homerun" ||
            flight.kind === "fly-out" ||
            flight.kind === "foul"
              ? 0.16
              : 0.24));
    if (u < releaseU) {
      pitcher.handBall.getWorldPosition(tmpV1);
    }
    primaryReceiver.gloveBall.getWorldPosition(tmpV2);
    effects.setDynamicFlightEndpoints(tmpV1, tmpV2);
  }

  // Bind exact world-space thrower hand -> receiver glove pocket for crisp relay throws
  const throwerId =
    flight.battedBallPickupId && flight.battedBallRelayTo
      ? flight.battedBallPickupId
      : Object.entries(actorPaths ?? {}).find(([, p]) => Boolean(p.throwAtPickup))?.[0];
  const catcherId =
    flight.battedBallRelayReceiverId ??
    Object.entries(actorPaths ?? {}).find(([, p]) => Boolean(p.catchAtRelayEnd))?.[0];
  const throwerActor =
    flight.kind === "caught-stealing"
      ? actors.find((a) => a.rig.role === "catcher")
      : flight.kind === "tag-up"
        ? actors.find((a) => a.id === "def-LF")
        : flight.highlightSubU !== undefined && flight.highlightKind === "single"
          ? actors.find((a) => a.id === "def-CF")
          : throwerId
            ? actors.find((a) => a.id === throwerId)
            : undefined;
  const catcherActor =
    flight.kind === "tag-up"
      ? actors.find((a) => a.rig.role === "catcher")
      : flight.highlightSubU !== undefined && flight.highlightKind === "single"
        ? actors.find((a) => a.id === "def-2B")
        : catcherId
          ? actors.find((a) => a.id === catcherId)
          : undefined;
  if (throwerActor && catcherActor) {
    throwerActor.rig.root.updateMatrixWorld(true);
    catcherActor.rig.root.updateMatrixWorld(true);
    const relayReleaseU =
      flight.battedBallSubU !== undefined
        ? (flight.battedBallRelayStartU ?? 0.66)
        : flight.highlightSubU !== undefined && flight.highlightKind === "single"
          ? 0.54
          : flight.pickupEndU;
    if (u < relayReleaseU) {
      throwerActor.handBall.getWorldPosition(tmpRelayFrom);
    }
    catcherActor.gloveBall.getWorldPosition(tmpRelayTo);
    effects.setDynamicRelayEndpoints(tmpRelayFrom, tmpRelayTo);
  }

  const relay2ThrowerId = Object.entries(actorPaths ?? {}).find(([, p]) =>
    Boolean(p.relayPivotTo)
  )?.[0];
  const relay2CatcherId = Object.entries(actorPaths ?? {}).find(([, p]) =>
    Boolean(p.catchAtRelay2End)
  )?.[0];
  const relay2Thrower = relay2ThrowerId
    ? actors.find((a) => a.id === relay2ThrowerId)
    : undefined;
  const relay2Catcher = relay2CatcherId
    ? actors.find((a) => a.id === relay2CatcherId)
    : undefined;
  if (relay2Thrower && relay2Catcher && flight.relay2PickupU !== undefined) {
    relay2Thrower.rig.root.updateMatrixWorld(true);
    relay2Catcher.rig.root.updateMatrixWorld(true);
    if (u < flight.relay2PickupU) {
      relay2Thrower.handBall.getWorldPosition(tmpRelay2From);
    }
    relay2Catcher.gloveBall.getWorldPosition(tmpRelay2To);
    effects.setDynamicRelay2Endpoints(tmpRelay2From, tmpRelay2To);
  }
}
