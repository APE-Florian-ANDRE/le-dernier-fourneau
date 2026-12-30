/** La tourmente : au départ, la neige se referme et l'on se guide aux coups de Thècle. Vrai chemin, vrais Sourds. */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { NIGHTS } from '../src/foes/nights';
import { ORIGIN, passagesOf } from '../src/core/route';
import type { Level, LevelId, RoadSpot } from '../src/core/types';
import { WEATHER, weatherAt } from '../src/core/weather';
import { createFoes } from '../src/foes';
import type { Band } from '../src/game/band';
import { skyLine } from '../src/game/neighbours';
import { createGameProgress } from '../src/game/progress';
import { createRoadLife } from '../src/game/road';
import { bearing, LOST, TAP } from '../src/game/road/tourmente';
import { cleanTale } from '../src/game/tale';
import { cleanStorm, STORM, stormDue, stormed, stormFrom, stormLine, stormWord, type StormEnd } from '../src/game/tourmente';
import { createBody } from '../src/world/build/body';
import { Nav } from '../src/world/build/nav';
import * as road from '../src/world/chemin/plan';
import { fakeWorld, flatLevel, MemoryStore } from './aide';

const DT = 1 / 60, [OX, OZ] = ORIGIN.chemin, ENDS: readonly StormEnd[] = ['abri', 'marche', 'passe'];
function trip(won = 4, leg = false) {
  const solids = road.solids(); solids.seal(); solids.toggle(road.SHORTCUT, false); road.BAYS.forEach((_, i) => solids.toggle(road.chainName(i), i > won)); const nav = new Nav(road.HALF, solids, road.START), body = createBody({ origin: ORIGIN.chemin, passages: passagesOf('chemin'), heightAt: road.heightAt, surfaceAt: road.surfaceAt }, solids, nav);
  const { ctx } = fakeWorld(), shown = new Map<RoadSpot, readonly [number, number] | null>(), said: string[] = [], notes: { title: string; line: string }[] = [], taps: THREE.Vector3[] = [], storm: boolean[] = [], pick: { f?: (i: number) => void } = {};
  const level = { ...flatLevel(), id: 'chemin' as LevelId, heightAt: body.heightAt, resolve: body.resolve, steer: body.steer, lineOfSight: body.lineOfSight, road: { show: (id: RoadSpot, at: readonly [number, number] | null) => { shown.set(id, at); } } } as unknown as Level; ctx.level = () => level; ctx.won = () => won;
  ctx.bus.on('village:note', (e) => { notes.push(e); }); ctx.bus.on('road:tap', (e) => { taps.push(e.at); }); ctx.bus.on('road:storm', (e) => { storm.push(e.on); });
  const p = createGameProgress(ctx, new MemoryStore()); p.profile.nightsWon = won; const t = p.village.tale; Object.assign(t, { corneille: { did: 0, turn: 0 }, suie: { did: 0, turn: 0 }, lampes: { did: 0, turn: 0 }, pillards: { did: 0, turn: 0 }, braises: { did: 0, turn: 0 }, guetteur: { did: 0, turn: 0 }, eboulis: { did: 0, turn: 0 } });
  const foes = createFoes(ctx); ctx.foes = () => foes; const life = createRoadLife({ ctx, progress: p, band: () => ({ foes } as unknown as Band), open: (d) => { said.push(d.text); if (d.onChoice) pick.f = d.onChoice; } }), hero = Object.assign(ctx.player(), { velocity: new THREE.Vector3(), receiveHit: () => 'ignored' }); let clock = 0;
  const run = (s: number, each?: () => void): void => { for (let i = Math.round(s / DT); i > 0; i--) { nav.tick(); each?.(); foes.update(DT, clock += DT); life.step(DT, clock); } }, to = (x: number, z: number): void => { hero.position.set(OX + x, 0, OZ + z); };
  const goal = leg ? { ...NIGHTS[4]!, leg: 1 } : NIGHTS[4]!; to(7, 29); hero.yaw = 0; life.enter(goal as never, 'village'); return { ctx, p, t, life, hero, run, to, shown, said, notes, taps, storm, pick, level, body, nav };
}
const place = (w: ReturnType<typeof trip>): readonly [number, number] => w.shown.get('passant:thecle')!;

