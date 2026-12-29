import * as THREE from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Card } from '../src/core/types';
import { HERO_BASE, xpToNext } from '../src/game/balance';
import { VIGIL, VIGIL_PAYS } from '../src/game/challenge';
import { CHEST_GEAR, EVENT_COST, UPGRADES } from '../src/game/economy';
import { BROKEN_KEY, cleanSave, defaultProfile, loadSave, SAVE_KEY, writeSave } from '../src/game/profile';
import { ProgressImpl } from '../src/game/progress';
import { defeatHint, emptyLog } from '../src/game/report';
import { FakeFoe, fakeWorld, makeRun, MemoryStore } from './aide';

afterEach(() => { vi.restoreAllMocks(); });
const setup = (seed = 1) => {
  const world = fakeWorld(seed); const store = new MemoryStore(); const p = new ProgressImpl(world.ctx, store);
  world.setStats(() => p.stats());
  const slay = (n: number): void => { for (let i = 0; i < n; i++) { const f = new FakeFoe(world.ctx.bus, 0, 0, 1); world.ctx.bus.emit('foe:death', { foe: f, point: f.position }); } };
  return { ...world, store, p, slay };
};
const card = (id: Card['id'], kind: Card['kind']): Card => ({ id, kind, name: '', text: '', level: 1, lastSlot: false });

