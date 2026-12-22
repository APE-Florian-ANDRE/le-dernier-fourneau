/** Cloche, corne, récompenses, interface, feu et ambiances en boucle. */
import { bar, buf, burst, drive, filter, finish, grains, makeLoop, modes, span, Svf, TAU, thump, type Mode, type Rnd } from '../dsp/core';
import { recipes } from './recipe';

const BELL = [[0.5, 0.75, 1], [1, 0.8, 0.62], [1.183, 0.95, 0.55], [1.506, 0.4, 0.4], [2, 1, 0.42], [2.514, 0.45, 0.3], [2.662, 0.4, 0.27], [3.011, 0.5, 0.24], [4.166, 0.35, 0.17], [5.433, 0.25, 0.12], [6.796, 0.18, 0.09]] as const;

/** Cloche fêlée : chaque mode se scinde en deux (battements), et les lèvres de la fêlure claquent quand l'amplitude est forte. */
function crackedBell(sr: number, r: Rnd, f: number, t60: number, dur: number, buzz: number): Float32Array {
  const o = buf(sr, dur), l: Mode[] = [];
  for (const [k, a, t] of BELL) {
    const ff = f * k * span(r, 0.985, 1.015), split = span(r, 1.006, 1.024);
    l.push({ f: ff, a, t: t60 * t }, { f: ff * split, a: a * span(r, 0.5, 0.85), t: t60 * t * 0.7 });
  }
  modes(o, sr, 0, l, 0.3);
  const s = new Svf(sr, 2600, 1.2); let g = 0;
  for (let i = 0; i < o.length; i++) {
    const x = o[i]!; g = x > 0.35 ? Math.min(1, g + 0.05) : g * 0.985;
    s.run((r() * 2 - 1) * g * Math.min(1, Math.abs(x)));
    o[i] = x + s.bp * buzz;
  }
  burst(o, sr, r, { dur: 0.05, type: 'bp', f: [1900, 1200, 700], q: 0.9, gain: 1.6 });
  thump(o, sr, 0, 130, 60, 0.2, 0.9);
  return finish(drive(finish(o, sr, 1), 1.5), sr, 0.9, 0.4);
}

function chime(o: Float32Array, sr: number, r: Rnd, at: number, f: number, t: number, g: number): void {
  modes(o, sr, at, [{ f, a: 1, t }, { f: f * 1.002, a: 0.5, t }, { f: f * 2.756, a: 0.32, t: t * 0.4 }, { f: f * 5.404, a: 0.14, t: t * 0.18 }], g);
  burst(o, sr, r, { at, dur: 0.012, type: 'bp', f: [3500, 3000, 2500], q: 1, gain: g * 0.8 });
}
/** Accord ascendant de barres de fer. Intervalles propres au jeu : quinte, seconde haute, sixte, neuvième. */
function rise(o: Float32Array, sr: number, r: Rnd, f: number, semis: readonly number[], gap: number, t: number, g: number, at = 0): void {
  semis.forEach((s, i) => chime(o, sr, r, at + i * gap, f * Math.pow(2, s / 12), t, g * (0.75 + 0.25 * i / semis.length)));
}

