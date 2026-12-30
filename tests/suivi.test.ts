/** Les pas derrière : au retour, un Sourd suit le héros et s'arrête quand on le regarde. Vrai chemin, vrais Sourds. */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { NIGHT_PLACES, ORIGIN, PASSAGES, passagesOf } from '../src/core/route';
import type { DailyPlan, Level, LevelId, NightPlace, RoadSpot } from '../src/core/types';
import { createFoes } from '../src/foes';
import type { FoeUnit } from '../src/foes/unit';
import type { Band } from '../src/game/band';
import { createGameProgress } from '../src/game/progress';
import { createRoadLife } from '../src/game/road';
import { GATE, MASK, PAS } from '../src/game/road/suivi';
import { cleanFollow, DROPPED, FOLLOW, followDue, followed, followFrom, followLine, followWord } from '../src/game/suivi';
import { cleanTale } from '../src/game/tale';
import { createBody } from '../src/world/build/body';
import { Nav } from '../src/world/build/nav';
import * as road from '../src/world/chemin/plan';
import { fakeWorld, flatLevel, MemoryStore } from './aide';

const DT = 1 / 60, [OX, OZ] = ORIGIN.chemin, lots = Array.from({ length: 60 }, (_, i) => i + 1);
type At = readonly [number, number];
function trip(won = 4) {
  const solids = road.solids(); solids.seal(); solids.toggle(road.SHORTCUT, false); road.BAYS.forEach((_, i) => solids.toggle(road.chainName(i), i > won)); const nav = new Nav(road.HALF, solids, road.START), body = createBody({ origin: ORIGIN.chemin, passages: passagesOf('chemin'), heightAt: road.heightAt, surfaceAt: road.surfaceAt }, solids, nav);
  const { ctx } = fakeWorld(), shown = new Map<RoadSpot, At | null>(), said: string[] = [], notes: string[] = [], level = { ...flatLevel(), id: 'chemin' as LevelId, heightAt: body.heightAt, resolve: body.resolve, steer: body.steer, lineOfSight: body.lineOfSight, road: { show: (id: RoadSpot, at: At | null) => { shown.set(id, at); } } } as unknown as Level;
  ctx.level = () => level; ctx.won = () => won; ctx.bus.on('village:note', (e) => { notes.push(e.title); });
  const p = createGameProgress(ctx, new MemoryStore()); p.profile.nightsWon = won; const foes = createFoes(ctx); ctx.foes = () => foes; const life = createRoadLife({ ctx, progress: p, band: () => ({ foes } as unknown as Band), open: (d) => { said.push(d.text); } }), hero = Object.assign(ctx.player(), { velocity: new THREE.Vector3(), receiveHit: () => 'ignored' });
  Object.defineProperty(hero, 'eye', { configurable: true, get: () => hero.position.clone().setY(hero.position.y + 1.7) }); let clock = 0; const run = (s: number, each?: () => void): void => { for (let i = Math.round(s / DT); i > 0; i--) { nav.tick(); each?.(); foes.update(DT, clock += DT); life.step(DT, clock); } };
  const enter = (from: NightPlace = 'forge'): void => { hero.position.set(PASSAGES[from].at[0], 0, OZ - 33); hero.velocity.set(0, 0, 0); hero.yaw = Math.PI; life.enter(null, from); run(0.1); }, gate = new THREE.Vector3(OX + GATE[0], 0, OZ + GATE[1]), dir = new THREE.Vector3();
  /** Rentre au village en regardant devant soi, comme on marche. */
  const walk = (s: number, speed = 3.6): void => run(s, () => { if (hero.position.distanceTo(gate) < 1.5) { hero.velocity.set(0, 0, 0); return; } level.steer(hero.position, gate, dir); hero.velocity.copy(dir).multiplyScalar(speed); hero.position.addScaledVector(hero.velocity, DT); level.resolve(hero.position, 0.4); hero.yaw += Math.atan2(Math.sin(Math.atan2(-dir.x, -dir.z) - hero.yaw), Math.cos(Math.atan2(-dir.x, -dir.z) - hero.yaw)) * 0.12; });
  const him = (): FoeUnit | null => foes.units.find((u) => u.alive && u.position.distanceTo(new THREE.Vector3(OX - 34, 0, OZ + 6)) > 6 && u.position.distanceTo(new THREE.Vector3(OX + 34, 0, OZ + 6)) > 6) ?? null, far = (): number => him()!.position.distanceTo(hero.position), look = (): void => { const u = him()!; hero.yaw = Math.atan2(-(u.position.x - hero.position.x), -(u.position.z - hero.position.z)); };
  return { ctx, p, life, hero, run, enter, walk, him, far, look, said, notes, shown, tale: () => p.village.tale.suivi };
}

