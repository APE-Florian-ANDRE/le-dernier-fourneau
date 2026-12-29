/** Serments, ferveur, éclats et veille sans fin : ce que l'on promet, ce que cela rapporte, et rien pour qui s'enfuit. */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { NEUTRAL } from '../src/core/mods';
import type { EliteId } from '../src/core/types';
import { HERO_BASE } from '../src/game/balance';
import { cleanOaths, computeMods, heatOf, MAX_HEAT, nightShards, OATH_IDS, OATHS, oathViews, VIGIL } from '../src/game/challenge';
import { cleanSave, loadSave } from '../src/game/profile';
import { ProgressImpl } from '../src/game/progress';
import { FakeFoe, fakeWorld, MemoryStore } from './aide';

function setup(nightsWon = 5) {
  const { ctx } = fakeWorld(), store = new MemoryStore(), p = new ProgressImpl(ctx, store);
  p.profile.nightsWon = nightsWon;
  const kill = (elite?: EliteId): void => { const foe = Object.assign(new FakeFoe(ctx.bus, 0, 0, 1, 'enclume'), { elite }); ctx.bus.emit('foe:death', { foe, point: new THREE.Vector3() }); };
  const waves = (n: number): void => { for (let i = 0; i < n; i++) ctx.bus.emit('wave:end', { index: i }); };
  return { ctx, store, p, kill, waves };
}

describe('serments', () => {
  it('sans serment, la nuit est neutre', () => { expect(computeMods({})).toEqual(NEUTRAL); });
  it('chaque rang change la règle et la phrase, la ferveur s’additionne', () => {
    const all = Object.fromEntries(OATH_IDS.map((id) => [id, OATHS[id].max]));
    expect(heatOf(all)).toBe(MAX_HEAT); expect(MAX_HEAT).toBe(23);
    expect(computeMods(all)).toMatchObject({ foeHp: 1.24, foeDamage: 1.36, foeSpeed: 1.1, windup: 0.88, count: 1.24, attackers: 1, eliteChance: 0.21, food: 0, heroHp: 0.84, healing: 0.8, stamina: 0.84, respite: 0.44, gold: 2.61, xp: 1.46 });
    expect(computeMods({ meute: 1, disette: 1 })).toMatchObject({ heat: 3, count: 1.12, attackers: 0, food: 0.5, gold: 1.21 });
    for (const id of OATH_IDS) { const t = Array.from({ length: OATHS[id].max }, (_, i) => OATHS[id].text(i + 1)); expect(new Set(t).size).toBe(t.length); }
    expect(oathViews({})[0]).toMatchObject({ id: 'fonte', rank: 0, text: 'PV des Sourds +8 %.' });
  });
  it('nettoyage : rangs bornés, inconnus oubliés', () => {
    expect(cleanOaths({ fonte: 9, hate: 1.8, meute: -2, elites: 'x', triche: 3 })).toEqual({ fonte: 3, hate: 1 });
    for (const v of [null, 4, 'x', undefined]) expect(cleanOaths(v)).toEqual({});
  });
  it('fermés avant la nuit 1, figés pendant la nuit, sauvegardés', () => {
    const { p, store } = setup(0); p.setOath('fonte', 2); expect(p.profile.oaths).toEqual({});
    p.profile.nightsWon = 1; p.setOath('fonte', 7); p.setOath('fragile', 1); p.setOath('hate', Number.NaN);
    expect(p.profile.oaths).toEqual({ fonte: 3, fragile: 1 }); expect(loadSave(store).profile.oaths).toEqual({ fonte: 3, fragile: 1 }); expect(p.mods()).toEqual(NEUTRAL);
    p.startRun('brenna'); const m = p.mods(); expect(m).toMatchObject({ heat: 4, foeHp: 1.24 }); expect(p.mods()).toBe(m);
    expect(p.stats().maxHp).toBe(Math.round(HERO_BASE.brenna.maxHp * 0.92));
    p.setOath('fonte', 0); expect(p.profile.oaths.fonte).toBe(3); p.endRun(false, 1);
    expect(p.mods()).toEqual(NEUTRAL); expect(p.stats().maxHp).toBe(HERO_BASE.brenna.maxHp); p.setOath('fonte', 0); expect(p.profile.oaths).toEqual({ fragile: 1 });
  });
});

