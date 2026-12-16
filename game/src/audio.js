// Procedural WebAudio: every sound is synthesized, nothing is loaded.
// A soft clockwork palette — ticks, wooden knocks, a music-box arpeggio
// for a find, and a small fanfare when a scene is solved.

let ctx = null;
let muted = false;
let master = null;

function ensure() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.5;
  master.connect(ctx.destination);
  return ctx;
}

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }
export function unlockAudio() { if (!muted) ensure(); }

function tone(freq, { type = 'sine', at = 0, dur = 0.18, gain = 0.2, slide = 0 } = {}) {
  if (muted || !ensure()) return;
  const t0 = ctx.currentTime + at;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(gain, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

function knock(at = 0, gain = 0.16) {
  // Short filtered noise burst: a fingertip on wood.
  if (muted || !ensure()) return;
  const t0 = ctx.currentTime + at;
  const len = Math.floor(ctx.sampleRate * 0.05);
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 900;
  filter.Q.value = 1.4;
  const g = ctx.createGain();
  g.gain.value = gain;
  src.connect(filter).connect(g).connect(master);
  src.start(t0);
}

export const sfx = {
  click() { knock(0, 0.1); tone(660, { type: 'triangle', dur: 0.07, gain: 0.06 }); },
  found(streak = 1) {
    const base = 523.25 * Math.pow(2, Math.min(7, streak - 1) / 12);
    [0, 4, 7, 12].forEach((semi, i) =>
      tone(base * Math.pow(2, semi / 12),
        { type: 'triangle', at: i * 0.055, dur: 0.34, gain: 0.16 }));
    knock(0, 0.08);
  },
  swift() {
    // A quick rising tick over the find arpeggio: tempo, rewarded.
    tone(1568, { type: 'triangle', at: 0.16, dur: 0.22, gain: 0.12 });
    tone(2093, { type: 'triangle', at: 0.23, dur: 0.3, gain: 0.1 });
  },
  wrong() {
    tone(196, { type: 'square', dur: 0.16, gain: 0.07, slide: -70 });
    tone(147, { type: 'square', at: 0.09, dur: 0.2, gain: 0.07, slide: -50 });
  },
  already() { tone(440, { type: 'sine', dur: 0.12, gain: 0.09 }); },
  warm() {
    // Softer than a plain miss: low buzz, then one hopeful note.
    tone(220, { type: 'square', dur: 0.13, gain: 0.05, slide: -40 });
    tone(659.25, { type: 'sine', at: 0.14, dur: 0.24, gain: 0.09 });
  },
  hint() {
    tone(1046.5, { type: 'sine', dur: 0.5, gain: 0.1 });
    tone(1568, { type: 'sine', at: 0.12, dur: 0.55, gain: 0.08 });
  },
  blink() {
    // A page-flip swish for the Second Look, down then back up.
    tone(880, { type: 'triangle', dur: 0.16, gain: 0.09, slide: -420 });
    tone(460, { type: 'triangle', at: 1.2, dur: 0.14, gain: 0.07, slide: 420 });
  },
  tick() { knock(0, 0.05); },
  win() {
    [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5].forEach((f, i) =>
      tone(f, { type: 'triangle', at: i * 0.13, dur: 0.5, gain: 0.17 }));
    [261.63, 329.63, 392].forEach((f) =>
      tone(f, { type: 'sine', at: 0.65, dur: 0.9, gain: 0.1 }));
  },
  lose() {
    [392, 349.23, 311.13, 261.63].forEach((f, i) =>
      tone(f, { type: 'triangle', at: i * 0.18, dur: 0.42, gain: 0.13 }));
  },
  star(i) { tone(880 * Math.pow(2, i * 4 / 12), { type: 'sine', dur: 0.5, gain: 0.14 }); },
  lens(on) {
    tone(on ? 1320 : 990, { type: 'sine', dur: 0.09, gain: 0.06 });
    knock(0, 0.05);
  },
};