describe('la règle', () => {
  it('une fois, après une, deux ou trois nuits tenues ; jamais en partant du village, ni en expédition', () => {
    expect(new Set(lots.map(followFrom))).toEqual(new Set([1, 2, 3])); for (const lot of lots.slice(0, 20)) { const n = followFrom(lot); expect([followDue(undefined, lot, n - 1), followDue(undefined, lot, n), followDue({ did: 'mene', turn: 1 }, lot, 5)]).toEqual([false, true, false]); }
    const a = trip(); a.life.enter(null, 'village'); a.hero.position.set(OX, 0, OZ + 20); a.walk(8); expect(a.notes).not.toContain(FOLLOW.title); const b = trip(); b.enter(); b.life.enter({ leg: 1 } as never, 'forge'); b.walk(12); expect(b.notes).not.toContain(FOLLOW.title);
  });
  it('chaque fin a son prix, se raconte, se relit ; Lise en parle une fois', () => {
    const p = trip().p; p.startRun('oric'); const plain = { ...p.mods() }; p.endRun(true, 5); expect(followed(plain, undefined)).toBe(plain); const of = (did: 'mene' | 'assis' | 'chasse') => followed(plain, { did, turn: 0 });
    expect(of('mene').windup).toBeGreaterThan(plain.windup); expect(of('mene').count).toBeGreaterThan(plain.count); expect(of('assis').respite).toBeGreaterThan(plain.respite); expect(of('assis').gold).toBeLessThan(plain.gold); expect(of('chasse').windup).toBeLessThan(plain.windup);
    p.trailed('chasse'); p.trailed('mene'); expect(p.village.tale.suivi!.did).toBe('chasse'); p.startRun('oric'); expect(p.mods().windup).toBeLessThan(plain.windup); p.startRun('oric', { day: 1, night: 5, oaths: {} } as unknown as DailyPlan); expect(p.mods().windup).toBe(plain.windup);
    for (const did of ['mene', 'assis', 'chasse'] as const) { const f = { did, turn: 2, ...(did === 'assis' && { at: [1.5, -3] as const }) }; expect(followLine(f)?.text).toBe(FOLLOW.told[did]); expect(followWord(f, 'maud')).toBeNull(); expect(followWord(f, 'lise')).toBe(FOLLOW.lise[did]); expect(followWord(f, 'lise')).toBeNull(); expect(cleanTale({ suivi: f }).suivi).toEqual({ ...f, said: true }); }
    expect(followLine(undefined)).toBeNull(); for (const v of [null, 3, {}, { did: 'assis', turn: 1 }, { did: 'assis', turn: 1, at: [1, 900] }, { did: 'autre', turn: 1 }, { did: 'mene', turn: -1 }]) expect(cleanFollow(v)).toBeNull(); expect(JSON.stringify(FOLLOW)).not.toMatch(/[\d—–']/);
  });
});

describe('sur le chemin', () => {
  it('de chaque arène, qui rentre en regardant devant soi le mène au portail ; il y laisse son masque et repart', () => {
    for (const from of NIGHT_PLACES) {
      const a = trip(5); a.enter(from); a.walk(6); const u = a.him()!; expect(a.notes, from).toContain(FOLLOW.title); expect(a.far(), from).toBeGreaterThan(PAS.shy); a.walk(50); expect(a.tale()?.did, from).toBe('mene'); expect(a.notes).not.toContain(FOLLOW.wary); expect(a.life.awake).toBe(false);
      expect(a.shown.get('butin:suivi:masque')).toEqual(MASK); a.walk(4); expect(u.position.distanceTo(a.hero.position)).toBeGreaterThan(PAS.gap); a.life.use('butin:suivi:masque'); expect(a.said.at(-1)).toBe(FOLLOW.maskLine); a.life.leave(); a.enter(from); a.walk(8); expect(a.notes.filter((n) => n === FOLLOW.title)).toHaveLength(1);
    }
  });
  it('il ne paraît pas sous les yeux, et s’arrête dès qu’on le regarde', () => {
    const a = trip(); a.enter(); a.walk(6); const u = a.him()!, h = a.hero, dot = (-Math.sin(h.yaw) * (u.position.x - h.position.x) - Math.cos(h.yaw) * (u.position.z - h.position.z)) / a.far(); expect(dot).toBeLessThan(PAS.eye); a.walk(5); expect(a.far()).toBeLessThan(PAS.gap + 5);
    h.velocity.set(2, 0, 0); a.look(); a.run(0.8); const at = u.position.clone(); a.run(1, a.look); expect(u.position.distanceTo(at)).toBeLessThan(0.15); expect(a.tale()).toBeUndefined();
  });
  it('regardé sans bouger, il s’assied, et on l’y retrouve', () => {
    const a = trip(); a.enter(); a.walk(9); a.hero.velocity.set(0, 0, 0); a.run(PAS.still + 0.5, a.look); const t = a.tale()!, u = a.him()!; expect(t.did).toBe('assis'); expect(u.seated).toBe(true); const facing = u.heading; expect(Math.hypot(t.at![0] + OX - u.position.x, t.at![1] + OZ - u.position.z)).toBeLessThan(0.3); expect(a.shown.get('butin:suivi:assis')).toBeNull(); const at = u.position.clone(); a.walk(5); expect(u.position.distanceTo(at)).toBeLessThan(0.2); expect(u.heading).toBe(facing);
    a.life.leave(); a.enter(); expect(a.shown.get('butin:suivi:assis')).toEqual(t.at); a.life.use('butin:suivi:assis'); expect(a.said.at(-1)).toBe(FOLLOW.manLine);
  });
  it('trop regardé en marchant, ou poursuivi, il fuit et lâche son sac', () => {
    const glance = trip(); glance.enter(); glance.walk(10); let n = 0; /* Un talus peut le cacher : ce regard-là ne compte pas. */ while (!glance.tale() && n++ < 8) { glance.run(0.6, () => { glance.look(); glance.hero.velocity.set(2, 0, 0); }); glance.walk(1.5); } expect(n).toBeGreaterThanOrEqual(PAS.looks); expect(glance.notes).toContain(FOLLOW.wary); expect(glance.tale()!.did).toBe('chasse');
    const a = trip(); a.enter(); a.walk(9); const u = a.him()!; a.hero.position.copy(u.position).add(new THREE.Vector3(3, 0, 0)); a.run(0.1); expect(a.tale()!.did).toBe('chasse'); expect(a.notes.at(-1)).toBe(FOLLOW.gone); const sac = a.shown.get('butin:suivi:sac')!; expect(sac).not.toBeNull(); a.run(3); expect(u.position.distanceTo(a.hero.position)).toBeGreaterThan(8);
    const had = a.p.profile.matter.fer; a.life.use('butin:suivi:sac'); a.life.use('butin:suivi:sac'); expect(a.p.profile.matter.fer).toBe(had + DROPPED.fer!); expect(a.shown.get('butin:suivi:sac')).toBeNull();
  });
});
