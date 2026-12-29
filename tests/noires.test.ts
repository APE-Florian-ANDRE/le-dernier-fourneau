/** La braise noire : la carte de trop, son prix jusqu'à l'aube, puis ce que l'on en fait quand elle ne s'éteint plus. */
import { describe, expect, it } from 'vitest';
import type { Card, HeroId, NoireId, Profile } from '../src/core/types';
import { mulberry32 } from '../src/core/math';
import { ARMOR_CAP, HERO_BASE } from '../src/game/balance';
import { dailyPlan } from '../src/game/daily';
import { burnt, CLEAN, cleanHands, cleanNoires, EMBER, keptNoire, NOIRE, NOIRE_IDS, NOIRE_NEED, noireDue, noireLine, NOIRES, omen, settle } from '../src/game/noires';
import { createGameProgress } from '../src/game/progress';
import { computeStats } from '../src/game/stats';
import { fakeWorld, MemoryStore } from './aide';

const HERO_IDS: readonly HeroId[] = ['brenna', 'oric', 'sifa', 'ilse'];
const book = (): Pick<Profile, 'noires'> => ({ noires: {} });
function game(won = 1) { const { ctx } = fakeWorld(), store = new MemoryStore(), p = createGameProgress(ctx, store); p.profile.nightsWon = won; return { ctx, store, p }; }
/** Joue des nuits jusqu'à ce qu'une braise noire se montre. */
function meet(g: ReturnType<typeof game>, h: HeroId = 'brenna'): { hand: Card[]; dark: Card } {
  for (let n = 0; n < 40; n++) {
    (g.p.village as { turn: number }).turn = n + 1; g.p.startRun(h);
    for (let l = 1; l <= NOIRE.level + NOIRE.spread; l++) { g.p.run.level = l; const hand = g.p.draw(), dark = hand.find((c) => c.kind === 'noire'); if (dark) return { hand, dark }; }
    g.p.endRun(true, 1);
  }
  throw new Error('aucune braise noire');
}

describe('dans la main', () => {
  it('vient en plus des trois autres, une seule fois par nuit, et ne se bannit ni ne se relance', () => {
    const g = game(), { hand, dark } = meet(g); expect(hand).toHaveLength(4); expect(hand.at(-1)).toBe(dark); expect(dark.cost).toBe(NOIRES[dark.id as NoireId].cost);
    expect(g.p.banish(dark)).toBeNull(); expect(g.p.reroll()!.at(-1)).toBe(dark); expect(g.p.draw().some((c) => c.kind === 'noire')).toBe(false);
  });
  it('jamais avant la première nuit tenue, ni au défi du jour', () => {
    const see = (won: number, daily: boolean): number => { const g = game(won); let n = 0; for (let t = 1; t < 25; t++) { (g.p.village as { turn: number }).turn = t; g.p.startRun('oric', daily ? dailyPlan(t) : undefined); for (let l = 1; l < 9; l++) { g.p.run.level = l; if (g.p.draw().some((c) => c.kind === 'noire')) n++; } g.p.endRun(false, 1); } return n; };
    expect(see(0, false)).toBe(0); expect(see(3, true)).toBe(0); expect(see(3, false)).toBeGreaterThan(5);
  });
  it('change le héros jusqu’à l’aube, et compte une fois la nuit finie', () => {
    const g = game(), { dark } = meet(g), id = dark.id as NoireId, before = { ...g.p.stats() }; g.p.pick(dark); expect(g.p.run.noire).toBe(id); expect(g.p.stats()).not.toEqual(before); expect(g.p.profile.noires).toEqual({});
    expect(g.p.endRun(false, 1).noire).toEqual({ id, lit: false }); expect(g.p.profile.noires.brenna).toEqual({ n: 1, last: id }); expect(g.p.run.noire).toBeUndefined(); expect(g.p.stats()).toEqual(before); g.p.startRun('brenna'); expect(g.p.run.noire).toBeUndefined();
  });
  it('n’est prise que si elle a été montrée', () => { const g = game(); g.p.startRun('oric'); g.p.pick({ kind: 'noire', id: 'faim', name: '', text: '', level: 1, lastSlot: false }); expect(g.p.run.noire).toBeUndefined(); });
  it('celle d’un autre héros ne vient jamais, et jamais la même deux fois de suite', () => {
    const rng = mulberry32(7); for (const h of HERO_IDS) { const seen = new Set<NoireId>(), p = book(); p.noires[h] = { n: 1, last: 'faim' }; for (let i = 0; i < 300; i++) { const o = omen(p, h, rng); if (!o) continue; seen.add(o.id); expect(NOIRES[o.id].hero ?? h).toBe(h); expect(o.level).toBeGreaterThanOrEqual(NOIRE.level); expect(o.level).toBeLessThan(NOIRE.level + NOIRE.spread); } expect(seen.size).toBe(4); expect(seen.has('faim')).toBe(false); }
  });
});

