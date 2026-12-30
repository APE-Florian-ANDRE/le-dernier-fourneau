/** La vague de trop : une nuit et un bien par partie, jamais ailleurs, et rien d'inventé à la relecture. */
import { describe, expect, it } from 'vitest';
import type { DailyPlan } from '../src/core/types';
import { NIGHTS } from '../src/foes/nights';
import { cleanRecall, lootOf, LOOTS, RECALL, RECALL_SAID, recallLine, recallNews, recallNight, recallWave } from '../src/game/rappel';
import { cleanTale } from '../src/game/tale';
import { createGameProgress } from '../src/game/progress';
import { fakeWorld, MemoryStore } from './aide';

const lots = Array.from({ length: 300 }, (_, i) => i + 1);
describe('la vague de trop', () => {
  it('tombe la deuxième, la troisième ou la quatrième nuit, et emporte l’un des trois biens', () => {
    expect([...new Set(lots.map(recallNight))].sort()).toEqual([2, 3, 4]); expect(new Set(lots.map(lootOf)).size).toBe(LOOTS.length);
    for (const l of LOOTS) { expect(Object.values(l.got)).toEqual([RECALL.matter]); expect(l.line + l.back + l.gone).not.toMatch(/[\d—–']/); }
  });
  it('n’amène que des Sourds que cette nuit a déjà montrés, plus serrés que sa dernière vague', () => {
    expect(recallWave(1)).toBeNull(); expect(recallWave(5)).toBeNull(); const end = (w: { groups: { delay: number }[] }): number => Math.max(...w.groups.map((x) => x.delay));
    for (const n of [2, 3, 4]) { const w = recallWave(n)!, all = NIGHTS.slice(0, n).flatMap((x) => x.waves.flatMap((y) => y.groups.map((q) => q.kind))); for (const q of w.groups) expect(all).toContain(q.kind); expect(end(w)).toBeLessThan(end(NIGHTS[n - 1]!.waves.at(-1)!)); }
  });
  it('ni au défi du jour, ni en expédition, ni hors d’une nuit, ni deux fois', () => {
    const p = createGameProgress(fakeWorld().ctx, new MemoryStore()), n = recallNight(p.village.lot); expect(p.recallable(n)).toBeNull(); p.startRun('oric'); expect(p.recallable(n)).not.toBeNull(); expect(p.recallable(n === 2 ? 3 : 2)).toBeNull();
    p.startRun('oric', { day: 1, night: n, oaths: {} } as unknown as DailyPlan); expect(p.recallable(n)).toBeNull(); p.startRun('oric', undefined, true); expect(p.recallable(n)).toBeNull();
    p.startRun('oric'); p.village.tale.rappel = { did: 'laisse' }; expect(p.recallable(n)).toBeNull();
  });
  it('se raconte au journal, et se relit', () => {
    expect(recallLine(undefined, 4)).toBeNull(); expect(recallLine({ did: 'repris' }, 4)).toEqual({ title: RECALL_SAID.quest, text: lootOf(4).back, state: 'unique' }); expect(recallNews('perdu', 4)).toEqual([RECALL_SAID.fell, lootOf(4).gone]);
    for (const did of ['repris', 'perdu', 'laisse'] as const) expect(cleanTale({ rappel: { did } }).rappel).toEqual({ did }); for (const v of [null, 3, {}, { did: 1 }]) { expect(cleanRecall(v)).toBeNull(); expect('rappel' in cleanTale({ rappel: v })).toBe(false); }
  });
});
