/** Équipement : une pièce par emplacement, niveaux, ensembles, doublons, vieilles sauvegardes. */
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import type { GearSetId } from '../src/core/types';
import { HERO_BASE } from '../src/game/balance';
import { dressUp, GEAR, GEAR_MAX, SET_IDS, setCount, SLOTS, SURGE } from '../src/game/economy';
import { cleanSave, loadSave } from '../src/game/profile';
import { ProgressImpl } from '../src/game/progress';
import { QuestBook } from '../src/game/quests';
import { fakeWorld, MemoryStore } from './aide';

const ORIGINAL = ['gants_suie', 'ceinture_mineur', 'gourde_etain', 'guetres_laine', 'bourse_percee', 'brassard_cuivre', 'poignee_os', 'insigne_garde', 'sablier_brun', 'carnet_lise', 'eclat_mere_fonte', 'plaque_ancienne', 'fil_argent'];
function setup() {
  const { ctx, heal } = fakeWorld(3), store = new MemoryStore(), p = new ProgressImpl(ctx, store), base = HERO_BASE.brenna;
  const view = (id: string) => p.gear().items.find((i) => i.id === id)!;
  const wear = (set: GearSetId, n = 3): void => { for (const g of GEAR.filter((k) => k.set === set).slice(0, n)) { p.profile.gear.push(g.id); p.equip(g.id); } };
  return { ctx, store, p, base, heal, view, wear };
}

describe('données', () => {
  it('trois choix par emplacement, treize pièces d’origine, trois ensembles de trois emplacements distincts', () => {
    for (const s of SLOTS) expect(GEAR.filter((g) => g.slot === s).length).toBeGreaterThanOrEqual(3);
    for (const id of ORIGINAL) expect(GEAR.some((g) => g.id === id)).toBe(true); expect(new Set(GEAR.map((g) => g.id)).size).toBe(GEAR.length);
    for (const s of SET_IDS) { const l = GEAR.filter((g) => g.set === s); expect(l).toHaveLength(3); expect(new Set(l.map((g) => g.slot)).size).toBe(3); }
    expect(GEAR.find((g) => g.id === 'eclat_mere_fonte')?.text).toBe('Dégâts +7 %, PV maximum +8.');
    // Une pièce ne sait pas qui la porte : son texte doit rester vrai à l'arc.
    const reach = GEAR.filter((g) => g.bonus.reach); expect(reach.map((g) => g.id)).toContain('poignee_os'); for (const g of reach) expect(g.text).toContain('(à l’arc : traits plus rapides)');
    expect(GEAR.find((g) => g.id === 'poignee_os')?.text).toBe('Allonge +5 % (à l’arc : traits plus rapides).');
    expect(GEAR.find((g) => g.id === 'fil_argent')?.text).toBe('Fenêtre de parade allongée de 0,03 s.');
  });
});

