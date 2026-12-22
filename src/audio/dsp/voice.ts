/** Voix par formants : source glottique, souffle, raucité, puis masque de fonte. */
import { buf, drive, filter, finish, resonate, span, Svf, type Rnd } from './core';

export type Vowel = readonly [number, number, number, number];
export const A: Vowel = [700, 1150, 2500, 3400];
export const O: Vowel = [430, 780, 2350, 3200];
export const U: Vowel = [320, 680, 2200, 3100];
export const E: Vowel = [500, 1650, 2450, 3400];
export const N: Vowel = [260, 1050, 2100, 3000];

export interface Cry {
  dur: number;
  /** Hauteur : début, milieu, fin (Hz). */
  f0: readonly [number, number, number];
  from: Vowel; to: Vowel;
  /** 0-1 chacun. */
  breath: number; rough: number;
  attack: number; release: number;
  /** Masque de fonte : étouffe et fait résonner. */
  mask: boolean;
  /** Taille du conduit vocal : <1 = plus gros. */
  tract?: number; drive?: number;
}
const FORMANT_GAIN = [1, 0.62, 0.3, 0.16] as const;
const FORMANT_Q = [6, 9, 11, 12] as const;

export function cry(sr: number, r: Rnd, o: Cry): Float32Array {
  const out = buf(sr, o.dur + 0.08), n = Math.round(o.dur * sr), tract = o.tract ?? 1;
  const bank = FORMANT_Q.map((q, i) => new Svf(sr, o.from[i]! * tract, q));
  const growl = span(r, 23, 34), bend = span(r, 0.97, 1.03);
  let phase = 0, drift = 0, driftTo = 0, flow = 0, amp = 1, ampTo = 1, gp = 0, odd = false;
  for (let i = 0; i < n; i++) {
    const k = i / n;
    if ((i & 63) === 0) {
      drift += (driftTo - drift) * 0.18;
      if (r() < 0.06) driftTo = (r() * 2 - 1) * (0.015 + o.rough * 0.05);
      for (let j = 0; j < 4; j++) bank[j]!.set((o.from[j]! + (o.to[j]! - o.from[j]!) * k) * tract * bend, FORMANT_Q[j]!);
    }
    const f = (k < 0.4 ? o.f0[0] + (o.f0[1] - o.f0[0]) * k / 0.4 : o.f0[1] + (o.f0[2] - o.f0[1]) * (k - 0.4) / 0.6) * (1 + drift);
    phase += f / sr;
    if (phase >= 1) { phase -= 1; odd = !odd; ampTo = (1 - o.rough * 0.45 * r()) * (odd ? 1 : 1 - o.rough * 0.5); }
    amp += (ampTo - amp) * 0.02;
    gp += growl * (1 + drift * 3) / sr;
    // Débit glottique et sa dérivée : l'arête de fermeture donne le mordant.
    const g = phase < 0.62 ? Math.pow(Math.sin(Math.PI * Math.pow(phase / 0.62, 1.7)), 2) : 0;
    const pulse = (g - flow) * sr / f * 0.12; flow = g;
    const env = Math.min(1, k * o.dur / o.attack) * Math.min(1, (1 - k) * o.dur / o.release);
    const false_ = 1 - o.rough * 0.45 * (0.5 + 0.5 * Math.sin(6.283 * gp));
    const x = (pulse * (1 - o.breath * 0.7) * amp * false_ + (r() * 2 - 1) * o.breath * (0.25 + 0.75 * g) * 0.9) * env * env * (3 - 2 * env);
    let y = 0;
    for (let j = 0; j < 4; j++) { const b = bank[j]!; b.run(x); y += b.bp * FORMANT_GAIN[j]!; }
    out[i] = y;
  }
  if (o.drive) { finish(out, sr, 1); drive(out, o.drive); }
  if (o.mask) mask(out, sr, r);
  return finish(out, sr, 0.9);
}

/** Cavité de fonte : coupe l'aigu, trois résonances courtes, écho interne de quelques millisecondes. */
export function mask(out: Float32Array, sr: number, r: Rnd): Float32Array {
  const d = Math.round(sr * span(r, 0.0011, 0.0019));
  for (let i = d; i < out.length; i++) out[i]! += out[i - d]! * 0.42;
  resonate(out, sr, [[span(r, 330, 420), 5, 0.9], [span(r, 860, 1020), 7, 0.75], [span(r, 1500, 1750), 9, 0.4]], 0.5);
  return filter(filter(out, sr, 'lp', 1900, 0.8), sr, 'lp', 2600);
}

/** Souffle seul (inspiration ou expiration). */
export function breath(sr: number, r: Rnd, inhale: boolean, dur: number): Float32Array {
  const out = buf(sr, dur), n = out.length, v = inhale ? E : A;
  const f = [new Svf(sr, v[0], 2.5), new Svf(sr, v[1], 4), new Svf(sr, v[2], 4), new Svf(sr, 5200, 1)];
  const peak = inhale ? 0.7 : 0.18, tremble = span(r, 9, 14);
  for (let i = 0; i < n; i++) {
    const k = i / n, p = k < peak ? k / peak : (1 - k) / (1 - peak), e = p * p * (3 - 2 * p);
    if ((i & 63) === 0) f[1]!.set(v[1] * (inhale ? 0.8 + 0.4 * k : 1.15 - 0.35 * k), 4);
    const x = (r() * 2 - 1) * e * (1 - 0.25 * Math.sin(6.283 * tremble * i / sr));
    let y = 0;
    for (let j = 0; j < 4; j++) { f[j]!.run(x); y += f[j]!.bp * (j === 0 ? 0.8 : j === 1 ? 1 : j === 2 ? 0.7 : 0.25); }
    out[i] = y;
  }
  return finish(out, sr, 0.9, 0.02);
}
