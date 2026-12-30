/** Le puits pris : un matin, la glace a fermé le puits. La rompre, la fondre, ou la laisser tenir, sans aucun menu. */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { Ui } from '../src/core/types';
import { cleanIce, ICE, ICE_SAID, iceDue, iceFrom, iceHour, iceLine, iceWord, thirsted, type IceEnd } from '../src/game/gel';
import { modelsOf } from '../src/game/places';
import { loadSave } from '../src/game/profile';
import { createGameProgress } from '../src/game/progress';
import { cleanTale } from '../src/game/tale';
import { VillageTalk } from '../src/game/village';
import { createVillage } from '../src/world/village';
import { HEARTH, WELL } from '../src/world/village/plan';
import { fakeWorld, flatLevel, MemoryStore } from './aide';
import { realModels } from './modeles';

const lotOf = (n: number): number => { for (let l = 1; ; l++) if (iceFrom(l) === n) return l; };
/** Tout ce qui passerait avant est déjà réglé. */
function game(won = 1, ice = true) {
  const { ctx } = fakeWorld(), store = new MemoryStore(), notes: string[] = [], ices: { warm: boolean; open: boolean }[] = [], held: { on: boolean; heat?: number }[] = [], knocks: number[] = [], shown: [number, number][] = [], level = flatLevel(400);
  level.interactables = [0, 1, 2, 3].map((n) => ({ id: `gel:${n}` as const, label: '', position: new THREE.Vector3(), radius: 1, hidden: true })); if (ice) level.ice = { at: new THREE.Vector3(7, 1, 9), show: (m, b) => { shown.push([m, b]); } }; ctx.level = () => level;
  const p = createGameProgress(ctx, store), v = p.village as { lot: number; hour: number; turn: number }; p.profile.nightsWon = won; v.lot = lotOf(1); v.hour = 7; p.takeRisen();
  Object.assign(p.village.tale, { billet: { turn: 0, did: 0 }, marcheur: { turn: 0, missed: true }, brasier: { turn: 0, chariot: 0, tonneaux: 0 }, alarme: { turn: 0, way: 0 }, petits: { did: 'neige', turn: 0 } });
  ctx.bus.on('village:note', (e) => { notes.push(e.title || e.line); }); ctx.bus.on('village:ice', (e) => { ices.push(e); }); ctx.bus.on('hero:carry', (e) => { held.push(e); }); ctx.bus.on('village:knock', (e) => { knocks.push(e.at.y); });
  const said: unknown[] = [], ui = { show: (s: string, d?: unknown) => { if (s === 'dialog') said.push(d); } } as unknown as Ui, talk = new VillageTalk(ctx, p, ui, () => undefined, () => undefined);
  const run = (s: number): void => { for (let i = 0; i < s * 5; i++) talk.rise(0.2); }, open = (): number[] => level.interactables.filter((o) => !o.hidden).map((o) => Number(o.id.slice(4)));
  return { ctx, p, v, store, notes, ices, held, knocks, shown, said, talk, run, open };
}
const begun = () => { const g = game(); g.run(30); expect(g.notes).toContain(ICE_SAID.title); return g; };

describe('quand', () => {
  it('une seule fois, après une à trois nuits, le matin', () => {
    const from = new Set<number>(); for (let l = 1; l <= 400; l++) from.add(iceFrom(l)); expect([...from].sort()).toEqual([1, 2, 3]);
    const l = lotOf(2); expect(iceDue(undefined, l, 1)).toBe(false); expect(iceDue(undefined, l, 2)).toBe(true); expect(iceDue({ did: 'midi', turn: 1 }, l, 5)).toBe(false); expect([5, 6, 11.9, 12].map(iceHour)).toEqual([false, true, true, false]);
  });
  it('elle laisse passer les autres histoires, et attend un lieu bâti avec sa glace', () => {
    const g = game(); expect(g.p.iced).toBe(true); g.v.hour = 14; expect(g.p.iced).toBe(false); g.ctx.settings.hours = false; expect(g.p.iced).toBe(true); g.ctx.settings.hours = true; g.v.hour = 7;
    delete g.p.village.tale.brasier; expect(g.p.iced).toBe(!g.p.blazing); g.p.village.tale.brasier = { turn: 0, chariot: 0, tonneaux: 0 }; g.p.village.tale.marcheur = { turn: 0 }; expect(g.p.iced).toBe(false);
    const bare = game(1, false); bare.run(30); expect(bare.notes).not.toContain(ICE_SAID.title); expect(bare.p.village.tale.gel).toBeUndefined();
  });
});

