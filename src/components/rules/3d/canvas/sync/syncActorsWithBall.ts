import * as THREE from "three";
import { updatePawnAnimation } from "@/components/characters/3d";
import type { BallFlightSample, StadiumEffectsHandle } from "../../StadiumEffects";
import type { ActorPathPreset } from "../../slideChoreography";
import { applyRoundTripActorPose, applySignPose } from "../poses";
import type { ActiveActorHandle, SyncActorsContext } from "../types";
import { bindBallAnchors } from "./bindBallAnchors";
import { syncBattedBallPlay } from "./syncBattedBallPlay";
import { syncDugoutAndScriptedPath } from "./syncFielderPaths";
import { syncFlyOutPlay } from "./syncFlyOutPlay";
import { syncHighlightPlay } from "./syncHighlightPlay";
import { syncPitchDuelAndFielders } from "./syncPitchDuel";
import { syncTagUpPlay } from "./syncTagUpPlay";
import { syncUmpireCalls } from "./syncUmpireCalls";

export function syncActorsWithBall(
  actors: ActiveActorHandle[],
  flight: BallFlightSample,
  elapsed: number,
  effects: StadiumEffectsHandle,
  runnerStartU?: number,
  actorPaths?: Record<string, ActorPathPreset>,
  actorDroppedBat?: THREE.Group | null,
  umpireOutCall?: boolean,
  umpireSafeCall?: boolean,
  dugoutExit?: { startU: number; endU: number },
  signAnimation?: "catcher" | "coach"
): void {
  const u = flight.cyclePhase;
  const isBatSlide =
    flight.kind === "hit" ||
    flight.kind === "homerun" ||
    flight.kind === "fly-out" ||
    flight.kind === "foul";

  const ctx: SyncActorsContext = {
    actors,
    flight,
    elapsed,
    effects,
    runnerStartU,
    actorPaths,
    actorDroppedBat,
    umpireOutCall,
    umpireSafeCall,
    dugoutExit,
    signAnimation,
    u,
    isBatSlide,
  };

  actors.forEach((actor, idx) => {
    if (applySignPose(actor, signAnimation, elapsed)) return;

    if (flight.active && flight.roundTrip) {
      // Actor 0 throws at u = 0.14 & catches at u = 0.82;
      // Actor 1 (offset +0.50) catches at u = 0.32, transfers & throws at u = 0.64.
      const localPhase = idx === 0 ? flight.cyclePhase : (flight.cyclePhase + 0.5) % 1;
      applyRoundTripActorPose(actor, localPhase);
      return;
    }

    updatePawnAnimation(actor.rig, elapsed + idx * 0.35);
    if (!flight.active) return;

    if (syncDugoutAndScriptedPath(actor, idx, ctx)) return;
    if (syncBattedBallPlay(actor, ctx)) return;
    if (syncTagUpPlay(actor, idx, ctx)) return;
    if (syncHighlightPlay(actor, idx, ctx)) return;
    if (syncFlyOutPlay(actor, idx, ctx)) return;
    if (syncUmpireCalls(actor, ctx)) return;
    syncPitchDuelAndFielders(actor, idx, ctx);
  });

  bindBallAnchors(actors, flight, effects, actorPaths);
}
