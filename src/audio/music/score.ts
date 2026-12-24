/** Composition : une mesure de notes à la fois. Pur, sans navigateur. Tout est tiré au sort dans le cadre du climat :
 *  un motif naît à chaque section de huit mesures, revient varié, puis disparaît. */
import type { Rnd } from '../dsp/core';
import { MOODS, type Playing } from './moods';
import { AIR, JOINS, knownBars, ROAD } from './theme';

export type Part = 'pad' | 'lead' | 'bars' | 'drums' | 'chant';
export type Drum = 'tambour' | 'caisse' | 'enclume' | 'tole' | 'grelot' | 'raclement';
export interface Note { part: Part; drum?: Drum; step: number; dur: number; midi: number; vel: number; pan: number }

interface Cell { step: number; dur: number; move: number }
const ROOT = 50;
const pick = <T>(r: Rnd, l: readonly T[]): T => l[Math.floor(r() * l.length)]!;

/** Répartition la plus régulière possible de `hits` frappes sur `steps` pas. */
export function euclid(hits: number, steps: number, turn: number): boolean[] {
  return Array.from({ length: steps }, (_, i) => { const j = (i + turn) % steps; return (j * hits) % steps < hits; });
}

export class Score {
  private road: readonly number[] = [0];
  private a: Cell[] = []; private b: Cell[] = [];
  private register = 0; private hammer: boolean[] = []; private bells: boolean[] = []; private ghost: boolean[] = [];
  private bar = 0; private degree = 7;
  /** Au village, une section sur deux dit l'air ; la première, toujours : c'est lui qui accueille. */
  private sections = 0; private air = false;

  constructor(private r: Rnd) {}
  /** Repart en tête de section : appelé à chaque changement de climat. */
  reset(): void { this.bar = this.sections = 0; this.degree = 7; }

