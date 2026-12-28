import * as THREE from "three";
import type { BallArcPreset } from "./slideChoreography";
import { createBallFlightEngine, type BallFlightSample } from "./effects/ballFlightEngine";
import {
  createFieldHighlights,
  type HighlightedSpot,
  type StrikeZoneMode,
} from "./effects/fieldHighlights";
import { createFireworksEffect } from "./effects/fireworks";

export type { BallFlightSample, HighlightedSpot };

export interface StadiumEffectsHandle {
  group: THREE.Group;
  setStrikeZoneVisible: (mode: StrikeZoneMode) => void;
  setFanFieldHighlight: (visible: boolean) => void;
  setHighlightedBases: (bases: ("home" | "first" | "second" | "third" | "mound")[]) => void;
  setHighlightedSpot: (pos: [number, number, number] | null) => void;
  setHighlightedSpots: (spots: HighlightedSpot[]) => void;
  setBallArc: (preset: BallArcPreset | null) => void;
  setDynamicFlightEndpoints: (
    forwardFrom: THREE.Vector3,
    forwardTo: THREE.Vector3,
    returnFrom?: THREE.Vector3,
    returnTo?: THREE.Vector3
  ) => void;
  setDynamicRelayEndpoints: (from: THREE.Vector3, to: THREE.Vector3) => void;
  setDynamicRelay2Endpoints: (from: THREE.Vector3, to: THREE.Vector3) => void;
  setDynamicPitchStart: (from: THREE.Vector3) => void;
  triggerFireworks: (intensity?: "normal" | "light") => void;
  clearFireworks: () => void;
  update: (dt: number, elapsed: number) => BallFlightSample;
  dispose: () => void;
}

// Unique object identity per module evaluation so Rules3DCanvas rebuilds effects on HMR
export const EFFECTS_HMR_KEY = {};

export function createStadiumEffects3D(): StadiumEffectsHandle {
  const group = new THREE.Group();

  const highlights = createFieldHighlights(group);
  const ballFlight = createBallFlightEngine(group);
  const fireworks = createFireworksEffect(group);

  const update = (dt: number, elapsed: number): BallFlightSample => {
    highlights.update(elapsed);
    const sample = ballFlight.update(dt);
    fireworks.update(dt);
    return sample;
  };

  const dispose = () => {
    highlights.dispose();
    ballFlight.dispose();
    fireworks.dispose();
  };

  return {
    group,
    setStrikeZoneVisible: highlights.setStrikeZoneVisible,
    setFanFieldHighlight: highlights.setFanFieldHighlight,
    setHighlightedBases: highlights.setHighlightedBases,
    setHighlightedSpot: highlights.setHighlightedSpot,
    setHighlightedSpots: highlights.setHighlightedSpots,
    setBallArc: ballFlight.setBallArc,
    setDynamicFlightEndpoints: ballFlight.setDynamicFlightEndpoints,
    setDynamicRelayEndpoints: ballFlight.setDynamicRelayEndpoints,
    setDynamicRelay2Endpoints: ballFlight.setDynamicRelay2Endpoints,
    setDynamicPitchStart: ballFlight.setDynamicPitchStart,
    triggerFireworks: fireworks.triggerFireworks,
    clearFireworks: fireworks.clear,
    update,
    dispose,
  };
}
