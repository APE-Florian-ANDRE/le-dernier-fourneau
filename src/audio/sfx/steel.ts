/** Armes et contacts : lames, marteau, bouclier, chair, arc. */
import { bar, buf, burst, drive, filter, finish, grains, modes, PLATE, resonate, span, thump, type Rnd } from '../dsp/core';
import { recipes } from './recipe';

/** Lame qui fend l'air. `edge` : sifflement du fil ; `body` : masse d'air déplacée. */
function whoosh(sr: number, r: Rnd, dur: number, top: number, edge: number, body: number): Float32Array {
  const o = buf(sr, dur), t = top * span(r, 0.88, 1.12), peak = span(r, 0.42, 0.56);
  burst(o, sr, r, { dur, type: 'bp', f: [t * 0.35, t, t * 0.3], q: 1.1, gain: 1, env: 'swell', peak });
  burst(o, sr, r, { dur: dur * 0.8, at: dur * 0.1, type: 'bp', f: [t * 1.6, t * 2.7, t * 1.3], q: 6, gain: edge, env: 'swell', peak });
  burst(o, sr, r, { dur, type: 'lp', f: [90, 340, 80], q: 1.2, gain: body, env: 'swell', peak: peak + 0.05 });
  return finish(o, sr, 0.9, 0.02);
}

/** Lame contre lame : deux barres, micro-rebonds, glissement du fil. */
function clash(sr: number, r: Rnd, base: number, ring: number, bright: number, scrape: number): Float32Array {
  const o = buf(sr, ring * 1.15 + 0.1), a = base * span(r, 0.9, 1.12), b = a * span(r, 1.28, 1.52);
  burst(o, sr, r, { dur: 0.018, type: 'hp', f: [3800, 3200, 2600], gain: 1.5 * bright });
  burst(o, sr, r, { dur: 0.05, type: 'bp', f: [2600, 1900, 1400], q: 1.4, gain: 1.1 });
  let at = 0;
  for (let i = 0, g = 0.5; i < 3; i++, g *= 0.45) {
    modes(o, sr, at, bar(r, a, ring, 0.35), g);
    modes(o, sr, at + 0.0015, bar(r, b, ring * 0.8, 0.45), g * 0.75);
    at += span(r, 0.007, 0.024);
    burst(o, sr, r, { at, dur: 0.012, type: 'hp', f: [4200, 4000, 3500], gain: g * bright });
  }
  if (scrape > 0) burst(o, sr, r, { at: 0.02, dur: span(r, 0.12, 0.22), type: 'bp', f: [3200, 4600, 6200], q: 5, gain: scrape, crackle: 0.6 });
  thump(o, sr, 0, 210, 120, 0.09, 0.7);
  return finish(drive(finish(o, sr, 1), 1.7), sr);
}

/** Chair : coup sourd, étoffe, puis matière humide. */
function flesh(sr: number, r: Rnd, o: { low: number; cloth: number; wet: number; bone: number; dur: number }): Float32Array {
  const s = buf(sr, o.dur);
  thump(s, sr, 0, o.low * 2.2, o.low * span(r, 0.8, 1), 0.16, 1.1);
  burst(s, sr, r, { dur: 0.07, type: 'lp', f: [900, 480, 260], q: 0.9, gain: 1.5, attack: 0.002 });
  burst(s, sr, r, { at: 0.004, dur: 0.11, type: 'bp', f: [1500, 2300, 1100], q: 1.1, gain: o.cloth, attack: 0.004, crackle: 0.7 });
  if (o.bone > 0) {
    grains(s, sr, r, { at: 0.004, dur: 0.04, count: 7, f: [700, 2100], t: [0.008, 0.024], gain: o.bone, lean: 1.2 });
    burst(s, sr, r, { at: 0.003, dur: 0.02, type: 'bp', f: [1700, 1300, 900], q: 2, gain: o.bone * 1.3 });
  }
  burst(s, sr, r, { at: 0.02, dur: o.dur * 0.5, type: 'bp', f: [420, 900, 330], q: 2.6, gain: o.wet * 1.6, env: 'swell', peak: 0.25, crackle: 0.75 });
  grains(s, sr, r, { at: 0.03, dur: o.dur * 0.6, count: 22, f: [260, 1150], t: [0.012, 0.045], gain: o.wet * 0.55, chirp: 0.7 });
  return finish(drive(finish(s, sr, 1), 1.8), sr);
}

