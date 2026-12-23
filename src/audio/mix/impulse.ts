/** Réponses de réverbération générées : halle de fonte, col ouvert, place du village. */
import { Svf, type Rnd } from '../dsp/core';

export type Space = 'hall' | 'outside' | 'village' | 'arene';
interface Spec { dur: number; low: number; high: number; pre: number; tail: number; early: number; span: number; slaps: readonly (readonly [number, number])[] }
const SPECS: Record<Space, Spec> = {
  hall: { dur: 2.8, low: 2.6, high: 0.75, pre: 0.018, tail: 1, early: 16, span: 0.09, slaps: [] },
  // Dehors : presque pas de queue, mais les parois du col renvoient trois échos.
  outside: { dur: 2.2, low: 1.3, high: 0.4, pre: 0.03, tail: 0.22, early: 5, span: 0.05, slaps: [[0.31, 0.5], [0.52, 0.3], [0.88, 0.17]] },
  // Un puits à ciel ouvert : le mur rond renvoie vite, puis tout s'échappe par le haut.
  arene: { dur: 1.3, low: 1, high: 0.45, pre: 0.012, tail: 0.6, early: 14, span: 0.08, slaps: [[0.075, 0.55], [0.15, 0.28]] },
  village: { dur: 0.9, low: 0.7, high: 0.3, pre: 0.01, tail: 0.5, early: 9, span: 0.06, slaps: [[0.14, 0.2]] },
};
/** Remplit un canal. Chaque canal reçoit son propre aléa : l'image stéréo s'ouvre d'elle-même. */
export function impulse(space: Space, sr: number, r: Rnd): Float32Array {
  const s = SPECS[space], n = Math.round(s.dur * sr), out = new Float32Array(n), pre = Math.round(s.pre * sr);
  const f = new Svf(sr, 1600, 0.6), rise = 0.02 * sr;
  for (let i = pre; i < n; i++) {
    const t = (i - pre) / sr;
    f.run(r() * 2 - 1);
    const e = f.lp * Math.exp(-6.91 * t / s.low) + f.hp * 0.6 * Math.exp(-6.91 * t / s.high);
    out[i] = e * s.tail * Math.min(1, (i - pre) / rise);
  }
  for (let j = 0; j < s.early; j++) {
    const k = (j + r()) / s.early, i = pre + Math.round(k * s.span * sr);
    if (i < n) out[i]! += (r() < 0.5 ? -1 : 1) * (1 - k * 0.7) * 2.2;
  }
  for (const [at, g] of s.slaps) {
    const lp = new Svf(sr, 1500 - at * 700, 0.6), i0 = Math.round(at * (0.96 + 0.08 * r()) * sr), len = Math.round(0.11 * sr);
    for (let i = 0; i < len && i0 + i < n; i++) { const k = i / len; lp.run(r() * 2 - 1); out[i0 + i]! += lp.lp * g * 2.4 * Math.sin(Math.PI * Math.sqrt(k)) * (1 - k); }
  }
  const fade = Math.round(0.05 * sr);
  for (let i = 0; i < fade; i++) out[n - 1 - i]! *= i / fade;
  return out;
}
export function impulseBuffer(space: Space, sr: number, r: Rnd): AudioBuffer {
  const l = impulse(space, sr, r), b = new AudioBuffer({ length: l.length, numberOfChannels: 2, sampleRate: sr });
  b.getChannelData(0).set(l); b.getChannelData(1).set(impulse(space, sr, r));
  return b;
}
