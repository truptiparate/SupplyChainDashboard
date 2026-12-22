/* Chain Town: a few small sounds, made in the browser (no files). Off until the student turns
   them on. */
import { soundOn } from "./progress.js";

let ctx = null, noise = null;
function ready() {
  if (!soundOn()) return null;
  try {
    ctx ||= new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === "suspended") ctx.resume();
    return ctx;
  } catch { return null; }
}
function tone(freq, at = 0, len = 0.16, { type = "sine", vol = 0.12, to = freq } = {}) {
  const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  o.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  o.connect(g).connect(ctx.destination);
  o.start(t); o.stop(t + len + 0.02);
}
function rush(len = 0.4, freq = 700, vol = 0.2) { // filtered noise: crash, thud, rain
  if (!noise) {
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const t = ctx.currentTime, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noise; f.type = "lowpass"; f.frequency.setValueAtTime(freq, t); f.frequency.exponentialRampToValueAtTime(90, t + len);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  s.connect(f).connect(g).connect(ctx.destination);
  s.start(t); s.stop(t + len);
}
const SOUNDS = {
  sold: () => tone(880, 0, 0.09, { vol: 0.025, to: 1180 }),
  delivered: () => { tone(520, 0, 0.1, { vol: 0.04 }); tone(780, 0.08, 0.12, { vol: 0.04 }); },
  tap: () => tone(620, 0, 0.08, { vol: 0.06, to: 760 }),
  thud: () => { rush(0.28, 420, 0.22); tone(120, 0, 0.2, { vol: 0.16, to: 55 }); },
  crash: () => { rush(0.6, 2200, 0.26); tone(190, 0, 0.35, { type: "sawtooth", vol: 0.07, to: 50 }); },
  stuck: () => { tone(98, 0, 0.9, { type: "sawtooth", vol: 0.07 }); tone(131, 0, 0.9, { type: "sawtooth", vol: 0.05 }); },
  late: () => [0, 0.16, 0.3].forEach((t) => tone(900, t, 0.09, { type: "square", vol: 0.025, to: 640 })),
  fire: () => rush(1.1, 1500, 0.12),
  storm: () => rush(1.8, 500, 0.2),
  dark: () => tone(520, 0, 0.7, { type: "triangle", vol: 0.1, to: 60 }),
  screens: () => tone(520, 0, 0.7, { type: "triangle", vol: 0.1, to: 60 }),
  cheer: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.1, 0.3, { type: "triangle", vol: 0.09 })),
};
export function play(name) { if (SOUNDS[name] && ready()) SOUNDS[name](); }
