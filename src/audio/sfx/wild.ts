/** Bruits des lieux : bêtes, bois, glace, eau et pierre. Rien ici n'annonce un danger. */
import { buf, burst, finish, grains, modes, resonate, span, TAU, thump, type Rnd } from '../dsp/core';
import { A, cry, E, N, O, U, type Vowel } from '../dsp/voice';
import { recipes } from './recipe';

const lay = (o: Float32Array, v: Float32Array, at: number, g = 1): void => { for (let i = 0; i < v.length && at + i < o.length; i++) o[at + i]! += v[i]! * g; };
/** Son flûté : une hauteur qui glisse, presque sans harmoniques. */
function flute(o: Float32Array, sr: number, r: Rnd, at: number, dur: number, f: readonly [number, number, number], gain: number, second = 0.12): void {
  const i0 = Math.round(at * sr), n = Math.round(dur * sr), shake = span(r, 4.6, 5.8); let p = 0;
  for (let i = 0; i < n && i0 + i < o.length; i++) {
    const k = i / n, h = k < 0.5 ? f[0] + (f[1] - f[0]) * Math.sin(k * Math.PI) : f[2] + (f[1] - f[2]) * Math.sin(k * Math.PI);
    p += TAU * h * (1 + 0.006 * Math.sin(TAU * shake * i / sr)) / sr;
    o[i0 + i]! += (Math.sin(p) + second * Math.sin(2 * p) + second * 0.4 * Math.sin(3 * p)) * Math.sin(Math.PI * Math.pow(k, 0.8)) ** 1.4 * gain;
  }
}
/** Bois qui travaille : petits à-coups de plus en plus serrés dans une caisse. */
function creak(o: Float32Array, sr: number, r: Rnd, at: number, dur: number, f: number): void {
  for (let t = at, k = 0; t < at + dur; k = (t - at) / dur) {
    modes(o, sr, t, [{ f: f * (1 + 0.35 * k), a: 0.5, t: 0.03 }, { f: f * 2.7, a: 0.25, t: 0.018 }], (0.35 + 0.65 * Math.sin(Math.PI * k)) * span(r, 0.6, 1));
    t += span(r, 0.014, 0.03) * (1.5 - k);
  }
}

