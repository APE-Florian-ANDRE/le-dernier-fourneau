/** Instruments de la musique : hauteurs exactes, bouclées quand elles doivent tenir. */
import { bar, buf, burst, drive, filter, finish, grains, makeLoop, modes, PLATE, resonate, span, Svf, TAU, thump, type Rnd } from '../dsp/core';
import { A, cry, O } from '../dsp/voice';
import { recipes } from './recipe';

export const hz = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12);
/** Hauteurs MIDI rendues ; la lecture transpose de 3 demi-tons au plus. */
export const BOW_NOTES = [36, 42, 48, 54, 60, 66, 72, 78] as const;
export const BAR_NOTES = [57, 64, 71, 78, 85] as const;
export const CHANT_NOTE = 45;

/** Onde en dents de scie adoucie (polyBLEP), sans repliement gênant. */
const saw = (p: number, d: number) => {
  let y = 2 * p - 1;
  if (p < d) { const t = p / d; y -= t + t - t * t - 1; } else if (p > 1 - d) { const t = (p - 1) / d; y -= t * t + t + t + 1; }
  return y;
};
/** Trois cordes frottées à l'unisson : attaque d'archet, vibrato tardif, colophane, caisse. */
function bowed(sr: number, r: Rnd, midi: number): Float32Array {
  const o = buf(sr, 4), f0 = hz(midi);
  for (let v = 0; v < 3; v++) {
    const det = 1 + (v - 1) * 0.0035 + span(r, -0.0008, 0.0008), rate = span(r, 4.7, 5.5), ph = r() * TAU;
    let p = r(), wob = 0;
    for (let i = 0; i < o.length; i++) {
      const t = i / sr;
      if ((i & 255) === 0) wob += ((r() * 2 - 1) * 0.0022 - wob) * 0.25;
      const vib = Math.sin(TAU * rate * t + ph) * 0.0042 * Math.min(1, Math.max(0, (t - 0.2) * 2));
      const d = f0 * det * (1 + vib + wob - 0.012 * Math.exp(-t * 26)) / sr;
      p += d; if (p >= 1) p -= 1;
      o[i]! += saw(p, d) * 0.33;
    }
  }
  const n = new Svf(sr, Math.min(4200, f0 * 7), 1.2);
  for (let i = 0; i < o.length; i++) { n.run(r() * 2 - 1); const t = i / sr; o[i] = o[i]! + n.bp * (0.05 + 0.4 * Math.exp(-t * 30)); }
  resonate(o, sr, [[275, 4, 0.7], [460, 5, 0.6], [710, 5, 0.35], [1250, 3, 0.35], [2500, 2.5, 0.3]], 0.35);
  filter(filter(o, sr, 'lp', Math.min(5200, 1700 + f0 * 4)), sr, 'hp', f0 * 0.6);
  return makeLoop(finish(o, sr, 0.8, 0), sr, 1.6, 4, 0.7);
}