describe('porter et améliorer', () => {
  it('seule la pièce portée agit, une par emplacement ; on peut la retirer', () => {
    const { ctx, p, base, store } = setup(); const seen = vi.fn(); ctx.bus.on('gear:equip', seen);
    p.profile.gear.push('gants_suie', 'brassard_cuivre'); expect(p.equip('fil_argent')).toBe(false); expect(p.equip('faux')).toBe(false);
    p.equip('gants_suie'); expect(p.stats().damage).toBeCloseTo(base.damage * 1.03);
    p.equip('brassard_cuivre'); expect(p.stats()).toMatchObject({ damage: base.damage, armor: base.armor + 0.03 }); expect(p.profile.equipped).toEqual({ mains: 'brassard_cuivre' }); expect(loadSave(store).profile.equipped).toEqual({ mains: 'brassard_cuivre' });
    p.equip('brassard_cuivre'); expect(p.stats().armor).toBe(base.armor); expect(p.profile.equipped).toEqual({});
    expect(seen).toHaveBeenLastCalledWith({ id: 'brassard_cuivre', slot: 'mains', on: false });
    p.startRun('brenna'); expect(p.equip('gants_suie')).toBe(false); expect(p.improveGear('gants_suie')).toBe(false);
  });
  it('niveaux : prix en or et en éclats, +25 % chacun, plafond', () => {
    const { p, base, view } = setup(); p.profile.gear.push('ceinture_mineur'); p.equip('ceinture_mineur');
    expect(view('fil_argent')).toMatchObject({ owned: false, cost: null }); expect(p.improveGear('ceinture_mineur')).toBe(false);
    p.profile.gold = 1e4; expect(p.improveGear('ceinture_mineur')).toBe(false); expect(p.profile.gold).toBe(1e4); p.profile.shards = 1e3;
    let last = 0;
    for (let l = 1; l < GEAR_MAX; l++) { const c = view('ceinture_mineur').cost!; expect(c.gold).toBeGreaterThan(last); last = c.gold; const { gold, shards } = p.profile; expect(p.improveGear('ceinture_mineur')).toBe(true); expect(p.profile).toMatchObject({ gold: gold - c.gold, shards: shards - c.shards }); }
    expect(view('ceinture_mineur')).toMatchObject({ level: 5, cost: null, text: 'PV maximum +12.' }); expect(p.improveGear('ceinture_mineur')).toBe(false); expect(p.stats().maxHp).toBe(base.maxHp + 12);
  });
  it('coffre : une pièce neuve se porte si la place est libre, un doublon rend or et éclats', () => {
    const { p } = setup(); p.profile.gold = 1e6; const a = p.openChest()!; expect(p.profile.equipped[a.slot!]).toBe(a.id); expect(a.shards).toBeUndefined();
    for (let i = 0; i < 300; i++) { const { gold, shards } = p.profile, price = p.chestPrice(), l = p.openChest()!; expect(p.profile.shards - shards).toBe(l.shards ?? 0); if (l.shards) { expect(l.shards).toBe({ commun: 1, rare: 2, 'précieux': 4 }[l.rarity]); expect(p.profile.gold).toBeLessThan(gold); expect(price).toBeGreaterThan(0); } }
    expect(p.profile.equipped[a.slot!]).toBe(a.id);
  });
});

describe('ensembles', () => {
  it('paliers lus sur la fiche', () => {
    const { p, base, wear } = setup(); wear('sourd', 2); expect(p.gear().sets.find((s) => s.id === 'sourd')).toMatchObject({ have: 2, tiers: [{ need: 2, on: true }, { need: 3, on: false }] });
    expect(p.stats().maxHp).toBe(base.maxHp + 6 + 10); expect(setCount(p.profile.equipped, 'fondeur')).toBe(0);
  });
  it('fondeur : la compétence embrase les coups, un temps', () => {
    const { ctx, p, wear } = setup(); wear('fondeur'); ctx.bus.emit('player:skill', { name: '', duration: 1 }); expect(p.stats().flaming).toBe(false);
    p.startRun('brenna'); expect(p.stats().flaming).toBe(false); ctx.bus.emit('player:skill', { name: '', duration: 1 }); expect(p.stats().flaming).toBe(true);
    p.update(SURGE.flameTime - 0.1, 0); expect(p.stats().flaming).toBe(true); p.update(0.2, 0); expect(p.stats().flaming).toBe(false);
  });
  it('guetteur : parade et esquive parfaite donnent de la vivacité', () => {
    const { ctx, p, wear } = setup(); wear('guetteur'); p.startRun('brenna'); const { speed, swingTime } = p.stats();
    ctx.bus.emit('player:hurt', { amount: 0, from: new THREE.Vector3(), dir: 'left', result: 'blocked' }); expect(p.stats().speed).toBe(speed);
    ctx.bus.emit('player:hurt', { amount: 0, from: new THREE.Vector3(), dir: 'left', result: 'parried' }); expect(p.stats().speed).toBeGreaterThan(speed); expect(p.stats().swingTime).toBeCloseTo(swingTime * 0.88);
    p.update(SURGE.swiftTime + 0.1, 0); expect(p.stats().speed).toBe(speed); ctx.bus.emit('player:perfect', { at: new THREE.Vector3() }); expect(p.stats().speed).toBeGreaterThan(speed);
    p.endRun(false, 1); expect(p.stats().speed).toBe(speed);
  });
  it('sourd : l’armure suit l’élan', () => {
    const { ctx, p, wear } = setup(); wear('sourd'); p.startRun('brenna'); const { armor } = p.stats();
    ctx.bus.emit('player:combo', { count: 26, tier: 3, lost: false }); expect(p.stats().armor).toBeCloseTo(armor + 0.09); ctx.bus.emit('player:combo', { count: 14, tier: 2, lost: true }); expect(p.stats().armor).toBeCloseTo(armor + 0.06);
  });
});

