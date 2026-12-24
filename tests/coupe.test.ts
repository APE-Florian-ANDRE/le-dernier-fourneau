/** La Coupe des Braises : tirage, trempes, gains. Pur. */
import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../src/core/math';
import { CHAMPIONS, duelSheet, settleCup } from '../src/game/arena';
import { HERO_IDS } from '../src/game/balance';
import { advance, CUP, newCup, temper, TEMPER_IDS, tempered, temperView, TEMPERS } from '../src/game/cup';
import { cleanSave } from '../src/game/profile';

const IDS = CHAMPIONS.map((c) => c.id);
describe('Coupe des Braises', () => {
  it('quatre champions distincts, du plus indulgent au plus rude, et des tirages variés', () => {
    const all = new Set<string>();
    for (let s = 1; s <= 200; s++) {
      const { field } = newCup(IDS, mulberry32(s)), ranks = field.map((id) => IDS.indexOf(id));
      expect(field).toHaveLength(CUP.bouts); expect(ranks).toEqual([...new Set(ranks)].sort((a, b) => a - b)); all.add(field.join());
    }
    expect(all.size).toBeGreaterThan(55);
  });
  it('deux trempes à chaque pause, jamais les mêmes ; seule une trempe proposée se prend', () => {
    const rng = mulberry32(4), c = newCup(IDS, rng), seen: string[] = [];
    for (let i = 0; i < 3; i++) {
      expect(advance(c, rng)).toBe(false); expect(c.offer).toHaveLength(2); seen.push(...c.offer);
      expect(temper(c, TEMPER_IDS.find((t) => !c.offer.includes(t))!)).toBe(false); expect(c.bout).toBe(i);
      const id = c.offer[i % 2]!; expect(temper(c, id)).toBe(true); expect(temper(c, id)).toBe(false); expect(c.bout).toBe(i + 1);
    }
    expect(new Set(seen).size).toBe(6); expect(c.held).toHaveLength(3); expect(advance(c, rng)).toBe(true); expect(c.offer).toEqual([]);
  });
  it('chaque trempe donne et prend, sans toucher au rythme des coups ni à la fiche de départ', () => {
    for (const hero of HERO_IDS) for (const id of TEMPER_IDS) {
      const base = duelSheet(hero), copy = { ...base }, st = tempered(base, [id]); expect(base).toEqual(copy); expect(st).not.toEqual(base); expect(st.swingTime).toBe(base.swingTime); expect(st.armor).toBe(base.armor);
      const v = temperView(id, hero); expect(v.good && v.bad).toBeTruthy(); expect(`${v.name}${v.good}${v.bad}`).not.toMatch(/['—]/);
    }
    for (const t of Object.values(TEMPERS)) expect(Object.keys(t.mul).length).toBeGreaterThan(1);
    expect(temperView('manche', 'sifa').good).toContain('Traits'); expect(temperView('manche', 'oric').good).toContain('Allonge');
  });
  it('paie chaque combat gagné, la Coupe une fois ; égalité et défaite ne paient rien', () => {
    const { profile: p } = cleanSave({}), rng = mulberry32(9), c = newCup(IDS, rng), gold = p.gold, shards = p.shards;
    expect(settleCup(p, c, null, rng)).toMatchObject({ view: { bout: 1, over: null, offer: [] } }); expect(p.gold).toBe(gold);
    for (let i = 0; i < 3; i++) { const r = settleCup(p, c, true, rng); expect(r).toMatchObject({ reward: '20 or', view: { bout: i + 1, of: 4, over: null } }); expect(r.view.next).toBeTruthy(); temper(c, c.offer[0]!); }
    expect(settleCup(p, c, true, rng)).toMatchObject({ reward: '100 or, 1 éclat de scorie', view: { over: 'gagnee', next: null, offer: [] } });
    expect(p).toMatchObject({ gold: gold + 160, shards: shards + 1, arena: { cups: 1, beaten: [] } });
    expect(settleCup(p, newCup(IDS, rng), false, rng)).toMatchObject({ view: { over: 'perdue', offer: [] } }); expect(p.gold).toBe(gold + 160);
  });
});
