/** La besace du veilleur : où elle est posée, ce qu'elle coûte, ses trois fins, et la lampe qu'elle gardait. */
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { ORIGIN } from '../src/core/route';
import type { ArenaPlan } from '../src/world/build/arena-plan';
import type { DailyPlan, Interactable, Level, NightPlace } from '../src/core/types';
import { Besace, type PackBook } from '../src/game/besace';
import { createGameProgress } from '../src/game/progress';
import { cleanPack, LAMP, PACK, PACK_AT, PACK_GOT, PACK_SAID, packDue, packFrom, packLine, packWord } from '../src/game/sac';
import { cleanTale } from '../src/game/tale';
import { Interactor } from '../src/player/interact';
import { bareLevel, PLANS } from '../src/world/plans';
import { FakeFoe, fakeWorld, flatLevel, MemoryStore } from './aide';

const lots = Array.from({ length: 200 }, (_, i) => i + 1), PLACES = ['forge', 'neige', 'sape', 'fonte', 'cloche'] as const;
const scene = (lamplit = false) => {
  const w = fakeWorld(), { ctx } = w, level = flatLevel(400) as Level, [ox, oz] = ORIGIN.neige; level.id = 'neige'; level.interactables = [{ id: 'feu', label: '', position: new THREE.Vector3(ox, 0, oz), radius: 3, hidden: true }]; ctx.level = () => level;
  const did: string[] = [], book: PackBook = { packed: (n) => n === 3, burden: (on) => { did.push(on ? 'porte' : 'pose'); }, unseal: () => { did.push('ouvre'); }, forsake: () => { did.push('laisse'); }, lamplit };
  const bag = new Besace(ctx, book), shown = (): string[] => level.interactables.filter((i) => !i.hidden).map((i) => i.id), end = (index: number): void => { ctx.bus.emit('wave:end', { index }); }, go = (index: number): void => { ctx.bus.emit('wave:start', { index, total: 5, title: '', line: '' }); }, use = (id: string): void => { ctx.bus.emit('interact:use', { id }); };
  return { ...w, bag, did, level, shown, end, go, use, ox, oz };
};

describe('la besace du veilleur', () => {
  it('paraît à partir de la deuxième, troisième ou quatrième nuit, et attend tant que rien n’est joué', () => {
    expect([...new Set(lots.map(packFrom))].sort()).toEqual([2, 3, 4]);
    for (const lot of lots.slice(0, 20)) { const n = packFrom(lot); expect(packDue(undefined, lot, n - 1)).toBe(false); for (let k = n; k <= 5; k++) expect(packDue(undefined, lot, k)).toBe(true); expect(packDue(undefined, lot, 6)).toBe(false); expect(packDue({ did: 'laisse', turn: 1 }, lot, n)).toBe(false); }
  });
  it.each(PLACES)('%s : posée à plat, loin du feu et des portes, et l’on y va à pied', async (id: NightPlace) => {
    const plan = (await PLANS[id]()) as ArenaPlan, l = bareLevel(fakeWorld().ctx, plan), [ox, oz] = ORIGIN[id], to = new THREE.Vector3(PACK_AT[id][0] + ox, 0, PACK_AT[id][1] + oz), at = to.clone(), p = l.spawn.position.clone(), d = new THREE.Vector3();
    l.resolve(at, 1); expect(at.distanceTo(to)).toBeLessThan(0.01); expect(Math.hypot(to.x - ox - plan.fire.x, to.z - oz - plan.fire.z)).toBeGreaterThan(10);
    for (const g of Object.values(l.gates).flat()) expect(Math.hypot(g!.x - to.x, g!.z - to.z)).toBeGreaterThan(15);
    let n = 0; for (; n < 250 && Math.hypot(to.x - p.x, to.z - p.z) > 1; n++) { l.steer(p, to, d); p.addScaledVector(d, 0.1); l.resolve(p, 0.35); } expect(n).toBeLessThan(220);
  });
  it('se pose après la deuxième vague, jamais après la dernière', () => {
    const s = scene(); s.bag.start(3, true); s.go(0); s.end(0); expect(s.shown()).toEqual([]); s.go(1); s.end(1); expect(s.shown()).toEqual(['butin:besace']);
    const t = scene(); t.bag.start(3, true); t.go(4); t.end(4); expect(t.shown()).toEqual([]); const u = scene(); u.bag.start(2, true); u.go(1); u.end(1); expect(u.shown()).toEqual([]);
  });
  it('laissée, la vague suivante marche dessus ; prise, elle pèse, puis s’ouvre au feu et nourrit', () => {
    const s = scene(); s.bag.start(3, true); s.go(1); s.end(1); s.go(2); expect(s.did).toEqual(['laisse']); expect(s.shown()).toEqual([]); s.end(2); expect(s.shown()).toEqual([]);
    const t = scene(); t.bag.start(3, true); t.go(1); t.end(1); t.use('butin:besace'); t.use('butin:besace'); expect(t.did).toEqual(['porte']); expect(t.bag.carried).toBe(true); expect(t.shown()).toEqual(['veilleur:cachet']);
    t.go(2); expect(t.did).toEqual(['porte']); t.use('veilleur:cachet'); expect(t.did).toEqual(['porte', 'pose', 'ouvre']); expect(t.heal).toHaveBeenCalledTimes(1); expect(t.heal.mock.calls[0]![0]).toBeCloseTo(t.ctx.stats().maxHp * PACK.heal); expect(t.shown()).toEqual([]);
    const u = scene(); u.bag.start(3, true); u.go(1); u.end(1); u.use('butin:besace'); u.bag.stop(); expect(u.level.interactables.map((i) => i.id)).toEqual(['feu']); u.use('veilleur:cachet'); expect(u.did).toEqual(['porte']);
  });
  it('la lampe répond une fois par nuit à qui revient au feu à bout de forces, suivi', () => {
    const s = scene(true), hits = [0, 1, 2].map(() => new FakeFoe(s.ctx.bus, 0, 0)), hero = s.ctx.player(), lamp = vi.fn(); s.ctx.bus.on('night:lamp', lamp); s.foes.push(...hits); hits.forEach((f, i) => f.position.set(s.ox + (i === 2 ? 20 : 2 + i), 0, s.oz)); const took = hits.map((f) => vi.spyOn(f, 'takeHit'));
    s.bag.start(1, true); hero.position.set(s.ox + 1, 0, s.oz + 1); const max = s.ctx.stats().maxHp; s.go(0);
    s.hero.hp = max; s.bag.step(); expect(lamp).not.toHaveBeenCalled(); s.hero.hp = max * LAMP.low * 0.9; hero.position.set(s.ox + 12, 0, s.oz); s.bag.step(); expect(lamp).not.toHaveBeenCalled();
    hero.position.set(s.ox + 1, 0, s.oz + 1); s.bag.step(); s.bag.step(); expect(lamp).toHaveBeenCalledTimes(1); expect(took[0]).toHaveBeenCalledTimes(1); expect(took[0]!.mock.calls[0]![0].fear).toBe(LAMP.fear); expect(took[1]).toHaveBeenCalledTimes(1); expect(took[2]).not.toHaveBeenCalled();
    s.bag.start(1, false); s.go(0); s.bag.step(); expect(lamp).toHaveBeenCalledTimes(1); s.bag.start(1, true); s.end(0); s.bag.step(); expect(lamp).toHaveBeenCalledTimes(1); s.go(1); s.bag.step(); expect(lamp).toHaveBeenCalledTimes(2);
  });
});

