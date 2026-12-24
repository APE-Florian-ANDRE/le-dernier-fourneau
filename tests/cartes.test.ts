import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../src/core/math';
import type { GiftId, RunState, WeaponId } from '../src/core/types';
import { MAX_GIFTS, MAX_LEVEL, MAX_WEAPONS } from '../src/game/balance';
import { applyCard, drawCards, GIFT_IDS, giftLevel, makeCard, readyUniques, RECIPES, WEAPON_IDS, weaponLevel } from '../src/game/cards';
import { makeRun } from './aide';

const w = (id: WeaponId, level: number) => ({ id, level, cooldown01: 0 });
const g = (id: GiftId, level: number) => ({ id, level });
const valid = (run: RunState, seed: number) => {
  const cards = drawCards(run, 'brenna', mulberry32(seed));
  expect(new Set(cards.map((c) => c.id)).size).toBe(cards.length);
  for (const c of cards) {
    expect(c.name && c.text).toBeTruthy();
    const copy = structuredClone(run);
    expect(applyCard(copy, c), `${c.id} est inutile`).toBe(true);
    expect(copy).not.toEqual(run);
  }
  return cards;
};

describe('tirage', () => {
  it('300 nuits entières sans carte inutile, jusqu’à épuisement', () => {
    for (let s = 0; s < 300; s++) {
      const run = makeRun(); const rng = mulberry32(s);
      let turns = 0;
      for (;;) {
        const cards = valid(run, s * 97 + turns);
        if (!cards.length) break;
        const c = cards[Math.floor(rng() * cards.length)]; if (c) applyCard(run, c);
        expect(run.weapons.length).toBeLessThanOrEqual(MAX_WEAPONS); expect(run.gifts.length).toBeLessThanOrEqual(MAX_GIFTS);
        expect(++turns).toBeLessThan(60);
      }
      expect(run.weapons.every((k) => k.level === MAX_LEVEL)).toBe(true); expect(run.gifts.every((k) => k.level === MAX_LEVEL)).toBe(true);
    }
  });
  it('propose une nouvelle arme tant que l’arsenal est vide', () => {
    for (let s = 0; s < 200; s++) expect(drawCards(makeRun(), 'oric', mulberry32(s)).some((c) => c.kind === 'weapon' && c.id !== 'arme_heros')).toBe(true);
  });
  it('propose toujours un renforcement une fois l’équipement lancé', () => {
    const run = makeRun({ weapons: [w('arme_heros', 2), w('javelots', 1)], gifts: [g('coeur', 1)] });
    for (let s = 0; s < 200; s++) expect(drawCards(run, 'sifa', mulberry32(s)).some((c) => c.level > 1)).toBe(true);
  });
  it('la carte garantie n’est pas toujours à la même place', () => {
    const seen = new Set<number>();
    for (let s = 0; s < 80; s++) seen.add(drawCards(makeRun(), 'brenna', mulberry32(s)).findIndex((c) => c.kind === 'weapon' && c.id !== 'arme_heros'));
    expect(seen.size).toBe(3);
  });
  it('exclut les cartes bannies et évite celles de la main précédente', () => {
    for (let s = 0; s < 100; s++) {
      const first = drawCards(makeRun(), 'brenna', mulberry32(s)); const avoid = new Set(first.map((c) => c.id));
      const next = drawCards(makeRun(), 'brenna', mulberry32(s + 1), { banned: new Set(['chaines']), avoid });
      expect(next).toHaveLength(3); expect(next.some((c) => c.id === 'chaines' || avoid.has(c.id))).toBe(false);
    }
  });
  it('signale le dernier emplacement', () => {
    const run = makeRun({ weapons: [w('arme_heros', 1), w('javelots', 1), w('chaines', 1)] });
    expect(makeCard(run, 'braseros', 'brenna').lastSlot).toBe(true); expect(makeCard(run, 'javelots', 'brenna').lastSlot).toBe(false);
  });
  it('nomme l’arme selon le héros', () => { expect(new Set((['brenna', 'oric', 'sifa', 'ilse'] as const).map((h) => makeCard(makeRun(), 'arme_heros', h).name)).size).toBe(4); });
});

describe('textes selon le héros', () => {
  const texts = (hero: 'brenna' | 'oric' | 'sifa') => [makeCard(makeRun(), 'allonge', hero).text, ...[0, 1, 2, 3, 4].map((l) => makeCard(makeRun({ weapons: [w('arme_heros', l)] }), 'arme_heros', hero).text)];
  it('à l’arc, l’allonge presse le trait ; Brenna et Oric gardent leurs phrases', () => {
    const b = texts('brenna'), s = texts('sifa'); expect(texts('oric')).toEqual(b);
    expect(b[0]).toBe('Allonge de l’arme +8 %, portée de l’arsenal +7 %.'); expect(b[3]).toBe('Dégâts +15 %, allonge accrue.');
    expect(s[0]).toBe('Traits 8 % plus rapides et plus tendus, portée de l’arsenal +7 %.'); expect(s[3]).toBe('Dégâts +15 %, traits plus rapides.');
    expect(s.filter((_, i) => i !== 0 && i !== 3)).toEqual(b.filter((_, i) => i !== 0 && i !== 3)); for (const t of s) expect(t).not.toMatch(/allonge/i);
  });
  it('les autres armes de Sifa gardent leur niveau 3', () => { expect(makeCard(makeRun({ weapons: [w('javelots', 2)] }), 'javelots', 'sifa').text).toBe('Deux javelots par lancer.'); });
});

describe('uniques', () => {
  for (const r of RECIPES) it(`${r.name} : proposée dès que la recette est prête, une seule fois`, () => {
    const early = makeRun({ weapons: [w(r.weapon, 4)], gifts: [g(r.gift, 1)] });
    expect(readyUniques(early)).toHaveLength(0);
    expect(readyUniques(makeRun({ weapons: [w(r.weapon, 5)] }))).toHaveLength(0);
    const run = makeRun({ weapons: [w(r.weapon, 5)], gifts: [g(r.gift, 1)] });
    for (let s = 0; s < 50; s++) expect(drawCards(run, 'brenna', mulberry32(s))[0]?.id).toBe(r.id);
    const c = drawCards(run, 'brenna', mulberry32(1))[0]; if (!c) throw new Error('main vide');
    expect(applyCard(run, c)).toBe(true); expect(run.weapons[0]?.unique).toBe(r.id);
    expect(applyCard(run, c)).toBe(false); expect(readyUniques(run)).toHaveLength(0);
  });
  it('trois recettes prêtes remplissent la main', () => {
    const run = makeRun({ weapons: [w('arme_heros', 5), w('braseros', 5), w('javelots', 5)], gifts: [g('poing', 1), g('coeur', 1), g('pas_leger', 1)] });
    expect(drawCards(run, 'brenna', mulberry32(3)).map((c) => c.kind)).toEqual(['unique', 'unique', 'unique']);
  });
  it('refuse de dépasser les limites', () => {
    const run = makeRun({ weapons: WEAPON_IDS.slice(0, 4).map((i) => w(i, 5)), gifts: GIFT_IDS.slice(0, 4).map((i) => g(i, 5)) });
    expect(applyCard(run, { kind: 'weapon', id: 'carreaux', name: '', text: '', level: 1, lastSlot: false })).toBe(false);
    expect(applyCard(run, { kind: 'gift', id: 'souffle', name: '', text: '', level: 6, lastSlot: false })).toBe(false);
    expect(weaponLevel(run, 'carreaux')).toBe(0); expect(giftLevel(run, 'souffle')).toBe(5);
  });
});
