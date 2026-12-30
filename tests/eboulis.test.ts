/** Les coups sous les pierres : deux tas, un vivant, un Sourd, et l'oreille pour choisir. Vrai chemin, vrais Sourds. */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { ORIGIN, passagesOf } from '../src/core/route';
import type { LevelId, RoadSpot } from '../src/core/types';
import { createFoes, NIGHTS } from '../src/foes';
import { HEARD } from '../src/foes/specs';
import type { FoeUnit } from '../src/foes/unit';
import type { Band } from '../src/game/band';
import { aliveUnder, cleanSlide, HOARD, KNOCK, SLIDE, slideDue, slideFrom, slideLine, slideWord } from '../src/game/eboulis';
import { createGameProgress } from '../src/game/progress';
import { createRoadLife } from '../src/game/road';
import { HEAPS } from '../src/game/road/eboulis';
import { cleanTale } from '../src/game/tale';
import { createBody } from '../src/world/build/body';
import { Nav } from '../src/world/build/nav';
import * as road from '../src/world/chemin/plan';
import { fakeWorld, flatLevel, MemoryStore } from './aide';

const DT = 1 / 60, [OX, OZ] = ORIGIN.chemin;
type At = readonly [number, number];
interface Said { speaker: string; text: string; choices?: string[]; onChoice?: (i: number) => void }
function trip(won = 3, lot = 1) {
  const solids = road.solids(); solids.seal(); solids.toggle(road.SHORTCUT, false); const nav = new Nav(road.HALF, solids, road.START), body = createBody({ origin: ORIGIN.chemin, passages: passagesOf('chemin'), heightAt: road.heightAt, surfaceAt: road.surfaceAt }, solids, nav);
  const { ctx } = fakeWorld(), shown = new Map<RoadSpot, At | null>(), said: Said[] = [], notes: string[] = [], level = { ...flatLevel(), id: 'chemin' as LevelId, heightAt: body.heightAt, resolve: body.resolve, steer: body.steer, road: { show: (id: RoadSpot, at: At | null) => { shown.set(id, at); }, crow: () => undefined, dog: null } } as never;
  ctx.level = () => level; ctx.won = () => won; ctx.bus.on('village:note', (e) => { notes.push(e.title); });
  const p = createGameProgress(ctx, new MemoryStore()), t = p.village.tale; p.profile.nightsWon = won; Object.assign(p.village, { lot }); t.lampes = { did: 2, turn: 0 }; t.corneille = { did: 0, turn: 0 }; t.pillards = { turn: 0 }; t.braises = { did: 2, turn: 0 }; t.guetteur = { turn: 0 };
  const foes = createFoes(ctx); ctx.foes = () => foes; const life = createRoadLife({ ctx, progress: p, band: () => ({ foes }) as unknown as Band, open: (d) => { said.push(d); } }), hero = Object.assign(ctx.player(), { velocity: new THREE.Vector3(), receiveHit: () => 'ignored' as const });
  let clock = 0; const run = (s: number, each?: (dt: number) => void): void => { for (let i = Math.round(s / DT); i > 0; i--) { nav.tick(); each?.(DT); foes.update(DT, clock += DT); life.step(DT, clock); } };
  const put = (x: number, z: number): void => { hero.position.set(OX + x, 0, OZ + z); hero.velocity.set(0, 0, 0); run(DT * 2); }, enter = (): void => { hero.position.set(OX + 6, 0, OZ + 36); life.enter(NIGHTS[Math.min(5, won + 1) - 1]!, 'village'); run(0.1); put(6, 29); };
  const use = (i: 0 | 1): Said | undefined => { said.length = 0; life.use(`butin:tas:${i}`); return said.at(-1); }, at = (id: string): At | null => shown.get(id as RoadSpot) ?? null;
  const heard: { i: number; own: boolean; t: number }[] = []; ctx.bus.on('road:knock', (e) => { heard.push({ i: Math.abs(e.at.x - OX - HEAPS[0][0]) < 0.1 ? 0 : 1, own: e.own, t: clock }); });
  const near = (i: 0 | 1): void => put(HEAPS[i][0], HEAPS[i][1] + 2.4), good = (): 0 | 1 => aliveUnder(p.village.lot);
  return { ctx, p, life, foes, hero, run, put, enter, use, at, near, good, heard, said, notes, shown, solids, tale: () => p.village.tale.eboulis };
}

