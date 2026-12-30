/** Le guetteur : il compte les gestes, court le dire, et les Sourds s'y préparent. Vrai chemin, vrais Sourds. */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { ORIGIN, passagesOf } from '../src/core/route';
import type { LevelId, RoadSpot } from '../src/core/types';
import { SHOWN, WARY, wary, type Shown } from '../src/core/wary';
import { createFoes, NIGHTS } from '../src/foes';
import type { FoeUnit } from '../src/foes/unit';
import { HERO_BASE } from '../src/game/balance';
import type { Band } from '../src/game/band';
import { dailyPlan } from '../src/game/daily';
import { cleanWatch, lessonOf, WATCH, WATCH_RULE, watchDue, watchFrom, watchLine, watchWord } from '../src/game/guetteur';
import { createGameProgress } from '../src/game/progress';
import { createRoadLife } from '../src/game/road';
import { STANDS } from '../src/game/road/guetteur';
import { SPOTS } from '../src/game/road';
import { cleanTale } from '../src/game/tale';
import { MOVE } from '../src/player/tuning';
import { createBody } from '../src/world/build/body';
import { Nav } from '../src/world/build/nav';
import * as road from '../src/world/chemin/plan';
import { fakeWorld, flatLevel, MemoryStore } from './aide';

const DT = 1 / 60, [OX, OZ] = ORIGIN.chemin;
type At = readonly [number, number];
interface Said { speaker: string; text: string; choices?: string[]; onChoice?: (i: number) => void }
function trip(won = 3) {
  const solids = road.solids(); solids.seal(); solids.toggle(road.SHORTCUT, false); road.BAYS.forEach((_, i) => solids.toggle(road.chainName(i), i > won)); const nav = new Nav(road.HALF, solids, road.START), body = createBody({ origin: ORIGIN.chemin, passages: passagesOf('chemin'), heightAt: road.heightAt, surfaceAt: road.surfaceAt }, solids, nav);
  const { ctx } = fakeWorld(), shown = new Map<RoadSpot, At | null>(), said: Said[] = [], notes: string[] = [], level = { ...flatLevel(), id: 'chemin' as LevelId, heightAt: body.heightAt, resolve: body.resolve, steer: body.steer, road: { show: (id: RoadSpot, at: At | null) => { shown.set(id, at); } } };
  ctx.level = () => level; ctx.won = () => won; ctx.bus.on('village:note', (e) => { notes.push(e.title); });
  const p = createGameProgress(ctx, new MemoryStore()), t = p.village.tale; p.profile.nightsWon = won; t.lampes = { did: 2, turn: 0 }; t.corneille = { did: 0, turn: 0 }; t.pillards = { turn: 0 }; t.braises = { did: 0, turn: 0 };
  const foes = createFoes(ctx), host = { ready: true }; ctx.foes = () => foes; const life = createRoadLife({ ctx, progress: p, band: () => (host.ready ? ({ foes } as unknown as Band) : null), open: (d) => { said.push(d); } }), hero = Object.assign(ctx.player(), { velocity: new THREE.Vector3(), receiveHit: () => 'ignored' });
  let clock = 0; const run = (s: number, each?: (dt: number) => void): void => { for (let i = Math.round(s / DT); i > 0; i--) { nav.tick(); each?.(DT); foes.update(DT, clock += DT); life.step(DT, clock); } };
  const enter = (): void => { hero.position.set(OX + 6, 0, OZ + 36); life.enter(NIGHTS[Math.min(5, won + 1) - 1]!, 'village'); run(0.1); }, spy = (): FoeUnit | null => foes.units.find((u) => u.kind === 'lanterne' && u.alive) ?? null, guards = (): FoeUnit[] => foes.units.filter((u) => u.kind !== 'lanterne' && u.alive);
  const kill = (u: FoeUnit): void => { u.takeHit({ amount: 1e6, dir: 'left', kind: 'light', source: 'hero', point: u.position.clone(), push: new THREE.Vector3(1, 0, 0) }); run(DT); };
  /** Au contact de ceux qui barrent la route : ils s'éveillent. */
  const fight = (): void => { run(0.5); const g = guards()[0]!; hero.position.copy(g.position).add(new THREE.Vector3(0, 0, 2)); hero.velocity.set(4, 0, 0); run(2); };
  const show = (n: Partial<Record<Shown, number>>): void => { const g = guards()[0]!; for (let i = 0; i < (n.parade ?? 0); i++) ctx.bus.emit('player:hurt', { amount: 0, from: g.position, dir: 'left', result: 'parried' }); for (let i = 0; i < (n.esquive ?? 0); i++) ctx.bus.emit('player:perfect', { at: g.position }); for (let i = 0; i < (n.bourrade ?? 0); i++) ctx.bus.emit('player:shove', { hits: 1 }); for (let i = 0; i < (n.lourd ?? 0); i++) ctx.bus.emit('foe:hit', { foe: g, amount: 1, point: g.position, push: g.position, dir: 'left', kind: 'heavy', crit: false, killed: false, source: 'hero' }); };
  const clear = (): void => { for (const g of guards()) kill(g); };
  return { ctx, p, life, hero, run, enter, spy, guards, kill, fight, show, clear, said, notes, host, level, tale: () => p.village.tale.guetteur };
}