describe('à la margelle', () => {
  it('trois coups de masse la rompent, pas plus vite que le bras', () => {
    const g = begun(); expect(g.open()).toEqual([0, 1]); g.talk.use('gel:1'); expect(g.knocks[0]).toBeLessThan(0); expect(g.open()).toEqual([0, 2]);
    g.talk.use('gel:2'); g.talk.use('gel:2'); expect(g.ices).toHaveLength(1); expect(g.shown.at(-1)).toEqual([0, 1]); g.run(1); g.talk.use('gel:2'); expect(g.p.village.tale.gel).toBeUndefined(); g.run(1); g.talk.use('gel:2');
    expect(g.ices.map((i) => i.open)).toEqual([false, false, true]); expect(g.p.village.tale.gel).toMatchObject({ did: 'casse' }); expect(loadSave(g.store).village.tale.gel).toMatchObject({ did: 'casse' }); expect(g.open()).toEqual([]); expect(g.said).toEqual([]);
  });
  it('deux pots portés sans traîner la fondent ; en chemin les braises pâlissent, et les mains prises ne frappent pas', () => {
    const g = begun(); for (let i = 0; i < 2; i++) { g.talk.use('gel:0'); expect(g.open()).toEqual([3]); g.talk.use('gel:2'); g.run(2); g.talk.use('gel:3'); }
    expect(g.ices).toEqual([expect.objectContaining({ warm: true, open: false }), expect.objectContaining({ warm: true, open: true })]); expect(g.p.village.tale.gel).toMatchObject({ did: 'fonte' }); expect(g.held.at(-1)!.on).toBe(false); expect(g.held.some((h) => h.on && h.heat! < 1)).toBe(true);
  });
  it('à trop attendre, les braises meurent en main', () => { const g = begun(); g.talk.use('gel:0'); g.run(ICE.cool + 1); expect(g.notes).toContain(ICE_SAID.cold); expect(g.open()).toEqual([0, 1]); expect(g.held.at(-1)!.on).toBe(false); g.talk.use('gel:3'); expect(g.ices).toEqual([]); });
  it('fondue puis rompue : le dernier geste compte, et il faut moins de coups', () => { const g = begun(); g.talk.use('gel:1'); g.talk.use('gel:0'); g.talk.use('gel:3'); g.talk.use('gel:2'); g.run(1); g.talk.use('gel:2'); expect(g.p.village.tale.gel!.did).toBe('casse'); });
  it('n’y pas toucher : tout dépend de ce que l’on a écouté', () => {
    const a = begun(); a.talk.use('gel:1'); a.run(ICE.time); expect(a.p.village.tale.gel!.did).toBe('tient'); const b = begun(); b.v.hour = 12; b.run(1); expect(b.p.village.tale.gel!.did).toBe('midi'); expect(b.shown.at(-1)![0]).toBe(1);
    const c = begun(); c.talk.use('gel:0'); c.talk.leave(); expect(c.p.village.tale.gel!.did).toBe('midi'); expect(c.held.at(-1)!.on).toBe(false); const d = game(); d.talk.leave(); expect(d.p.village.tale.gel).toBeUndefined(); expect(d.talk.use('gel:2')).toBeUndefined(); expect(d.ices).toEqual([]);
  });
});

