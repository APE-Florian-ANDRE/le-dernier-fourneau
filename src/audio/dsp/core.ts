/** Briques de synthèse sur Float32Array. Aucune dépendance au navigateur : testable sous Node. */
export type Rnd = () => number;
export const TAU = Math.PI * 2;

export const span = (r: Rnd, a: number, b: number) => a + (b - a) * r();
export const buf = (sr: number, seconds: number) => new Float32Array(Math.max(1, Math.round(sr * seconds)));

/** Filtre à variables d'état (topologie TPT), stable quand la fréquence bouge vite. */
export class Svf {
  lp = 0; bp = 0; hp = 0;
  private a1 = 0; private a2 = 0; private a3 = 0; private k = 1; private s1 = 0; private s2 = 0;
  constructor(private sr: number, f = 1000, q = 0.707) { this.set(f, q); }
  set(f: number, q: number): void {
    const g = Math.tan(Math.PI * Math.min(f, this.sr * 0.45) / this.sr);
    this.k = 1 / q; this.a1 = 1 / (1 + g * (g + this.k)); this.a2 = g * this.a1; this.a3 = g * this.a2;
  }
  run(x: number): void {
    const v3 = x - this.s2;
    const v1 = this.a1 * this.s1 + this.a2 * v3, v2 = this.s2 + this.a2 * this.s1 + this.a3 * v3;
    this.s1 = 2 * v1 - this.s1; this.s2 = 2 * v2 - this.s2;
    this.lp = v2; this.bp = v1 * this.k; this.hp = x - this.k * v1 - v2;
  }
}

/** Partiel amorti : fréquence, amplitude, T60 en secondes. */
export interface Mode { f: number; a: number; t: number }

/** Somme de résonateurs à deux pôles : corps de métal, de bois, cloche. */
export function modes(out: Float32Array, sr: number, at: number, list: readonly Mode[], gain = 1): void {
  const i0 = Math.max(0, Math.round(at * sr));
  for (const m of list) {
    if (m.f > sr * 0.46 || m.f < 15) continue;
    const w = TAU * m.f / sr, r = Math.exp(-6.91 / (m.t * sr));
    const b1 = 2 * r * Math.cos(w), b2 = -r * r;
    let y1 = m.a * gain * Math.sin(w), y2 = 0;
    const end = Math.min(out.length, i0 + Math.ceil(m.t * 1.25 * sr));
    for (let i = i0; i < end; i++) { out[i]! += y1; const y = b1 * y1 + b2 * y2; y2 = y1; y1 = y; }
  }
}

/** Barre de métal libre, chaque partiel dédoublé et légèrement faux. */
export function bar(r: Rnd, f: number, t: number, tilt: number, ratios: readonly number[] = BAR): Mode[] {
  const l: Mode[] = [];
  ratios.forEach((k, i) => {
    const ff = f * k * span(r, 0.985, 1.015), a = Math.pow(k, -tilt) * span(r, 0.65, 1.1), tt = t / Math.pow(k, 0.55) * span(r, 0.75, 1.2);
    l.push({ f: ff, a, t: tt }, { f: ff * span(r, 1.003, 1.011), a: a * 0.55, t: tt * 0.8 });
    if (i > 0) l.push({ f: ff * span(r, 0.86, 0.94), a: a * 0.35, t: tt * 0.6 });
  });
  return l;
}
export const BAR = [1, 2.756, 5.404, 8.933, 13.34] as const;
export const PLATE = [1, 1.52, 2.08, 2.74, 3.41, 4.35, 5.62, 7.1] as const;

export interface Burst {
  at?: number; dur: number; type: 'lp' | 'bp' | 'hp'; gain: number; q?: number;
  /** Fréquence : début, milieu, fin. */
  f: readonly [number, number, number];
  /** perc : attaque puis chute exponentielle ; swell : cloche dont `peak` donne le sommet (0-1). */
  env?: 'perc' | 'swell'; attack?: number; peak?: number;
  /** Bruit granuleux : 0 lisse, 1 très crépitant. */
  crackle?: number;
}
export function burst(out: Float32Array, sr: number, r: Rnd, o: Burst): void {
  const i0 = Math.round((o.at ?? 0) * sr), n = Math.round(o.dur * sr), q = o.q ?? 0.8;
  const f = new Svf(sr, o.f[0], q), atk = Math.max(1, (o.attack ?? 0.001) * sr), peak = o.peak ?? 0.5;
  const crack = o.crackle ?? 0;
  let g = 0, gt = 1;
  for (let i = 0; i < n && i0 + i < out.length; i++) {
    const k = i / n;
    if ((i & 15) === 0) {
      f.set(k < 0.5 ? o.f[0] * Math.pow(o.f[1] / o.f[0], k * 2) : o.f[1] * Math.pow(o.f[2] / o.f[1], k * 2 - 1), q);
      if (crack > 0 && r() < 0.12) gt = r() < crack ? r() * r() * 0.3 : 1;
      g += (gt - g) * 0.5;
    }
    let e: number;
    if (o.env === 'swell') { const p = k < peak ? k / peak : (1 - k) / (1 - peak); e = p * p * (3 - 2 * p); }
    else e = Math.min(1, i / atk) * Math.exp(-6.2 * k) * (1 - k);
    f.run(r() * 2 - 1);
    out[i0 + i]! += (o.type === 'lp' ? f.lp : o.type === 'bp' ? f.bp : f.hp) * e * o.gain * (crack > 0 ? g : 1);
  }
}