  private motif(m: Playing): Cell[] {
    const { steps, busy } = MOODS[m], r = this.r, quick = m === 'combat' || m === 'boss', unit = quick ? 2 : 4, out: Cell[] = [];
    let s = r() < 0.7 ? 0 : unit;
    const keep = Math.min(1, busy * unit / steps * 1.15);
    while (s < steps) {
      const len = Math.min(steps - s, unit * (r() < keep ? 1 : r() < 0.6 ? 2 : 3));
      if (r() < 0.86) out.push({ step: s, dur: len, move: r() < 0.72 ? pick(r, [-1, 1, -1, 1, 0]) : pick(r, [-3, -2, 2, 3, 4]) });
      s += len;
    }
    return out.length ? out : [{ step: 0, dur: steps, move: 0 }];
  }
  private section(m: Playing): void {
    const { steps, roads } = MOODS[m], r = this.r;
    this.road = pick(r, roads); this.a = this.motif(m); this.b = this.motif(m); this.register = r() < 0.5 ? 0 : 1;
    this.hammer = euclid(m === 'boss' ? pick(r, [3, 5]) : pick(r, [3, 5, 6]), steps, pick(r, [0, 0, 2, 3]));
    this.bells = euclid(pick(r, [2, 3]), steps, pick(r, [2, 4, 6]));
    this.ghost = euclid(pick(r, [7, 9]), steps, pick(r, [0, 1, 3]));
    this.air = m === 'village' && this.sections++ % 2 === 0;
    if (this.air) this.road = ROAD;
  }
  private pitch(m: Playing, degree: number): number {
    const s = MOODS[m].scale, n = s.length, o = Math.floor(degree / n);
    return ROOT + o * 12 + s[((degree % n) + n) % n]!;
  }
  /** `heat` (0 à 1) : pression du combat, ouvre les couches une à une. `nights` (0 à 5) : nuits tenues, qui rendent ses voix au village. */
  next(m: Playing, heat: number, nights = 5): Note[] {
    const spec = MOODS[m], out: Note[] = [], pos = this.bar % 8;
    if (pos === 0) this.section(m);
    this.bar++;
    const root = this.road[pos]!, prev = pos > 0 ? this.road[pos - 1]! : -1, n = spec.scale.length;
    if (spec.chant > 0 && (m !== 'village' || nights >= JOINS.chant)) { if (pos % 2 === 0) out.push({ part: 'chant', step: 0, dur: spec.steps * 2 - 1, midi: this.pitch(m, root) - 12 + (root > 3 ? -12 : 0), vel: m === 'village' ? 0.6 : 0.8, pan: 0 }); }
    this.pads(m, out, root, prev, n);
    if (this.air) this.tune(out, pos, nights); else this.melody(m, out, pos, root, n, heat, nights);
    this.percussion(m, out, pos, heat, nights);
    return out;
  }
  private pads(m: Playing, out: Note[], root: number, prev: number, n: number): void {
    const { steps } = MOODS[m], r = this.r;
    const fifth = root + Math.round(n * 0.57), low = this.pitch(m, root) - 12;
    if (m === 'combat' || m === 'boss') {
      // Cordes graves en coups d'archet serrés : elles suivent le marteau.
      for (let s = 0; s < steps; s += 2) {
        const hit = this.hammer[s] || this.hammer[s + 1];
        out.push({ part: 'pad', step: s, dur: 1.5, midi: low + (hit && s > 0 && r() < 0.18 ? 12 : 0), vel: hit ? 0.85 : 0.42, pan: -0.25 });
      }
      out.push({ part: 'pad', step: 0, dur: steps, midi: this.pitch(m, fifth), vel: 0.34, pan: 0.3 });
      return;
    }
    if (root === prev && r() < 0.5) return;
    out.push({ part: 'pad', step: 0, dur: steps * 1.15, midi: low, vel: 0.7, pan: -0.3 },
      { part: 'pad', step: r() < 0.4 ? 2 : 0, dur: steps * 1.1, midi: this.pitch(m, fifth), vel: 0.5, pan: 0.25 });
    if (r() < 0.6) out.push({ part: 'pad', step: 4, dur: steps, midi: this.pitch(m, root + n + (r() < 0.5 ? 2 : 1)), vel: 0.32, pan: 0.1 });
  }
  /** L'air, jusqu'où le village s'en souvient. Les lames reprennent la seconde moitié, une seconde corde suit une tierce plus bas. */
  private tune(out: Note[], pos: number, nights: number): void {
    if (pos >= knownBars(nights)) return;
    const r = this.r, both = nights >= JOINS.chant;
    for (const [step, dur, degree] of AIR[pos]!) {
      const vel = (step === 0 ? 0.85 : 0.65) * (0.92 + 0.12 * r()), midi = this.pitch('village', degree), bars = nights >= JOINS.bars && (pos >= 4 || both);
      if (!bars || both) out.push({ part: 'lead', step, dur: dur * 1.02, midi, vel, pan: 0.12 });
      if (bars) out.push({ part: 'bars', step, dur: 12, midi: midi + 12, vel: vel * (both ? 0.6 : 0.9), pan: 0.35 });
      if (nights >= JOINS.second) out.push({ part: 'lead', step, dur: dur * 1.02, midi: this.pitch('village', degree - 2), vel: vel * 0.5, pan: -0.3 });
    }
    this.degree = AIR[pos]!.at(-1)![2];
  }
  private melody(m: Playing, out: Note[], pos: number, root: number, n: number, heat: number, nights: number): void {
    const spec = MOODS[m], r = this.r, calm = m !== 'combat' && m !== 'boss';
    // Forme A A' B A : une respiration à la fin de chaque moitié.
    const cell = pos === 4 || pos === 5 ? this.b : this.a, iron = m !== 'village' || nights >= JOINS.bars,
      // Avant la première nuit, la corde se tait une mesure sur deux.
      rest = m === 'village' && !iron ? pos % 2 === 1 : calm ? pos === 3 || pos === 7 : heat < 0.35 && pos % 4 > 1;
    const onBars = calm && iron && (this.register === 1 || m === 'village' && pos % 4 < 2);
    let d = this.degree;
    const target = root + n * (1 + (onBars ? 1 : 0));
    d = target + ((d - target) % 3);
    if (!rest || r() < 0.2) for (const c of cell) {
      const strong = c.step === 0;
      d = strong ? target + pick(r, [0, 2, Math.round(n * 0.57)]) : d + c.move;
      if (d > target + 6) d -= 3; else if (d < target - 3) d += 3;
      if (!strong && r() < 0.1) continue;
      out.push({ part: onBars ? 'bars' : 'lead', step: c.step, dur: onBars ? 12 : c.dur * (calm ? 1.05 : 0.8), midi: this.pitch(m, d), vel: (strong ? 0.85 : 0.6) * (0.85 + 0.2 * r()), pan: onBars ? 0.35 : 0.12 });
    }
    this.degree = d;
    // Scintillement des lames de fer, clairsemé.
    if (calm && iron && r() < 0.55) for (let s = 0; s < spec.steps; s++) if (this.bells[s] && r() < 0.6) out.push({ part: 'bars', step: s, dur: 12, midi: this.pitch(m, root + n * 2 + pick(r, [0, 2, 4])), vel: 0.26 + 0.14 * r(), pan: -0.4 });
  }
  private percussion(m: Playing, out: Note[], pos: number, heat: number, nights: number): void {
    const { steps } = MOODS[m], r = this.r;
    const hit = (drum: Drum, step: number, vel: number, pan = 0) => out.push({ part: 'drums', drum, step, dur: 1, midi: 0, vel: vel * (0.9 + 0.2 * r()), pan });
    if (m === 'village') {
      if (nights < JOINS.drums) return;
      if (pos % 2 === 0) hit('tambour', 0, 0.5); if (r() < 0.4) hit('grelot', 8, 0.5, 0.4);
      if (nights < JOINS.forge) return;
      // Les forges ont repris : l'enclume répond au tambour, les grelots font tourner les trois temps.
      if (pos % 2 === 1) { hit('enclume', 4, 0.2, 0.45); hit('enclume', 8, 0.13, 0.45); }
      hit('grelot', 4, 0.26, -0.4); if (pos % 4 === 3) hit('tambour', 8, 0.3);
      return;
    }
    if (m === 'dawn') { if (pos % 2 === 0) hit('tambour', 0, 0.5); if (r() < 0.4) hit('grelot', 8, 0.5, 0.4); return; }
    if (m === 'calm') {
      hit('tambour', 0, 0.75); if (r() < 0.5) hit('tambour', 3, 0.35);
      if (pos % 4 === 2) hit('enclume', 8, 0.22, 0.45);
      if (pos === 7) hit('tole', 12, 0.25, -0.4);
      return;
    }
    const back = m === 'boss' ? [4, 10] : [4, 12];
    for (let s = 0; s < steps; s++) {
      if (s === 0 || this.hammer[s]) hit('tambour', s, s === 0 ? 1 : 0.72, -0.1);
      if (back.includes(s) && heat > 0.12) hit('enclume', s, 0.5, 0.3);
      if (heat > 0.3 && this.ghost[s] && !back.includes(s)) hit('caisse', s, 0.22 + 0.22 * r(), 0.2);
      if (heat > 0.5 && s % 2 === 0) hit('grelot', s, s % 4 === 0 ? 0.28 : 0.45, -0.45);
    }
    if (heat > 0.3) for (const s of back) hit('caisse', s, 0.7, 0.1);
    if (pos === 0 || (heat > 0.7 && pos === 4)) hit('tole', 0, 0.7, -0.35);
    if (pos === 3 || pos === 7) for (let s = steps - 4; s < steps; s++) hit(s % 2 ? 'caisse' : 'tambour', s, 0.5 + (s - steps + 4) * 0.14, (s % 2 ? 0.3 : -0.3));
    if (pos === 7) hit('raclement', Math.max(0, steps - 13), 0.35, 0.4);
  }
}
