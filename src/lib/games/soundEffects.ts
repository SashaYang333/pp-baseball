type AudioSessionType =
  | "auto"
  | "playback"
  | "transient"
  | "transient-solo"
  | "ambient"
  | "play-and-record";

interface NavigatorWithAudioSession extends Navigator {
  audioSession?: {
    type: AudioSessionType;
  };
}

function isIosDevice(): boolean {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent || "";
  if (/iPad|iPhone|iPod/.test(ua)) return true;
  // iPadOS 13+ desktop-class Safari reports MacIntel with touch points
  return navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1;
}

/**
 * Generates a tiny valid 0.5s silent WAV (8kHz, 8-bit unsigned PCM, 0x80 silence).
 * Used ONLY as a fallback on older iOS / WKWebView environments that lack navigator.audioSession,
 * keeping AVAudioSession in Playback mode so Web Audio ignores the physical mute switch.
 */
function createSilentWavDataUri(): string {
  const sampleRate = 8000;
  const numSamples = 4000; // 0.5s
  const bytes = new Uint8Array(44 + numSamples);
  const view = new DataView(bytes.buffer);

  const writeAscii = (offset: number, text: string) => {
    for (let i = 0; i < text.length; i++) {
      bytes[offset + i] = text.charCodeAt(i);
    }
  };

  writeAscii(0, "RIFF");
  view.setUint32(4, 36 + numSamples, true);
  writeAscii(8, "WAVE");
  writeAscii(12, "fmt ");
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate, true); // byte rate (sampleRate * channels * bitsPerSample/8)
  view.setUint16(32, 1, true); // block align
  view.setUint16(34, 8, true); // 8-bit unsigned PCM
  writeAscii(36, "data");
  view.setUint32(40, numSamples, true);
  bytes.fill(0x80, 44); // 0x80 is exact silence for 8-bit unsigned PCM

  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return `data:audio/wav;base64,${btoa(binary)}`;
}

const GESTURE_EVENTS = [
  "touchstart",
  "touchend",
  "pointerdown",
  "pointerup",
  "click",
  "keydown",
] as const;

/**
 * Lightweight Web Audio API procedural sound effects for PP Baseball mini-games.
 * Zero external audio assets required; handles iOS Safari physical mute switch
 * (via AudioSession API + legacy HTMLAudio fallback) and mobile autoplay unlock cleanly.
 */
class GameSoundEffects {
  private ctx: AudioContext | null = null;
  private muted = false;
  private unlocked = false;
  private gestureListenersBound = false;
  private visibilityListenerBound = false;
  private iosUnmuteAudio: HTMLAudioElement | null = null;
  private silentWavUri: string | null = null;

  private readonly handleGesture = () => {
    this.unlock();
  };

  private readonly handleVisibilityChange = () => {
    if (typeof document === "undefined") return;
    if (document.hidden) {
      this.pausePlaybackFallback();
      this.unlocked = false;
      return;
    }

    if (!this.muted) {
      this.ensurePlaybackSession(false);
      if (this.ctx) {
        const state = this.ctx.state as string;
        if (state === "suspended" || state === "interrupted") {
          this.bindGestureListeners();
          void this.ctx
            .resume()
            .then(() => {
              if (this.ctx?.state === "running") {
                this.unlocked = true;
                this.unbindGestureListeners();
              }
            })
            .catch(() => {});
        } else if (state === "running") {
          this.unlocked = true;
          this.unbindGestureListeners();
        }
      } else {
        this.bindGestureListeners();
      }
    }
  };

  private readonly handleContextStateChange = () => {
    if (!this.ctx) return;
    if (this.ctx.state === "running") {
      this.unlocked = true;
      this.unbindGestureListeners();
    } else {
      this.unlocked = false;
    }
  };

  constructor() {
    if (typeof window !== "undefined") {
      this.bindAutoUnlock();
    }
  }

  private getAudioContextCtor(): typeof AudioContext | undefined {
    if (typeof window === "undefined") return undefined;
    return (
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    );
  }

  private getAudioSession(): { type: AudioSessionType } | undefined {
    if (typeof navigator === "undefined") return undefined;
    return (navigator as NavigatorWithAudioSession).audioSession;
  }

