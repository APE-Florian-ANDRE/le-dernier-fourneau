/** Chaque partie a son tirage : même premier trajet pour tous, puis chacun son chemin. */
import { describe, expect, it } from 'vitest';
import { CURIOS, curioOf } from '../src/game/curios';
import { posted } from '../src/game/errands';
import { cleanSave, fateOf, loadSave, LOTS, SAVE_KEY } from '../src/game/profile';
import { createGameProgress } from '../src/game/progress';
import { surpriseOf } from '../src/game/surprises';
import { fakeWorld, MemoryStore } from './aide';

const game = (lot?: number, store = new MemoryStore()) => { const { ctx } = fakeWorld(); if (lot) ctx.lot = () => lot; return { store, p: createGameProgress(ctx, store) }; };
const night = (p: ReturnType<typeof game>['p']): void => { p.startRun('brenna'); p.endRun(true, 1); };

describe('tirage d’une partie', () => {
  it('le premier trajet est le même pour tous, retour compris ; ensuite, chacun le sien', () => {
    const [a, b] = [game(41).p, game(970).p]; expect([a.fate, a.roadFate]).toEqual([b.fate, b.roadFate]); night(a); night(b); expect(a.roadFate).toBe(0); expect(b.roadFate).toBe(0); expect(a.fate).toBe(42); expect(b.fate).toBe(971);
    a.comeHome(); expect(a.roadFate).toBe(42);
  });
  it('il est donné une seule fois, et se garde', () => {
    let n = 100; const { ctx } = fakeWorld(), s = new MemoryStore(); ctx.lot = () => n++; const p = createGameProgress(ctx, s); night(p); p.comeHome(); night(p); expect(p.village.lot).toBe(100); expect(createGameProgress(ctx, s).village.lot).toBe(100);
  });
  it('une partie déjà commencée reçoit le sien en s’ouvrant', () => { const { store, p } = game(); night(p); expect(p.village.lot).toBe(0); expect(game(77, store).p.village.lot).toBe(77); });
  it('deux parties ne se suivent pas : trouvailles, avis et imprévus diffèrent, sans rien perdre du tour complet', () => {
    const seen = (lot: number): string => Array.from({ length: 12 }, (_, i) => { const f = fateOf({ lot }, i + 1); return [curioOf(f).curio.id, posted(f)[0], surpriseOf(f, 5, 'brenna')?.what.title].join(); }).join('|');
    expect(new Set(Array.from({ length: 40 }, (_, i) => seen(1 + i * 7919))).size).toBe(40);
    for (const lot of [1, 12345, LOTS]) expect(new Set(Array.from({ length: CURIOS.length * 2 }, (_, i) => curioOf(fateOf({ lot }, i + 1)).curio.id)).size).toBe(CURIOS.length);
  });
  it('se relit, et une valeur absurde ne casse rien', () => {
    expect(cleanSave({ village: { lot: 5120 } }).village.lot).toBe(5120); for (const lot of [-4, 1e12, 'x', null]) { const v = cleanSave({ village: { lot } }).village.lot; expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThanOrEqual(LOTS); }
    const s = new MemoryStore(); s.setItem(SAVE_KEY, '{}'); expect(loadSave(s).village.lot).toBe(0);
  });
});
