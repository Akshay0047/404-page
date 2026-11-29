function clamp(value: number): number {
  return Math.max(0, Math.min(1, value));
}

export function tickMs(proximity: number): number {
  return 1200 - clamp(proximity) * 1040;
}

export function carrierHz(proximity: number): number {
  return 130 + clamp(proximity) * 470;
}

export function bandCenter(proximity: number): number {
  return 320 + clamp(proximity) * 1600;
}

export function bandQ(proximity: number): number {
  return 10 - clamp(proximity) * 8;
}

export function panFromX(x: number): number {
  return clamp(x) * 2 - 1;
}

const MASTER = 0.07;

export class ReceiverAudio {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private panner: StereoPannerNode | null = null;
  private band: BiquadFilterNode | null = null;
  private noiseGain: GainNode | null = null;
  private carrier: OscillatorNode | null = null;
  private carrierGain: GainNode | null = null;
  private muted = false;
  private running = false;
  private proximity = 0;
  private x = 0.5;
  private tickTimer = 0;

  private readonly onVis = () => {
    if (!this.ctx || !this.running) return;
    if (document.hidden) {
      window.clearTimeout(this.tickTimer);
      void this.ctx.suspend();
      return;
    }
    void this.ctx.resume();
    this.armTick();
  };

  constructor() {
    if (typeof document !== "undefined") {
      document.addEventListener("visibilitychange", this.onVis);
    }
  }

  start(): void {
    if (typeof window === "undefined") return;
    if (!this.ctx) this.build();
    if (!this.ctx) return;
    this.running = true;
    this.apply();
    if (document.hidden) {
      void this.ctx.suspend();
      return;
    }
    void this.ctx.resume();
    this.armTick();
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    this.applyGain();
  }

  setHunt(proximity: number, x: number): void {
    this.proximity = clamp(proximity);
    this.x = clamp(x);
    if (!this.running) return;
    this.apply();
  }

  dispose(): void {
    window.clearTimeout(this.tickTimer);
    if (typeof document !== "undefined") {
      document.removeEventListener("visibilitychange", this.onVis);
    }
    void this.ctx?.close();
    this.ctx = null;
    this.running = false;
  }

  private build(): void {
    const Ctx = window.AudioContext;
    const ctx = new Ctx();
    const master = ctx.createGain();
    master.gain.value = this.muted ? 0 : MASTER;
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -18;
    limiter.knee.value = 0;
    limiter.ratio.value = 20;
    limiter.attack.value = 0.003;
    limiter.release.value = 0.12;
    const panner = ctx.createStereoPanner();
    panner.pan.value = panFromX(this.x);

    const band = ctx.createBiquadFilter();
    band.type = "bandpass";
    band.frequency.value = bandCenter(0);
    band.Q.value = bandQ(0);
    const noiseGain = ctx.createGain();
    noiseGain.gain.value = 0.02;
    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuffer(ctx);
    noise.loop = true;
    noise.connect(band);
    band.connect(noiseGain);
    noiseGain.connect(panner);
    noise.start();

    const carrier = ctx.createOscillator();
    carrier.type = "sine";
    carrier.frequency.value = carrierHz(0);
    const carrierGain = ctx.createGain();
    carrierGain.gain.value = 0.015;
    carrier.connect(carrierGain);
    carrierGain.connect(panner);
    carrier.start();

    panner.connect(master);
    master.connect(limiter);
    limiter.connect(ctx.destination);

    this.ctx = ctx;
    this.master = master;
    this.panner = panner;
    this.band = band;
    this.noiseGain = noiseGain;
    this.carrier = carrier;
    this.carrierGain = carrierGain;
  }

  private apply(): void {
    if (!this.ctx || !this.band || !this.noiseGain || !this.carrier || !this.carrierGain || !this.panner) {
      return;
    }
    const now = this.ctx.currentTime;
    this.band.frequency.setTargetAtTime(bandCenter(this.proximity), now, 0.08);
    this.band.Q.setTargetAtTime(bandQ(this.proximity), now, 0.08);
    this.noiseGain.gain.setTargetAtTime(0.015 + this.proximity * 0.07, now, 0.08);
    this.carrier.frequency.setTargetAtTime(carrierHz(this.proximity), now, 0.08);
    this.carrierGain.gain.setTargetAtTime(0.012 + this.proximity * 0.04, now, 0.08);
    this.panner.pan.setTargetAtTime(panFromX(this.x), now, 0.05);
    this.applyGain();
  }

  private applyGain(): void {
    if (!this.ctx || !this.master) return;
    this.master.gain.setTargetAtTime(this.muted ? 0 : MASTER, this.ctx.currentTime, 0.03);
  }

  private armTick(): void {
    window.clearTimeout(this.tickTimer);
    if (!this.running || document.hidden) return;
    this.tickTimer = window.setTimeout(() => {
      this.blip();
      this.armTick();
    }, tickMs(this.proximity));
  }

  private blip(): void {
    if (!this.ctx || !this.panner || this.muted || this.ctx.state !== "running") return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = carrierHz(this.proximity);
    const now = this.ctx.currentTime;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.05, now + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.045);
    osc.connect(gain);
    gain.connect(this.panner);
    osc.start(now);
    osc.stop(now + 0.05);
  }
}

function noiseBuffer(ctx: AudioContext): AudioBuffer {
  const length = ctx.sampleRate * 2;
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
  return buffer;
}