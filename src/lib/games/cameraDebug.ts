import { useSyncExternalStore } from "react";

export interface CameraDebugSnapshot {
  enabled: boolean;
  dragEnabled: boolean;
  mode: string;
  position: [number, number, number];
  lookAt: [number, number, number];
  fov: number;
}

type CameraUpdater = (
  position: [number, number, number],
  lookAt: [number, number, number],
  fov: number
) => void;

type CameraResetter = () => void;

let snapshot: CameraDebugSnapshot = {
  enabled: false,
  dragEnabled: true,
  mode: "",
  position: [0, 1, 2],
  lookAt: [0, 0.7, -2],
  fov: 45,
};

let updater: CameraUpdater | null = null;
let resetter: CameraResetter | null = null;
let activeOwnerToken: symbol | null = null;
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((fn) => fn());
}

export function isCameraDebugQueryEnabled(): boolean {
  if (process.env.NODE_ENV === "production") return false;
  if (typeof window === "undefined") return false;
  return new URLSearchParams(window.location.search).get("debug") === "1";
}

export function registerCameraDebugController(opts: {
  mode: string;
  position: [number, number, number];
  lookAt: [number, number, number];
  fov: number;
  onUpdate: CameraUpdater;
  onReset: CameraResetter;
}) {
  const ownerToken = Symbol("cameraDebugController");
  activeOwnerToken = ownerToken;
  updater = opts.onUpdate;
  resetter = opts.onReset;
  snapshot = {
    enabled: true,
    dragEnabled: snapshot.dragEnabled,
    mode: opts.mode,
    position: [...opts.position],
    lookAt: [...opts.lookAt],
    fov: opts.fov,
  };
  emit();

  return () => {
    if (activeOwnerToken !== ownerToken) return;
    activeOwnerToken = null;
    updater = null;
    resetter = null;
    snapshot = { ...snapshot, enabled: false };
    emit();
  };
}

export function syncCameraDebugValues(
  position: [number, number, number],
  lookAt: [number, number, number],
  fov: number
) {
  snapshot = {
    ...snapshot,
    position: [
      Number(position[0].toFixed(2)),
      Number(position[1].toFixed(2)),
      Number(position[2].toFixed(2)),
    ],
    lookAt: [
      Number(lookAt[0].toFixed(2)),
      Number(lookAt[1].toFixed(2)),
      Number(lookAt[2].toFixed(2)),
    ],
    fov: Math.round(fov),
  };
  emit();
}

export function applyCameraDebugValues(
  position: [number, number, number],
  lookAt: [number, number, number],
  fov: number
) {
  syncCameraDebugValues(position, lookAt, fov);
  updater?.(position, lookAt, fov);
}

export function resetCameraDebugValues() {
  resetter?.();
}

export function setCameraDebugDragEnabled(dragEnabled: boolean) {
  snapshot = { ...snapshot, dragEnabled };
  emit();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getSnapshot() {
  return snapshot;
}

const SERVER_SNAPSHOT: CameraDebugSnapshot = {
  enabled: false,
  dragEnabled: true,
  mode: "",
  position: [0, 1, 2],
  lookAt: [0, 0.7, -2],
  fov: 45,
};

function getServerSnapshot() {
  return SERVER_SNAPSHOT;
}

export function useCameraDebug(): CameraDebugSnapshot {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
