/** Arène et écrans : gong de coulée, public sous la voûte, issue du duel, serment scellé, rideau de métal. */
import { bar, buf, burst, drive, finish, grains, makeLoop, modes, PLATE, span, Svf, TAU, thump, type Mode, type Rnd } from '../dsp/core';
import { A, cry, O } from '../dsp/voice';
import { recipes } from './recipe';

/** Mêle `n` gorges décalées : `spread` secondes entre la première et la dernière. */
function throng(o: Float32Array, sr: number, r: Rnd, n: number, spread: number, dur: number, f: number, fall: number): void {
  for (let i = 0; i < n; i++) {
    const h = f * span(r, 0.72, 1.45), v = cry(sr, r, { dur: dur * span(r, 0.6, 1), f0: [h, h * span(r, 1.08, 1.3), h * fall], from: r() < 0.5 ? O : A, to: r() < 0.6 ? A : O, breath: 0.5, rough: 0.35, attack: span(r, 0.06, 0.25), release: dur * 0.45, mask: false, tract: span(r, 0.9, 1.12) });
    const at = Math.floor(r() * spread * sr), g = span(r, 0.35, 1) / Math.sqrt(n);
    for (let k = 0; k < v.length && at + k < o.length; k++) o[at + k]! += v[k]! * g;
  }
}

export const PIT = recipes({
  /** Fond de poche de coulée frappé à la masse : attaque sourde, puis la tôle s'ouvre lentement. */
  gong: {
    n: 2, sr: 32000, make: (sr, r) => {
      const o = buf(sr, 5), f = span(r, 104, 110), l: Mode[] = [];
      for (const k of PLATE) l.push({ f: f * k, a: 1 / Math.pow(k, 0.7), t: 4.4 / Math.pow(k, 0.35) }, { f: f * k * span(r, 1.004, 1.013), a: 0.6 / Math.pow(k, 0.7), t: 3.4 / Math.pow(k, 0.35) });
      modes(o, sr, 0, l, 0.3); thump(o, sr, 0, 120, 48, 0.3, 1);
      burst(o, sr, r, { dur: 1.6, type: 'bp', f: [500, 2600, 1500], q: 0.8, gain: 0.35, env: 'swell', peak: 0.3 });
      return finish(drive(finish(o, sr, 1), 1.3), sr, 0.9, 0.6);
    },
  },
  /** Le public se lève d'un coup. */
  clameur: { n: 2, sr: 22050, make: (sr, r) => { const o = buf(sr, 2.6); throng(o, sr, r, 16, 0.45, 1.9, 175, 0.85); burst(o, sr, r, { dur: 2.4, type: 'bp', f: [500, 1100, 700], q: 0.6, gain: 0.25, env: 'swell', peak: 0.3 }); grains(o, sr, r, { at: 0.3, dur: 2, count: 60, f: [900, 2400], t: [0.006, 0.02], gain: 0.3, lean: 1.1 }); return finish(o, sr, 0.85, 0.3); } },
  /** Souffle retenu, puis déçu. */
  soupir: { n: 2, sr: 22050, make: (sr, r) => { const o = buf(sr, 1.9); throng(o, sr, r, 11, 0.25, 1.3, 150, 0.6); return finish(o, sr, 0.8, 0.3); } },
  /** Rumeur continue sous la voûte. */
  rumeur: {
    n: 1, sr: 22050, loop: [1.5, 7.5], make: (sr, r) => {
      const o = buf(sr, 7.5), a = new Svf(sr, 420, 1.4), b = new Svf(sr, 900, 1.8); let g = 0, to = 0.5;
      for (let i = 0; i < o.length; i++) { if ((i & 1023) === 0 && r() < 0.35) to = span(r, 0.3, 1); g += (to - g) * 0.0004; const w = r() * 2 - 1; a.run(w); b.run(w); o[i] = (a.bp + b.bp * 0.5) * g; }
      throng(o, sr, r, 14, 6, 0.8, 140, 0.9);
      return makeLoop(finish(o, sr, 0.8, 0), sr, 1.5, 7.5, 1.2);
    },
  },
  /** Trois coups d'enclume qui montent, et la fonte qui répond. */
  victoire: {
    n: 1, make: (sr, r) => {
      const o = buf(sr, 3.4);
      [[0, 293.66], [0.18, 440], [0.36, 587.33], [0.72, 880]].forEach(([at, f], i) => { modes(o, sr, at!, bar(r, f!, 1.2 + i * 0.4, 0.6), 0.32); thump(o, sr, at!, 180, 80, 0.12, 0.6); });
      thump(o, sr, 0.72, 110, 40, 0.6, 1); burst(o, sr, r, { at: 0.7, dur: 1.4, type: 'hp', f: [4000, 6000, 7000], gain: 0.12, env: 'swell', peak: 0.2, crackle: 0.7 });
      return finish(o, sr, 0.88, 0.4);
    },
  },
  /** Deux fers qui descendent et s'éteignent dans l'eau. */
  defaite: {
    n: 1, make: (sr, r) => {
      const o = buf(sr, 2.8);
      modes(o, sr, 0, bar(r, 293.66, 1.3, 0.8), 0.4); modes(o, sr, 0.42, bar(r, 220, 1.6, 0.9), 0.4); thump(o, sr, 0.42, 90, 38, 0.7, 0.9);
      burst(o, sr, r, { at: 0.75, dur: 1.7, type: 'hp', f: [5200, 3400, 1800], gain: 0.3, env: 'swell', peak: 0.12 });
      return finish(o, sr, 0.8, 0.4);
    },
  },
  /** Poinçon dans la cire chaude, puis l'anneau de fer qui se referme. */
  serment: {
    n: 3, make: (sr, r) => {
      const o = buf(sr, 1.3);
      thump(o, sr, 0, 150, 62, 0.16, 1); burst(o, sr, r, { dur: 0.12, type: 'lp', f: [900, 500, 260], gain: 0.7 });
      grains(o, sr, r, { at: 0.03, dur: 0.12, count: 12, f: [1400, 3600], t: [0.002, 0.006], gain: 0.3 });
      modes(o, sr, 0.2, bar(r, 415, 0.9, 0.7), 0.3); modes(o, sr, 0.21, [{ f: 207.6, a: 0.5, t: 0.8 }]);
      return finish(o, sr, 0.82, 0.12);
    },
  },
  /** Changement d'écran : un filet de métal passe de gauche à droite. */
  rideau: {
    n: 3, make: (sr, r) => {
      const o = buf(sr, 0.5); let p = 0;
      burst(o, sr, r, { dur: 0.42, type: 'bp', f: [700, 2600, 1200], q: 1.1, gain: 0.8, env: 'swell', peak: 0.45 });
      for (let i = 0; i < o.length; i++) { const k = i / o.length; p += TAU * (1500 + 900 * k) / sr; o[i]! += Math.sin(p) * 0.05 * Math.sin(Math.PI * k) ** 2; }
      return finish(o, sr, 0.75, 0.05);
    },
  },
});
