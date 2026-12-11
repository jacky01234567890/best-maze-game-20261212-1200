// Procedural sound: no audio files, everything is synthesised with the
// WebAudio API — soft footsteps on gravel, a brass key's clink, the gate's
// creak, a compass pulse, and a low night-garden pad underneath it all.
// The context only starts on the player's first gesture, as browsers require.

let ctx = null;
let master = null;
let muted = false;
let padNodes = null;

export function ensureAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume();
    return;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.85;
  master.connect(ctx.destination);
  startNightPad();
}

export function setMuted(value) {
  muted = value;
  if (master) master.gain.value = muted ? 0 : 0.85;
  return muted;
}

export function isMuted() {
  return muted;
}

function tone({ freq, freqEnd = null, type = 'sine', dur = 0.15, gain = 0.15, delay = 0 }) {
  if (!ctx) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (freqEnd) osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t0 + dur);
  amp.gain.setValueAtTime(0, t0);
  amp.gain.linearRampToValueAtTime(gain, t0 + 0.012);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

function noiseBurst({ dur = 0.08, gain = 0.08, freq = 900, q = 0.8, delay = 0 }) {
  if (!ctx) return;
  const t0 = ctx.currentTime + delay;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = freq;
  filter.Q.value = q;
  const amp = ctx.createGain();
  amp.gain.value = gain;
  src.connect(filter).connect(amp).connect(master);
  src.start(t0);
}

// A quiet two-note pad with a slow breathing filter: night air in the hedge.
function startNightPad() {
  const gain = ctx.createGain();
  gain.gain.value = 0.028;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 520;
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 0.07;
  const lfoGain = ctx.createGain();
  lfoGain.gain.value = 180;
  lfo.connect(lfoGain).connect(filter.frequency);
  for (const freq of [110, 164.8, 220]) {
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.value = freq;
    osc.detune.value = (Math.random() - 0.5) * 6;
    osc.connect(filter);
    osc.start();
  }
  filter.connect(gain).connect(master);
  lfo.start();
  padNodes = { gain, filter };
}

export function playFootstep() {
  noiseBurst({ dur: 0.055, gain: 0.045, freq: 480 + Math.random() * 220, q: 0.6 });
}

export function playBump() {
  tone({ freq: 92, freqEnd: 58, type: 'sine', dur: 0.11, gain: 0.12 });
  noiseBurst({ dur: 0.05, gain: 0.05, freq: 300, q: 0.7 });
}

export function playOilPickup() {
  tone({ freq: 620, freqEnd: 930, type: 'sine', dur: 0.16, gain: 0.13 });
  tone({ freq: 1240, type: 'sine', dur: 0.22, gain: 0.07, delay: 0.07 });
}

export function playKeyPickup() {
  tone({ freq: 1560, type: 'triangle', dur: 0.1, gain: 0.12 });
  tone({ freq: 2090, type: 'triangle', dur: 0.16, gain: 0.1, delay: 0.07 });
  noiseBurst({ dur: 0.04, gain: 0.06, freq: 4200, q: 2 });
}

export function playCompassPickup() {
  tone({ freq: 880, type: 'sine', dur: 0.14, gain: 0.11 });
  tone({ freq: 1318, type: 'sine', dur: 0.2, gain: 0.09, delay: 0.08 });
}

export function playGateOpen() {
  tone({ freq: 140, freqEnd: 82, type: 'sawtooth', dur: 0.5, gain: 0.045 });
  noiseBurst({ dur: 0.42, gain: 0.05, freq: 700, q: 0.5 });
  tone({ freq: 1046, type: 'triangle', dur: 0.3, gain: 0.08, delay: 0.32 });
}

export function playGateLocked() {
  tone({ freq: 210, type: 'square', dur: 0.09, gain: 0.05 });
  tone({ freq: 168, type: 'square', dur: 0.12, gain: 0.05, delay: 0.1 });
  noiseBurst({ dur: 0.06, gain: 0.07, freq: 2600, q: 1.6 });
}

export function playCompassPulse() {
  tone({ freq: 523, freqEnd: 1046, type: 'sine', dur: 0.55, gain: 0.1 });
  tone({ freq: 1568, type: 'sine', dur: 0.4, gain: 0.05, delay: 0.12 });
}

export function playThornSting() {
  tone({ freq: 1180, freqEnd: 420, type: 'sawtooth', dur: 0.16, gain: 0.07 });
  noiseBurst({ dur: 0.1, gain: 0.08, freq: 1800, q: 1 });
}

export function playLowOilWarning() {
  tone({ freq: 740, type: 'sine', dur: 0.12, gain: 0.08 });
  tone({ freq: 740, type: 'sine', dur: 0.12, gain: 0.08, delay: 0.18 });
}

export function playLevelComplete() {
  [523, 659, 784, 1046].forEach((freq, i) =>
    tone({ freq, type: 'triangle', dur: 0.42, gain: 0.13, delay: i * 0.13 }));
  tone({ freq: 1318, type: 'sine', dur: 0.7, gain: 0.08, delay: 0.55 });
}

export function playLanternDies() {
  tone({ freq: 392, freqEnd: 98, type: 'sine', dur: 0.9, gain: 0.14 });
  noiseBurst({ dur: 0.5, gain: 0.04, freq: 500, q: 0.5, delay: 0.1 });
}

export function playUiClick() {
  tone({ freq: 980, type: 'sine', dur: 0.07, gain: 0.08 });
}