describe('quand elle ne s’éteint plus', () => {
  const lit = (g: ReturnType<typeof game>): void => { g.p.profile.noires.brenna = { n: NOIRE_NEED, last: 'cendre' }; g.p.setHero('brenna'); };
  it('la troisième attend au foyer, et plus aucune ne vient d’ici là', () => {
    const p = book(); expect(burnt(p, 'ilse', 'faim')).toBe(false); expect(burnt(p, 'ilse', 'hampe')).toBe(false); expect(noireDue(p, 'ilse')).toBeNull(); expect(burnt(p, 'ilse', 'hate')).toBe(true); expect(noireDue(p, 'ilse')).toBe('hate'); expect(noireLine(p, 'ilse')).toMatchObject({ state: 'encours' });
    expect(keptNoire(p, 'ilse')).toBeNull(); const rng = mulberry32(3); for (let i = 0; i < 50; i++) expect(omen(p, 'ilse', rng)).toBeNull(); expect(noireDue(p, 'oric')).toBeNull(); expect(settle(p, 'oric', true)).toBe(false);
  });
  it('gardée, elle est là chaque nuit, avec son prix', () => {
    const g = game(); lit(g); const dmg = g.p.stats().damage, guard = g.p.stats().guardEfficiency; expect(g.p.ember).toBe('cendre'); expect(g.p.settleEmber(true)).toBe(true); expect(g.p.settleEmber(false)).toBe(false); expect(g.p.ember).toBeNull();
    expect(g.p.stats().damage).toBeCloseTo(dmg * 0.93); expect(g.p.stats().guardEfficiency).toBeCloseTo(guard * 1.4); expect(() => meet(g)).toThrow('aucune'); g.p.setHero('oric'); expect(keptNoire(g.p.profile, 'oric')).toBeNull();
    expect(createGameProgress(fakeWorld().ctx, g.store).profile.noires.brenna).toEqual({ n: NOIRE_NEED, last: 'cendre', kept: true });
  });
  it('rendue au feu, elle laisse les mains plus libres', () => {
    const g = game(); g.p.startRun('brenna'); const { rerolls, banishes } = g.p.run; g.p.endRun(true, 1); lit(g); expect(g.p.settleEmber(false)).toBe(true); expect(cleanHands(g.p.profile, 'brenna')).toBe(true); g.p.startRun('brenna'); expect(g.p.settleEmber(true)).toBe(false);
    expect([g.p.run.rerolls, g.p.run.banishes]).toEqual([rerolls + CLEAN, banishes + CLEAN]); g.p.endRun(true, 1); g.p.startRun('brenna', dailyPlan(1)); expect([g.p.run.rerolls, g.p.run.banishes]).toEqual([rerolls, banishes]);
  });
});

describe('les règles et les textes', () => {
  it('chacune donne et prend, sur tous les héros qui la trouvent', () => {
    for (const id of NOIRE_IDS) for (const h of HERO_IDS) { if ((NOIRES[id].hero ?? h) !== h) continue; const a = { ...HERO_BASE[h] }, b = { ...a }; NOIRES[id].apply(b); const moved = (Object.keys(a) as (keyof typeof a)[]).filter((k) => a[k] !== b[k]); expect(moved, `${id} ${h}`).toHaveLength(2); expect(b.armor).toBeLessThanOrEqual(ARMOR_CAP); expect(b.maxHp).toBeGreaterThan(50); }
    for (const h of HERO_IDS) expect(NOIRE_IDS.filter((id) => NOIRES[id].hero === h)).toHaveLength(1);
    const g = game(), out = computeStats({ ...HERO_BASE.oric }, { hero: 'oric', run: g.p.run, upgrades: {}, equipped: {}, gearLevels: {}, blessed: false, noire: 'faim' }); expect(out.maxHp).toBe(Math.round(HERO_BASE.oric.maxHp * 0.75));
  });
  it('se relit, et ce qui n’a pas de sens s’oublie', () => {
    expect(cleanNoires({ brenna: { n: 9, last: 'faim', kept: false }, oric: { n: 1, last: 'cendre' }, sifa: { n: 1, last: 'corde', kept: true }, ilse: { n: 0, last: 'faim' } }, HERO_IDS)).toEqual({ brenna: { n: 3, last: 'faim', kept: false }, sifa: { n: 1, last: 'corde' } }); for (const v of [null, 3, { brenna: 4 }, { brenna: { n: 'x', last: 'faim' } }]) expect(cleanNoires(v, HERO_IDS)).toEqual({});
  });
  it('ni tiret long, ni apostrophe droite, ni chiffre dans les réponses', () => { for (const k of Object.values(NOIRES).flatMap((d) => [d.name, d.text, d.cost])) expect(k).not.toMatch(/[—–']/); for (const k of [...EMBER.ask, EMBER.keep, EMBER.give, EMBER.kept, EMBER.given]) expect(k).not.toMatch(/[\d—–']/); });
});