describe('on frappe sous les pierres', () => {
  it('une fois, après deux ou trois nuits tenues, jamais avec une autre surprise ; le vivant n’est pas toujours du même côté', () => {
    const lots = Array.from({ length: 40 }, (_, i) => i + 1); expect(new Set(lots.map(slideFrom))).toEqual(new Set([2, 3])); expect(new Set(lots.map(aliveUnder))).toEqual(new Set([0, 1]));
    expect(slideDue(undefined, 1, 1, false)).toBe(false); expect(slideDue(undefined, 1, 3, false)).toBe(true); expect(slideDue(undefined, 1, 3, true)).toBe(false); expect(slideDue({ did: 2, turn: 0 }, 1, 5, false)).toBe(false);
    const a = trip(); a.enter(); for (const i of [0, 1] as const) expect(a.at(`butin:tas:${i}`)).toEqual(HEAPS[i]); expect(a.notes).toContain(SLIDE.title); expect(a.at('passant:blaise')).toBeNull();
    const b = trip(); delete b.p.village.tale.braises; b.enter(); expect(b.at('butin:tas:0')).toBeNull();
  });
  it('les tas sont sur du sol libre, loin de tout ce qui se ramasse, et chacun peut les atteindre', () => {
    for (const [x, z] of HEAPS) { const q = new THREE.Vector3(x, 0, z); trip().solids.push(q, 1.3); expect(Math.hypot(q.x - x, q.z - z)).toBeLessThan(0.02); for (const [a, b, k] of road.TREES) expect(Math.hypot(a - x, b - z)).toBeGreaterThan(1.4 + k * 0.5); }
    for (let turn = 0; turn < 30; turn++) { const a = trip(); a.p.village.road.turn = turn; a.enter(); for (const [id, at] of a.shown) if (at && !/tas|trou/.test(id)) for (const h of HEAPS) expect(Math.hypot(at[0] - h[0], at[1] - h[1]), id).toBeGreaterThan(2.4); }
  });
  it('sans y toucher, les deux tas frappent pareil : deux coups, une pause ; de trop loin, on n’entend rien', () => {
    const a = trip(); a.enter(); a.near(0); a.heard.length = 0; a.run(20); for (const i of [0, 1]) { const h = a.heard.filter((k) => k.i === i); expect(h.length).toBeGreaterThan(6); expect(h.every((k) => !k.own)).toBe(true); }
    a.put(HEAPS[0][0], HEAPS[0][1] - KNOCK.hear - 20); a.heard.length = 0; a.run(10); expect(a.heard).toHaveLength(0);
  });
  it('si l’on toque trois fois, seul le vivant répond par trois', () => {
    for (let lot = 1; lot < 12; lot++) for (const i of [0, 1] as const) {
      const a = trip(3, lot); a.enter(); a.near(i); a.run(1.3 + lot * 0.4); a.use(i)!.onChoice!(0); a.heard.length = 0; a.run(8); const own = a.heard.filter((k) => k.own); expect(own).toHaveLength(KNOCK.ours); expect(own.every((k) => k.i === i)).toBe(true);
      const last = own.at(-1)!.t, back = a.heard.filter((k) => k.i === i && !k.own && k.t > last), runs: number[] = []; let prev = -9; for (const k of back) { if (k.t - prev < KNOCK.beat * 1.5) runs[runs.length - 1]!++; else runs.push(1); prev = k.t; }
      if (i === a.good()) { expect(runs[0]).toBe(KNOCK.ours); expect(back[0]!.t - last).toBeGreaterThan(1); expect(runs.slice(1).every((n) => n <= KNOCK.plain)).toBe(true); } else expect(runs.every((n) => n <= KNOCK.plain)).toBe(true);
    }
  });
});

