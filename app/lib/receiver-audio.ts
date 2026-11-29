import { beatHz, isLocked, snapMhz } from "./tune.ts";

function clamp(value: number): number {
  return Math.max(0, Math.min(1, value));
}

export function tickMs(proximity: number): number {
  return 1700 - clamp(proximity) * 1100;
}

export function carrierHz(proximity: number): number {
  return 96 + clamp(proximity) * 150;
}

export function bandCenter(proximity: number): number {
  return 180 + clamp(proximity) * 260;
}

export function bandQ(proximity: number): number {
  return 2.2 - clamp(proximity) * 1;
}

export function panFromX(x: number): number {
  return clamp(x) * 2 - 1;
}

const MASTER = 0.44;

export class ReceiverAudio {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private panner: StereoPannerNode | null = null;
  private band: BiquadFilterNode | null = null;
  private noiseGain: GainNode | null = null;
  private carrier: OscillatorNode | null = null;
  private carrierGain: GainNode | null = null;
  private muted = false;
  private calm = false;
  private running = false;
  private proximity = 0;
  private x = 0.5;
  private tickTimer = 0;
  private tuning = false;
  private pendingMhz: number | null = null;
  private lastMhz: number | null = null;
  private lockedCue = false;
  private idle = 1;
  private held = false;
  private tuneRef: OscillatorNode | null = null;
  private tuneCarrier: OscillatorNode | null = null;
  private tuneCarrierGain: GainNode | null = null;
  private tuneRefGain: GainNode | null = null;
  private scope: AnalyserNode | null = null;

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
    if (this.pendingMhz != null) this.applyTune(this.pendingMhz);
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

  setCalm(calm: boolean): void {
    this.calm = calm;
    this.applyGain();
  }

  setHunt(proximity: number, x: number): void {
    this.proximity = clamp(proximity);
    this.x = clamp(x);
    if (!this.running || this.tuning || this.held) return;
    this.apply();
  }

  hold(): void {
    this.held = true;
    window.clearTimeout(this.tickTimer);
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.noiseGain?.gain.setTargetAtTime(0.0001, now, 0.08);
    this.carrierGain?.gain.setTargetAtTime(0.0001, now, 0.08);
    this.tuneRefGain?.gain.setTargetAtTime(0.0001, now, 0.05);
    this.tuneCarrierGain?.gain.setTargetAtTime(0.0001, now, 0.05);
  }

  setTune(mhz: number | null): void {
    this.pendingMhz = mhz;
    if (!this.running) return;
    if (mhz == null) {
      this.tuning = false;
      if (this.held) return;
      this.armTick();
      this.apply();
      return;
    }
    this.held = false;
    this.applyTune(mhz);
  }

  setIdle(level: number): void {
    const gains = [1, 0.72, 0.45, 0.28];
    this.idle = gains[level] ?? 1;
    this.applyGain();
  }

  dispose(): void {
    window.clearTimeout(this.tickTimer);
    if (typeof document !== "undefined") {
      document.removeEventListener("visibilitychange", this.onVis);
    }
    void this.ctx?.close();
    this.ctx = null;
    this.scope = null;
    this.running = false;
  }

  waveform(): AnalyserNode | null {
    if (!this.ctx || !this.master) return null;
    if (this.scope) return this.scope;
    const node = this.ctx.createAnalyser();
    node.fftSize = 256;
    node.smoothingTimeConstant = 0.72;
    this.master.connect(node);
    this.scope = node;
    return node;
  }

