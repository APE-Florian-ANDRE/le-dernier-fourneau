/** Les petits pas : un matin, Tobin manque. Deux pistes dans la neige, une seule que l'on suit jusqu'au bout. */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { TrailStep, Ui } from '../src/core/types';
import { cleanStray, COUNTED, LIT, STRAY, STRAY_SAID, strayDue, strayed, strayFrom, strayHour, strayLine, strayWay, strayWord } from '../src/game/petits';
import { modelsOf } from '../src/game/places';
import { loadSave } from '../src/game/profile';
import { createGameProgress } from '../src/game/progress';
import { cleanTale } from '../src/game/tale';
import { VillageTalk } from '../src/game/village';
import { createVillage } from '../src/world/village';
import { snowAt, solids } from '../src/world/village/plan';
import { HIDDEN, LEFT_AT } from '../src/world/village/routine';
import { COVER, forkOf, hideOf, lampOf, SENTES, stepsOf } from '../src/world/village/sentes';
import { fakeWorld, flatLevel, MemoryStore } from './aide';
import { realModels } from './modeles';

interface Said { speaker: string; text: string; choices?: string[]; onChoice?: (i: number) => void }
const lotOf = (way: 0 | 1): number => { for (let l = 1; ; l++) if (strayWay(l) === way && strayFrom(l) === 2) return l; };
/** Tout ce qui passerait avant est déjà réglé. */
function game(way: 0 | 1 = 0, won = 2) {
  const { ctx } = fakeWorld(), store = new MemoryStore(), said: Said[] = [], notes: string[] = [], trails: (readonly TrailStep[])[] = [], level = flatLevel(400); level.interactables = []; ctx.level = () => level;
  const hero = { ...ctx.player(), alive: true, position: new THREE.Vector3(0, 0, 7), velocity: new THREE.Vector3() } as unknown as ReturnType<typeof ctx.player>; ctx.player = () => hero;
  const p = createGameProgress(ctx, store), v = p.village as { lot: number; hour: number; turn: number }; p.profile.nightsWon = won; v.lot = lotOf(way); v.hour = 9; p.takeRisen();
  Object.assign(p.village.tale, { billet: { turn: 0, did: 0 }, marcheur: { turn: 0, missed: true }, brasier: { turn: 0, chariot: 0, tonneaux: 0 }, alarme: { turn: 0, way: 0 } });
  ctx.bus.on('village:note', (e) => { notes.push(e.title || e.line); }); ctx.bus.on('road:trail', (e) => { trails.push(e.steps); });
  const ui = { show: (s: string, d?: unknown) => { if (s === 'dialog') said.push(d as Said); } } as unknown as Ui, talk = new VillageTalk(ctx, p, ui, () => undefined, () => undefined);
  const run = (s: number): void => { for (let i = 0; i < s * 5; i++) talk.rise(0.2); }; return { ctx, p, v, store, said, notes, trails, talk, hero, run };
}

describe('quand', () => {
  it('une fois, après deux à quatre nuits, le matin, des deux côtés', () => {
    const from = new Set<number>(), ways = new Set<number>(); for (let l = 1; l <= 400; l++) { from.add(strayFrom(l)); ways.add(strayWay(l)); } expect([...from].sort()).toEqual([2, 3, 4]); expect(ways.size).toBe(2);
    const l = lotOf(0); expect(strayDue(undefined, l, 1)).toBe(false); expect(strayDue(undefined, l, 2)).toBe(true); expect(strayDue({ did: 'neige', turn: 1 }, l, 4)).toBe(false); expect([5, 6, 14.9, 15].map(strayHour)).toEqual([false, true, true, false]);
  });
  it('rien d’autre ne se joue en même temps, et sans heure qui passe cela arrive aussi', () => {
    const g = game(); expect(g.p.strayWay).toBe(0); g.v.hour = 18; expect(g.p.strayWay).toBeNull(); g.ctx.settings.hours = false; expect(g.p.strayWay).toBe(0); g.ctx.settings.hours = true; g.v.hour = 9;
    delete g.p.village.tale.brasier; if (g.p.blazing) expect(g.p.strayWay).toBeNull(); g.p.village.tale.brasier = { turn: 0, chariot: 0, tonneaux: 0 }; g.p.village.tale.marcheur = { turn: 0 }; expect(g.p.strayWay).toBeNull();
  });
});

