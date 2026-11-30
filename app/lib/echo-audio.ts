type Power = "quiet" | "normal" | "loud";

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let silenced = true;

function context(): AudioContext | null {
  if (silenced) return null;
  if (ctx) return ctx;
  const AudioCtx = window.AudioContext;
  ctx = new AudioCtx();
  master = ctx.createGain();
  master.gain.value = 0.22;
  const limit = ctx.createDynamicsCompressor();
  limit.threshold.value = -16;
  limit.knee.value = 8;
  limit.ratio.value = 10;
  limit.attack.value = 0.003;
  limit.release.value = 0.18;
  master.connect(limit);
  limit.connect(ctx.destination);
  const drone = ctx.createOscillator();
  const droneGain = ctx.createGain();
  drone.frequency.value = 46;
  drone.type = "sine";
  droneGain.gain.value = 0.018;
  drone.connect(droneGain);
  droneGain.connect(master);
  drone.start();
  return ctx;
}

export function primeEchoAudio(muted: boolean) {
  silenced = muted;
  const audio = context();
  if (audio && audio.state === "suspended") void audio.resume();
}

export function setEchoMuted(muted: boolean) {
  silenced = muted;
  if (master) master.gain.value = muted ? 0 : 0.22;
}

export function echoStep(power: Power) {
  const audio = context();
  if (!audio || !master) return;
  const now = audio.currentTime;
  const noise = audio.createBuffer(1, Math.floor(audio.sampleRate * 0.07), audio.sampleRate);
  const data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
  const source = audio.createBufferSource();
  source.buffer = noise;
  const filter = audio.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.value = power === "loud" ? 180 : power === "quiet" ? 520 : 280;
  filter.Q.value = 0.7;
  const gain = audio.createGain();
  const peak = power === "loud" ? 0.42 : power === "quiet" ? 0.08 : 0.18;
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(peak, now + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + (power === "loud" ? 0.16 : 0.07));
  source.connect(filter);
  filter.connect(gain);
  gain.connect(master);
  source.start(now);
  source.stop(now + 0.2);
}

export function echoReturn(delay: number, red: boolean) {
  const audio = context();
  if (!audio || !master) return;
  const now = audio.currentTime + Math.min(0.7, Math.max(0.04, delay));
  const osc = audio.createOscillator();
  osc.type = "sine";
  osc.frequency.value = red ? 196 : 640;
  const gain = audio.createGain();
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(red ? 0.05 : 0.03, now + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
  osc.connect(gain);
  gain.connect(master);
  osc.start(now);
  osc.stop(now + 0.24);
}

export function stopEchoAudio() {
  const audio = ctx;
  ctx = null;
  master = null;
  if (audio) void audio.close();
}
