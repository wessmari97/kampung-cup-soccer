// Kampung Cup — synthesized sound. One job: whistle, kick, and crowd cheer
// from WebAudio oscillators and noise, with no audio files. Audio starts
// only after a user gesture, as browsers require.
let ctx = null;
let master = null;

export function ensureAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') void ctx.resume();
    return;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.22;
  master.connect(ctx.destination);
}

function tone(freq, dur, type = 'sine', when = 0, vol = 1) {
  if (!ctx || !master) return;
  const t0 = ctx.currentTime + when;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  osc.connect(gain);
  gain.connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noiseBurst(dur, vol = 1, lowpass = 1200) {
  if (!ctx || !master) return;
  const t0 = ctx.currentTime;
  const len = Math.floor(ctx.sampleRate * dur);
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = lowpass;
  const gain = ctx.createGain();
  gain.gain.value = vol;
  src.connect(filter);
  filter.connect(gain);
  gain.connect(master);
  src.start(t0);
}

export function playKick() {
  tone(150, 0.12, 'triangle', 0, 0.9);
  noiseBurst(0.08, 0.4, 900);
}

export function playWhistle(long = false) {
  tone(2350, long ? 0.5 : 0.22, 'square', 0, 0.25);
  tone(2350, long ? 0.5 : 0.22, 'square', long ? 0.6 : 0.28, 0.25);
  if (long) tone(2350, 0.7, 'square', 1.25, 0.25);
}

export function playCheer() {
  noiseBurst(1.4, 0.8, 1800);
  tone(660, 0.3, 'sine', 0, 0.15);
  tone(880, 0.3, 'sine', 0.1, 0.15);
}