export const STEEL = recipes({
  whoosh_dague: { n: 4, make: (sr, r) => whoosh(sr, r, span(r, 0.17, 0.21), 1900, 0.55, 0.15) },
  whoosh_epee: { n: 5, make: (sr, r) => whoosh(sr, r, span(r, 0.27, 0.33), 1150, 0.6, 0.5) },
  whoosh_lance: { n: 5, make: (sr, r) => whoosh(sr, r, span(r, 0.24, 0.3), 1450, 0.4, 0.8) },
  whoosh_marteau: { n: 5, make: (sr, r) => whoosh(sr, r, span(r, 0.42, 0.52), 480, 0.16, 1.5) },
  acier: { n: 6, make: (sr, r) => clash(sr, r, span(r, 560, 760), span(r, 0.55, 0.8), 0.9, 0.35) },
  parade: {
    n: 4, make: (sr, r) => {
      const o = clash(sr, r, span(r, 980, 1120), 1.7, 1.3, 0.7);
      modes(o, sr, 0.004, bar(r, 2350, 1.3, 0.1, [1, 1.48, 2.09]), 0.13);
      thump(o, sr, 0, 160, 62, 0.22, 0.75);
      return finish(o, sr);
    },
  },
  bouclier: {
    n: 5, make: (sr, r) => {
      const o = buf(sr, 0.7), f = span(r, 165, 205);
      thump(o, sr, 0, 190, 84, 0.2, 1.2);
      modes(o, sr, 0, bar(r, f, 0.32, 0.5, PLATE), 0.4);
      modes(o, sr, 0.001, bar(r, f * 4.1, 0.45, 0.6), 0.22);
      burst(o, sr, r, { dur: 0.03, type: 'bp', f: [2400, 1500, 900], q: 1, gain: 1.5 });
      burst(o, sr, r, { at: 0.03, dur: 0.12, type: 'bp', f: [600, 900, 500], q: 2, gain: 0.35, crackle: 0.8 });
      return finish(drive(finish(o, sr, 1), 1.9), sr);
    },
  },
  /** Manche et tête de marteau qui encaissent. */
  manche: {
    n: 4, make: (sr, r) => {
      const o = buf(sr, 0.6), f = span(r, 230, 290);
      thump(o, sr, 0, 170, 90, 0.15, 1);
      modes(o, sr, 0, [{ f, a: 0.8, t: 0.12 }, { f: f * 2.6, a: 0.5, t: 0.09 }, { f: f * 4.9, a: 0.3, t: 0.05 }]);
      modes(o, sr, 0.001, bar(r, 640, 0.42, 0.7), 0.25);
      burst(o, sr, r, { dur: 0.025, type: 'bp', f: [1900, 1300, 800], q: 1, gain: 1.2 });
      return finish(drive(finish(o, sr, 1), 1.6), sr);
    },
  },
  /** Choc ressenti dans les bras du héros : claquement bref puis poussée grave. */
  choc: {
    n: 5, make: (sr, r) => {
      const o = buf(sr, 0.34), f = span(r, 50, 60);
      thump(o, sr, 0, f * 3.2, f, 0.2, 1.6);
      thump(o, sr, 0.004, 240, 110, 0.06, 0.9);
      burst(o, sr, r, { dur: 0.014, type: 'bp', f: [2600, 1700, 1000], q: 0.8, gain: 1.4, attack: 0.0005 });
      burst(o, sr, r, { dur: 0.06, type: 'lp', f: [700, 380, 180], gain: 1.1, attack: 0.001 });
      return finish(drive(finish(o, sr, 1), 2), sr);
    },
  },
  chair_lame: { n: 6, make: (sr, r) => flesh(sr, r, { low: 62, cloth: 1.1, wet: 0.8, bone: 0.12, dur: 0.38 }) },
  chair_masse: { n: 5, make: (sr, r) => flesh(sr, r, { low: 44, cloth: 0.55, wet: 0.6, bone: 0.75, dur: 0.42 }) },
  chair_pointe: { n: 4, make: (sr, r) => flesh(sr, r, { low: 82, cloth: 0.9, wet: 0.45, bone: 0.25, dur: 0.24 }) },
  /** Coup fatal : couche ajoutée au contact. */
  fatal: {
    n: 4, make: (sr, r) => {
      const o = flesh(sr, r, { low: 38, cloth: 0.3, wet: 1.5, bone: 0.9, dur: 0.62 });
      burst(o, sr, r, { at: 0.07, dur: 0.4, type: 'bp', f: [2600, 1500, 700], q: 0.9, gain: 0.16, env: 'swell', peak: 0.2, crackle: 0.85 });
      return finish(o, sr);
    },
  },
  /** Fonte creuse d'un masque ou d'une plaque frappée. */
  fonte: {
    n: 5, make: (sr, r) => {
      const o = buf(sr, 0.6);
      modes(o, sr, 0, bar(r, span(r, 310, 390), 0.3, 0.55, PLATE), 0.6);
      burst(o, sr, r, { dur: 0.02, type: 'bp', f: [2900, 2000, 1500], q: 1, gain: 1.1 });
      thump(o, sr, 0, 220, 120, 0.08, 0.8);
      return finish(drive(finish(o, sr, 1), 1.6), sr);
    },
  },
  pierre: {
    n: 4, make: (sr, r) => {
      const o = buf(sr, 0.45);
      modes(o, sr, 0, bar(r, span(r, 900, 1200), 0.28, 0.4), 0.3);
      burst(o, sr, r, { dur: 0.05, type: 'bp', f: [3200, 2200, 1300], q: 0.8, gain: 1.6 });
      grains(o, sr, r, { at: 0.02, dur: 0.3, count: 16, f: [1200, 4200], t: [0.004, 0.014], gain: 0.35 });
      return finish(o, sr);
    },
  },
  bois: {
    n: 4, make: (sr, r) => {
      const o = buf(sr, 0.35), f = span(r, 190, 270);
      modes(o, sr, 0, [{ f, a: 1, t: 0.11 }, { f: f * 2.4, a: 0.6, t: 0.08 }, { f: f * 4.3, a: 0.35, t: 0.05 }, { f: f * 6.7, a: 0.2, t: 0.03 }]);
      burst(o, sr, r, { dur: 0.03, type: 'bp', f: [2100, 1300, 700], q: 1, gain: 1.1 });
      grains(o, sr, r, { at: 0.01, dur: 0.1, count: 6, f: [900, 2400], t: [0.004, 0.012], gain: 0.4 });
      return finish(o, sr);
    },
  },
  mou: { n: 3, make: (sr, r) => finish(filter(flesh(sr, r, { low: 60, cloth: 1, wet: 0, bone: 0, dur: 0.22 }), sr, 'lp', 1500), sr) },
  /** Masse au sol : pression, fonte, dalle brisée, gravats qui retombent. */
  masse: {
    n: 4, make: (sr, r) => {
      const o = buf(sr, 1.5);
      thump(o, sr, 0, 120, 31, 0.75, 1.7);
      burst(o, sr, r, { dur: 0.35, type: 'lp', f: [1600, 420, 120], gain: 2.2, attack: 0.002 });
      modes(o, sr, 0.002, bar(r, span(r, 118, 140), 0.7, 0.7, PLATE), 0.4);
      burst(o, sr, r, { dur: 0.05, type: 'bp', f: [2600, 1600, 900], q: 0.8, gain: 1.2 });
      grains(o, sr, r, { at: 0.06, dur: 1.1, count: 55, f: [380, 2600], t: [0.008, 0.035], gain: 0.4, lean: 1.9 });
      return finish(drive(finish(o, sr, 1), 2.4), sr, 0.95);
    },
  },
  arc_bande: {
    n: 3, make: (sr, r) => {
      const o = buf(sr, 0.75); let t = 0;
      while (t < 0.68) { // Adhérence-glissement du bois et de la corde, de plus en plus serré.
        const k = t / 0.68, i = Math.round(t * sr);
        for (let j = 0; j < 40; j++) if (i + j < o.length) o[i + j]! += (r() * 2 - 1) * Math.exp(-j / 9) * (0.25 + 0.75 * k) * span(r, 0.5, 1);
        t += span(r, 0.7, 1.3) / (38 + 75 * k);
      }
      resonate(o, sr, [[span(r, 300, 360), 9, 2.4], [span(r, 720, 860), 11, 2], [span(r, 1500, 1800), 10, 1]], 0.25);
      return finish(filter(o, sr, 'lp', 3600), sr, 0.8);
    },
  },
  arc_lache: {
    n: 4, make: (sr, r) => {
      const o = buf(sr, 0.42), f = span(r, 128, 152);
      modes(o, sr, 0, [1, 2.01, 3.03, 4.08, 5.1, 6.2].map((k, i) => ({ f: f * k, a: 1 / (1 + i * 0.7), t: 0.26 / (1 + i * 0.4) })), 0.6);
      thump(o, sr, 0, 210, 95, 0.09, 0.9);
      burst(o, sr, r, { dur: 0.02, type: 'bp', f: [2800, 1900, 1200], q: 1, gain: 1.1 });
      burst(o, sr, r, { at: 0.012, dur: 0.24, type: 'bp', f: [2600, 3400, 1200], q: 1.6, gain: 0.5, env: 'swell', peak: 0.2 });
      return finish(o, sr);
    },
  },
  arbalete: {
    n: 4, make: (sr, r) => {
      const o = buf(sr, 0.4), f = span(r, 205, 250);
      thump(o, sr, 0, 260, 100, 0.09, 1.2);
      modes(o, sr, 0, [1, 2.3, 3.7, 5.9].map((k, i) => ({ f: f * k, a: 0.9 / (1 + i), t: 0.1 })));
      modes(o, sr, 0.006, bar(r, 1350, 0.16, 0.5), 0.3);
      burst(o, sr, r, { dur: 0.018, type: 'hp', f: [2200, 2000, 1800], gain: 1.2 });
      return finish(drive(finish(o, sr, 1), 1.5), sr);
    },
  },
  /** Cliquet que l'arbalétrier remonte. */
  cliquet: {
    n: 3, make: (sr, r) => {
      const o = buf(sr, 0.6);
      for (let i = 0, t = 0.01; i < 7; i++, t += span(r, 0.06, 0.085)) {
        modes(o, sr, t, bar(r, 1700 + i * 60, 0.05, 0.4, [1, 1.7, 2.9]), 0.4);
        burst(o, sr, r, { at: t, dur: 0.012, type: 'bp', f: [2600, 2200, 1800], q: 1.5, gain: 0.8 });
      }
      return finish(o, sr, 0.8);
    },
  },
  /** Sifflement d'un trait en vol, bouclé et suivi en position. */
  trait: {
    n: 2, loop: [0.25, 0.95], make: (sr, r) => {
      const o = buf(sr, 0.96), f = span(r, 1500, 1900);
      burst(o, sr, r, { dur: 1.6, type: 'bp', f: [f, f * 1.05, f], q: 3, gain: 1, env: 'swell' });
      burst(o, sr, r, { dur: 1.6, type: 'bp', f: [420, 460, 420], q: 1.5, gain: 0.7, env: 'swell' });
      finish(o, sr, 0.8, 0);
      const s = Math.round(0.25 * sr), e = Math.round(0.95 * sr), n = Math.round(0.2 * sr);
      for (let i = 0; i < n; i++) { const k = i / n * Math.PI / 2; o[e - n + i] = o[e - n + i]! * Math.cos(k) + o[s - n + i]! * Math.sin(k); }
      return o;
    },
  },
  chaine: {
    n: 5, make: (sr, r) => {
      const o = buf(sr, 0.6);
      for (let i = 0; i < 13; i++) {
        const t = Math.pow(r(), 1.3) * 0.42, f = span(r, 1100, 2900);
        modes(o, sr, t, bar(r, f, span(r, 0.05, 0.13), 0.3, [1, 1.63, 2.71]), span(r, 0.12, 0.4));
        burst(o, sr, r, { at: t, dur: 0.008, type: 'bp', f: [f, f, f], q: 1, gain: 0.4 });
      }
      return finish(o, sr, 0.8);
    },
  },
});