describe('la besace dans la partie', () => {
  const open = () => { const p = createGameProgress(fakeWorld().ctx, new MemoryStore()); Object.assign(p.village, { lot: 4 }); p.profile.nightsWon = 5; p.startRun('oric'); return p; };
  it('ni au défi du jour, ni en expédition, ni hors d’une nuit', () => {
    const p = open(); expect(p.packed(5)).toBe(true); expect(p.watchman).toBe('besace'); p.startRun('oric', { day: 1, night: 5, oaths: {} } as unknown as DailyPlan); expect(p.packed(5)).toBe(false); p.startRun('oric', undefined, true); expect(p.packed(5)).toBe(false);
  });
  it('portée, le souffle revient moins vite ; à l’aube, le bilan le dit et la lampe reste', () => {
    const p = open(), was = p.stats().staminaRegen; p.burden(true); expect(p.stats().staminaRegen).toBeCloseTo(was * PACK.breath); const r = p.endRun(true, 5); expect(r.sac).toEqual([PACK_SAID.home, PACK_SAID.homeLine]); expect(p.village.tale.sac?.did).toBe('rendu');
    expect(p.lamplit).toBe(true); expect(p.watchman).toBe('lampe'); p.startRun('oric'); expect(p.stats().staminaRegen).toBeCloseTo(was); expect(p.packed(5)).toBe(false);
  });
  it('tombé avec elle, rien n’est écrit : elle reparaît', () => { const p = open(); p.burden(true); const r = p.endRun(false, 5); expect(r.sac).toBeUndefined(); expect(p.village.tale.sac).toBeUndefined(); p.startRun('oric'); expect(p.packed(5)).toBe(true); });
  it('ouverte ou laissée, c’est écrit une fois, et le père Anselin en parle une fois', () => {
    const p = open(), { fer, cuir } = p.profile.matter; p.unseal(); expect(p.profile.matter).toMatchObject({ fer: fer + PACK_GOT.fer!, cuir: cuir + PACK_GOT.cuir! }); p.forsake(); expect(p.village.tale.sac?.did).toBe('ouvert'); expect(p.lamplit).toBe(false); expect(p.watchman).toBeNull();
    for (const did of ['rendu', 'ouvert', 'laisse'] as const) { const s = { did, turn: 2 }; expect(packLine(s)?.text).toBe(PACK_SAID.told[did]); expect(packWord(s, 'maud')).toBeNull(); expect(packWord(s, 'anselin')).toBe(PACK_SAID.anselin[did]); expect(packWord(s, 'anselin')).toBeNull(); expect(cleanTale({ sac: s }).sac).toEqual({ did, turn: 2, said: true }); }
    expect(packLine(undefined)).toBeNull(); for (const v of [null, 3, {}, { did: 'rendu' }, { did: 'autre', turn: 1 }, { did: 'rendu', turn: -1 }]) expect(cleanPack(v)).toBeNull(); expect(JSON.stringify(PACK_SAID)).not.toMatch(/[\d—–']/);
  });
  it('la nuit, la touche d’action ne prend que ce qui se prend au répit', () => {
    const { ctx } = fakeWorld(), l = flatLevel(), at = new THREE.Vector3(), used = vi.fn(); ctx.level = () => l; ctx.bus.on('interact:use', used); const i = new Interactor(ctx); l.interactables = [{ id: 'puits', label: '', position: at, radius: 2 }] as Interactable[];
    i.update(true, at, true, true); expect(i.close).toBe(false); expect(used).not.toHaveBeenCalled(); l.interactables.push({ id: 'butin:besace', label: '', position: at, radius: 2, repos: true }); i.update(true, at, true, true); expect(used).toHaveBeenCalledWith({ id: 'butin:besace' }); i.update(false, at, false, true); expect(i.close).toBe(false);
  });
});