describe('on en ouvre un', () => {
  it('le bon : Blaise se redresse, parle, et reste sur le chemin aux départs suivants', () => {
    const a = trip(), g = a.good(); a.enter(); a.near(g); a.use(g)!.onChoice!(1); a.run(1); expect(a.tale()).toEqual({ did: 0, turn: a.p.village.road.turn, at: g }); expect(a.at('passant:blaise')).toEqual(HEAPS[g]); expect(a.at('butin:tas:0')).toBeNull(); expect(a.at('butin:trou:1')).not.toBeNull(); expect(a.life.awake).toBe(false);
    a.heard.length = 0; a.run(8); expect(a.heard).toHaveLength(0); for (const line of [...SLIDE.thanks, SLIDE.thanks[1]]) { a.life.use('passant:blaise'); expect(a.said.at(-1)).toMatchObject({ speaker: 'Blaise', text: line }); }
    a.life.leave(); a.p.village.road.turn++; a.enter(); expect(a.at('passant:blaise')).toEqual(HEAPS[g]); a.life.use('passant:blaise'); expect(a.said.at(-1)!.text).toBe(SLIDE.after[0]);
    expect(a.p.heard).toBe(false); a.p.startRun('brenna'); expect(a.p.heard).toBe(true);
  });
  it('le mauvais : un Sourd se lève ; abattu, il laisse sa ferraille, une fois', () => {
    const a = trip(), b = (1 - a.good()) as 0 | 1; a.enter(); a.near(b); const iron = a.p.profile.matter.fer; a.use(b)!.onChoice!(1); expect(a.life.awake).toBe(true); expect(a.tale()).toMatchObject({ did: 1, at: b }); expect(a.at('passant:blaise')).toBeNull(); a.run(0.2);
    const f = a.foes.units.find((u) => u.alive && Math.hypot(u.position.x - OX - HEAPS[b][0], u.position.z - OZ - HEAPS[b][1]) < 2)!; expect(f.kind).toBe('piocheur'); f.takeHit({ amount: 1e6, dir: 'left', kind: 'light', source: 'hero', point: f.position.clone(), push: new THREE.Vector3() }); a.run(0.1);
    expect(a.life.awake).toBe(false); expect(a.p.profile.matter.fer).toBe(iron + HOARD.fer); expect(a.notes).toContain(SLIDE.hoard); a.p.startRun('brenna'); expect(a.p.heard).toBe(false);
  });
  it('le mauvais, puis on part ou l’on tombe : il ne revient pas', () => { for (const how of ['leave', 'spared'] as const) { const a = trip(), b = (1 - a.good()) as 0 | 1; a.enter(); a.near(b); a.use(b)!.onChoice!(1); if (how === 'spared') a.life.spared(); a.life.leave(); a.foes.clear(); a.enter(); a.near(b); a.run(1); expect(a.life.awake).toBe(false); } });
  it('aucun : si l’on a toqué, c’est écrit ; sinon, on frappera encore une autre fois', () => {
    const a = trip(); a.enter(); a.near(0); a.use(0)!.onChoice!(2); a.life.leave(); expect(a.tale()).toBeUndefined(); a.enter(); a.near(0); a.use(0)!.onChoice!(0); a.run(1); a.life.leave(); expect(a.tale()).toMatchObject({ did: 2 }); a.enter(); expect(a.at('butin:tas:0')).toBeNull(); expect(a.at('butin:trou:0')).not.toBeNull();
  });
});

describe('ce qui en reste', () => {
  it('les Fouisseurs sortent en chancelant, et eux seuls', () => {
    for (const on of [false, true]) { const { ctx } = fakeWorld(); ctx.heard = () => on; const foes = createFoes(ctx), at = new THREE.Vector3(9, 0, 0), f = foes.spawn('fouisseur', at) as FoeUnit, r = foes.spawn('rodeur', at) as FoeUnit; expect(f.state === 'stagger').toBe(on); expect(r.state).not.toBe('stagger'); } expect(HEARD).toBeLessThan(2);
  });
  it('l’histoire, le mot du père Anselin et la relecture', () => {
    for (const did of [0, 1, 2] as const) { const s = { did, turn: 3 }; expect(slideLine(s)!.text).toBe(SLIDE.told[did]); expect(slideWord(s, 'maud')).toBeNull(); expect(slideWord(s, 'anselin')).toBe(SLIDE.anselin[did]); expect(slideWord(s, 'anselin')).toBeNull(); }
    expect(slideLine(undefined)).toBeNull(); expect(cleanTale({ eboulis: { did: 0, turn: 4, at: 1, said: true, x: 2 } }).eboulis).toEqual({ did: 0, turn: 4, at: 1, said: true }); expect(cleanSlide({ did: 2, turn: 1, at: 1 })).toEqual({ did: 2, turn: 1 });
    for (const v of [null, 4, {}, { did: 3, turn: 1 }, { did: 1, turn: -1 }, { did: 1, turn: 0.5 }]) expect(cleanSlide(v)).toBeNull(); expect(JSON.stringify(SLIDE)).not.toMatch(/[—–']/);
  });
});