describe('celui qui regarde', () => {
  it('une fois, après deux ou trois nuits tenues selon la partie, là où des Sourds barrent la route', () => {
    const lots = Array.from({ length: 40 }, (_, i) => watchFrom(i + 1)); expect(new Set(lots)).toEqual(new Set([2, 3])); const lot = lots.indexOf(3) + 1;
    expect(watchDue(undefined, lot, 2)).toBe(false); expect(watchDue(undefined, lot, 3)).toBe(true); expect(watchDue({ turn: 1 }, lot, 5)).toBe(false);
    const a = trip(); a.enter(); expect(a.spy()).not.toBeNull(); expect(a.p.spied).toBe(true); const b = trip(1); b.enter(); expect(b.spy()).toBeNull(); const c = trip(); delete c.p.village.tale.pillards; c.enter(); expect(c.spy()).toBeNull();
  });
  it('au sol, hors des murs, assez loin des dormeurs pour ne pas les presser', () => {
    const s = road.solids(); s.seal(); STANDS.forEach((w, i) => { const [x, z] = w[0]!, p = new THREE.Vector3(x, 0, z); s.push(p, 0.4); expect(Math.hypot(p.x - x, p.z - z), `${i}`).toBeLessThan(0.02); const [fx, fz] = SPOTS.foes[i]!, d = Math.hypot(fx - x, fz - z); expect(d).toBeGreaterThan(12); expect(d).toBeLessThan(20); });
  });
  it('il se tient là sans bouger ni frapper, et ne compte que le combat', () => {
    const a = trip(); a.enter(); const u = a.spy()!, at = u.position.clone(); a.run(4); expect(u.position.distanceTo(at)).toBeLessThan(0.05); expect(a.notes).not.toContain(WATCH.title); expect(a.life.awake).toBe(false);
    a.show({ parade: 5 }); a.fight(); expect(a.notes).toContain(WATCH.title); expect(a.life.awake).toBe(true); expect(u.position.distanceTo(at)).toBeLessThan(0.05); a.clear(); a.run(30); expect(a.tale()).toEqual({ turn: a.p.village.road.turn }); expect(a.notes).toContain(WATCH.gone);
  });
  it('le combat fini, il range son ardoise, court, et dit le geste le plus vu', () => {
    for (const g of SHOWN) {
      const a = trip(); a.enter(); a.fight(); a.show({ parade: 1, [g]: 3 }); a.clear(); expect(a.notes).toContain(WATCH.off); expect(a.tale()).toBeUndefined(); expect(a.life.awake).toBe(true); a.run(30);
      expect(a.tale(), g).toEqual({ turn: a.p.village.road.turn, saw: g }); expect(a.p.stats().wary).toBe(g); expect(a.notes).toContain(WATCH.told); expect(a.life.awake).toBe(false); a.life.leave(); a.enter(); expect(a.spy()).toBeNull();
    }
  });
  it('chaque héros peut le rattraper s’il part tout de suite, et le manque s’il traîne', () => {
    for (const h of ['brenna', 'oric', 'sifa', 'ilse'] as const) for (const side of [0, 1] as const) for (const [wait, caught] of [[0.8, true], [9, false]] as const) {
      const a = trip(); (a.p.village as { turn: number }).turn = side; a.enter(); a.fight(); a.show({ lourd: 3 }); const u = a.spy()!; a.clear(); const d = new THREE.Vector3(), v = HERO_BASE[h].speed * MOVE.runFactor; let s = 0;
      a.run(30, (dt) => { s += dt; if (!u.alive || s < wait) return; a.level.steer(a.hero.position, u.position, d); a.hero.position.addScaledVector(d, v * dt); a.level.resolve(a.hero.position, 0.36); if (a.hero.position.distanceTo(u.position) < 1.8) u.takeHit({ amount: 1e6, dir: 'left', kind: 'light', source: 'hero', point: u.position.clone(), push: new THREE.Vector3() }); });
      expect(a.tale(), `${h} ${side} ${wait}`).toEqual({ turn: a.p.village.road.turn, ...(caught ? { felled: true } : { saw: 'lourd' }) });
    }
  });
  it('abattu, il ne dit rien et laisse deux éclats ; approché ou touché, il file avec ce qu’il sait', () => {
    const a = trip(), { shards } = a.p.profile; a.enter(); a.fight(); a.show({ parade: 3 }); a.kill(a.spy()!); expect(a.tale()).toEqual({ turn: a.p.village.road.turn, felled: true }); expect(a.p.profile.shards).toBe(shards + WATCH_RULE.shards); expect(a.p.stats().wary).toBeUndefined(); expect(a.p.watched('parade', false)).toBe(false);
    const b = trip(); b.enter(); b.fight(); b.show({ bourrade: 2 }); const u = b.spy()!; b.hero.position.copy(u.position).add(new THREE.Vector3(6, 0, 0)); b.run(0.1); expect(b.notes).toContain(WATCH.off); b.hero.position.set(OX, 0, OZ + 20); b.run(30); expect(b.tale()!.saw).toBe('bourrade');
    const n = trip(); n.enter(); n.run(0.3); const q = n.spy()!; n.hero.position.copy(q.position).add(new THREE.Vector3(3, 0, 0)); n.run(3); expect(q.state).toBe('move'); expect(n.notes).not.toContain(WATCH.off); n.hero.position.set(OX, 0, OZ + 20); n.fight(); n.show({ lourd: 2 }); n.clear(); n.run(30); expect(n.tale()!.saw).toBe('lourd');
    const c = trip(); c.enter(); c.fight(); const w = c.spy()!; w.takeHit({ amount: 1, dir: 'left', kind: 'arrow', source: 'hero', point: w.position.clone(), push: new THREE.Vector3() }); c.run(0.1); expect(w.state).toBe('rout');
  });
  it('quitter le chemin, ou y tomber, n’écrit rien : il reviendra', () => {
    const a = trip(); a.enter(); a.fight(); a.show({ parade: 3 }); a.life.leave(); expect(a.tale()).toBeUndefined(); expect(a.p.spied).toBe(true); const b = trip(); b.enter(); b.fight(); b.show({ parade: 3 }); b.life.spared(); b.run(2); expect(b.tale()).toBeUndefined(); expect(b.life.awake).toBe(false);
  });
});
describe('ce que les Sourds en font', () => {
  it('le geste attendu rend moins, les autres un peu plus ; sans guetteur, rien ne change', () => { for (const g of SHOWN) { expect(wary(undefined, g)).toBe(1); expect(WARY[g][0]).toBeLessThan(1); expect(WARY[g][1]).toBeGreaterThan(1); for (const o of SHOWN) expect(wary(o, g)).toBe(WARY[g][o === g ? 0 : 1]); } });
  it('un coup lourd attendu fait moins mal, un coup ordinaire autant', () => {
    const deal = (saw: Shown | undefined, kind: 'heavy' | 'light'): number => { const { ctx } = fakeWorld(), st = { ...ctx.stats(), ...(saw && { wary: saw }) }; ctx.stats = () => st; const f = createFoes(ctx).spawn('enclume', new THREE.Vector3(3, 0, 0)); return f.takeHit({ amount: 20, dir: 'left', kind, source: 'hero', point: f.position.clone(), push: new THREE.Vector3(1, 0, 0) }); };
    expect(deal(undefined, 'heavy')).toBe(20); expect(deal('lourd', 'heavy')).toBeCloseTo(20 * WARY.lourd[0]); expect(deal('parade', 'heavy')).toBeCloseTo(20 * WARY.lourd[1]); expect(deal('lourd', 'light')).toBe(20);
  });
  it('le défi du jour l’ignore : tous y jouent la même nuit', () => { const a = trip(5); a.p.watched('parade', false); expect(a.p.stats().wary).toBe('parade'); a.p.startRun('brenna', dailyPlan(1)); expect(a.p.stats().wary).toBeUndefined(); });
  it('il faut deux fois le même geste pour qu’il le retienne', () => { expect(lessonOf({ parade: 1, esquive: 1, bourrade: 1, lourd: 1 })).toBeNull(); expect(lessonOf({ parade: 2, esquive: 2, bourrade: 0, lourd: 0 })).toBe('parade'); expect(lessonOf({ parade: 0, esquive: 0, bourrade: 1, lourd: 4 })).toBe('lourd'); });
  it('Brémond en dit un mot, une fois ; une sauvegarde abîmée se nettoie ; les textes tiennent la règle', () => {
    const w = { turn: 1, saw: 'parade' as const }; expect(watchWord(w, 'maud')).toBeNull(); expect(watchWord(w, 'bremond')).toBe(WATCH.smith[0]); expect(watchWord(w, 'bremond')).toBeNull(); expect(watchWord({ turn: 1, felled: true }, 'bremond')).toBe(WATCH.smith[1]); expect(watchWord({ turn: 1 }, 'bremond')).toBeNull();
    expect(cleanTale({ guetteur: { turn: 4, saw: 'lourd', felled: true, said: true } }).guetteur).toEqual({ turn: 4, saw: 'lourd', said: true }); expect(cleanWatch({ turn: 2, saw: 'autre' })).toEqual({ turn: 2 }); for (const v of [null, 3, {}, { turn: -1 }, { turn: 1.5 }]) expect(cleanWatch(v)).toBeNull();
    expect(watchLine(undefined)).toBeNull(); for (const x of [{ turn: 1 }, { turn: 1, felled: true as const }, ...SHOWN.map((saw) => ({ turn: 1, saw }))]) expect(watchLine(x)!.text).not.toMatch(/[\d—–']/); for (const x of [WATCH.far, WATCH.none, WATCH.felled_line, ...WATCH.smith, ...Object.values(WATCH.off_line)]) expect(x).not.toMatch(/[\d—–']/);
  });
});