describe('vieilles sauvegardes', () => {
  it('la meilleure pièce est portée, les autres lui valent des niveaux ; force voisine', () => {
    const { profile: q } = cleanSave({ gear: ORIGINAL });
    expect(q.equipped).toEqual({ arme: 'eclat_mere_fonte', torse: 'plaque_ancienne', mains: 'fil_argent', ceinture: 'ceinture_mineur', pieds: 'guetres_laine', talisman: 'insigne_garde' });
    expect(q.gearLevels).toEqual({ eclat_mere_fonte: 2, fil_argent: 3, ceinture_mineur: 3, insigne_garde: 3 }); expect(q.gear).toHaveLength(13);
    const store = new MemoryStore(); store.setItem('fourneau.v1', JSON.stringify({ gear: ORIGINAL })); const s = new ProgressImpl(fakeWorld().ctx, store).stats(), b = HERO_BASE.brenna;
    // Avant : dégâts +10 %, PV +14, 9 points d'armure.
    expect(s.damage / (b.damage * 1.1)).toBeGreaterThan(0.98); expect(s.maxHp / (1 - s.armor)).toBeGreaterThan((b.maxHp + 14) / (1 - b.armor - 0.09));
    expect(cleanSave(JSON.parse(JSON.stringify(q))).profile).toEqual(q);
  });
  it('tenue vidée exprès respectée, valeurs aberrantes écartées', () => {
    expect(cleanSave({ gear: ['fil_argent'], equipped: {} }).profile.equipped).toEqual({}); expect(dressUp([])).toEqual({ equipped: {}, gearLevels: {} });
    const { profile: q } = cleanSave({ gear: ['fil_argent', 'gants_suie'], equipped: { arme: 'fil_argent', mains: 'gants_suie', pieds: 'guetres_laine', torse: 4 }, gearLevels: { fil_argent: 80, gants_suie: 'x', plaque_ancienne: 3 } });
    expect(q.equipped).toEqual({ mains: 'gants_suie' }); expect(q.gearLevels).toEqual({ fil_argent: 5 });
  });
});

it('quête rendue : récompense appliquée une fois, jamais en pleine nuit', () => {
  const { p, store } = setup(); const claim = vi.spyOn(QuestBook.prototype, 'claim').mockReturnValue({ thanks: 'Merci.', reward: { gold: 20, shards: 3, gear: 'fil_argent', chests: 1 } });
  p.startRun('brenna'); expect(p.claimQuest('x')).toBeNull(); expect(claim).not.toHaveBeenCalled(); p.endRun(false, 1);
  expect(p.claimQuest('x')).toBe('Merci.'); expect(p.profile).toMatchObject({ gold: 20, shards: 3, equipped: { mains: 'fil_argent' } }); expect(p.village.freeChests).toBe(1); expect(loadSave(store).profile.shards).toBe(3);
  p.claimQuest('x'); expect(p.profile).toMatchObject({ gold: 130, shards: 10 }); claim.mockRestore();
});
