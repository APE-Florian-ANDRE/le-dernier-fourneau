/** Le repas : quand un héros mange au combat, l'habitude qu'il en garde, et ce qu'une provision lui rend. */
import { describe, expect, it } from 'vitest';
import type { FoeKind, HeroStats, MealWay } from '../src/core/types';
import { duelSheet } from '../src/game/arena';
import { HERO_BASE, HERO_IDS } from '../src/game/balance';
import { cleared } from '../src/game/hivers';
import { Pickups } from '../src/game/pickups';
import { marksOn } from '../src/game/portrait';
import { cleanSave } from '../src/game/profile';
import { createGameProgress } from '../src/game/progress';
import { ate, cleanMeals, eat, MEAL, MEAL_RULE, MEAL_TEXT, MEAL_WAYS, MEALS, offeredMeal, setMeal, wornMeal } from '../src/game/repas';
import { FakeFoe, fakeWorld, MemoryStore } from './aide';

const night = (o: Partial<Record<MealWay, number>>): Record<MealWay, number> => ({ faim: 0, pouce: 0, table: 0, ...o });
function scene(repas?: MealWay, hp = 0.6, gap: number | null = null, kind: FoeKind = 'rodeur') {
  const { ctx, foes } = fakeWorld(), st = { ...HERO_BASE.brenna, ...(repas && { repas }) } as HeroStats, did: string[] = [], arts: string[] = []; ctx.stats = () => st; const hero = ctx.player(); hero.position.set(0, 0, 0); hero.hp = st.maxHp * hp; hero.stamina = 5;
  if (gap !== null) { const f = new FakeFoe(ctx.bus, 0, 0, 1e4, kind); f.position.set(0, 0, gap + f.radius); foes.push(f); } ctx.bus.on('player:ate', (e) => { did.push(e.way); }); ctx.bus.on('player:art', (e) => { arts.push(e.id); }); return { ctx, foes, st, hero, did, arts };
}

describe('retenir', () => {
  it('presque à terre, au milieu d’eux ou loin d’eux ; entre les deux, rien', () => {
    const of = (hp: number, gap: number | null): string[] => { const s = scene(undefined, hp, gap); expect(eat(s.ctx)).toBe(1); expect(s.arts).toEqual([]); return s.did; };
    expect([of(0.2, 2), of(0.2, null), of(0.6, 2), of(0.6, null), of(0.6, 20), of(0.6, 7)]).toEqual([['faim'], ['faim'], ['pouce'], ['table'], ['table'], []]);
    const mild = scene(undefined, 0.6, 2); Object.assign(mild.foes[0]!, { mild: true }); eat(mild.ctx); expect(mild.did).toEqual(['table']);
  });
  it('la façon la plus fréquente s’offre, se garde et se rend', () => {
    const { profile: p } = cleanSave({}); expect(ate(p, 'sifa', night({}))).toBeNull(); expect(ate(p, 'sifa', night({ pouce: MEAL_RULE.from - 1 }))).toBeNull(); expect(setMeal(p, 'sifa', 'pouce')).toBe(false); expect(ate(p, 'sifa', night({ pouce: 1 }))).toBe('pouce'); expect(offeredMeal(p, 'sifa')).toBe('pouce'); expect(setMeal(p, 'sifa', 'pouce')).toBe(true); expect(wornMeal(p, 'sifa')).toBe('pouce'); expect(setMeal(p, 'sifa', null)).toBe(true);
    expect(cleanMeals({ oric: { n: { table: 9, autre: 3 }, on: 'table' }, ilse: 4 }, HERO_IDS)).toEqual({ oric: { n: { table: 9 }, on: 'table' } }); expect(JSON.stringify([MEALS, MEAL_TEXT])).not.toMatch(/[\d—–']/);
  });
  it('dans la partie : la nuit compte, le bilan l’annonce, l’arène l’ignore et l’hiver l’efface', () => {
    const { ctx } = fakeWorld(), g = createGameProgress(ctx, new MemoryStore()); g.setHero('oric'); g.startRun('oric'); for (let i = 0; i < 8; i++) ctx.bus.emit('player:ate', { way: 'table' }); expect(g.setMeal('oric', 'table')).toBe(false); expect(g.endRun(true, 1).repas).toBe('table');
    expect(g.setMeal('oric', 'table')).toBe(true); expect(g.stats().repas).toBe('table'); expect(marksOn(g.profile, 'oric').find((m) => m.what === 'Repas')!.names).toEqual(['À table']); g.setMeal('oric', null); expect(g.stats().repas).toBeUndefined(); g.dispose(); for (const id of HERO_IDS) expect(duelSheet(id).repas).toBeUndefined(); expect(cleared('affaires').repas).toEqual({});
  });
});

describe('manger', () => {
  it('chaque façon donne à son moment, et prend aux autres', () => {
    for (const [way, hp, gap] of [['faim', 0.2, 2], ['table', 0.6, 20]] as const) { const good = scene(way, hp, gap), bad = scene(way, 0.6, 2); expect(eat(good.ctx)).toBe(MEAL[way].more); expect(good.arts).toEqual([`repas_${way}`]); expect(eat(bad.ctx)).toBe(MEAL[way].less); expect(bad.arts).toEqual([]); }
    const near = scene('pouce', 0.6, 2), far = scene('pouce', 0.6, 20); expect([eat(near.ctx), eat(far.ctx)]).toEqual([MEAL.pouce.less, MEAL.pouce.less]); expect([near.hero.stamina, far.hero.stamina]).toEqual([5 + MEAL.pouce.breath, 5]); near.hero.stamina = near.st.maxStamina - 1; eat(near.ctx); expect(near.hero.stamina).toBe(near.st.maxStamina); expect(MEAL_WAYS).toHaveLength(3);
  });
  it('une provision ramassée rend ce que dit le repas', () => {
    const healed = (repas?: MealWay): number => { const s = scene(repas, 0.6); let got = 0; Object.assign(s.hero, { heal: (n: number) => { got += n; } }); const p = new Pickups(s.ctx, () => undefined); (p as unknown as { feed(at: unknown, h: number): void }).feed(s.hero.position.clone(), 1); for (let i = 0; i < 120 && !got; i++) p.update(1 / 30, i / 30); p.dispose(); return got; };
    const plain = healed(); expect(plain).toBeGreaterThan(0); expect(healed('table')).toBeCloseTo(plain * MEAL.table.more); expect(healed('faim')).toBeCloseTo(plain * MEAL.faim.less);
  });
});
