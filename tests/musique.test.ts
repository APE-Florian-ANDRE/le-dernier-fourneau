/** Musique du village : l'air se complète et les voix reviennent, nuit après nuit. */
import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../src/core/math';
import { MOODS } from '../src/audio/music/moods';
import { Score, type Note } from '../src/audio/music/score';
import { AIR, knownBars, ROAD } from '../src/audio/music/theme';

const play = (nights: number, bars: number, seed = 7): Note[][] => { const s = new Score(mulberry32(seed)); return Array.from({ length: bars }, () => s.next('village', 0, nights)); };
const voices = (l: Note[][]): string[] => [...new Set(l.flat().map((n) => (n.part === 'drums' ? n.drum! : n.part)))].sort();

describe('musique du village', () => {
  it('l’air tient dans la mesure et dans la gamme, et finit sur la tonique', () => {
    const { steps, scale } = MOODS.village; expect(AIR).toHaveLength(8); expect(ROAD).toHaveLength(8);
    for (const bar of AIR) { let at = 0; for (const [s, d, k] of bar) { expect(s).toBe(at); at += d; expect(k).toBeGreaterThanOrEqual(6); expect(k).toBeLessThan(12); } expect(at).toBe(steps); }
    expect(AIR[7]![0]![2] % scale.length).toBe(0);
  });
  it('chaque nuit tenue ajoute une voix ou une phrase, et n’en retire aucune', () => {
    const at = [0, 1, 2, 3, 4, 5].map((n) => ({ who: voices(play(n, 64)), bars: knownBars(n), notes: play(n, 8).flat().length }));
    expect(at[0]!.who).toEqual(['lead', 'pad']); expect(at[5]!.who).toEqual(['bars', 'chant', 'enclume', 'grelot', 'lead', 'pad', 'tambour']);
    for (let i = 1; i < 6; i++) { for (const v of at[i - 1]!.who) expect(at[i]!.who).toContain(v); expect(at[i]!.bars).toBeGreaterThanOrEqual(at[i - 1]!.bars); expect(at[i]!.notes, `nuit ${i}`).toBeGreaterThan(at[i - 1]!.notes); }
  });
  it('l’air ouvre chaque retour, coupé là où le village l’a oublié, puis alterne', () => {
    for (const nights of [0, 1, 3, 5]) for (const seed of [1, 2, 3]) {
      const heard = play(nights, 8, seed).map((b) => b.filter((n) => n.part === 'lead' || n.part === 'bars').length > 0);
      expect(heard).toEqual(AIR.map((_, i) => i < knownBars(nights)));
    }
    const s = new Score(mulberry32(4)), first = (): number[] => s.next('village', 0, 5).filter((n) => n.part === 'lead' && n.pan > 0).map((n) => n.midi), a = first(); for (let i = 1; i < 16; i++) s.next('village', 0, 5); expect(first()).toEqual(a);
    s.next('village', 0, 5); s.reset(); expect(first()).toEqual(a);
  });
  it('hors du village, les nuits tenues ne changent rien ; une valeur folle non plus', () => {
    for (const m of ['calm', 'combat', 'boss', 'dawn'] as const) { const run = (n: number): Note[] => { const s = new Score(mulberry32(3)); return Array.from({ length: 16 }, () => s.next(m, 0.6, n)).flat(); }; expect(run(0)).toEqual(run(5)); }
    for (const n of [-3, 99, 2.6]) expect(knownBars(n)).toBeGreaterThan(1);
  });
});