  /**
   * Switches iOS audio routing from default "ambient" (silenced by hardware mute switch)
   * to "playback" (respects media volume, ignores hardware mute switch).
   */
  private ensurePlaybackSession(fromUserGesture = false) {
    if (this.muted || typeof window === "undefined") return;

    // 1. Modern iOS Safari (16.4+): native AudioSession API
    const audioSession = this.getAudioSession();
    if (audioSession) {
      try {
        if (audioSession.type !== "playback") {
          audioSession.type = "playback";
        }
      } catch {
        // Ignore if environment rejects audioSession assignment
      }
      return;
    }

    // 2. Legacy iOS / WKWebView fallback: play an unmuted silent <audio> track during gesture
    if (!fromUserGesture || !isIosDevice()) return;
    if (typeof document !== "undefined" && document.hidden) return;

    if (!this.iosUnmuteAudio) {
      const audio = document.createElement("audio");
      audio.setAttribute("playsinline", "");
      audio.setAttribute("webkit-playsinline", "");
      audio.setAttribute("x-webkit-airplay", "deny");
      audio.preload = "auto";
      audio.loop = true;
      audio.muted = false; // Must NOT be muted, otherwise iOS stays in ambient session
      audio.volume = 1;
      if (!this.silentWavUri) {
        this.silentWavUri = createSilentWavDataUri();
      }
      audio.src = this.silentWavUri;
      this.iosUnmuteAudio = audio;
    }

    if (this.iosUnmuteAudio.paused) {
      void this.iosUnmuteAudio.play().catch(() => {
        // Will retry on the next user gesture
      });
    }
  }

  private pausePlaybackFallback() {
    if (this.iosUnmuteAudio && !this.iosUnmuteAudio.paused) {
      try {
        this.iosUnmuteAudio.pause();
      } catch {
        // Ignore
      }
    }
  }

  private bindGestureListeners() {
    if (this.gestureListenersBound || typeof window === "undefined") return;
    this.gestureListenersBound = true;
    const opts: AddEventListenerOptions = { capture: true, passive: true };
    for (const evt of GESTURE_EVENTS) {
      window.addEventListener(evt, this.handleGesture, opts);
    }
  }

  private unbindGestureListeners() {
    if (!this.gestureListenersBound || typeof window === "undefined") return;
    this.gestureListenersBound = false;
    for (const evt of GESTURE_EVENTS) {
      window.removeEventListener(evt, this.handleGesture, { capture: true });
    }
  }

  private bindVisibilityListener() {
    if (this.visibilityListenerBound || typeof document === "undefined") return;
    this.visibilityListenerBound = true;
    document.addEventListener("visibilitychange", this.handleVisibilityChange);
  }

  private unbindVisibilityListener() {
    if (!this.visibilityListenerBound || typeof document === "undefined") return;
    this.visibilityListenerBound = false;
    document.removeEventListener("visibilitychange", this.handleVisibilityChange);
  }

  private bindAutoUnlock() {
    if (typeof window === "undefined") return;
    if (!this.unlocked || this.ctx?.state !== "running") {
      this.bindGestureListeners();
    }
    this.bindVisibilityListener();
  }

  private attachContextStateListener(ctx: AudioContext) {
    ctx.addEventListener("statechange", this.handleContextStateChange);
  }

  /**
   * Synchronously unlocks & warms up the Web Audio context inside a user gesture.
   * Essential for iOS Safari / mobile browsers where AudioContext starts suspended
   * and defaults to the ambient audio channel unless configured for playback.
   */
  unlock() {
    if (typeof window === "undefined") return;
    const AudioCtx = this.getAudioContextCtor();
    if (!AudioCtx) return;

    // Configure playback audio session BEFORE initializing/resuming AudioContext
    this.ensurePlaybackSession(true);

    if (!this.ctx) {
      try {
        this.ctx = new AudioCtx();
        this.attachContextStateListener(this.ctx);
      } catch {
        return;
      }
    }

    const ctx = this.ctx;
    const state = ctx.state as string;
    if (state === "suspended" || state === "interrupted") {
      void ctx
        .resume()
        .then(() => {
          if (this.ctx?.state === "running") {
            this.unlocked = true;
            this.unbindGestureListeners();
          }
        })
        .catch(() => {});
    }

    if (!this.unlocked) {
      try {
        const buffer = ctx.createBuffer(1, 1, 22050);
        const source = ctx.createBufferSource();
        source.buffer = buffer;
        source.connect(ctx.destination);
        source.start(0);
        // Only mark unlocked once the context is genuinely running;
        // touchstart may not activate audio on iOS, allowing touchend/click to retry.
        if (ctx.state === "running") {
          this.unlocked = true;
          this.unbindGestureListeners();
        }
      } catch {
        // Ignore if context is not yet ready; next gesture will retry
      }
    } else if (ctx.state === "running") {
      this.unbindGestureListeners();
    }
  }

