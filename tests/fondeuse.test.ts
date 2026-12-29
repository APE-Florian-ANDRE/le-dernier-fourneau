/** Ysaure, la Fondeuse : ses versées ferment le sol, sa poche vide la ramène au feu, et la renverser l'ouvre. */
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import type { Foe, FoeKind, HitResult, IncomingHit, NightPlace } from '../src/core/types';
import { createFoes } from '../src/foes';
import { begin } from '../src/foes/attacks';
import { NIGHTS } from '../src/foes/nights';
import { SMELTER, SPECS } from '../src/foes/specs';
import type { FoeUnit } from '../src/foes/unit';
import { TRIP, tripOf } from '../src/game/expedition';
import { Fireside } from '../src/game/fireside';
import { ORIGIN } from '../src/core/route';
import { bareLevel, PLANS } from '../src/world/plans';
import { fakeWorld } from './aide';

const HEARTHS: Record<NightPlace, [number, number]> = { forge: [0, 3], neige: [0, 0], sape: [0, 11.4], fonte: [0, 6], cloche: [0, -12.5] };
const V = (x: number, z: number): THREE.Vector3 => new THREE.Vector3(x, 0, z), A = SPECS.fondeuse.attacks;
function scene(fire: readonly [number, number] | null = [0, 12]) {
  const { ctx } = fakeWorld(), foes = createFoes(ctx), level = ctx.level(), seen: Record<string, unknown[]> = {}; ctx.foes = () => foes; let t = 0;
  level.interactables = fire ? [{ id: 'feu', label: '', position: V(...fire), radius: 3 }] : [];
  for (const e of ['melt:pool', 'fire:drawn', 'boss:open', 'boss:bell', 'boss:phase', 'boss:fall'] as const) ctx.bus.on(e, (x: unknown) => { (seen[e] ??= []).push(x); });
  const hit = vi.fn<(h: IncomingHit) => HitResult>(() => 'hit'); Object.assign(ctx.player(), { receiveHit: hit });
  const add = (k: FoeKind, x: number, z: number): FoeUnit => { const u = foes.spawn(k, V(x, z)) as Foe as FoeUnit; u.rest = 99; return u; };
  const run = (s: number, each?: () => boolean | void): boolean => { for (let i = 0; i < Math.round(s * 60); i++) { foes.update(1 / 60, t += 1 / 60); if (each?.()) return true; } return false; };
  const blow = (u: FoeUnit, amount: number): number => u.takeHit({ amount, dir: 'left', kind: 'light', point: u.position.clone(), push: V(0, 0.1), source: 'hero' });
  return { ctx, foes, add, run, blow, hit, seen, hero: ctx.player().position };
}

