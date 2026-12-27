// Procedural Web Audio synth engine for Timberline Plow.
// Zero external audio assets; unlocked cleanly on first user interaction.

const PENTATONIC_HZ = [
  523.25, // C5
  587.33, // D5
  659.25, // E5
  783.99, // G5
  880.0,  // A5
  1046.5, // C6
  1174.66,// D6
  1318.51,// E6
];

export class SynthAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private engineOsc: OscillatorNode | null = null;
  private engineSubOsc: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private scrapeSource: AudioBufferSourceNode | null = null;
  private scrapeFilter: BiquadFilterNode | null = null;
  private scrapeGain: GainNode | null = null;
  private muted = false;
  private initialized = false;
  private lastBumpAt = 0;

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.45, this.ctx.currentTime, 0.04);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public unlock(): void {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }

    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    try {
      const ctx = new AudioCtx();
      this.ctx = ctx;

      const master = ctx.createGain();
      master.gain.value = this.muted ? 0 : 0.45;
      master.connect(ctx.destination);
      this.masterGain = master;

      // Cozy soft truck engine hum (filtered triangle + gentle sawtooth)
      const engineFilter = ctx.createBiquadFilter();
      engineFilter.type = 'lowpass';
      engineFilter.frequency.value = 180;
      engineFilter.Q.value = 1.2;

      const engineGain = ctx.createGain();
      engineGain.gain.value = 0;

      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.value = 54;

      const sub = ctx.createOscillator();
      sub.type = 'sawtooth';
      sub.frequency.value = 27;

      const subGain = ctx.createGain();
      subGain.gain.value = 0.25;

      osc.connect(engineFilter);
      sub.connect(subGain);
      subGain.connect(engineFilter);
      engineFilter.connect(engineGain);
      engineGain.connect(master);

      osc.start();
      sub.start();

      this.engineOsc = osc;
      this.engineSubOsc = sub;
      this.engineFilter = engineFilter;
      this.engineGain = engineGain;

      // Snow crunch / scrape noise loop
      const bufferLen = ctx.sampleRate * 2;
      const noiseBuf = ctx.createBuffer(1, bufferLen, ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      let b0 = 0;
      let b1 = 0;
      let b2 = 0;
      for (let i = 0; i < bufferLen; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.950 * b2 + white * 0.048;
        data[i] = (b0 + b1 + b2 + white * 0.18) * 1.4;
      }

      const scrape = ctx.createBufferSource();
      scrape.buffer = noiseBuf;
      scrape.loop = true;

      const scrapeFilter = ctx.createBiquadFilter();
      scrapeFilter.type = 'bandpass';
      scrapeFilter.frequency.value = 1100;
      scrapeFilter.Q.value = 0.85;

      const scrapeGain = ctx.createGain();
      scrapeGain.gain.value = 0;

      scrape.connect(scrapeFilter);
      scrapeFilter.connect(scrapeGain);
      scrapeGain.connect(master);
      scrape.start();

      this.scrapeSource = scrape;
      this.scrapeFilter = scrapeFilter;
      this.scrapeGain = scrapeGain;

      this.initialized = true;
    } catch {
      // Ignore if AudioContext is blocked.
    }
  }

  public updateLoop(active: boolean, speed01: number, snowIntensity01: number, boosting: boolean): void {
    if (!this.ctx || !this.engineGain || !this.engineOsc || !this.engineSubOsc || !this.engineFilter || !this.scrapeGain || !this.scrapeFilter) {
      return;
    }
    const now = this.ctx.currentTime;
    if (!active) {
      this.engineGain.gain.setTargetAtTime(0, now, 0.08);
      this.scrapeGain.gain.setTargetAtTime(0, now, 0.06);
      return;
    }

    const clampedSpeed = Math.max(0, Math.min(1.5, speed01));
    const baseFreq = 50 + clampedSpeed * 48 + (boosting ? 26 : 0);
    this.engineOsc.frequency.setTargetAtTime(baseFreq, now, 0.05);
    this.engineSubOsc.frequency.setTargetAtTime(baseFreq * 0.5, now, 0.05);
    this.engineFilter.frequency.setTargetAtTime(160 + clampedSpeed * 220 + (boosting ? 280 : 0), now, 0.06);
    this.engineGain.gain.setTargetAtTime(0.05 + clampedSpeed * 0.055 + (boosting ? 0.035 : 0), now, 0.06);

    const scrapeLevel = Math.max(0, Math.min(1, snowIntensity01));
    this.scrapeFilter.frequency.setTargetAtTime(850 + clampedSpeed * 520 + (boosting ? 600 : 0), now, 0.05);
    this.scrapeGain.gain.setTargetAtTime(scrapeLevel * (boosting ? 0.24 : 0.16), now, 0.04);
  }

  public playComboChime(tierIndex: number): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const freq = PENTATONIC_HZ[Math.max(0, Math.min(PENTATONIC_HZ.length - 1, tierIndex))];

    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);

    const overtone = this.ctx.createOscillator();
    overtone.type = 'triangle';
    overtone.frequency.setValueAtTime(freq * 2, now);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.24, now + 0.014);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);

    const overGain = this.ctx.createGain();
    overGain.gain.setValueAtTime(0.06, now);
    overGain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);

    osc.connect(gain);
    overtone.connect(overGain);
    overGain.connect(gain);
    gain.connect(this.masterGain);

    osc.start(now);
    overtone.start(now);
    osc.stop(now + 0.48);
    overtone.stop(now + 0.22);
  }

  public playTreatPickup(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((hz, i) => {
      if (!this.ctx || !this.masterGain) return;
      const t = now + i * 0.055;
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(hz, t);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.22, t + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.36);

      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.38);
    });
  }

  public playBoostBurst(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(52, now + 0.2);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.28, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.24);
  }

  public playBump(strength = 0.6): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    if (now - this.lastBumpAt < 0.14) return;
    this.lastBumpAt = now;

    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(125, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.11);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(Math.min(0.22, strength * 0.2), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.14);
  }

  public playUpgrade(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    // Cozy warm major-7th glockenspiel chord
    const notes = [440, 554.37, 659.25, 830.61];
    notes.forEach((hz, i) => {
      if (!this.ctx || !this.masterGain) return;
      const t = now + i * 0.04;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(hz, t);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.18, t + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.42);

      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.45);
    });
  }

  public playStageClear(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const melody = [
      { hz: 523.25, t: 0.0, d: 0.45 },
      { hz: 659.25, t: 0.11, d: 0.45 },
      { hz: 783.99, t: 0.22, d: 0.5 },
      { hz: 1046.5, t: 0.34, d: 0.85 },
      { hz: 783.99, t: 0.34, d: 0.75 },
    ];
    melody.forEach((n) => {
      if (!this.ctx || !this.masterGain) return;
      const t = now + n.t;
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(n.hz, t);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.2, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t + n.d);

      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + n.d + 0.04);
    });
  }

  public playClick(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(660, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.045);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  public dispose(): void {
    try {
      this.engineOsc?.stop();
      this.engineSubOsc?.stop();
      this.scrapeSource?.stop();
      void this.ctx?.close();
    } catch {
      // Ignore cleanup errors.
    }
    this.ctx = null;
    this.initialized = false;
  }
}
