/** Corps, pas et voix : héros, Sourds, fouisseur. */
import { buf, burst, drive, filter, finish, grains, modes, resonate, span, thump, bar, type Rnd } from '../dsp/core';
import { A, breath, cry, E, N, O, U } from '../dsp/voice';
import { recipes } from './recipe';

const step = (n: number, f: (o: Float32Array, sr: number, r: Rnd) => void, dur = 0.24) => ({
  n, make: (sr: number, r: Rnd) => { const o = buf(sr, dur); f(o, sr, r); return finish(o, sr, 0.8); },
});

export const BODY = recipes({
  pas_stone: step(6, (o, sr, r) => {
    thump(o, sr, 0, 150, 80, 0.06, 0.8);
    burst(o, sr, r, { dur: 0.03, type: 'bp', f: [1700, 1200, 800], q: 0.9, gain: 1.1, attack: 0.001 });
    burst(o, sr, r, { at: span(r, 0.05, 0.08), dur: 0.07, type: 'bp', f: [2600, 2000, 1500], q: 1, gain: 0.3, attack: 0.01, crackle: 0.7 });
  }),
  pas_snow: step(6, (o, sr, r) => { // Neige tassée : craquement de cristaux en deux temps.
    burst(o, sr, r, { dur: 0.11, type: 'bp', f: [900, 1500, 700], q: 1, gain: 1, env: 'swell', peak: 0.3, crackle: 0.85 });
    grains(o, sr, r, { at: 0.005, dur: 0.16, count: 34, f: [1500, 4800], t: [0.002, 0.007], gain: 0.35, lean: 1.1 });
    burst(o, sr, r, { at: 0.09, dur: 0.12, type: 'bp', f: [700, 1100, 600], q: 1.2, gain: 0.55, env: 'swell', peak: 0.4, crackle: 0.85 });
    thump(o, sr, 0, 95, 55, 0.08, 0.6);
  }),
  pas_wood: step(6, (o, sr, r) => {
    const f = span(r, 120, 165);
    modes(o, sr, 0, [{ f, a: 1, t: 0.14 }, { f: f * 2.3, a: 0.45, t: 0.09 }, { f: f * 3.9, a: 0.2, t: 0.06 }]);
    burst(o, sr, r, { dur: 0.025, type: 'bp', f: [1500, 1000, 700], q: 1, gain: 0.8 });
    if (r() < 0.35) grains(o, sr, r, { at: 0.06, dur: 0.1, count: 5, f: [500, 900], t: [0.01, 0.02], gain: 0.2 });
  }),
  pas_metal: step(6, (o, sr, r) => {
    modes(o, sr, 0, bar(r, span(r, 260, 340), 0.22, 0.6, [1, 1.7, 2.6, 4.1, 5.8]), 0.4);
    thump(o, sr, 0, 160, 85, 0.07, 0.9);
    burst(o, sr, r, { dur: 0.02, type: 'bp', f: [2400, 1800, 1200], q: 1, gain: 0.8 });
  }),
  pas_dirt: step(6, (o, sr, r) => {
    thump(o, sr, 0, 110, 58, 0.09, 1);
    burst(o, sr, r, { dur: 0.09, type: 'lp', f: [900, 600, 300], gain: 0.9, attack: 0.004, crackle: 0.5 });
    grains(o, sr, r, { at: 0.02, dur: 0.12, count: 10, f: [900, 2600], t: [0.003, 0.009], gain: 0.2 });
  }),
  /** Pas pesant d'une masse armée. */
  pas_lourd: step(4, (o, sr, r) => {
    thump(o, sr, 0, 92, 36, 0.26, 1.4);
    burst(o, sr, r, { dur: 0.09, type: 'lp', f: [800, 400, 160], gain: 1.2 });
    modes(o, sr, 0.004, bar(r, 210, 0.16, 0.7, [1, 1.6, 2.5, 3.8]), 0.2);
  }, 0.36),
  griffes: step(5, (o, sr, r) => {
    thump(o, sr, 0, 120, 70, 0.05, 0.6);
    grains(o, sr, r, { at: 0, dur: 0.09, count: 9, f: [1600, 4200], t: [0.003, 0.01], gain: 0.5, lean: 1 });
    burst(o, sr, r, { at: 0.02, dur: 0.1, type: 'bp', f: [2400, 3100, 1900], q: 2, gain: 0.35, crackle: 0.8 });
  }, 0.18),
  esquive: {
    n: 4, make: (sr, r) => {
      const o = buf(sr, 0.38);
      burst(o, sr, r, { dur: 0.3, type: 'bp', f: [500, 1300, 420], q: 0.9, gain: 1, env: 'swell', peak: 0.35, crackle: 0.35 });
      burst(o, sr, r, { dur: 0.09, type: 'bp', f: [1500, 1100, 700], q: 0.8, gain: 0.8, crackle: 0.5 });
      thump(o, sr, 0.2, 120, 62, 0.11, 0.8);
      return finish(o, sr, 0.85);
    },
  },
  /** Cuir et sangles quand la garde monte. */
  garde: {
    n: 4, make: (sr, r) => {
      const o = buf(sr, 0.2);
      burst(o, sr, r, { dur: 0.13, type: 'bp', f: [700, 1500, 900], q: 1.2, gain: 1, env: 'swell', peak: 0.3, crackle: 0.6 });
      modes(o, sr, 0.05, bar(r, 1250, 0.09, 0.4, [1, 1.7, 2.6]), 0.12);
      return finish(o, sr, 0.8);
    },
  },
  /** Bourrade : l'épaule et le cuir d'abord, puis le poids du corps repoussé. */
  bourrade: {
    n: 4, make: (sr, r) => {
      const o = buf(sr, 0.42);
      burst(o, sr, r, { dur: 0.12, type: 'bp', f: [500, 1100, 600], q: 0.9, gain: 0.7, env: 'swell', peak: 0.4, crackle: 0.4 });
      thump(o, sr, 0.05, span(r, 125, 145), 48, 0.2, 1.4);
      burst(o, sr, r, { at: 0.05, dur: 0.09, type: 'lp', f: [1000, 520, 240], gain: 1.2, attack: 0.002 });
      modes(o, sr, 0.052, bar(r, span(r, 240, 290), 0.14, 0.6, [1, 1.52, 2.4]), 0.18);
      return finish(drive(finish(o, sr, 1), 1.5), sr);
    },
  },
  /** Mise à mort : poussée grave, étoffe et fonte qui cèdent. */
  acheve: {
    n: 3, make: (sr, r) => {
      const o = buf(sr, 0.8);
      thump(o, sr, 0, 105, 34, 0.34, 1.5);
      burst(o, sr, r, { at: 0.01, dur: 0.26, type: 'bp', f: [1300, 2100, 600], q: 1, gain: 0.8, env: 'swell', peak: 0.2, crackle: 0.8 });
      grains(o, sr, r, { at: 0.03, dur: 0.3, count: 18, f: [260, 1300], t: [0.012, 0.04], gain: 0.4, chirp: 0.6 });
      modes(o, sr, 0.05, bar(r, span(r, 170, 200), 0.5, 0.7, [1, 1.52, 2.08, 2.74]), 0.25);
      return finish(drive(finish(o, sr, 1), 1.6), sr, 0.9, 0.05);
    },
  },
  /** Pièce d'équipement portée : sangle tirée, boucle qui se ferme. */
  sangle: {
    n: 3, make: (sr, r) => {
      const o = buf(sr, 0.45);
      burst(o, sr, r, { dur: 0.2, type: 'bp', f: [600, 1400, 1000], q: 1.3, gain: 0.8, env: 'swell', peak: 0.6, crackle: 0.65 });
      modes(o, sr, 0.21, bar(r, span(r, 1050, 1250), 0.12, 0.4, [1, 1.7, 2.6]), 0.4);
      thump(o, sr, 0.21, 190, 100, 0.07, 0.8);
      return finish(o, sr, 0.8);
    },
  },
  refus: {
    n: 3, make: (sr, r) => {
      const o = buf(sr, 0.22);
      thump(o, sr, 0, 150, 92, 0.1, 1); thump(o, sr, 0.075, 118, 78, 0.12, 0.8);
      burst(o, sr, r, { dur: 0.06, type: 'bp', f: [600, 450, 300], q: 1.4, gain: 0.8 });
      return finish(filter(o, sr, 'lp', 900), sr, 0.8);
    },
  },
  corps_tombe: {
    n: 4, make: (sr, r) => {
      const o = buf(sr, 0.85), t = span(r, 0.12, 0.2);
      thump(o, sr, 0, 105, 46, 0.18, 0.9);
      thump(o, sr, t, 90, 38, 0.24, 1.2);
      burst(o, sr, r, { dur: 0.16, type: 'lp', f: [1000, 520, 240], gain: 1, crackle: 0.4 });
      burst(o, sr, r, { at: t, dur: 0.2, type: 'lp', f: [900, 420, 200], gain: 1.1 });
      modes(o, sr, t + 0.03, bar(r, span(r, 330, 420), 0.26, 0.6, [1, 1.52, 2.08, 3.4, 4.9]), 0.3);
      modes(o, sr, t + span(r, 0.14, 0.24), bar(r, 520, 0.14, 0.6, [1, 1.52, 2.7]), 0.12);
      return finish(o, sr);
    },
  },
  coeur: {
    n: 2, sr: 22050, make: (sr) => {
      const o = buf(sr, 0.5);
      thump(o, sr, 0, 78, 44, 0.16, 1); thump(o, sr, 0.17, 66, 40, 0.18, 0.7);
      return finish(filter(o, sr, 'lp', 240), sr);
    },
  },
  inspire: { n: 4, make: (sr, r) => breath(sr, r, true, span(r, 0.42, 0.55)) },
  expire: { n: 4, make: (sr, r) => breath(sr, r, false, span(r, 0.5, 0.68)) },
  effort: {
    n: 5, make: (sr, r) => cry(sr, r, { dur: span(r, 0.13, 0.2), f0: [150, 165, 110], from: E, to: A, breath: 0.75, rough: 0.25, attack: 0.012, release: 0.09, mask: false }),
  },
  douleur: {
    n: 5, make: (sr, r) => cry(sr, r, { dur: span(r, 0.24, 0.38), f0: [175, 200, 118], from: A, to: r() < 0.5 ? O : N, breath: 0.4, rough: 0.5, attack: 0.012, release: 0.16, mask: false, drive: 1.6 }),
  },
  agonie: {
    n: 2, make: (sr, r) => cry(sr, r, { dur: 1.25, f0: [185, 150, 78], from: A, to: U, breath: 0.6, rough: 0.6, attack: 0.02, release: 0.8, mask: false, drive: 1.4 }),
  },
  ralliement: {
    n: 3, make: (sr, r) => cry(sr, r, { dur: 0.95, f0: [165, 228, 190], from: O, to: A, breath: 0.25, rough: 0.55, attack: 0.05, release: 0.3, mask: false, drive: 2.2 }),
  },
  sourd_alerte: {
    n: 4, make: (sr, r) => cry(sr, r, { dur: span(r, 0.55, 0.8), f0: [88, 132, 84], from: U, to: O, breath: 0.35, rough: 0.8, attack: 0.09, release: 0.28, mask: true, drive: 2.2 }),
  },
  sourd_attaque: {
    n: 5, make: (sr, r) => cry(sr, r, { dur: span(r, 0.34, 0.5), f0: [105, 168, 98], from: O, to: A, breath: 0.3, rough: 0.9, attack: 0.03, release: 0.14, mask: true, drive: 2.8 }),
  },
  sourd_douleur: {
    n: 5, make: (sr, r) => cry(sr, r, { dur: span(r, 0.2, 0.34), f0: [170, 185, 100], from: A, to: U, breath: 0.45, rough: 0.7, attack: 0.01, release: 0.16, mask: true, drive: 2 }),
  },
  sourd_mort: {
    n: 4, make: (sr, r) => {
      const o = cry(sr, r, { dur: span(r, 0.8, 1.15), f0: [150, 118, 58], from: A, to: U, breath: 0.65, rough: 0.9, attack: 0.015, release: 0.6, mask: true, drive: 1.7 });
      grains(o, sr, r, { at: 0.35, dur: 0.4, count: 20, f: [220, 620], t: [0.015, 0.05], gain: 0.16, lean: 1, chirp: 0.8 });
      return finish(o, sr);
    },
  },
  /** Rugissement du fouisseur : deux gorges, terre et bave. */
  rugissement: {
    n: 4, make: (sr, r) => {
      const d = span(r, 0.75, 1), o = buf(sr, d + 0.1);
      const a = cry(sr, r, { dur: d, f0: [58, 92, 47], from: O, to: A, breath: 0.35, rough: 1, attack: 0.05, release: 0.35, mask: false, tract: 0.62, drive: 3.2 });
      const b = cry(sr, r, { dur: d * 0.9, f0: [310, 430, 190], from: A, to: E, breath: 0.6, rough: 1, attack: 0.08, release: 0.4, mask: false, tract: 0.85, drive: 2 });
      for (let i = 0; i < o.length; i++) o[i] = (a[i] ?? 0) + (b[i] ?? 0) * 0.3;
      burst(o, sr, r, { dur: d, type: 'lp', f: [180, 420, 120], q: 2, gain: 0.5, env: 'swell', peak: 0.3, crackle: 0.6 });
      return finish(drive(o, 1.4), sr);
    },
  },
  bete_plainte: {
    n: 4, make: (sr, r) => cry(sr, r, { dur: span(r, 0.22, 0.36), f0: [260, 380, 150], from: E, to: O, breath: 0.4, rough: 1, attack: 0.01, release: 0.18, mask: false, tract: 0.7, drive: 2.4 }),
  },
  flaire: {
    n: 3, make: (sr, r) => {
      const o = buf(sr, 0.6);
      for (let i = 0, t = 0; i < 4; i++, t += span(r, 0.1, 0.15)) burst(o, sr, r, { at: t, dur: 0.1, type: 'bp', f: [700, 1500, 1000], q: 2, gain: 1, env: 'swell', peak: 0.7 });
      return finish(resonate(o, sr, [[330, 5, 1], [980, 5, 0.7]], 0.4), sr, 0.8);
    },
  },
  chute_gravats: {
    n: 3, make: (sr, r) => {
      const o = buf(sr, 0.9);
      grains(o, sr, r, { at: 0, dur: 0.8, count: 40, f: [500, 3200], t: [0.005, 0.02], gain: 0.5, lean: 1.5 });
      burst(o, sr, r, { dur: 0.6, type: 'lp', f: [700, 400, 200], gain: 0.8, crackle: 0.7 });
      return finish(o, sr, 0.8);
    },
  },
});