describe('la règle', () => {
  it('elle tombe une fois, après deux à quatre nuits tenues', () => {
    const from = Array.from({ length: 60 }, (_, i) => stormFrom(i + 1)); expect([Math.min(...from), Math.max(...from)]).toEqual([2, 4]); expect(stormDue(undefined, 1, stormFrom(1))).toBe(true); expect(stormDue(undefined, 1, 1)).toBe(false); expect(stormDue({ did: 'abri', turn: 0 }, 1, 9)).toBe(false);
  });
  it('chaque fin donne et reprend, se raconte une fois, et se relit', () => {
    const { ctx } = fakeWorld(), m = createGameProgress(ctx, new MemoryStore()).mods(); expect(stormed(m, undefined)).toBe(m);
    for (const did of ENDS) { const out = stormed(m, { did, turn: 1 }), moved = Object.keys(out).filter((k) => out[k as 'gold'] !== m[k as 'gold']); expect(moved).toHaveLength(2); const s = { did, turn: 3 }; expect(stormWord(s, 'lise')).toBeNull(); expect(stormWord(s, 'odile')).toBe(STORM.odile[did]); expect(stormWord(s, 'odile')).toBeNull(); expect(cleanStorm(s)).toEqual({ did, turn: 3, said: true }); expect(stormLine(s)!.text).toBe(STORM.told[did]); expect(cleanTale({ tourmente: s }).tourmente).toEqual(s); }
    for (const v of [null, 3, {}, { did: 'rien', turn: 1 }, { did: 'abri', turn: -1 }, { did: 'abri', turn: 0.5 }]) expect(cleanStorm(v)).toBeNull(); expect(stormLine(undefined)).toBeNull(); expect(JSON.stringify(STORM)).not.toMatch(/[\d—–']/);
  });
  it('dit de quel côté viennent les coups, où que l’on regarde', () => {
    expect([bearing(0, 0, -5), bearing(0, 5, 0), bearing(0, 0, 5), bearing(0, -5, 0)]).toEqual(['devant', 'droite', 'dos', 'gauche']); expect([bearing(Math.PI / 2, -5, 0), bearing(Math.PI / 2, 0, -5)]).toEqual(['devant', 'droite']);
  });
  it('ce temps-là n’entre pas dans le tour, et bouche la vue', () => { for (let i = 0; i < 40; i++) expect(weatherAt(i)).not.toBe('tourmente'); expect(skyLine('tourmente')).toBeNull(); expect(WEATHER.tourmente.fog).toBeGreaterThan(WEATHER.brume.fog * 4); });
});

describe('sur le chemin', () => {
  it('elle se referme passé le portail ; les coups viennent de Thècle, et cela s’écrit', () => {
    const w = trip(); expect(LOST).toContainEqual(place(w)); w.run(1); expect(w.storm).toEqual([]); w.to(7, 20); w.run(0.1); expect(w.storm).toEqual([true]); expect(w.notes.at(-1)!.title).toBe(STORM.title); w.run(TAP.first + TAP.every + 0.2); expect(w.taps).toHaveLength(2); expect(w.taps[0]!.x - OX).toBeCloseTo(place(w)[0]); expect(w.taps[0]!.z - OZ).toBeCloseTo(place(w)[1]);
    expect(w.notes.filter((n) => n.title === STORM.taps)).toHaveLength(1); w.hero.yaw += Math.PI; w.run(TAP.every); expect(w.notes.filter((n) => n.title === STORM.taps)).toHaveLength(2);
  });
  it('attendre près d’elle : la neige se lève, et pas si l’on s’éloigne', () => {
    const w = trip(); w.to(7, 20); w.run(0.1); const [x, z] = place(w); w.to(x + 1.5, z); w.life.use('passant:thecle'); expect(w.said.at(-1)).toContain(STORM.plea); w.pick.f!(0); w.run(TAP.wait / 2); w.to(7, 20); w.run(TAP.wait); expect(w.t.tourmente).toBeUndefined(); w.to(x + 1.5, z); w.life.use('passant:thecle'); w.run(TAP.wait / 2 + 0.2);
    expect(w.t.tourmente!.did).toBe('abri'); expect(w.storm).toEqual([true, false]); expect(place(w)).toEqual([x, z]); w.to(0, -30); w.run(0.1); w.life.leave(); expect(w.t.tourmente!.did).toBe('abri');
  });
  it('apprendre : elle frappe jusqu’à ce que l’on soit là-haut', () => {
    const w = trip(); w.to(7, 20); w.run(0.1); const [x, z] = place(w); w.to(x + 1.5, z); w.life.use('passant:thecle'); w.pick.f!(1); w.pick.f!(0); w.run(TAP.wait + 1); expect(w.t.tourmente).toBeUndefined(); expect(w.taps.length).toBeGreaterThan(1); w.life.use('passant:thecle'); expect(w.said.at(-1)).toBe(STORM.learning); w.to(0, -30); w.run(0.1); w.life.leave(); expect(w.t.tourmente!.did).toBe('marche'); expect(w.storm).toEqual([true, false]); expect(w.notes.at(-1)!.title).toBe(STORM.through);
  });
  it('passer son chemin se compte là-haut ; rentrer, ou tomber, ne compte pas', () => {
    const a = trip(); a.to(7, 20); a.run(0.1); a.to(0, -30); a.run(0.1); a.life.leave(); expect(a.t.tourmente!.did).toBe('passe'); const b = trip(); b.to(7, 20); b.run(0.1); b.to(7, 29); b.run(0.1); b.life.leave(); expect(b.t.tourmente).toBeUndefined(); expect(b.storm).toEqual([true, false]);
    const c = trip(); c.to(7, 20); c.run(0.1); c.to(0, -30); c.run(0.1); c.life.spared(); c.life.leave(); expect(c.t.tourmente).toBeUndefined(); expect(c.storm).toEqual([true, false]);
  });
  it('ni trop tôt, ni en expédition ; et l’on peut la rejoindre à pied', () => {
    for (const w of [trip(1), trip(4, true)]) { w.to(7, 20); w.run(0.2); expect(w.storm).toEqual([]); }
    const w = trip(), d = new THREE.Vector3(); for (const [x, z] of LOST) { const p = new THREE.Vector3(OX + 7, 0, OZ + 20), g = new THREE.Vector3(OX + x, 0, OZ + z); let n = 0; while (p.distanceTo(g) > 1.6 && n++ < 3000) { w.nav.tick(); w.level.steer(p, g, d); p.addScaledVector(d, 0.06); w.level.resolve(p, 0.4); p.y = 0; } expect(n).toBeLessThan(3000); }
  });
});
