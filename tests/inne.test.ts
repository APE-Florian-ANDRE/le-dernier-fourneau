/** Le don de naissance : le don que l'on prend le plus part avec le héros, et le don contraire ne s'offre plus. */
import { describe, expect, it } from 'vitest';
import type { DailyPlan, GiftId } from '../src/core/types';
import { HERO_IDS } from '../src/game/balance';
import { GIFT_IDS, GIFT_NAME, RECIPES } from '../src/game/cards';
import { cleared } from '../src/game/hivers';
import { AGAINST, BORN, BORN_RULE, BORN_TEXT, BORN_WAYS, cleanBorn, grown, offeredBorn, wornBorn } from '../src/game/inne';
import { marksOn } from '../src/game/portrait';
import { loadSave } from '../src/game/profile';
import { createGameProgress } from '../src/game/progress';
import { fakeWorld, MemoryStore } from './aide';

const open = () => { const { ctx } = fakeWorld(), store = new MemoryStore(), p = createGameProgress(ctx, store); p.setHero('oric'); return { p, store, v: p.profile }; };
const taken = (id: GiftId, level: number) => [{ id, level }];

describe('le don de naissance', () => {
  it('se compte à chaque carte prise, sans celle du départ, et s’offre quand un don domine', () => {
    const { v } = open(); expect(grown(v, 'oric', [], null)).toBeNull(); expect(v.innes.oric).toBeUndefined(); expect(grown(v, 'oric', taken('coeur', 1), 'coeur')).toBeNull(); expect(v.innes.oric).toBeUndefined();
    let nights = 0, got: GiftId | null = null; while (!got && nights < 20) { got = grown(v, 'oric', [{ id: 'souffle', level: 4 }, { id: 'coeur', level: 2 }], null); nights++; } expect(got).toBe('souffle'); expect(nights).toBe(BORN_RULE.from / 6); expect(offeredBorn(v, 'oric')).toBe('souffle'); expect(offeredBorn(v, 'brenna')).toBeNull();
  });
  it('gardé, il est dans la main au départ ; son contraire ne sort plus, ni l’arme qu’il reforge', () => {
    const { p, v, store } = open(); v.innes.oric = { n: { souffle: 30 } }; expect(p.setBorn('oric', 'poing')).toBe(false); expect(p.setBorn('oric', 'souffle')).toBe(true); expect(loadSave(store).profile.innes.oric).toEqual({ n: { souffle: 30 }, on: 'souffle' });
    const bare = p.stats().maxStamina; p.startRun('oric'); expect(p.run.gifts).toEqual([{ id: 'souffle', level: 1 }]); expect(p.stats().maxStamina).toBeGreaterThan(bare); expect(p.setBorn('oric', null)).toBe(false);
    for (let i = 0; i < 300; i++) for (const c of p.draw()) { expect(c.id).not.toBe('poing'); expect(c.id).not.toBe('lame_mere_fonte'); }
    p.endRun(false, 1); expect(p.setBorn('oric', null)).toBe(true); p.startRun('oric'); expect(p.run.gifts).toEqual([]); const seen = new Set<string>(); for (let i = 0; i < 300; i++) for (const c of p.draw()) seen.add(c.id); expect(seen.has('poing')).toBe(true); p.dispose();
  });
  it('pas au défi du jour : il est le même pour tous', () => {
    const { p, v } = open(); v.innes.oric = { n: { souffle: 30 }, on: 'souffle' }; p.startRun('oric', { day: 1, night: 2, oaths: {}, seed: 4 } as DailyPlan); expect(p.run.gifts).toEqual([]); p.run.gifts.push({ id: 'coeur', level: 5 }); p.endRun(true, 2); expect(v.innes.oric.n).toEqual({ souffle: 30 }); p.dispose();
  });
  it('chaque don ferme son contraire, et la carte nomme l’arme perdue', () => {
    expect([...BORN_WAYS].sort()).toEqual([...GIFT_IDS].sort());
    for (const g of BORN_WAYS) { const other = AGAINST[g]; expect(other).not.toBe(g); expect(AGAINST[other]).toBe(g); expect(BORN[g].text).toContain(GIFT_NAME[g].replace(/^Allonge$/, 'Allonge')); expect(BORN[g].cost).toContain(GIFT_NAME[other]); expect(BORN[g].cost).toContain(RECIPES.find((r) => r.gift === other)!.name); }
    for (const t of JSON.stringify([BORN, BORN_TEXT]).match(/"[^"]+"/g)!) { expect(t).not.toMatch(/[—–']/); expect(t).not.toMatch(/\d/); }
  });
  it('se relit, se voit au portrait, et s’oublie avec l’hiver', () => {
    expect(cleanBorn({ oric: { n: { souffle: 20, autre: 3 }, on: 'souffle' }, sifa: { n: { x: 1 }, on: 'x' }, brenna: 4 }, HERO_IDS)).toEqual({ oric: { n: { souffle: 20 }, on: 'souffle' } }); expect(cleanBorn(null, HERO_IDS)).toEqual({}); expect(cleared('affaires').innes).toEqual({});
    const { v } = open(); v.innes.oric = { n: { souffle: 30 }, on: 'souffle' }; expect(wornBorn(v, 'oric')).toBe('souffle'); expect(marksOn(v, 'oric').find((m) => m.what === 'Don de naissance')!.names).toEqual(['Souffle long']);
  });
});
