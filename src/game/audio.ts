export class SoundEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private engOsc1: OscillatorNode | null = null;
  private engOsc2: OscillatorNode | null = null;
  private engFilter: BiquadFilterNode | null = null;
  private engGain: GainNode | null = null;
  private turboOsc: OscillatorNode | null = null;
  private turboGain: GainNode | null = null;
  private skidFilter: BiquadFilterNode | null = null;
  private skidGain: GainNode | null = null;
  public muted = false;

  public init(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }
    const Ctor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    try {
      const ctx = new Ctor();
      this.ctx = ctx;

      const master = ctx.createGain();
      master.gain.value = this.muted ? 0 : 0.75;
      master.connect(ctx.destination);
      this.master = master;

      // Multi-harmonic motorsport engine synth
      const engFilter = ctx.createBiquadFilter();
      engFilter.type = 'lowpass';
      engFilter.frequency.value = 420;
      engFilter.Q.value = 2.4;

      const engGain = ctx.createGain();
      engGain.gain.value = 0;

      const osc1 = ctx.createOscillator();
      osc1.type = 'sawtooth';
      osc1.frequency.value = 64;

      const osc2 = ctx.createOscillator();
      osc2.type = 'triangle';
      osc2.frequency.value = 128;

      osc1.connect(engFilter);
      osc2.connect(engFilter);
      engFilter.connect(engGain);
      engGain.connect(master);
      osc1.start();
      osc2.start();

      this.engOsc1 = osc1;
      this.engOsc2 = osc2;
      this.engFilter = engFilter;
      this.engGain = engGain;

      // Nitro turbine whine
      const turboOsc = ctx.createOscillator();
      turboOsc.type = 'sine';
      turboOsc.frequency.value = 420;
      const turboGain = ctx.createGain();
      turboGain.gain.value = 0;
      turboOsc.connect(turboGain);
      turboGain.connect(master);
      turboOsc.start();
      this.turboOsc = turboOsc;
      this.turboGain = turboGain;

      // Filtered white noise for tyre squeal / gravel skid
      const bufSize = ctx.sampleRate * 2;
      const noiseBuf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < bufSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      const noiseSrc = ctx.createBufferSource();
      noiseSrc.buffer = noiseBuf;
      noiseSrc.loop = true;

      const skidFilter = ctx.createBiquadFilter();
      skidFilter.type = 'bandpass';
      skidFilter.frequency.value = 1250;
      skidFilter.Q.value = 3.5;

      const skidGain = ctx.createGain();
      skidGain.gain.value = 0;

      noiseSrc.connect(skidFilter);
      skidFilter.connect(skidGain);
      skidGain.connect(master);
      noiseSrc.start();

      this.skidFilter = skidFilter;
      this.skidGain = skidGain;
    } catch {
      this.ctx = null;
    }
  }

  public setMuted(m: boolean): void {
    this.muted = m;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(m ? 0 : 0.75, this.ctx.currentTime, 0.04);
    }
  }

  public updateEngine(opts: {
    active: boolean;
    idleOnly: boolean;
    speedRatio: number;
    drifting: boolean;
    offTrack: boolean;
    nitroOn: boolean;
  }): void {
    if (!this.ctx || !this.engOsc1 || !this.engOsc2 || !this.engGain || !this.engFilter) return;
    const t = this.ctx.currentTime;
    const play = (opts.active || opts.idleOnly) && !this.muted;
    const r = Math.max(0, Math.min(1.4, opts.speedRatio));
    // 6-gear sawtooth cadence
    const gearPhase = (r * 5.2) % 1;
    const baseHz = opts.idleOnly
      ? 54
      : 56 + r * 145 + gearPhase * 36 + (opts.nitroOn ? 38 : 0);

    this.engOsc1.frequency.setTargetAtTime(baseHz, t, 0.04);
    this.engOsc2.frequency.setTargetAtTime(baseHz * 1.995, t, 0.04);
    this.engFilter.frequency.setTargetAtTime(
      340 + r * 1450 + (opts.nitroOn ? 650 : 0),
      t,
      0.05
    );
    this.engGain.gain.setTargetAtTime(
      play ? (opts.idleOnly ? 0.032 : 0.068) : 0,
      t,
      0.06
    );

    if (this.turboOsc && this.turboGain) {
      this.turboOsc.frequency.setTargetAtTime(480 + r * 420, t, 0.05);
      this.turboGain.gain.setTargetAtTime(play && opts.nitroOn ? 0.028 : 0, t, 0.05);
    }

    if (this.skidGain && this.skidFilter) {
      const skid = play && (opts.drifting || (opts.offTrack && r > 0.2));
      this.skidFilter.frequency.setTargetAtTime(opts.offTrack ? 520 : 1280, t, 0.05);
      this.skidGain.gain.setTargetAtTime(
        skid ? (opts.drifting ? 0.042 : 0.025) : 0,
        t,
        0.04
      );
    }
  }

  public tone(freq: number, duration = 0.12, type: OscillatorType = 'triangle', volume = 0.11): void {
    if (!this.ctx || !this.master || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(volume, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + duration);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t);
    osc.stop(t + duration);
  }

  public pickup(isCredit: boolean): void {
    if (isCredit) {
      this.tone(880, 0.07, 'sine', 0.1);
      setTimeout(() => this.tone(1174, 0.11, 'sine', 0.1), 55);
    } else {
      this.tone(580, 0.08, 'triangle', 0.1);
      setTimeout(() => this.tone(860, 0.12, 'triangle', 0.1), 45);
    }
  }

  public impact(intensity: number): void {
    if (!this.ctx || !this.master || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(140, t);
    osc.frequency.exponentialRampToValueAtTime(38, t + 0.16);
    g.gain.setValueAtTime(Math.min(0.24, 0.08 + intensity * 0.15), t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t);
    osc.stop(t + 0.19);
  }

  public dispose(): void {
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