describe('les pistes', () => {
  it.each([0, 1] as const)('du côté %i, elles restent dans la neige, hors des murs, et se séparent assez', (way) => {
    const s = SENTES[way], steps = stepsOf(s), walls = solids(true); walls.seal(); expect(steps.length).toBeLessThanOrEqual(112); expect(steps.filter((k) => snowAt(k.x, k.z) > 0.5).length).toBeGreaterThan(steps.length * 0.88);
    for (const k of steps) expect(walls.distance(k.x, k.z), `${k.x} ${k.z}`).toBeGreaterThan(0.45); const small = steps.filter((k) => k.size! < 1), big = steps.filter((k) => k.size! > 1); expect(small.length).toBeGreaterThan(big.length * 1.4);
    for (const [list, end] of [[small, hideOf(s)], [big, lampOf(s)]] as const) { const e = list.at(-1)!; expect(Math.hypot(e.x - end[0], e.z - end[1])).toBeLessThan(1.1); expect(list[0]!.life).toBe(COVER.from); expect(e.life!).toBeLessThanOrEqual(COVER.to); for (let i = 1; i < list.length; i++) expect(Math.hypot(list[i]!.x - list[i - 1]!.x, list[i]!.z - list[i - 1]!.z)).toBeLessThan(1.3); }
    expect(Math.hypot(hideOf(s)[0] - lampOf(s)[0], hideOf(s)[1] - lampOf(s)[1])).toBeGreaterThan(14); expect(COVER.to).toBeLessThan(STRAY.time);
  });
});

describe('au village', () => {
  it('l’annonce pose les pas ; à la fourche on le dit une fois ; la neige finit par tout couvrir', () => {
    const g = game(1); g.run(30); expect(g.notes).toContain(STRAY_SAID.title); expect(g.trails).toHaveLength(1); expect(g.trails[0]!.length).toBe(stepsOf(SENTES[1]).length); expect(g.notes).not.toContain(STRAY_SAID.fork);
    const [x, z] = forkOf(SENTES[1]); g.hero.position.set(x, 0, z); g.run(4); expect(g.notes.filter((n) => n === STRAY_SAID.fork)).toHaveLength(1); g.run(STRAY.time); expect(g.notes).toContain(STRAY_SAID.over); expect(g.trails.at(-1)).toEqual([]); expect(loadSave(g.store).village.tale.petits).toMatchObject({ did: 'neige' }); expect(g.p.strayWay).toBeNull();
    g.run(60); expect(g.notes.filter((n) => n === STRAY_SAID.title)).toHaveLength(1);
  });
  it.each([['tobin', 'petits', STRAY_SAID.found], ['lampe', 'grands', STRAY_SAID.took]] as const)('au bout, %s : la suite est écrite, et l’autre piste est perdue', (id, did, text) => {
    const g = game(); g.run(30); g.talk.use(id); expect(g.said.at(-1)!.text).toContain(text); expect(g.p.village.tale.petits).toMatchObject({ did }); expect(g.trails.at(-1)).toEqual([]); g.talk.use(id === 'tobin' ? 'lampe' : 'tobin'); expect(g.p.village.tale.petits!.did).toBe(did); expect(g.p.tale().find((l) => l.text === STRAY_SAID.told[did])).toBeDefined();
  });
  it('partir sans chercher, ou laisser passer l’heure : la neige l’emporte', () => {
    const a = game(); a.run(30); a.talk.leave(); expect(a.p.village.tale.petits!.did).toBe('neige'); const b = game(); b.run(30); b.v.hour = 16; b.run(1); expect(b.p.village.tale.petits!.did).toBe('neige'); const c = game(); c.talk.leave(); expect(c.p.village.tale.petits).toBeUndefined();
  });
});

