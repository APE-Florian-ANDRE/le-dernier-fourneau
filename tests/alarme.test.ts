/** L'alarme : deux groupes entrent à Val-Tison, et l'on ne peut pas être partout. Joué dans le vrai village, avec de vrais Sourds. */
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import type { FolkId, Level, Screen } from '../src/core/types';
import { inGallery, PASSAGES } from '../src/core/route';
import { createFoes } from '../src/foes';
import type { FoeUnit } from '../src/foes/unit';
import { ALARM, ALARM_PAY, ALARM_TRAIT, alarmDear, alarmDue, alarmFrom, alarmLine, alarmWord, broken, cleanAlarm, RAID_IN, SQUADS, WAYS, type Alarm } from '../src/game/alarme';
import { ROAD_FOES } from '../src/game/places';
import { createGameProgress } from '../src/game/progress';
import type { GameHost } from '../src/modes/mode';
import { VillageMode } from '../src/modes/village';
import { createVillage } from '../src/world/village';
import { HEARTH, SMITHY } from '../src/world/village/plan';
import { fakeWorld, flatLevel, MemoryStore } from './aide';
import { realModels } from './modeles';

const P = RAID_IN.prize;
async function siege(real = true) {
  const w = fakeWorld(), { ctx } = w, progress = createGameProgress(ctx, new MemoryStore()); progress.profile.nightsWon = 4; Object.assign(progress.village, { lot: 3, turn: 9 }); progress.takeRisen(); progress.takeOpened();
  progress.retell((t) => { t.brasier = { turn: 2 }; t.logis = { who: 'aubin', turn: 0 } as never; t.enquete = { turn: 0, who: 'odile', did: 0 } as never; t.noms = { brenna: 'veille' } as never; });
  for (const k of ['veillee', 'letter', 'ember', 'billed', 'theft', 'keyed', 'invited', 'meeting']) Object.defineProperty(progress, k, { get: () => null, configurable: true });
  Object.assign(ctx, { won: () => 4, alarm: () => progress.alarm, broken: () => progress.broken, stats: () => progress.stats() });
  if (real) await realModels(ctx, ['n_maud', 'n_anselin', 'n_lise', 'n_tobin', 'n_bremond', 'n_odile', 'p_soufflet', 'p_coffre', ...ROAD_FOES.map((k) => `f_${k}` as const)]);
  const level: Level = real ? await createVillage(ctx) : flatLevel(60); ctx.level = () => level;
  const hero = ctx.player(); const combat: boolean[] = [], renew = vi.fn(), at = hero.position; at.set(0, 0, 16.5); Object.assign(hero, { velocity: new THREE.Vector3(), eye: at, setCombat: (on: boolean) => { combat.push(on); }, renew, teleport: vi.fn(), receiveHit: vi.fn() });
  const foes = createFoes(ctx), band = { ready: true, foes, quiet: () => undefined, tidy: () => foes.clear() };
  let data: { text: string; choices?: string[]; onChoice?: (i: number) => void } | null = null; const notes: string[] = [], roads: boolean[] = [], fades: boolean[] = [];
  const ui = { screen: 'title' as Screen, show(s: Screen, d?: unknown) { ui.screen = s; data = d as typeof data; }, road: (on: boolean) => roads.push(on) }, trek = { fought: false, held: false };
  const host = { ctx, progress, ui, band, phase: 'title', lock: { release: () => undefined }, place: () => undefined, trek, overlay: { fade: (on: boolean) => fades.push(on) }, openArena: () => undefined } as unknown as GameHost, mode = new VillageMode(host);
  ctx.bus.on('village:note', (e) => notes.push(e.title)); let time = 0;
  const run = (s: number, each?: () => void): void => { for (let i = Math.round(s * 30); i > 0; i--) { time += 1 / 30; mode.step(1 / 30, time); level.update(1 / 30, time); each?.(); } };
  const begin = (way: number): void => { mode.enter({ back: false, onFoot: false }); for (let i = 0; i < 900 && !data?.text.includes(RAID_IN.ask); i++) { run(1 / 30); if (ui.screen !== 'play' && !data?.text.includes(RAID_IN.ask)) ui.show('play'); } const d = data!; ui.show('play'); d.onChoice!(way); };
  const units = (): readonly FoeUnit[] => foes.units, slay = (of: (u: FoeUnit) => boolean = () => true): void => { for (const u of [...units()]) if (u.alive && of(u)) u.takeHit({ amount: 1e6, dir: 'left', kind: 'light', source: 'hero', point: u.position.clone(), push: new THREE.Vector3(0, 0, 1) }); };
  return { ...w, progress, mode, level, notes, combat, roads, fades, trek, at, renew, run, begin, units, slay, foes };
}
const east = (u: FoeUnit): boolean => u.position.x > 5, left = (v: Awaited<ReturnType<typeof siege>>): Alarm | undefined => v.progress.village.tale.alarme;

