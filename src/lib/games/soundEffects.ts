/**
 * Lightweight Web Audio API procedural sound effects for PP Baseball mini-games.
 * Zero external audio assets required; handles iOS Safari & mobile browser autoplay unlock cleanly.
 */
class GameSoundEffects {
  private ctx: AudioContext | null = null;
  private muted = false;
  private unlocked = false;
  private listenersBound = false;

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

  private bindAutoUnlock() {
    if (this.listenersBound || typeof window === "undefined") return;
    this.listenersBound = true;
    const handleGesture = () => {
      this.unlock();
    };
    const opts: AddEventListenerOptions = { capture: true, passive: true };
    window.addEventListener("touchstart", handleGesture, opts);
    window.addEventListener("pointerdown", handleGesture, opts);
    window.addEventListener("click", handleGesture, opts);
    window.addEventListener("keydown", handleGesture, opts);
  }

  /**
   * Synchronously unlocks & warms up the Web Audio context inside a user gesture.
   * Essential for iOS Safari / mobile browsers where AudioContext starts suspended
   * and requires a silent buffer play inside a direct touch/click event.
   */
  unlock() {
    if (typeof window === "undefined") return;
    const AudioCtx = this.getAudioContextCtor();
    if (!AudioCtx) return;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }

    const state = this.ctx.state as string;
    if (state === "suspended" || state === "interrupted") {
      void this.ctx.resume().catch(() => {});
    }

    if (!this.unlocked && this.ctx) {
      try {
        const buffer = this.ctx.createBuffer(1, 1, 22050);
        const source = this.ctx.createBufferSource();
        source.buffer = buffer;
        source.connect(this.ctx.destination);
        source.start(0);
        this.unlocked = true;
      } catch {
        // Ignore if context is not yet ready; next gesture will retry
      }
    }
  }

  private withContext(render: (ctx: AudioContext, now: number) => void) {
    if (this.muted || typeof window === "undefined") return;
    this.bindAutoUnlock();

    if (!this.ctx) {
      const AudioCtx = this.getAudioContextCtor();
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
    }

    const ctx = this.ctx;
    const state = ctx.state as string;
    if (state === "suspended" || state === "interrupted") {
      void ctx
        .resume()
        .then(() => {
          if (!this.muted && ctx.state === "running") {
            render(ctx, ctx.currentTime);
          }
        })
        .catch(() => {});
      return;
    }

    render(ctx, ctx.currentTime);
  }

  setMuted(muted: boolean) {
    this.muted = muted;
    if (!muted) {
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