export const BELLS = recipes({
  cloche: { n: 3, sr: 22050, make: (sr, r) => crackedBell(sr, r, span(r, 92, 97), 6.5, 6, 1.6) },
  cloche_choc: { n: 4, sr: 32000, make: (sr, r) => crackedBell(sr, r, span(r, 178, 205), 0.9, 0.9, 1.1) },
  corne: {
    n: 2, sr: 32000, make: (sr, r) => {
      const o = buf(sr, 2.3), f = new Svf(sr, 300, 1.1); let p = 0, q = 0;
      for (let i = 0; i < o.length; i++) {
        const t = i / sr, e = Math.min(1, t / 0.16) * Math.min(1, (2.25 - t) / 0.7);
        const h = 87 * (1 - 0.1 * Math.exp(-t * 13)) * (1 + 0.004 * Math.sin(TAU * 4.6 * t) * Math.min(1, t));
        p += h / sr; q += h * 1.4983 / sr;
        if ((i & 31) === 0) f.set(180 + 1250 * e * e, 1.1);
        f.run(Math.tanh(3.2 * Math.sin(TAU * p) + 1.1 * Math.sin(TAU * 2 * p)) + 0.35 * Math.tanh(2 * Math.sin(TAU * q)) + (r() * 2 - 1) * 0.25);
        o[i] = f.lp * Math.max(0, e);
      }
      return finish(drive(o, 1.4), sr, 0.9, 0.05);
    },
  },
  niveau: {
    n: 2, make: (sr, r) => {
      const o = buf(sr, 2.4);
      rise(o, sr, r, 293.66, [0, 7, 14, 21, 26], 0.075, 1.7, 0.4);
      thump(o, sr, 0, 120, 55, 0.35, 0.6);
      burst(o, sr, r, { dur: 0.9, type: 'bp', f: [600, 3200, 6500], q: 1, gain: 0.22, env: 'swell', peak: 0.55 });
      return finish(o, sr, 0.85, 0.2);
    },
  },
  unique: {
    n: 1, make: (sr, r) => {
      const o = buf(sr, 4.2);
      burst(o, sr, r, { dur: 0.75, type: 'lp', f: [200, 1100, 4200], q: 1.6, gain: 0.9, env: 'swell', peak: 0.93 });
      thump(o, sr, 0.7, 150, 34, 0.9, 1.6);
      modes(o, sr, 0.7, bar(r, 440, 2.4, 0.5), 0.4);
      burst(o, sr, r, { at: 0.7, dur: 0.6, type: 'bp', f: [3800, 1900, 700], q: 0.7, gain: 1 });
      rise(o, sr, r, 293.66, [0, 7, 9, 14, 21, 28], 0.11, 2.4, 0.42, 0.95);
      return finish(drive(finish(o, sr, 1), 1.5), sr, 0.92, 0.4);
    },
  },
  coffre: {
    n: 2, make: (sr, r) => {
      const o = buf(sr, 1.1); let t = 0.12;
      modes(o, sr, 0, bar(r, 900, 0.12, 0.4), 0.4); thump(o, sr, 0.01, 200, 110, 0.08, 0.9);
      while (t < 0.75) { modes(o, sr, t, [{ f: 390 + t * 260, a: 0.5, t: 0.03 }, { f: 930 + t * 300, a: 0.3, t: 0.02 }], span(r, 0.4, 1)); t += span(r, 0.011, 0.034); }
      thump(o, sr, 0.8, 140, 70, 0.16, 1);
      modes(o, sr, 0.8, [{ f: 210, a: 0.8, t: 0.12 }, { f: 520, a: 0.4, t: 0.08 }]);
      return finish(o, sr, 0.85);
    },
  },
  butin_commun: { n: 1, make: (sr, r) => { const o = buf(sr, 1.4); rise(o, sr, r, 392, [0, 7], 0.1, 1.1, 0.5); return finish(o, sr, 0.8, 0.1); } },
  butin_rare: { n: 1, make: (sr, r) => { const o = buf(sr, 2); rise(o, sr, r, 392, [0, 7, 9, 14], 0.09, 1.5, 0.5); return finish(o, sr, 0.8, 0.2); } },
  butin_precieux: {
    n: 1, make: (sr, r) => {
      const o = buf(sr, 3.2);
      rise(o, sr, r, 392, [0, 7, 9, 14, 21, 26], 0.085, 2.3, 0.45);
      burst(o, sr, r, { dur: 1.6, type: 'hp', f: [5000, 6500, 7500], gain: 0.12, env: 'swell', peak: 0.4, crackle: 0.8 });
      thump(o, sr, 0, 110, 48, 0.5, 0.8);
      return finish(o, sr, 0.88, 0.3);
    },
  },
  or: {
    n: 5, make: (sr, r) => {
      const o = buf(sr, 0.55);
      for (let i = 0, t = 0; i < 4; i++, t += span(r, 0.025, 0.07)) modes(o, sr, t, bar(r, span(r, 2300, 3300), span(r, 0.16, 0.3), 0.2, [1, 1.47, 2.32]), span(r, 0.25, 0.5));
      return finish(o, sr, 0.75);
    },
  },
  ui_clic: { n: 3, make: (sr, r) => { const o = buf(sr, 0.13); modes(o, sr, 0, bar(r, 1050, 0.07, 0.5, [1, 1.7, 2.9]), 0.4); thump(o, sr, 0, 240, 130, 0.05, 0.8); return finish(o, sr, 0.8); } },
  ui_survol: { n: 3, make: (sr, r) => { const o = buf(sr, 0.05); modes(o, sr, 0, [{ f: 1650, a: 0.6, t: 0.03 }, { f: 2700, a: 0.3, t: 0.02 }]); burst(o, sr, r, { dur: 0.01, type: 'bp', f: [2400, 2000, 1600], gain: 0.4 }); return finish(o, sr, 0.8); } },
  /** Esquive parfaite : l'air se retient, puis une lame de fer très claire. */
  instant: {
    n: 3, make: (sr, r) => {
      const o = buf(sr, 1.2);
      burst(o, sr, r, { dur: 0.2, type: 'bp', f: [500, 1500, 3600], q: 1.2, gain: 0.9, env: 'swell', peak: 0.9 });
      chime(o, sr, r, 0.17, 880 * span(r, 0.99, 1.01), 0.8, 0.5); chime(o, sr, r, 0.2, 1318.5, 0.6, 0.25);
      thump(o, sr, 0.17, 140, 58, 0.18, 0.7);
      return finish(o, sr, 0.85, 0.1);
    },
  },
  /** Palier d'élan : braise attisée et fer qui tinte ; la lecture monte d'un cran à chaque palier. */
  elan: {
    n: 3, make: (sr, r) => {
      const o = buf(sr, 0.8);
      burst(o, sr, r, { dur: 0.34, type: 'bp', f: [350, 1500, 900], q: 0.9, gain: 0.7, env: 'swell', peak: 0.35, crackle: 0.4 });
      chime(o, sr, r, 0.05, 587.3, 0.5, 0.45); chime(o, sr, r, 0.11, 880, 0.45, 0.35);
      return finish(o, sr, 0.8, 0.08);
    },
  },
  /** Quête notée au carnet : papier, plume, une note posée. */
  plume: {
    n: 3, make: (sr, r) => {
      const o = buf(sr, 1.1);
      burst(o, sr, r, { dur: 0.22, type: 'bp', f: [2400, 3600, 2800], q: 0.8, gain: 0.5, env: 'swell', peak: 0.4, crackle: 0.8 });
      for (let i = 0; i < 3; i++) burst(o, sr, r, { at: 0.2 + i * 0.07, dur: 0.05, type: 'bp', f: [3000, 4200, 3400], q: 2, gain: 0.35, env: 'swell', crackle: 0.6 });
      chime(o, sr, r, 0.36, 392, 0.7, 0.4);
      return finish(o, sr, 0.75, 0.1);
    },
  },
  braise: { n: 4, make: (sr, r) => { const o = buf(sr, 0.35); chime(o, sr, r, 0, 1174 * span(r, 0.99, 1.01), 0.28, 0.6); burst(o, sr, r, { dur: 0.1, type: 'hp', f: [3500, 4500, 6000], gain: 0.3, crackle: 0.6 }); return finish(o, sr, 0.7); } },
  embrasement: {
    n: 3, make: (sr, r) => {
      const o = buf(sr, 1.1);
      burst(o, sr, r, { dur: 0.9, type: 'lp', f: [250, 1500, 220], q: 0.9, gain: 1.5, env: 'swell', peak: 0.16 });
      thump(o, sr, 0.02, 110, 42, 0.4, 0.9);
      grains(o, sr, r, { at: 0.1, dur: 0.9, count: 30, f: [1200, 4500], t: [0.002, 0.008], gain: 0.35, lean: 1 });
      return finish(o, sr, 0.88, 0.05);
    },
  },
  feu: {
    n: 1, sr: 32000, loop: [0.5, 5.5], make: (sr, r) => {
      const o = buf(sr, 5.5);
      burst(o, sr, r, { dur: 11, type: 'lp', f: [420, 420, 420], gain: 0.9, env: 'swell' });
      grains(o, sr, r, { at: 0, dur: 5.4, count: 95, f: [900, 5200], t: [0.002, 0.009], gain: 0.9, lean: 1 });
      grains(o, sr, r, { at: 0, dur: 5.4, count: 14, f: [250, 700], t: [0.02, 0.05], gain: 0.5, lean: 1 });
      return makeLoop(finish(o, sr, 0.85, 0), sr, 0.5, 5.5, 0.45);
    },
  },
  /** Bruit rose large, façonné ensuite en direct par les filtres du vent. */
  vent: {
    n: 1, sr: 22050, loop: [1.5, 9.5], make: (sr, r) => {
      const o = buf(sr, 9.5); let a = 0, b = 0, c = 0;
      for (let i = 0; i < o.length; i++) { const w = r() * 2 - 1; a = 0.997 * a + 0.03 * w; b = 0.963 * b + 0.09 * w; c = 0.57 * c + 0.3 * w; o[i] = a * 1.3 + b + c * 0.6; }
      return makeLoop(finish(o, sr, 0.9, 0), sr, 1.5, 9.5, 1.4);
    },
  },
  grondement: {
    n: 1, sr: 11025, loop: [1.5, 9.5], make: (sr, r) => {
      const o = buf(sr, 9.5); let a = 0;
      for (let i = 0; i < o.length; i++) {
        const t = i / sr; a = 0.985 * a + 0.12 * (r() * 2 - 1);
        o[i] = a * (1 + 0.35 * Math.sin(TAU * t * 0.375)) + 0.22 * Math.sin(TAU * 41 * t) + 0.12 * Math.sin(TAU * 54.5 * t + Math.sin(TAU * 0.25 * t));
      }
      filter(o, sr, 'lp', 260);
      return makeLoop(finish(o, sr, 0.9, 0), sr, 1.5, 9.5, 1.4);
    },
  },
  /** Un cycle de soufflet géant : aspiration du cuir, battement, chasse d'air sur les braises. */
  soufflet: {
    n: 3, sr: 32000, make: (sr, r) => {
      const o = buf(sr, 4.6);
      burst(o, sr, r, { dur: 1.7, type: 'bp', f: [240, 620, 380], q: 1.1, gain: 0.55, env: 'swell', peak: 0.6 });
      for (let i = 0; i < 9; i++) modes(o, sr, 0.2 + i * 0.15 * span(r, 0.8, 1.2), [{ f: span(r, 170, 260), a: 0.12, t: 0.07 }]);
      thump(o, sr, 1.75, 95, 45, 0.3, 0.8);
      burst(o, sr, r, { at: 1.8, dur: 2.7, type: 'lp', f: [300, 1700, 240], q: 0.9, gain: 1.5, env: 'swell', peak: 0.28 });
      grains(o, sr, r, { at: 2.1, dur: 2, count: 34, f: [1300, 4800], t: [0.002, 0.007], gain: 0.25, lean: 1.3 });
      return finish(o, sr, 0.88, 0.1);
    },
  },
  marteau_enclume: {
    n: 4, make: (sr, r) => {
      const o = buf(sr, 1.5);
      modes(o, sr, 0, bar(r, span(r, 760, 800), 1.1, 0.55), 0.5);
      burst(o, sr, r, { dur: 0.02, type: 'bp', f: [3400, 2500, 1500], q: 0.8, gain: 1.1 });
      thump(o, sr, 0, 210, 100, 0.09, 0.9);
      return finish(o, sr, 0.88, 0.1);
    },
  },
});