describe('nuit', () => {
  it('renommée : plusieurs niveaux d’un coup, reste conservé', () => {
    const { p, ctx } = setup(); const up = vi.fn(); ctx.bus.on('level:up', up);
    p.startRun('brenna'); p.addXp(xpToNext(1) + xpToNext(2) + 1);
    expect(up).toHaveBeenCalledTimes(2); expect(p.run).toMatchObject({ level: 3, xp: 1, xpNext: xpToNext(3) });
  });
  it('les abattus rapportent or et victimes, seulement pendant la nuit', () => {
    const { p, ctx } = setup(); const f = new FakeFoe(ctx.bus, 0, 0, 1, 'enclume');
    ctx.bus.emit('foe:death', { foe: f, point: f.position }); expect(p.run.kills).toBe(0);
    p.startRun('oric'); ctx.bus.emit('foe:death', { foe: f, point: f.position }); expect(p.run).toMatchObject({ kills: 1, gold: 6 });
  });
  it('les dons changent les valeurs dans le même objet, et Cœur soigne', () => {
    const { p, heal } = setup(); p.startRun('brenna'); const s = p.stats(); const { maxHp, damage } = s;
    p.pick(card('coeur', 'gift')); p.pick(card('poing', 'gift'));
    expect(p.stats()).toBe(s); expect(s.maxHp).toBe(maxHp + 14); expect(s.damage).toBeCloseTo(damage * 1.12); expect(heal).toHaveBeenCalledWith(14);
  });
  it('la Lame de la Mère-Fonte enflamme les coups', () => {
    const { p, ctx } = setup(); const forged = vi.fn(); ctx.bus.on('unique:forged', forged);
    p.startRun('sifa'); for (let i = 0; i < 4; i++) p.pick(card('arme_heros', 'weapon')); p.pick(card('poing', 'gift'));
    expect(p.stats().flaming).toBe(false); p.pick(card('lame_mere_fonte', 'unique'));
    expect(p.stats().flaming).toBe(true); expect(forged).toHaveBeenCalledOnce();
  });
  it('relances et bannissement sont comptés ; la carte bannie ne revient plus', () => {
    const { p } = setup(5); p.startRun('brenna'); const hand = p.draw(); const out = hand[1]; if (!out) throw new Error();
    const next = p.banish(out); expect(next).toHaveLength(3); expect(next?.[0]).toBe(hand[0]); expect(next?.[2]).toBe(hand[2]);
    expect(p.banish(hand[0] as Card)).toBeNull();
    expect(p.reroll()).toHaveLength(3); expect(p.reroll()).toHaveLength(3); expect(p.reroll()).toBeNull();
    for (let i = 0; i < 100; i++) expect(p.draw().some((c) => c.id === out.id)).toBe(false);
  });
  it('bilan : or versé une fois, record, nuit suivante ouverte', () => {
    const { p } = setup(); p.startRun('brenna'); p.update(200, 0);
    const r = p.endRun(true, 1); expect(r).toMatchObject({ won: true, record: true, gold: 50 }); expect(r.hint).toBeUndefined();
    expect(p.profile).toMatchObject({ gold: 50, nightsWon: 1, best: { 1: 200 } });
    p.endRun(true, 1); expect(p.profile.gold).toBe(50);
    p.startRun('brenna'); p.update(300, 0); expect(p.endRun(true, 1).record).toBe(false); expect(p.profile.best[1]).toBe(200);
  });
  it('carnet : blessures par espèce, même après la mort du tireur, remis à zéro chaque nuit', () => {
    const { p, ctx } = setup(), at = new THREE.Vector3(), foe = (id: number, kind: string) => ctx.bus.emit('foe:spawn', { foe: { id, kind } as never });
    const hurt = (source: number, amount: number, result: 'hit' | 'blocked' | 'parried') => ctx.bus.emit('player:hurt', { amount, from: at, dir: 'left', result, source });
    p.startRun('brenna'); foe(1, 'rodeur'); foe(2, 'arbaletrier'); hurt(1, 10, 'hit'); hurt(2, 25.4, 'hit'); hurt(1, 4, 'blocked'); hurt(1, 0, 'blocked'); hurt(1, 0, 'parried'); ctx.bus.emit('player:dodge', { way: 'cote' }); ctx.bus.emit('player:perfect', { at });
    expect(p.endRun(true, 1).notes).toEqual({ wounds: [{ kind: 'arbaletrier', lost: 25 }, { kind: 'rodeur', lost: 14 }], blocked: 1, wrongSide: 1, parried: 1, dodged: 1, perfect: 1 });
    p.startRun('brenna'); expect(p.endRun(true, 1).notes).toBeUndefined();
  });
  it('défaite : conseil selon ce qui s’est passé', () => {
    const { p, ctx } = setup(); p.startRun('brenna'); ctx.bus.emit('player:death', { by: 'enclume' });
    expect(p.endRun(false, 4).hint).toMatch(/cercle rouge/); expect(p.profile.nightsWon).toBe(0);
    const base = { ...emptyLog(), blocked: 9 };
    const hints = [defeatHint({ ...base, exhausted: 3 }, makeRun()), defeatHint({ ...base, wrongSide: 5 }, makeRun()), defeatHint(emptyLog(), makeRun()), defeatHint(base, makeRun()), defeatHint({ ...base, parried: 1 }, makeRun())];
    expect(new Set(hints).size).toBe(5);
    // Les boutons de la souris peuvent être échangés, et le héros peut être une femme.
    const all = [...hints, ...(['arbaletrier', 'enclume', 'fouisseur', 'sonneur'] as const).map((killer) => defeatHint({ ...base, killer }, makeRun()))]; for (const t of all) expect(t).not.toMatch(/clic droit|abattu|[—–']/);
  });
});

describe('village', () => {
  it('boutique : prix croissant, refus sans or, plafond', () => {
    const { p } = setup(); expect(p.buy('trempe')).toBe(false); p.profile.gold = 1e5; const before = p.stats().damage;
    let last = 0; const u = UPGRADES[0]; if (!u) throw new Error();
    for (let i = 0; i < u.max; i++) { const { price } = p.shop()[0] ?? { price: 0 }; expect(price).toBeGreaterThan(last); last = price; expect(p.buy(u.id)).toBe(true); }
    expect(p.buy(u.id)).toBe(false); expect(p.buy('inconnu')).toBe(false); expect(p.stats().damage).toBeCloseTo(before * 1.2);
  });
  it('coffre : payant, puis doublon remboursé', () => {
    const { p } = setup(); expect(p.openChest()).toBeNull(); p.profile.gold = 1e6;
    for (let i = 0; i < 400; i++) expect(p.openChest()).not.toBeNull();
    expect(p.profile.gear).toHaveLength(CHEST_GEAR.length); expect(new Set(p.profile.gear).size).toBe(CHEST_GEAR.length);
    const gold = p.profile.gold; const loot = p.openChest(); expect(loot?.text).toMatch(/déjà/); expect(p.profile.gold).toBeLessThan(gold);
  });
  it('marchand : rabais jusqu’à la nuit suivante', () => {
    const { p, slay } = setup(); const full = p.shop()[0]?.price ?? 0; p.village.event = 'marchand_ambulant'; expect(p.villageEvent()?.choices).toHaveLength(2);
    p.resolveEvent(0); expect(p.shop()[0]?.price).toBeLessThan(full); expect(p.villageEvent()).toBeNull();
    p.startRun('brenna'); slay(10); p.endRun(false, 1); expect(p.shop()[0]?.price).toBe(full);
  });
  it('blessé : reste ouvert sans or, puis bénit une seule nuit', () => {
    const { p, slay } = setup(); p.village.event = 'blesse_du_col'; p.resolveEvent(0); expect(p.villageEvent()).not.toBeNull();
    p.profile.gold = EVENT_COST; p.resolveEvent(0); expect(p.profile.gold).toBe(0);
    p.startRun('brenna'); expect(p.stats().maxHp).toBe(HERO_BASE.brenna.maxHp + 15); slay(10); p.endRun(false, 1);
    p.startRun('brenna'); expect(p.stats().maxHp).toBe(HERO_BASE.brenna.maxHp);
  });
  describe('nuit quittée aussitôt', () => {
    const ready = () => { const s = setup(); s.p.village.blessed = true; s.p.village.discount = true; s.p.save(); return { ...s, kept: () => { const { village: v } = loadSave(s.store); return [v.blessed, v.discount]; } }; };
    const cloak = HERO_BASE.brenna.maxHp + 15;
    it('cotte et rabais intacts, sauvegarde comprise ; plusieurs allers-retours n’apportent rien', () => {
      const { p, kept, slay } = ready(), before = structuredClone(p.village), { gold, shards } = p.profile;
      for (let i = 0; i < 3; i++) { p.startRun('brenna'); expect(p.stats().maxHp).toBe(cloak); expect(p.endRun(false, 1).prepared).toBeUndefined(); expect(kept()).toEqual([true, true]); expect(p.village).toEqual(before); }
      expect(p.profile).toMatchObject({ gold, shards });
      p.startRun('brenna'); slay(9); p.endRun(false, 1); expect(kept()).toEqual([true, true]);
    });
    it('dix Sourds abattus, victoire ou veille payée : tout est consommé', () => {
      for (const [won, night, kills, waves] of [[false, 1, 10, 0], [true, 1, 0, 0], [false, VIGIL, 0, VIGIL_PAYS]] as const) {
        const { p, kept, slay, ctx } = ready(); p.startRun('brenna'); slay(kills); for (let i = 0; i < waves; i++) ctx.bus.emit('wave:end', { index: i });
        p.endRun(won, night); expect(kept()).toEqual([false, false]); p.startRun('brenna'); expect(p.stats().maxHp).toBe(HERO_BASE.brenna.maxHp);
      }
    });
    it('une mort garde ses règles : cotte resservie si l’on retente, jamais rendue en plus', () => {
      const { p, kept, hero } = ready(); p.startRun('brenna'); hero.alive = false; expect(p.endRun(false, 1).prepared).toBe(true); hero.alive = true; expect(kept()).toEqual([false, false]);
      p.startRun('brenna'); expect(p.stats().maxHp).toBe(cloak); expect(p.endRun(false, 1).prepared).toBeUndefined(); expect(kept()).toEqual([false, false]);
      p.startRun('brenna'); expect(p.stats().maxHp).toBe(HERO_BASE.brenna.maxHp);
    });
  });
  it('fête du feu : un coffre offert', () => {
    const { p } = setup(); p.village.event = 'fete_du_feu'; p.resolveEvent(0); expect(p.chestPrice()).toBe(0); expect(p.openChest()).not.toBeNull(); expect(p.chestPrice()).toBeGreaterThan(0);
  });
  it('les événements n’arrivent qu’après la première nuit, sans répétition immédiate', () => {
    const { p } = setup(9); for (let i = 0; i < 20; i++) p.rollVillageEvent(); expect(p.villageEvent()).toBeNull();
    p.profile.nightsWon = 1; let last = ''; const seen = new Set<string>();
    for (let i = 0; i < 100; i++) { p.rollVillageEvent(); const e = p.villageEvent(); if (!e) continue; expect(e.id).not.toBe(last); last = e.id; seen.add(e.id); p.resolveEvent(1); }
    expect(seen.size).toBe(3);
  });
});

describe('sauvegarde', () => {
  it('aller-retour fidèle, réglages partagés avec ctx', () => {
    const { p, store, ctx } = setup(); p.profile.gold = 77; p.profile.gear.push('fil_argent'); ctx.settings.fov = 95; p.village.freeChests = 2; p.save();
    const s = loadSave(store); expect(s.profile).toEqual(p.profile); expect(s.village).toEqual(p.village); expect(p.profile.settings).toBe(ctx.settings);
  });
  it('données illisibles : départ propre et copie gardée', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const store = new MemoryStore(); store.setItem(SAVE_KEY, '{"gold":12'); expect(loadSave(store).profile).toEqual(defaultProfile()); expect(store.getItem(BROKEN_KEY)).toBe('{"gold":12');
  });
  it('champs aberrants : chacun retombe sur une valeur sûre', () => {
    for (const v of [null, 3, 'x', [], [1], { gold: 'beaucoup' }]) expect(cleanSave(v).profile).toEqual(defaultProfile());
    const { profile: q, village } = cleanSave({
      gold: -5, hero: 'inconnu', nightsWon: 99, best: { 1: 80, 2: 'a', 9: 4, 3: -1 }, upgrades: { trempe: 50, triche: 9, plastron: 1.9 }, gear: ['fil_argent', 'fil_argent', 4, 'faux'],
      settings: { fov: 1e9, blood: 'vert', shake: 0.3, volume: Number.NaN }, village: { event: 'faux', freeChests: 500 },
    });
    expect(q).toMatchObject({ gold: 0, hero: 'brenna', nightsWon: 5, best: { 1: 80 }, upgrades: { trempe: 5, plastron: 1 }, gear: ['fil_argent'] });
    expect(q.settings).toMatchObject({ fov: 115, blood: 'full', shake: 0.5, sway: false, volume: 0.8 }); expect(village).toMatchObject({ event: null, freeChests: 9 });
  });
  it('stockage interdit : on joue quand même', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const bad = { getItem: () => { throw new Error('non'); }, setItem: () => { throw new Error('non'); } };
    expect(writeSave(bad, loadSave(bad))).toBe(false); expect(writeSave(null, loadSave(null))).toBe(false);
  });
});
