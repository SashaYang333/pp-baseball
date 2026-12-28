"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export interface StartCountdownOptions {
  stepMs?: number;
  onComplete: () => void;
}

/**
 * Shared 3-2-1 start countdown and tracked timeout queue for mini-games.
 * Clears all scheduled timeouts cleanly on reset and unmount.
 */
export function useGameCountdown() {
  const [countdown, setCountdown] = useState<number | null>(null);
  const timersRef = useRef<Set<number>>(new Set());

  const clearRawTimers = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current.clear();
  }, []);

  const scheduleTimeout = useCallback((callback: () => void, delayMs: number) => {
    const id = window.setTimeout(() => {
      timersRef.current.delete(id);
      callback();
    }, delayMs);
    timersRef.current.add(id);
    return id;
  }, []);

  const clearTimers = useCallback(() => {
    clearRawTimers();
    setCountdown(null);
  }, [clearRawTimers]);

  const startCountdown = useCallback(
    ({ stepMs = 850, onComplete }: StartCountdownOptions) => {
      clearRawTimers();
      setCountdown(3);
      scheduleTimeout(() => setCountdown(2), stepMs);
      scheduleTimeout(() => setCountdown(1), stepMs * 2);
      scheduleTimeout(() => {
        setCountdown(null);
        onComplete();
      }, stepMs * 3);
    },
    [clearRawTimers, scheduleTimeout]
  );

  useEffect(() => {
    return () => {
      clearRawTimers();
    };
  }, [clearRawTimers]);

  return {
    countdown,
    startCountdown,
    scheduleTimeout,
    clearTimers,
  };
}