export const TONES = recipes({
  archet: { n: BOW_NOTES.length, sr: 22050, loop: [1.6, 4], make: (sr, r, v) => bowed(sr, r, BOW_NOTES[v]!) },
  /** Lames de fer accordées, frappées au feutre. */
  lame: {
    n: BAR_NOTES.length, make: (sr, r, v) => {
      const o = buf(sr, 2.6), f = hz(BAR_NOTES[v]!);
      modes(o, sr, 0, [{ f, a: 1, t: 2.3 }, { f: f * 1.0016, a: 0.45, t: 2 }, { f: f * 2.756, a: 0.2, t: 0.6 }, { f: f * 5.404, a: 0.08, t: 0.2 }]);
      burst(o, sr, r, { dur: 0.02, type: 'bp', f: [1700, 1200, 800], q: 1, gain: 0.35 });
      return finish(o, sr, 0.8, 0.3);
    },
  },
  /** Bourdon : vielle de forge, quinte à vide sur ré grave. */
  bourdon: {
    n: 1, sr: 22050, loop: [2, 8], make: (sr, r) => {
      const o = buf(sr, 8), f = hz(38);
      for (const [k, g] of [[1, 0.5], [1.0024, 0.4], [1.4983, 0.28], [0.5, 0.35], [2.003, 0.12]] as const) {
        let p = r();
        for (let i = 0; i < o.length; i++) { const d = f * k / sr; p += d; if (p >= 1) p -= 1; o[i]! += saw(p, d) * g * (1 + 0.12 * Math.sin(TAU * (0.5 + k * 0.25) * i / sr)); }
      }
      resonate(filter(o, sr, 'lp', 620, 0.8), sr, [[146, 6, 0.6], [293, 7, 0.5], [440, 8, 0.3]], 0.7);
      return makeLoop(finish(o, sr, 0.8, 0), sr, 2, 8, 1.6);
    },
  },
  /** Voix graves massées pour le chef : chant sans paroles. */
  chant: {
    n: 1, sr: 22050, loop: [1.4, 3.9], make: (sr, r) => {
      const o = buf(sr, 4), h = hz(CHANT_NOTE);
      for (let v = 0; v < 4; v++) {
        const f = h * (v === 3 ? 0.5 : 1) * span(r, 0.994, 1.006);
        const c = cry(sr, r, { dur: 7.5, f0: [f, f, f], from: O, to: A, breath: 0.2, rough: 0.22, attack: 0.22, release: 0.5, mask: false, tract: 0.9 });
        for (let i = 0; i < o.length; i++) o[i]! += c[i]!;
      }
      return makeLoop(finish(o, sr, 0.8, 0), sr, 1.4, 3.9, 0.9);
    },
  },
  tambour: {
    n: 4, make: (sr, r) => {
      const o = buf(sr, 0.9), f = span(r, 62, 68);
      thump(o, sr, 0, f * 2.4, f * 0.8, 0.7, 1.5);
      modes(o, sr, 0, [{ f: f * 1.59, a: 0.4, t: 0.35 }, { f: f * 2.3, a: 0.25, t: 0.24 }, { f: f * 3.6, a: 0.12, t: 0.12 }]);
      burst(o, sr, r, { dur: 0.05, type: 'lp', f: [2200, 900, 400], gain: 0.9 });
      return finish(drive(finish(o, sr, 1), 1.6), sr);
    },
  },
  caisse: {
    n: 4, make: (sr, r) => {
      const o = buf(sr, 0.45), f = span(r, 150, 168);
      thump(o, sr, 0, f * 1.7, f, 0.18, 1);
      burst(o, sr, r, { dur: 0.16, type: 'bp', f: [1800, 1500, 1100], q: 0.7, gain: 1.1, crackle: 0.5 });
      return finish(o, sr);
    },
  },
  enclume: {
    n: 4, make: (sr, r) => {
      const o = buf(sr, 1);
      modes(o, sr, 0, bar(r, 587.3, 0.75, 0.5), 0.5);
      burst(o, sr, r, { dur: 0.015, type: 'hp', f: [3000, 2800, 2500], gain: 0.9 });
      return finish(o, sr, 0.85, 0.1);
    },
  },
  tole: {
    n: 3, make: (sr, r) => {
      const o = buf(sr, 0.8);
      modes(o, sr, 0, bar(r, 146.8, 0.5, 0.4, PLATE), 0.4);
      burst(o, sr, r, { dur: 0.12, type: 'bp', f: [2300, 1500, 900], q: 0.8, gain: 1.1 });
      thump(o, sr, 0, 160, 70, 0.2, 1);
      return finish(drive(finish(o, sr, 1), 2), sr);
    },
  },
  grelot: { n: 4, make: (sr, r) => { const o = buf(sr, 0.12); burst(o, sr, r, { dur: 0.07, type: 'hp', f: [5200, 5600, 6000], gain: 0.8 }); grains(o, sr, r, { at: 0, dur: 0.05, count: 6, f: [3500, 7000], t: [0.01, 0.03], gain: 0.4 }); return finish(o, sr, 0.7); } },
  /** Montée de tôle raclée avant une entrée. */
  raclement: {
    n: 2, make: (sr, r) => {
      const o = buf(sr, 1.8);
      burst(o, sr, r, { dur: 1.75, type: 'bp', f: [500, 1100, 3400], q: 5, gain: 1, env: 'swell', peak: 0.9, crackle: 0.45 });
      burst(o, sr, r, { dur: 1.75, type: 'bp', f: [820, 1900, 5100], q: 8, gain: 0.7, env: 'swell', peak: 0.93, crackle: 0.45 });
      return finish(o, sr, 0.8);
    },
  },
});