  clack(): void {
    if (!this.running || this.muted || this.calm || !this.ctx || !this.panner) return;
    if (this.ctx.state !== "running") return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "square";
    osc.frequency.setValueAtTime(640, now);
    osc.frequency.exponentialRampToValueAtTime(180, now + 0.05);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.07, now + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.07);
    osc.connect(gain);
    gain.connect(this.panner);
    osc.start(now);
    osc.stop(now + 0.08);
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
    noiseGain.gain.value = 0.07;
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
    carrierGain.gain.value = 0.055;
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
    const q = bandQ(this.proximity);
    this.band.frequency.setTargetAtTime(bandCenter(this.proximity), now, 0.08);
    this.band.Q.setTargetAtTime(q, now, 0.08);
    // A narrow band-pass throws away most of the noise. sqrt(Q) puts that energy back
    // so the cold hiss is thin, not silent.
    const noise = (0.12 + this.proximity * 0.08) * Math.sqrt(q) * 0.4;
    this.noiseGain.gain.setTargetAtTime(noise, now, 0.12);
    this.carrier.frequency.setTargetAtTime(carrierHz(this.proximity), now, 0.12);
    this.carrierGain.gain.setTargetAtTime(0.055 + this.proximity * 0.05, now, 0.12);
    this.panner.pan.setTargetAtTime(panFromX(this.x), now, 0.05);
    this.applyGain();
  }

  private applyGain(): void {
    if (!this.ctx || !this.master) return;
    const level = this.muted || this.calm ? 0 : MASTER * this.idle;
    this.master.gain.setTargetAtTime(level, this.ctx.currentTime, 0.08);
  }

  private applyTune(mhz: number): void {
    if (!this.ctx || !this.noiseGain || !this.carrierGain) return;
    this.ensureTune();
    this.tuning = true;
    window.clearTimeout(this.tickTimer);
    const now = this.ctx.currentTime;
    const beat = beatHz(mhz);
    const base = 196;
    this.tuneRef?.frequency.setTargetAtTime(base, now, 0.05);
    this.tuneCarrier?.frequency.setTargetAtTime(base + beat, now, 0.05);
    this.tuneRefGain?.gain.setTargetAtTime(0.12, now, 0.08);
    this.tuneCarrierGain?.gain.setTargetAtTime(beat === 0 ? 0.0001 : 0.12, now, 0.08);
    this.noiseGain.gain.setTargetAtTime(0.04, now, 0.1);
    this.carrierGain.gain.setTargetAtTime(0.02, now, 0.1);
    const snapped = snapMhz(mhz);
    if (this.lastMhz != null && snapMhz(this.lastMhz) !== snapped) this.tone(1400, 0.08, 0.03);
    if (isLocked(mhz) && !this.lockedCue) {
      this.lockedCue = true;
      this.tone(392, 0.14, 0.45);
    }
    this.lastMhz = mhz;
  }

  private ensureTune(): void {
    if (!this.ctx || !this.panner || this.tuneRef) return;
    const ref = this.ctx.createOscillator();
    const carrier = this.ctx.createOscillator();
    const refGain = this.ctx.createGain();
    const carrierGain = this.ctx.createGain();
    ref.type = "sine";
    carrier.type = "sine";
    ref.frequency.value = 196;
    carrier.frequency.value = 196;
    refGain.gain.value = 0.0001;
    carrierGain.gain.value = 0.0001;
    ref.connect(refGain);
    carrier.connect(carrierGain);
    refGain.connect(this.panner);
    carrierGain.connect(this.panner);
    ref.start();
    carrier.start();
    this.tuneRef = ref;
    this.tuneCarrier = carrier;
    this.tuneRefGain = refGain;
    this.tuneCarrierGain = carrierGain;
  }

  ping(): void {
    if (!this.running || this.muted || this.calm || !this.ctx || !this.panner) return;
    if (this.ctx.state !== "running") return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "sine";
    const now = this.ctx.currentTime;
    osc.frequency.setValueAtTime(262, now);
    osc.frequency.exponentialRampToValueAtTime(174, now + 0.9);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.08, now + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.05);
    osc.connect(gain);
    gain.connect(this.panner);
    osc.start(now);
    osc.stop(now + 1.1);
  }

  private tone(freq: number, peak: number, dur: number): void {
    if (!this.ctx || !this.panner || this.muted || this.ctx.state !== "running") return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = freq;
    const now = this.ctx.currentTime;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(peak, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(gain);
    gain.connect(this.panner);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  private armTick(): void {
    window.clearTimeout(this.tickTimer);
    if (!this.running || this.tuning || document.hidden) return;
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
    gain.gain.exponentialRampToValueAtTime(0.14, now + 0.004);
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