describe('récompenses', () => {
  it('victoire : éclats, record de ferveur payé une fois, or majoré', () => {
    const { p } = setup(); p.setOath('fonte', 3); p.startRun('brenna');
    const a = p.endRun(true, 2); expect(a).toMatchObject({ heat: 3, heatRecord: true, shards: 2 + 2 + 9, gold: Math.round(65 * 1.21) }); expect(p.profile).toMatchObject({ shards: 13, heatBest: { 2: 3 } });
    p.startRun('brenna'); const b = p.endRun(true, 2); expect(b.shards).toBe(4); expect(b.heatRecord).toBeUndefined();
    p.setOath('fonte', 0); p.startRun('brenna'); expect(p.endRun(true, 2)).toMatchObject({ shards: 2, gold: 65 }); expect(p.profile.heatBest[2]).toBe(3);
  });
  it('la ferveur paie selon la nuit : la première ne vaut pas la cinquième', () => {
    expect([1, 2, 3, 4, 5].map((n) => nightShards(MAX_HEAT, MAX_HEAT, n))).toEqual([7, 12, 16, 21, 25]);
    for (let n = 1; n <= 5; n++) expect(nightShards(0, 0, n)).toBe(2);
    // Le bonus de record reste entier, quelle que soit la nuit.
    expect([1, 5].map((n) => nightShards(7, 0, n) - nightShards(7, 7, n))).toEqual([21, 21]);
    const replay = (n: number): number => { const { p } = setup(); for (const id of OATH_IDS) p.setOath(id, 9); p.profile.heatBest[n] = MAX_HEAT; p.startRun('brenna'); return p.endRun(true, n).shards!; };
    expect([replay(1), replay(5)]).toEqual([7, 25]);
  });
  it('sans relâche : la phrase dit le répit réellement joué, plancher de 4 s compris', () => {
    for (const r of [1, 2]) { const said = Number(/\d+/.exec(OATHS.relache.text(r))![0]), played = Math.max(4, 9 * computeMods({ relache: r }).respite); expect(Math.abs((1 - played / 9) * 100 - said)).toBeLessThan(1); }
  });
  it('nuit perdue ou quittée : ni éclats, ni record, ni majoration', () => {
    const { p, kill } = setup(); for (const id of OATH_IDS) p.setOath(id, 9); p.startRun('oric'); kill();
    const r = p.endRun(false, 5); expect(r.shards).toBeUndefined(); expect(r.gold).toBe(6); expect(p.profile).toMatchObject({ shards: 0, heatBest: {} });
    expect(p.endRun(true, 5).shards).toBeUndefined(); expect(p.profile.shards).toBe(0);
  });
  it('un élite rapporte trois fois l’or', () => { const { p, kill } = setup(); p.startRun('oric'); kill(); kill('cuirasse'); expect(p.run.gold).toBe(24); });
  it('bilan : plus long élan et mises à mort', () => {
    const { p, ctx } = setup(); p.startRun('brenna');
    ctx.bus.emit('player:combo', { count: 14, tier: 2, lost: false }); ctx.bus.emit('player:combo', { count: 6, tier: 1, lost: true });
    Object.assign(ctx.player(), { combo: { count: 17, tier: 2, left: 1 } }); p.update(0.1, 0);
    ctx.bus.emit('player:execute', { foe: new FakeFoe(ctx.bus, 0, 0), point: new THREE.Vector3(), heal: 4 });
    expect(p.endRun(false, 1)).toMatchObject({ bestCombo: 17, executions: 1 });
    p.startRun('brenna'); Object.assign(ctx.player(), { combo: undefined }); expect(p.endRun(false, 1)).toMatchObject({ bestCombo: 0, executions: 0 });
  });
});

describe('veille sans fin', () => {
  it('jamais gagnée, paie dès la troisième vague, garde le meilleur', () => {
    const { p, waves } = setup(); expect(p.unlocked('veille')).toBe(true);
    p.startRun('brenna'); p.update(50, 0); waves(6);
    const r = p.endRun(true, VIGIL); expect(r).toMatchObject({ won: false, vigil: 6, shards: 4, gold: 32, record: true });
    expect(p.profile).toMatchObject({ bestVigil: 6, shards: 4, nightsWon: 5, best: {}, heatBest: {} });
    p.startRun('brenna'); waves(3); expect(p.endRun(false, VIGIL)).toMatchObject({ vigil: 3, shards: 1, record: false }); expect(p.profile.bestVigil).toBe(6);
  });
  it('entrer pour ressortir ne donne rien', () => {
    const { p, waves } = setup(); for (const id of OATH_IDS) p.setOath(id, 9);
    for (const n of [0, 1, 2]) { p.startRun('brenna'); waves(n); const r = p.endRun(false, VIGIL); expect(r.shards).toBeUndefined(); expect(r.gold).toBe(0); }
  });
  it('serments et veille : le bilan dit ce qui s’ouvre, une seule fois', () => {
    const { p } = setup(0), night = (won: boolean, n: number) => { p.startRun('brenna'); return p.endRun(won, n).opened; };
    expect(night(false, 1)).toBeUndefined(); expect(night(true, 1)).toEqual(['serments']); expect(night(true, 1)).toBeUndefined(); expect(p.takeOpened()).toEqual(['serments']); expect(p.takeOpened()).toEqual([]);
    expect(night(true, 2)).toBeUndefined(); expect(night(true, 3)).toEqual(['defi']); expect(night(true, 4)).toEqual(['expedition']); expect(night(true, 5)).toEqual(['veille']); expect(night(true, 5)).toBeUndefined();
  });
  it('fermée avant la nuit 5', () => { expect(setup(4).p.unlocked('veille')).toBe(false); });
});

it('vieille sauvegarde : champs du défi absents ou aberrants', () => {
  const { profile: a } = cleanSave({ gold: 12, nightsWon: 3 }); expect(a).toMatchObject({ gold: 12, oaths: {}, heatBest: {}, bestVigil: 0, shards: 0, quests: {} });
  const { profile: b } = cleanSave({ oaths: [], heatBest: { 1: 4, 2: 900, 3: 'x', 6: 5 }, bestVigil: -3, shards: 'x', quests: { maud: { step: 2, count: 5, accepted: true }, lise: 4, faux: {} } });
  expect(b).toMatchObject({ oaths: {}, bestVigil: 0, shards: 0 }); expect(b.heatBest).toEqual({ 1: 4, 2: MAX_HEAT }); expect(b.quests).toEqual({ maud: { step: 2, count: 5, accepted: true } });
});