it('le vrai village : la glace ferme le puits, les gestes sont au puits et au foyer, et elle s’en va', async () => {
  const { ctx } = fakeWorld(); let on = true; ctx.hour = () => 7; ctx.won = () => 3; ctx.iced = () => on; await realModels(ctx, [...modelsOf('village')]);
  const lv = await createVillage(ctx), at = (n: number): THREE.Vector3 => lv.interactables.find((i) => i.id === `gel:${n}`)!.position; lv.update(1 / 30, 1);
  for (const n of [1, 2, 3]) expect(Math.hypot(at(n).x - WELL.x, at(n).z - WELL.z)).toBeLessThan(0.01); expect(Math.hypot(at(0).x - HEARTH.x, at(0).z - HEARTH.z)).toBeLessThan(0.01); expect(Math.hypot(lv.ice!.at.x - WELL.x, lv.ice!.at.z - WELL.z)).toBeLessThan(0.01);
  expect(lv.interactables.filter((i) => i.id.startsWith('gel:')).every((i) => i.hidden)).toBe(true); lv.ice!.show(0.5, 1); lv.ice!.show(1, 3); expect(lv.stale!()).toBe(false); on = false; lv.update(1 / 30, 2); expect(lv.stale!()).toBe(false); lv.dispose();
  const bare = await createVillage(ctx); expect(bare.ice).toBeUndefined(); expect(bare.stale!()).toBe(false); on = true; expect(bare.stale!()).toBe(true); bare.dispose();
}, 60000);

describe('les nuits d’après', () => {
  it('chaque fin donne et prend, sauf celle où l’on n’a rien fait ; jamais au défi du jour', () => {
    const rules = (did?: IceEnd, daily = false) => { const g = game(); if (did) g.p.village.tale.gel = { did, turn: 0 }; g.p.startRun('brenna', daily ? { day: 1, night: 2, oaths: {}, seed: 4 } : undefined); const { stamina, healing, respite, foeSpeed, food } = g.p.mods(); return { stamina, healing, respite, foeSpeed, food }; }, base = rules();
    expect(rules('casse')).toEqual({ ...base, stamina: base.stamina * 1.05, healing: base.healing * 0.95 }); expect(rules('fonte')).toEqual({ ...base, healing: base.healing * 1.08, respite: base.respite * 0.95 }); expect(rules('tient')).toEqual({ ...base, foeSpeed: base.foeSpeed * 0.97, food: base.food * 0.8 }); expect(rules('midi')).toEqual(base); expect(rules('tient', true)).toEqual(rules(undefined, true)); const m = {} as never; expect(thirsted(m, undefined)).toBe(m);
  });
  it('Odile en parle une fois ; la mémoire se relit, et ce qui n’a pas de sens s’oublie', () => {
    for (const did of ['casse', 'fonte', 'tient'] as const) { const i = { did, turn: 1 }; expect(iceWord(i, 'maud')).toBeNull(); expect(iceWord(i, 'odile')).toBe(ICE_SAID.odile[did]); expect(iceWord(i, 'odile')).toBeNull(); expect(cleanIce(i)).toEqual({ did, turn: 1, said: true }); expect(cleanTale({ gel: i }).gel).toEqual(i); expect(iceLine(i)!.text).toBe(ICE_SAID.told[did]); }
    expect(iceWord({ did: 'midi', turn: 1 }, 'odile')).toBeNull(); expect(iceLine(undefined)).toBeNull(); for (const v of [null, 4, {}, { did: 'x', turn: 1 }, { did: 'casse', turn: -1 }, { did: 'toString', turn: 1 }]) expect(cleanIce(v)).toBeNull();
  });
  it('les textes suivent les règles de la maison', () => { for (const t of JSON.stringify(ICE_SAID).match(/"[^"]+"/g)!) { expect(t).not.toMatch(/[—–']/); expect(t).not.toMatch(/\d/); } });
});
