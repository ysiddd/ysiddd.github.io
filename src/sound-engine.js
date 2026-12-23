const STORAGE_KEY = "ysidd-sound-enabled";

const PENTATONIC_HZ = [293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99];

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.enabled = false;
    try {
      this.enabled = localStorage.getItem(STORAGE_KEY) === "on";
    } catch {
      this.enabled = false;
    }
    this.lastHoverAt = 0;
  }

  isEnabled() {
    return this.enabled;
  }

  ensureContext() {
    if (!this.ctx && typeof window !== "undefined") {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (Ctx) {
        this.ctx = new Ctx();
      }
    }
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  toggle() {
    this.enabled = !this.enabled;
    try {
      localStorage.setItem(STORAGE_KEY, this.enabled ? "on" : "off");
    } catch {
      // Ignore storage failures
    }
    if (this.enabled) {
      this.ensureContext();
      this.playChord([392.0, 587.33], 0.16);
    }
    return this.enabled;
  }

  playTone(freq, duration = 0.08, gainPeak = 0.045, type = "sine", delay = 0) {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playChord(freqs, duration = 0.24, gainPeak = 0.03) {
    if (!this.enabled) return;
    freqs.forEach((f, idx) => {
      this.playTone(f, duration, gainPeak / (1 + idx * 0.25), "triangle", idx * 0.028);
    });
  }

  playHover(index = 0) {
    if (!this.enabled) return;
    const now = performance.now();
    if (now - this.lastHoverAt < 75) return;
    this.lastHoverAt = now;
    const freq = PENTATONIC_HZ[Math.abs(index) % PENTATONIC_HZ.length];
    this.playTone(freq, 0.09, 0.024, "sine");
  }

  playSelect(index = 0) {
    if (!this.enabled) return;
    const base = PENTATONIC_HZ[Math.abs(index) % PENTATONIC_HZ.length];
    this.playChord([base, base * 1.5], 0.28, 0.036);
  }

  playReturn() {
    if (!this.enabled) return;
    this.playChord([523.25, 392.0, 293.66], 0.22, 0.026);
  }

  playTick() {
    if (!this.enabled) return;
    this.playTone(660, 0.045, 0.02, "triangle");
  }

  playSpark() {
    if (!this.enabled) return;
    this.playChord([440, 587.33, 783.99, 987.77], 0.36, 0.03);
  }
}