  private withContext(render: (ctx: AudioContext, now: number) => void) {
    if (this.muted || typeof window === "undefined") return;
    this.bindAutoUnlock();
    this.ensurePlaybackSession(false);

    if (!this.ctx) {
      const AudioCtx = this.getAudioContextCtor();
      if (!AudioCtx) return;
      try {
        this.ctx = new AudioCtx();
        this.attachContextStateListener(this.ctx);
      } catch {
        return;
      }
    }

    const ctx = this.ctx;
    const state = ctx.state as string;
    if (state === "suspended" || state === "interrupted") {
      void ctx
        .resume()
        .then(() => {
          if (!this.muted && ctx.state === "running") {
            this.unlocked = true;
            this.unbindGestureListeners();
            render(ctx, ctx.currentTime);
          }
        })
        .catch(() => {});
      return;
    }

    if (ctx.state === "running") {
      this.unlocked = true;
      this.unbindGestureListeners();
    }
    render(ctx, ctx.currentTime);
  }

  dispose() {
    this.unbindGestureListeners();
    this.unbindVisibilityListener();
    this.pausePlaybackFallback();
    if (this.iosUnmuteAudio) {
      this.iosUnmuteAudio.removeAttribute("src");
      this.iosUnmuteAudio = null;
    }
    if (this.ctx) {
      this.ctx.removeEventListener("statechange", this.handleContextStateChange);
      if (this.ctx.state !== "closed") {
        void this.ctx.close().catch(() => {});
      }
      this.ctx = null;
    }
    this.unlocked = false;
  }

  setMuted(muted: boolean) {
    this.muted = muted;
    if (muted) {
      this.pausePlaybackFallback();
      const audioSession = this.getAudioSession();
      if (audioSession) {
        try {
          audioSession.type = "auto";
        } catch {
          // Ignore
        }
      }
    } else {
      this.unlock();
    }
  }

  isMuted(): boolean {
    return this.muted;
  }

  /** Crisp leather pop when ball hits catcher's mitt */
  playCatchMitt() {
    this.withContext((ctx, now) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(160, now);
      osc.frequency.exponentialRampToValueAtTime(48, now + 0.08);
      gain.gain.setValueAtTime(0.35, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.1);
    });
  }

  /** Whoosh sound on bat swing */
  playSwingWhoosh() {
    this.withContext((ctx, now) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(240, now);
      osc.frequency.exponentialRampToValueAtTime(90, now + 0.12);
      gain.gain.setValueAtTime(0.16, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.14);
    });
  }

  /** Wooden bat crack on solid contact */
  playBatCrack(isHomeRun = false) {
    this.withContext((ctx, now) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "square";
      osc.frequency.setValueAtTime(isHomeRun ? 620 : 420, now);
      osc.frequency.exponentialRampToValueAtTime(95, now + 0.11);
      gain.gain.setValueAtTime(isHomeRun ? 0.35 : 0.24, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.13);
    });

    if (isHomeRun) {
      this.playVictoryFanfare();
    }
  }

  /** Crisp alert ping when hard-mode strike zone is about to fade */
  playAlertPing() {
    this.withContext((ctx, now) => {
      [660, 880].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const t0 = now + idx * 0.08;
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, t0);
        gain.gain.setValueAtTime(0.16, t0);
        gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.14);
        osc.connect(gain).connect(ctx.destination);
        osc.start(t0);
        osc.stop(t0 + 0.15);
      });
    });
  }

  /** Correct / Strike call chime */
  playSuccessChime() {
    this.withContext((ctx, now) => {
      [523.25, 659.25].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, now + idx * 0.07);
        gain.gain.setValueAtTime(0.18, now + idx * 0.07);
        gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.07 + 0.16);
        osc.connect(gain).connect(ctx.destination);
        osc.start(now + idx * 0.07);
        osc.stop(now + idx * 0.07 + 0.17);
      });
    });
  }

  /** Wrong call / error buzzer */
  playErrorBuzz() {
    this.withContext((ctx, now) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(175, now);
      osc.frequency.linearRampToValueAtTime(125, now + 0.18);
      gain.gain.setValueAtTime(0.16, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.21);
    });
  }

  /** Triumphant chord for clearing a game or hitting a HR */
  playVictoryFanfare() {
    this.withContext((ctx, now) => {
      [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "triangle";
        const start = now + idx * 0.08;
        osc.frequency.setValueAtTime(freq, start);
        gain.gain.setValueAtTime(0.18, start);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.35);
        osc.connect(gain).connect(ctx.destination);
        osc.start(start);
        osc.stop(start + 0.36);
      });
    });
  }

  /** Subtle UI tick for PS5 lobby card navigation */
  playUiTick() {
    this.withContext((ctx, now) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(740, now);
      osc.frequency.exponentialRampToValueAtTime(480, now + 0.04);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.05);
    });
  }
}

export const gameSfx = new GameSoundEffects();