describe('la Fondeuse', () => {
  it('une versée laisse une flaque qui brûle héros et Sourds, pas elle, puis fige et s’en va', () => {
    const s = scene(), y = s.add('fondeuse', 0, -4), r = s.add('enclume', 9, 9); begin(y, A['versee']!); expect(y.metal).toBe(SMELTER.metal[0] - 1);
    s.hero.set(30, 0, 30); expect(s.run(2, () => s.foes.pools.hot().length > 0)).toBe(true); const [p] = s.foes.pools.hot(); y.rest = 99; expect(s.seen['melt:pool']).toHaveLength(1);
    const at = p!.at.clone(), calm = s.hit.mock.calls.length, full = r.hp; s.run(1.5, () => { s.hero.copy(at); r.position.copy(at).x += 0.3; y.position.copy(at).x -= 0.3; });
    const bites = s.hit.mock.calls.slice(calm); expect(bites.length).toBeGreaterThanOrEqual(2); expect(bites.length).toBeLessThanOrEqual(4); expect(bites[0]![0]).toMatchObject({ kind: 'area', unblockable: true, sourceId: y.id }); expect(r.hp).toBeLessThan(full); expect(y.hp).toBe(y.maxHp);
    s.hero.set(30, 0, 30); s.run(SMELTER.pool.hot); expect(s.foes.pools.hot()).toHaveLength(0); const n = s.hit.mock.calls.length; s.run(1, () => { s.hero.copy(at); }); expect(s.hit.mock.calls.slice(n).filter(([h]) => h.kind === 'area')).toHaveLength(0);
  });
  it('la coulée pose trois flaques en ligne, et s’évite de côté', () => {
    const go = (x: number): { hurt: boolean; pools: THREE.Vector3[] } => { const s = scene(), y = s.add('fondeuse', 0, -8); s.hero.set(0, 0, 0); begin(y, A['coulee']!); s.hero.set(x, 0, 0); const n = s.hit.mock.calls.length; s.run(A['coulee']!.windup + 0.5, () => { s.hero.set(x, 0, 0); }); return { hurt: s.hit.mock.calls.length > n, pools: s.foes.pools.hot().map((p) => p.at) }; };
    const on = go(0), off = go(4); expect(on.hurt).toBe(true); expect(off.hurt).toBe(false); expect(off.pools).toHaveLength(3); for (const p of off.pools) expect(Math.abs(p.x)).toBeLessThan(0.3); expect(off.pools[2]!.z - off.pools[0]!.z).toBeCloseTo(2 * SMELTER.row.step, 1);
  });
  it('le couloir annoncé est bien celui où la fonte tombe, et s’arrête aux murs', () => {
    const s = scene(), y = s.add('fondeuse', 6, -12), said: { dir: THREE.Vector3; length: number }[] = []; s.hero.set(0, 0, -4); s.ctx.bus.on('telegraph', (e) => { said.push(e as never); });
    const wall = 5; s.ctx.level().lineOfSight = (a, b) => Math.hypot(b.x - a.x, b.z - a.z) < wall; begin(y, A['coulee']!); const [t] = said; expect(t!.length).toBeGreaterThan(wall - 1); expect(t!.length).toBeLessThan(wall); expect(t!.dir.length()).toBeCloseTo(1); expect(t!.dir.x).toBeCloseTo(-0.6, 1); expect(t!.dir.z).toBeCloseTo(0.8, 1);
    s.hero.set(30, 0, 30); s.run(A['coulee']!.windup + 0.5); expect(s.foes.pools.hot().length).toBe(1);
  });
  it('poche vide : elle rejoint le feu, puise, et l’emporte en partie', () => {
    const s = scene([0, 14]), y = s.add('fondeuse', 0, -10); s.hero.set(20, 0, 0); y.metal = 0; y.rest = 0; expect(y.thirsty).toBe(true);
    expect(s.run(12, () => y.attack?.shape === 'draw')).toBe(true); expect(Math.hypot(y.position.x, y.position.z - 14)).toBeLessThan(SMELTER.hearth * 3 + 0.2); expect(s.seen['fire:drawn']).toBeUndefined();
    expect(s.run(4, () => !!s.seen['fire:drawn'])).toBe(true); expect(y.metal).toBe(SMELTER.metal[0]); expect(y.thirsty).toBe(false); expect(s.seen['fire:drawn']![0]).toMatchObject({ k: SMELTER.takes });
  });
  it.each(Object.keys(PLANS) as NightPlace[])('%s : elle atteint le feu de partout', async (place) => {
    const { ctx } = fakeWorld(5), level = bareLevel(ctx, await PLANS[place]()), foes = createFoes(ctx), [ox, oz] = ORIGIN[place], fire = V(ox + HEARTHS[place][0], oz + HEARTHS[place][1]); level.interactables = [{ id: 'feu', label: '', position: fire, radius: place === 'forge' ? 4.2 : 3 }]; ctx.level = () => level; ctx.foes = () => foes; ctx.player().position.set(ox, 0, oz + 7); Object.assign(ctx.player(), { eye: V(ox, oz + 7).setY(1.6), receiveHit: () => 'hit' }); level.rule?.start();
    for (const [i, [g]] of Object.entries(level.gates)) {
      foes.clear(); const y = foes.spawn('fondeuse', g!.clone()) as Foe as FoeUnit; y.metal = 0; y.rest = 0; let t = 0, best = 99; while (t < 30 && y.attack?.shape !== 'draw') { foes.update(1 / 30, t += 1 / 30); y.parched = 0; best = Math.min(best, Math.hypot(y.position.x - fire.x, y.position.z - fire.z)); }
      expect(best, `porte ${i}, ${t.toFixed(1)} s`).toBeLessThanOrEqual(SMELTER.hearth * level.interactables[0]!.radius + 0.1);
    }
  });
  it('renverser sa poche l’ouvre longtemps et ne lui laisse qu’un fond ; l’arsenal n’y suffit pas seul', () => {
    const s = scene([0, -8]), y = s.add('fondeuse', 0, -10); y.metal = 0; begin(y, A['puisee']!); s.run(0.5); expect(y.state).toBe('windup');
    y.takeHit({ amount: SMELTER.spill, dir: 'up', kind: 'area', point: y.position.clone(), push: V(0, 0.1), source: 'arsenal' }); expect(y.state).toBe('windup');
    s.blow(y, SMELTER.spill); expect(y.state).toBe('stagger'); expect(y.open).toBe(true); expect(y.metal).toBe(SMELTER.dregs); expect(s.seen['boss:open']!.at(-1)).toMatchObject({ why: 'ladle' }); s.run(5); expect(s.seen['fire:drawn']).toBeUndefined();
  });
  it('d’un feu mort elle ne tire qu’un fond ; sans feu, elle puise où elle est', () => {
    const dead = scene([0, -8]), y = dead.add('fondeuse', 0, -10); dead.ctx.bus.emit('fire:heat', { k: 0 }); y.phase = 2; y.metal = 0; begin(y, A['puisee']!); dead.run(A['puisee']!.windup + 0.1); expect(y.metal).toBe(SMELTER.scrape); expect(dead.seen['fire:drawn']).toBeUndefined();
    const none = scene(null), z = none.add('fondeuse', 0, -10); z.metal = 0; z.rest = 0; none.hero.set(20, 0, 0); expect(none.run(1.5, () => z.attack?.shape === 'draw')).toBe(true);
  });
  it('aux deux tiers puis au tiers, elle change de phase et appelle en puisant', () => {
    const s = scene([0, -8]), y = s.add('fondeuse', 0, -10); s.hero.set(20, 0, 0); y.rest = 0; y.hp = y.maxHp * 0.6; s.run(0.1); expect(y.phase).toBe(1); expect(s.seen['boss:phase']).toHaveLength(1);
    const alone = s.foes.aliveCount(); expect(s.run(4, () => y.attack?.shape === 'draw')).toBe(true); expect(s.foes.aliveCount()).toBe(alone + SMELTER.called); expect(y.finishable).toBe(false); expect(y.haul(0, 0, 1)).toBe(false);
  });
  it('à sa mort tout fige sans plus blesser ; ranger la troupe ôte les flaques', () => {
    const s = scene(), y = s.add('fondeuse', 0, -4); s.foes.pools.pour(0, 6, y); s.run(0.2); expect(s.foes.pools.hot()).toHaveLength(1); s.foes.hush(); expect(s.foes.pools.hot()).toHaveLength(0);
    s.foes.pools.pour(0, 6, y); s.run(0.2); const n = s.ctx.scene.children.length; s.foes.clear(); expect(s.ctx.scene.children.length).toBeLessThan(n); for (let i = 0; i < 40; i++) s.foes.pools.pour(i, 0, y); s.run(0.1); expect(s.foes.pools.hot().length).toBe(SMELTER.pool.most);
  });
  it('garde le dernier feu des expéditions, et nulle part ailleurs', () => {
    expect(JSON.stringify(NIGHTS)).not.toContain('fondeuse'); let k = tripOf(NIGHTS, 3, 5); while (k.leg!.next) { expect(k.boss).toBeUndefined(); expect(k.waves).toHaveLength(TRIP.waves); k = k.leg!.next; } expect(k.boss).toBe('fondeuse'); expect(k.waves).toHaveLength(TRIP.last);
  });
  it('ce qu’elle puise manque au feu, qui baisse aussi pendant le duel', () => {
    const { ctx } = fakeWorld(), heat: number[] = []; ctx.level().interactables = [{ id: 'feu', label: '', position: V(0, 0), radius: 3 }]; ctx.player().position.set(30, 0, 0); const fire = new Fireside(ctx, () => undefined); fire.start(false); ctx.bus.on('fire:heat', (e) => heat.push(e.k));
    ctx.bus.emit('fire:drawn', { at: V(0, 0), k: 0.35 }); expect(fire.heat).toBeCloseTo(0.65); expect(heat.at(-1)).toBeCloseTo(0.65); fire.step(1); expect(fire.heat).toBeCloseTo(0.65); ctx.bus.emit('boss:start', { foe: {} as Foe, name: '' }); fire.step(1); expect(fire.heat).toBeLessThan(0.65);
    for (let i = 0; i < 3; i++) ctx.bus.emit('fire:drawn', { at: V(0, 0), k: 0.35 }); expect(fire.heat).toBe(0);
  });
});

describe('la lame trempée à la fonte', () => {
  it('verse petit, brûle moins, mord aussi le héros, et pas deux fois de suite', () => {
    const s = scene(), pour = (x: number): void => { s.ctx.bus.emit('hero:pour', { at: V(x, 0) }); }; s.hero.set(30, 0, 30); pour(3); pour(-3); s.run(0.1);
    expect(s.seen['melt:pool']).toHaveLength(1); expect(s.seen['melt:pool']![0]).toMatchObject({ radius: SMELTER.mine.r, time: SMELTER.mine.hot, from: null }); expect(SMELTER.mine.r).toBeLessThan(SMELTER.pool.r); expect(SMELTER.mine.foes).toBeLessThan(SMELTER.bite.foes);
    s.run(1, () => { s.hero.set(3, 0, 0); }); expect(s.hit.mock.calls.some(([h]) => h.kind === 'area')).toBe(true); s.hero.set(30, 0, 30);
    s.run(SMELTER.mine.wait); pour(-3); s.run(0.1); expect(s.seen['melt:pool']).toHaveLength(2);
  });
});