/** Choc grave dont la hauteur tombe : f0 vers f1. */
export function thump(out: Float32Array, sr: number, at: number, f0: number, f1: number, dur: number, gain: number): void {
  const i0 = Math.round(at * sr), n = Math.round(dur * sr);
  let p = 0;
  for (let i = 0; i < n && i0 + i < out.length; i++) {
    const k = i / n;
    p += TAU * (f1 + (f0 - f1) * Math.exp(-k * 7)) / sr;
    out[i0 + i]! += Math.sin(p) * Math.min(1, i / (sr * 0.0015)) * Math.exp(-5 * k) * (1 - k) * gain;
  }
}

/** Nuée de petits chocs résonants : gravats, bulles, maillons, os. */
export function grains(out: Float32Array, sr: number, r: Rnd, o: {
  at: number; dur: number; count: number; f: readonly [number, number]; t: readonly [number, number]; gain: number;
  /** >1 : les grains se pressent au début. */
  lean?: number; /** glissement de hauteur (bulles). */ chirp?: number;
}): void {
  for (let j = 0; j < o.count; j++) {
    const k = Math.pow(r(), o.lean ?? 1.6);
    const at = Math.round((o.at + k * o.dur) * sr), f = o.f[0] * Math.pow(o.f[1] / o.f[0], r()), t = span(r, o.t[0], o.t[1]);
    const n = Math.round(t * sr), a = o.gain * (0.25 + 0.75 * r()) * (1 - k * 0.7), ch = o.chirp ?? 0;
    let p = 0;
    for (let i = 0; i < n && at + i < out.length; i++) {
      const u = i / n;
      p += TAU * f * (1 + ch * u) / sr;
      out[at + i]! += Math.sin(p) * a * Math.exp(-5 * u) * (1 - u) * Math.min(1, i / 12);
    }
  }
}

/** Filtre tout le tampon. */
export function filter(out: Float32Array, sr: number, type: 'lp' | 'bp' | 'hp', f: number, q = 0.707): Float32Array {
  const s = new Svf(sr, f, q);
  for (let i = 0; i < out.length; i++) { s.run(out[i]!); out[i] = type === 'lp' ? s.lp : type === 'bp' ? s.bp : s.hp; }
  return out;
}
/** Ajoute des résonances (caisse, masque, tube) au signal existant. */
export function resonate(out: Float32Array, sr: number, peaks: readonly (readonly [number, number, number])[], dry = 1): Float32Array {
  const fs = peaks.map((p) => new Svf(sr, p[0], p[1]));
  for (let i = 0; i < out.length; i++) {
    const x = out[i]!; let y = x * dry;
    for (let j = 0; j < fs.length; j++) { const f = fs[j]!; f.run(x); y += f.bp * peaks[j]![2]; }
    out[i] = y;
  }
  return out;
}
export function drive(out: Float32Array, k: number): Float32Array {
  for (let i = 0; i < out.length; i++) out[i] = Math.tanh(out[i]! * k);
  return out;
}
/** Crête voulue, bords adoucis, composante continue retirée. */
export function finish(out: Float32Array, sr: number, peak = 0.9, fade = 0.008): Float32Array {
  const R = 1 - TAU * 16 / sr;
  let px = 0, py = 0, m = 1e-9;
  for (let i = 0; i < out.length; i++) { const x = out[i]!; py = x - px + R * py; px = x; out[i] = py; }
  const n = Math.min(out.length, Math.round(fade * sr));
  for (let i = 0; i < n; i++) out[out.length - 1 - i]! *= i / n;
  for (let i = 0; i < out.length; i++) m = Math.max(m, Math.abs(out[i]!));
  const g = peak / m;
  for (let i = 0; i < out.length; i++) out[i]! *= g;
  return out;
}
/** Rend [start,end[ bouclable : la fin se fond dans ce qui précède `start`. Il faut start >= x. */
export function makeLoop(out: Float32Array, sr: number, start: number, end: number, x: number): Float32Array {
  const s = Math.round(start * sr), e = Math.min(out.length, Math.round(end * sr)), n = Math.min(s, Math.round(x * sr));
  for (let i = 0; i < n; i++) {
    const k = i / n * Math.PI / 2;
    out[e - n + i] = out[e - n + i]! * Math.cos(k) + out[s - n + i]! * Math.sin(k);
  }
  // Deux passages forts peuvent s'ajouter dans le fondu : on redescend sous la crête, sans rien changer d'autre.
  let top = 0; for (let i = 0; i < out.length; i++) top = Math.max(top, Math.abs(out[i]!));
  if (top > 0.98) for (let i = 0; i < out.length; i++) out[i]! *= 0.98 / top;
  return out;
}