it('le vrai village : Tobin est au bout des petits pas, la lampe au bout des grands, le chien au départ ; puis il rentre à pied', async () => {
  const { ctx } = fakeWorld(); let way: 0 | 1 | null = 0; ctx.hour = () => 9; ctx.won = () => 3; ctx.strayed = () => way; await realModels(ctx, [...modelsOf('village'), 'p_lampe_mine']);
  const lv = await createVillage(ctx), at = (id: string): THREE.Vector3 => lv.interactables.find((i) => i.id === id)!.position, spot = (id: string) => lv.interactables.find((i) => i.id === id)!; let t = 0;
  const go = (s: number): void => { for (let i = 0; i < s * 30; i++) { ctx.camera.position.set(0, 1.6, 20); ctx.camera.updateMatrixWorld(); lv.update(1 / 30, t += 1 / 30); } };
  go(1); expect(Math.hypot(at('tobin').x - HIDDEN[0].at[0], at('tobin').z - HIDDEN[0].at[1])).toBeLessThan(0.2); expect(spot('tobin').label).toBe('Appeler Tobin tout bas'); expect(spot('lampe').hidden).toBe(false); expect(Math.hypot(at('lampe').x - lampOf(SENTES[0])[0], at('lampe').z - lampOf(SENTES[0])[1])).toBeLessThan(0.1);
  expect(Math.hypot(at('chien').x - LEFT_AT[0]!.at[0], at('chien').z - LEFT_AT[0]!.at[1])).toBeLessThan(0.4); expect(lv.stale!()).toBe(false);
  way = null; go(0.2); expect(spot('lampe').hidden).toBe(true); expect(lv.stale!()).toBe(false); go(75); expect(Math.hypot(at('tobin').x - 3.4, at('tobin').z - 5.1)).toBeLessThan(0.5); expect(spot('tobin').label).toBe('Écouter Tobin'); lv.dispose();
}, 60000);

describe('les nuits d’après', () => {
  it('compter leurs pas, ou garder la lampe : chacun donne et prend ; jamais au défi du jour', () => {
    const rules = (did?: 'petits' | 'grands' | 'neige', daily = false) => { const g = game(); if (did) g.p.village.tale.petits = { did, turn: 0 }; g.p.startRun('brenna', daily ? { day: 1, night: 2, oaths: {}, seed: 4 } : undefined); const { windup, food, xp, eliteChance } = g.p.mods(); return { windup, food, xp, eliteChance }; }, base = rules();
    expect(rules('petits')).toEqual({ ...base, windup: base.windup * COUNTED.windup, food: base.food * COUNTED.food }); expect(rules('grands')).toEqual({ ...base, xp: base.xp * LIT.xp, eliteChance: base.eliteChance + LIT.elite }); expect(rules('neige')).toEqual(base); expect(rules('grands', true)).toEqual(rules(undefined, true));
    const plain = { windup: 1, food: 1, xp: 1, eliteChance: 0 } as never; expect(strayed(plain, { did: 'petits', turn: 0 })).toMatchObject({ windup: COUNTED.windup, food: COUNTED.food, xp: 1 }); expect(strayed(plain, { did: 'neige', turn: 0 })).toBe(plain); expect(strayed(plain, undefined)).toBe(plain);
  });
  it('Tobin en reparle une fois ; la mémoire se relit, et ce qui n’a pas de sens s’oublie', () => {
    const s = { did: 'petits', turn: 3 } as const, kept = { ...s }; expect(strayWord(kept, 'tobin', 3)).toBeNull(); expect(strayWord(kept, 'maud', 4)).toBeNull(); expect(strayWord(kept, 'tobin', 4)).toBe(STRAY_SAID.tobin.petits); expect(strayWord(kept, 'tobin', 5)).toBeNull(); expect(strayWord({ did: 'grands', turn: 3 }, 'tobin', 3)).toBe(STRAY_SAID.tobin.grands); expect(strayWord({ did: 'neige', turn: 3 }, 'tobin', 4)).toBeNull();
    for (const ok of [s, { did: 'grands', turn: 2, said: true }]) { expect(cleanStray(ok)).toEqual(ok); expect(cleanTale({ petits: ok }).petits).toEqual(ok); } for (const v of [null, 4, {}, { did: 'x', turn: 1 }, { did: 'petits', turn: -1 }]) expect(cleanStray(v)).toBeNull(); expect(strayLine(undefined)).toBeNull();
  });
  it('les textes suivent les règles de la maison', () => { for (const t of JSON.stringify(STRAY_SAID).match(/"[^"]+"/g)!) { expect(t).not.toMatch(/[—–']/); expect(t).not.toMatch(/\d/); } });
});