describe('l’alarme', () => {
  it('après deux ou trois nuits selon la partie, une fois, et jamais avant le feu ni le même jour', () => {
    expect([...new Set(Array.from({ length: 40 }, (_v, i) => alarmFrom(i + 1)))].sort()).toEqual([2, 3]);
    const n = alarmFrom(5), fire = { turn: 2 }; expect(alarmDue(undefined, fire, 5, n - 1, 6)).toBe(false); expect(alarmDue(undefined, fire, 5, n, 6)).toBe(true); expect(alarmDue(undefined, fire, 5, n, 2)).toBe(false); expect(alarmDue(undefined, undefined, 5, 5, 6)).toBe(false); expect(alarmDue({ turn: 1, way: 'seul' }, fire, 5, 5, 6)).toBe(false);
  });
  it('ils attendent hors de vue, puis marchent jusqu’à la forge et aux coffres sans traverser un mur', async () => {
    const v = await siege(); v.begin(2); expect(v.units()).toHaveLength(6); expect(v.combat.at(-1)).toBe(true); expect(v.roads.at(-1)).toBe(true); expect(v.trek.held).toBe(true); expect(v.mode.mood()).toBe('combat'); expect([...v.mode.live]).toEqual(['play']);
    // Du village, l'œil n'atteint personne : le tournant les cache.
    const eye = new THREE.Vector3(); for (const u of v.units()) { expect(inGallery(PASSAGES.portail, u.position.x, u.position.z)).toBe(true); expect(u.position.x - u.radius).toBeGreaterThan(1.6); for (const x of [-6, 0, 6]) expect(v.level.lineOfSight(eye.set(x, 1.7, 0), u.position.clone().setY(2))).toBe(false); }
    let jump = 0; const was = new Map(v.units().map((u) => [u, u.position.clone()])); const spent = { t: 0 };
    while (!v.units().every((u) => u.toil) && spent.t < 60) { v.run(1 / 30, () => { for (const u of v.units()) { jump = Math.max(jump, was.get(u)!.distanceTo(u.position)); was.get(u)!.copy(u.position); } }); spent.t += 1 / 30; }
    expect(jump).toBeLessThan(0.25); expect(spent.t).toBeGreaterThan(9); expect(spent.t).toBeLessThan(32); expect(v.units().filter(east)).toHaveLength(3); expect(v.units().every((u) => u.hp === u.maxHp)).toBe(true);
    // Tout le monde s'est mis près du feu, ou en chemin vers lui.
    v.run(12); const folk = (id: FolkId) => v.level.interactables.find((o) => o.id === id)!.position; for (const id of ['tobin', 'lise', 'maud'] as const) expect(Math.hypot(folk(id).x - HEARTH.x, folk(id).z - HEARTH.z), id).toBeLessThan(5.5);
  }, 60000);
  it('seul : personne ne vient, tout casse et se voit, puis ils viennent sur le héros', async () => {
    const v = await siege(), price = v.progress.chestPrice(), shop = v.progress.shop()[0]!.price; v.begin(2); v.at.set(-20, 0, 14); v.run(70);
    expect(v.notes).toEqual(expect.arrayContaining([RAID_IN.half.forge, P.forge.lost, P.coffres.lost])); expect(v.units().some((u) => u.toil)).toBe(false); expect(left(v)).toBeUndefined();
    v.slay(); v.run(0.2); expect(left(v)).toEqual({ turn: 9, way: 'seul', raw: true }); expect(v.progress.broken).toEqual([true, true]); expect(v.notes.at(-1)).toBe(RAID_IN.over); expect(v.combat.at(-1)).toBe(false); expect(v.roads.at(-1)).toBe(false); expect(v.trek.held).toBe(false); expect(v.mode.foes).toBeUndefined();
    expect(v.progress.chestPrice()).toBeGreaterThan(price); expect(v.progress.shop()[0]!.price).toBeGreaterThan(shop);
    // La fin a le temps d'être lue : rien d'autre ne parle tout de suite.
    const said = v.notes.length; v.run(7); expect(v.notes).toHaveLength(said);
    // Les corps s'enfoncent, puis il ne reste rien ; ce qui est à terre y reste jusqu'après la nuit.
    v.run(6); expect(v.units()).toHaveLength(0); expect(JSON.stringify(v.progress.broken)).toBe('[true,true]');
    v.progress.startRun('brenna'); v.progress.endRun(true, 5); expect(left(v)).toEqual({ turn: 9, way: 'seul' }); expect(v.progress.broken).toEqual([false, false]); expect(v.level.stale!()).toBe(true);
  }, 60000);
  it('un groupe laisse son ouvrage dès que le héros est là ; l’autre continue', async () => {
    const v = await siege(); v.begin(2); v.run(28); const smiths = v.units().filter(east); v.at.set(SMITHY.x - 3, 0, SMITHY.z + 3); v.run(0.2); expect(smiths.every((u) => !u.toil)).toBe(true); expect(v.units().filter((u) => !east(u)).every((u) => u.toil)).toBe(true);
    v.slay(east); v.run(0.2); expect(v.notes).toContain(P.forge.saved); v.at.set(-8, 0, 0.5); v.run(0.3); v.slay(); v.run(0.2);
    expect(left(v)).toEqual({ turn: 9, way: 'seul', forge: 0, coffres: 0 }); expect(v.progress.profile.traits).toContain('deux_fronts'); expect(v.progress.village.freeChests).toBe(ALARM_PAY.chests); expect(v.progress.profile.matter.fer).toBe(ALARM_PAY.matter.fer);
  }, 60000);
  it('Maud à la forge : elle y reste, tient deux fois plus longtemps, et le paie si personne ne vient', async () => {
    const v = await siege(); v.begin(1); v.at.set(-20, 0, 14); v.run(54); expect(v.notes).toContain(P.coffres.lost); expect(v.notes).not.toContain(RAID_IN.hurt); const maud = v.level.interactables.find((o) => o.id === 'maud')!.position; expect(Math.hypot(maud.x - SMITHY.x, maud.z - SMITHY.z)).toBeLessThan(5);
    v.slay((u) => !east(u)); v.run(40); expect(v.notes).toContain(RAID_IN.hurt); v.slay(); v.run(0.2); expect(alarmDear(left(v))).toEqual([ALARM_PAY.hurt, ALARM_PAY.dear]);
  }, 60000);
  it('trois coups sur l’enclume : les six viennent tout de suite, rien ne casse', async () => {
    const v = await siege(); let clangs = 0; v.ctx.bus.on('world:clang', () => { clangs++; }); v.begin(0); v.run(4); expect(clangs).toBe(3); v.run(26); expect(v.units().some((u) => u.toil)).toBe(false); for (const u of v.units()) expect(Math.hypot(u.position.x - v.at.x, u.position.z - v.at.z)).toBeLessThan(9);
    v.slay(); v.run(0.2); expect(left(v)).toMatchObject({ way: 'appel', forge: 0, coffres: 0 }); expect(v.progress.profile.traits).toContain('tout_a_moi');
  }, 60000);
  it('tomber, ou s’en aller : ce qui n’était pas sauf est perdu, et l’on se relève où l’on est', async () => {
    const v = await siege(false); v.level.siege = { from: Array.from({ length: 6 }, (_v, i) => new THREE.Vector3(3 + i, 0, -36)), goals: [new THREE.Vector3(14, 0, -7), new THREE.Vector3(-9, 0, -1)], stands: [[12, 13, 14].map((x) => new THREE.Vector3(x, 0, -5)), [-8, -9, -10].map((x) => new THREE.Vector3(x, 0, 0))], anvil: new THREE.Vector3(14, 1, -6), fell: vi.fn() };
    v.begin(0); v.run(3); v.hero.alive = false; v.ctx.bus.emit('player:death', {} as never); v.run(1); expect(v.mode.foes).toBeDefined(); v.run(2); expect(v.fades).toEqual([true, false]); expect(v.renew).toHaveBeenCalled(); expect(v.units()).toHaveLength(0); expect(v.notes.at(-1)).toBe(RAID_IN.fell); expect(left(v)).toEqual({ turn: 9, way: 'appel', raw: true }); expect(v.level.siege!.fell).toHaveBeenCalledTimes(2);
    const w = await siege(false); w.level.siege = v.level.siege; w.begin(2); w.run(2); w.mode.leave(); expect(left(w)).toEqual({ turn: 9, way: 'seul', raw: true }); expect(w.trek.held).toBe(false);
  });
  it('chacun en parle une fois, le journal garde tout, la relecture écarte le reste', () => {
    for (const way of WAYS) { const a: Alarm = { turn: 1, way, coffres: 0, raw: true }; for (const who of ['maud', 'anselin', 'bremond'] as const) { expect(alarmWord(a, who)).toBeTruthy(); expect(alarmWord(a, who)).toBeNull(); } expect(alarmWord(a, 'lise')).toBeNull(); expect(cleanAlarm(JSON.parse(JSON.stringify(a)))).toEqual(a); expect(alarmLine(a)!.text).toContain(P.forge.toldLost); expect(broken(a)).toEqual([true, false]); }
    expect(new Set(WAYS.map((way) => alarmWord({ turn: 1, way }, 'maud'))).size).toBe(2); expect(alarmDear(undefined)).toEqual([0, 0]); expect(cleanAlarm({ turn: 1, way: 'seul', forge: 0, coffres: 0, raw: true, said: ['odile'] })).toEqual({ turn: 1, way: 'seul', forge: 0, coffres: 0 });
    for (const bad of [null, 2, {}, { turn: 1 }, { turn: -1, way: 'seul' }, { turn: 1.5, way: 'maud' }]) expect(cleanAlarm(bad)).toBeNull(); expect(SQUADS.flat()).toHaveLength(6); expect(SQUADS.flat().every((k) => ROAD_FOES.includes(k))).toBe(true); expect(Object.keys(ALARM_TRAIT)).toHaveLength(3); expect(ALARM.held).toBeGreaterThan(1);
  });
});