export const WILD = recipes({
  /** Deux ou trois croassements. */
  corbeau: {
    n: 4, sr: 22050, make: (sr, r) => {
      const o = buf(sr, 1.7), n = r() < 0.5 ? 2 : 3, f = span(r, 330, 400);
      for (let i = 0, t = 0; i < n; i++, t += span(r, 0.42, 0.52)) lay(o, cry(sr, r, { dur: span(r, 0.24, 0.32), f0: [f * 0.9, f * 1.15, f * 0.8], from: A, to: E, breath: 0.5, rough: 1, attack: 0.02, release: 0.1, mask: false, tract: 1.5, drive: 2.4 }), Math.round(t * sr), 1 - i * 0.12);
      return finish(o, sr, 0.8);
    },
  },
  /** Un chien, au loin : deux à quatre aboiements. */
  chien: {
    n: 4, sr: 22050, make: (sr, r) => {
      const o = buf(sr, 1.8), n = 2 + Math.floor(r() * 3), f = span(r, 210, 260);
      for (let i = 0, t = 0; i < n; i++, t += span(r, 0.28, 0.5)) lay(o, cry(sr, r, { dur: span(r, 0.13, 0.18), f0: [f, f * 1.7, f * 0.8], from: U, to: A, breath: 0.3, rough: 0.75, attack: 0.012, release: 0.07, mask: false, tract: 1.05, drive: 2.6 }), Math.round(t * sr), span(r, 0.7, 1));
      return finish(o, sr, 0.8);
    },
  },
  /** Hurlement tenu, puis un second plus haut qui lui répond parfois. */
  loup: {
    n: 3, sr: 22050, make: (sr, r) => {
      const o = buf(sr, 4.6), f = span(r, 330, 390);
      flute(o, sr, r, 0, 3, [f * 0.7, f * 1.35, f], 0.8, 0.3); if (r() < 0.6) flute(o, sr, r, 1.3, 3, [f * 0.9, f * 1.65, f * 1.2], 0.35, 0.25);
      burst(o, sr, r, { dur: 3, type: 'bp', f: [500, 900, 600], q: 3, gain: 0.12, env: 'swell' });
      return finish(o, sr, 0.8, 0.2);
    },
  },
  chouette: {
    n: 3, sr: 22050, make: (sr, r) => {
      const o = buf(sr, 2.6), f = span(r, 350, 410);
      flute(o, sr, r, 0, 0.45, [f * 0.96, f, f * 0.95], 0.9, 0.06); flute(o, sr, r, 1.05, 0.16, [f, f, f * 0.97], 0.5, 0.06); flute(o, sr, r, 1.3, 1, [f * 0.98, f * 1.03, f * 0.9], 1, 0.06);
      return finish(o, sr, 0.75, 0.1);
    },
  },
  /** Volet qui grince, puis tape contre son mur. */
  volet: {
    n: 4, make: (sr, r) => {
      const o = buf(sr, 1.5), d = span(r, 0.45, 0.75);
      creak(o, sr, r, 0, d, span(r, 420, 560));
      for (const [t, g] of [[d + 0.06, 1], [d + 0.3, 0.35]] as const) { thump(o, sr, t, 210, 120, 0.1, 0.9 * g); modes(o, sr, t, [{ f: 340, a: 0.5, t: 0.09 }, { f: 815, a: 0.3, t: 0.05 }], g); burst(o, sr, r, { at: t, dur: 0.03, type: 'lp', f: [2600, 1500, 700], gain: 0.5 * g }); }
      return finish(o, sr, 0.8);
    },
  },
  /** Charpente ou tronc qui craque sous le gel. */
  craquement: {
    n: 5, make: (sr, r) => {
      const o = buf(sr, 1), d = span(r, 0.3, 0.6), f = span(r, 190, 300);
      creak(o, sr, r, 0, d, f); modes(o, sr, d, [{ f: f * 1.9, a: 0.8, t: 0.12 }, { f: f * 4.3, a: 0.5, t: 0.05 }]); burst(o, sr, r, { at: d, dur: 0.05, type: 'bp', f: [2600, 1900, 900], gain: 0.8 });
      return finish(o, sr, 0.8);
    },
  },
  /** Glace qui se fend : un claquement clair qui file en descendant. */
  glace: {
    n: 4, make: (sr, r) => {
      const o = buf(sr, 1.3), f = span(r, 1500, 2300); let p = 0;
      for (let i = 0; i < sr * 0.5; i++) { const k = i / (sr * 0.5); p += TAU * (f * Math.exp(-3.2 * k) + 170) / sr; o[i]! += Math.sin(p) * Math.exp(-7 * k) * 0.7; }
      burst(o, sr, r, { dur: 0.04, type: 'hp', f: [3500, 3000, 2600], gain: 0.7 }); grains(o, sr, r, { at: 0.05, dur: 0.7, count: 14, f: [1800, 5200], t: [0.01, 0.05], gain: 0.2, lean: 2 });
      return finish(o, sr, 0.75);
    },
  },
  /** Goutte qui tombe dans une flaque, sous la pierre. */
  goutte: {
    n: 6, make: (sr, r) => {
      const o = buf(sr, 0.5), f = span(r, 900, 1500); let p = 0;
      for (let i = 0; i < sr * 0.16; i++) { const k = i / (sr * 0.16); p += TAU * f * (1 + 0.9 * k) / sr; o[i]! += Math.sin(p) * Math.exp(-6 * k) * Math.min(1, i / 40); }
      burst(o, sr, r, { dur: 0.012, type: 'hp', f: [5000, 4200, 3600], gain: 0.25 });
      return finish(o, sr, 0.7);
    },
  },
  /** Pierres qui dévalent très loin, sur l'autre versant. */
  eboulis: {
    n: 3, sr: 22050, make: (sr, r) => {
      const o = buf(sr, 3.6);
      grains(o, sr, r, { at: 0, dur: 3, count: 90, f: [160, 900], t: [0.02, 0.07], gain: 0.35, lean: 1.2 }); burst(o, sr, r, { dur: 3.4, type: 'lp', f: [260, 420, 160], gain: 1, env: 'swell', peak: 0.35, crackle: 0.6 });
      return finish(resonate(o, sr, [[210, 2, 0.6]]), sr, 0.8, 0.5);
    },
  },
  /** Cloche de la chapelle : petite et claire, rien de la cloche d'en bas qui annonce les Sourds. */
  heure: {
    n: 2, sr: 32000, make: (sr, r) => {
      const o = buf(sr, 3.2), f = 698.5;
      modes(o, sr, 0, [[0.5, 0.35, 2.6], [1, 1, 2.2], [1.2, 0.45, 1.5], [1.5, 0.3, 1.2], [2, 0.5, 1], [2.75, 0.25, 0.6], [4.1, 0.15, 0.3]].map(([k, a, t]) => ({ f: f * k! * span(r, 0.999, 1.001), a: a!, t: t! })), 0.5);
      return finish(o, sr, 0.75, 0.3);
    },
  },
  /** Phrase murmurée, sans un mot : cinq à neuf syllabes qui montent puis retombent. */
  murmure: {
    n: 8, sr: 22050, make: (sr, r) => {
      const o = buf(sr, 2.6), n = 5 + Math.floor(r() * 5), f = span(r, 118, 138), v: readonly Vowel[] = [A, O, E, U, N], ask = r() < 0.3;
      for (let i = 0, t = 0; i < n && t < 2.2; i++) {
        const k = i / (n - 1), h = f * (1.12 - 0.26 * k + (ask && i > n - 3 ? 0.35 : 0)) * span(r, 0.94, 1.08), d = span(r, 0.11, 0.2) * (i === n - 1 ? 1.5 : 1);
        lay(o, cry(sr, r, { dur: d, f0: [h, h * span(r, 1, 1.1), h * 0.94], from: v[Math.floor(r() * 5)]!, to: v[Math.floor(r() * 4)]!, breath: 0.35, rough: 0.12, attack: 0.03, release: 0.06, mask: false }), Math.round(t * sr), span(r, 0.55, 1) * (1 - 0.3 * k));
        t += d * 0.86 + (r() < 0.15 ? 0.16 : 0.015);
      }
      return finish(o, sr, 0.75, 0.05);
    },
  },
  /** Rire bref, en descendant. */
  rire: {
    n: 4, sr: 22050, make: (sr, r) => {
      const o = buf(sr, 1.4), n = 4 + Math.floor(r() * 3), f = span(r, 165, 190);
      for (let i = 0, t = 0; i < n; i++, t += span(r, 0.15, 0.19)) lay(o, cry(sr, r, { dur: 0.12, f0: [f * (1.15 - i * 0.07), f * (1.2 - i * 0.07), f * (0.95 - i * 0.06)], from: A, to: E, breath: 0.6, rough: 0.1, attack: 0.02, release: 0.06, mask: false }), Math.round(t * sr), 1 - i * 0.13);
      return finish(o, sr, 0.75, 0.04);
    },
  },
  /** Air fredonné bouche fermée : la gamme de la musique du village. */
  fredon: {
    n: 4, sr: 22050, make: (sr, r) => {
      const o = buf(sr, 4.4), scale = [0, 2, 3, 7, 5, 3, 2, 0], from = Math.floor(r() * 3), f = 146.8; let t = 0;
      for (let i = 0; i < 6; i++) {
        const h = f * 2 ** (scale[(from + i) % 8]! / 12), d = i % 3 === 2 ? 0.95 : 0.5;
        lay(o, cry(sr, r, { dur: d, f0: [h * 0.98, h, h * 0.99], from: N, to: N, breath: 0.15, rough: 0, attack: 0.07, release: 0.14, mask: false }), Math.round(t * sr), span(r, 0.75, 1)); t += d * 0.94;
      }
      return finish(o, sr, 0.7, 0.1);
    },
  },
  /** Corbeaux qui s'envolent : battements d'ailes de plus en plus loin. */
  envol: {
    n: 3, sr: 22050, make: (sr, r) => {
      const o = buf(sr, 1.9);
      for (let i = 0, t = 0; i < 11; i++, t += span(r, 0.12, 0.155)) burst(o, sr, r, { at: t, dur: 0.085, type: 'bp', f: [900, 520, 330], q: 0.9, gain: Math.exp(-i * 0.24), env: 'swell', peak: 0.4 });
      lay(o, cry(sr, r, { dur: 0.26, f0: [330, 410, 300], from: A, to: E, breath: 0.5, rough: 1, attack: 0.02, release: 0.1, mask: false, tract: 1.5, drive: 2.4 }), Math.round(0.35 * sr), 0.45);
      return finish(o, sr, 0.8, 0.1);
    },
  },
  /** Vapeur ou scorie qui siffle au contact du froid. */
  chuintement: { n: 3, make: (sr, r) => { const o = buf(sr, 1.5); burst(o, sr, r, { dur: span(r, 0.9, 1.4), type: 'hp', f: [3200, 4600, 2600], gain: 0.8, env: 'swell', peak: 0.15, crackle: 0.3 }); return finish(o, sr, 0.7, 0.1); } },
});
