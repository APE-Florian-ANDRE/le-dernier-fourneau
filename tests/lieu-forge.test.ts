/** La Porte des Soufflets : la herse tombe une fois par nuit, dès la troisième vague, jamais sur personne ; les Sourds font le tour. */
import * as THREE from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createDirector, createFoes, NIGHTS, VIGIL_SPEC } from '../src/foes';
import type { Level } from '../src/core/types';
import { createLevel } from '../src/world';
import type { RuleHost } from '../src/world/build/arena-plan';
import { PLAN, PORTE } from '../src/world/forge/plan';
import { DROP, GATE, gateRule, LIFTING, PEG, RAISED, SHUT } from '../src/world/forge/rule';
import { bareLevel } from '../src/world/plans';
import { FakeFoe, fakeWorld } from './aide';

afterEach(() => { vi.restoreAllMocks(); });
const DT = 1 / 60;
function rule() {
  const w = fakeWorld(), on = vi.fn(), act = vi.fn(), say = vi.fn(), grid = vi.fn(); w.ctx.player().position.set(0, 0, 3);
  const host: RuleHost = { world: (x, z, y = 0) => new THREE.Vector3(x, y, z), grid, toggle: vi.fn(), lift: vi.fn(), on, act, say };
  const made = gateRule(PORTE)(w.ctx, host), r = made.rule, peg = made.targets[0]!, run = (s: number): void => { for (let i = Math.round(s / DT); i > 0; i--) r.step(DT, 0); };
  const shown = (n: string): number => on.mock.calls.filter((c) => c[0] === n).at(-1)![1] as number, down = (): boolean => grid.mock.calls.at(-1)![0] === 1;
  return { ...w, r, peg, on, act, say, run, shown, down };
}
/** Longueur du trajet guidé, du départ au but. */
function walk(l: Level, from: THREE.Vector3, to: THREE.Vector3): { length: number; west: number } {
  const p = from.clone(), d = new THREE.Vector3(); let west = 0;
  for (let i = 0; i < 1400; i++) { if (Math.hypot(to.x - p.x, to.z - p.z) < 2.8) return { length: i * 0.1, west }; l.update(DT, i * DT); l.steer(p, to, d); p.addScaledVector(d, 0.1); l.resolve(p, 0.35); west = Math.min(west, p.x - to.x); }
  return { length: NaN, west };
}

describe('la herse de la grande porte', () => {
  it('le taquet se frappe dès la troisième vague ; elle tombe vingt secondes, une seule fois par nuit', () => {
    const g = rule(); g.r.start(); expect(g.peg.enabled).toBe(false); g.peg.struck(); g.run(0.1); expect(g.down()).toBe(false);
    g.r.wave!(0); g.r.wave!(1); expect(g.peg.enabled).toBe(false); expect(g.say).not.toHaveBeenCalled();
    g.r.wave!(DROP.wave); expect(g.peg.enabled).toBe(true); expect(g.say.mock.calls).toEqual([['La herse de la grande porte', 'Frappez le taquet : la herse tombe. Ils feront le tour.']]);
    g.peg.struck(); expect(g.shown(PEG)).toBe(1); g.run(DT); expect(g.down()).toBe(true); expect(g.shown(GATE)).toBe(SHUT);
    g.run(DROP.time - 0.1); expect(g.down()).toBe(true); g.run(0.2); expect(g.down()).toBe(false); expect(g.shown(GATE)).toBe(LIFTING);
    g.r.wave!(3); g.r.wave!(4); g.peg.struck(); g.run(1); expect(g.peg.enabled).toBe(false); expect(g.down()).toBe(false); expect(g.say).toHaveBeenCalledTimes(1);
  });
  it('elle attend tant qu’un corps est dessous : héros ou Sourd debout', () => {
    const g = rule(), hero = g.ctx.player().position; g.r.start(); g.r.wave!(2); hero.set(1, 0, 23.7); g.peg.struck(); g.run(3); expect(g.down()).toBe(false);
    const foe = new FakeFoe(g.ctx.bus, -4, 24); g.foes.push(foe); hero.set(0, 0, 3); g.run(1); expect(g.down()).toBe(false); foe.alive = false; g.run(DT); expect(g.down()).toBe(true);
  });
  it('rangée deux fois, à tout moment : levée, muette ; elle repart à neuf', () => {
    const g = rule(); g.r.stop(); g.r.start(); g.r.wave!(2); g.peg.struck(); g.run(1); g.r.stop(); g.r.stop(); expect(g.down()).toBe(false); expect(g.shown(GATE)).toBe(RAISED); expect(g.shown(PEG)).toBe(0); expect(g.peg.enabled).toBe(false);
    g.r.wave!(3); g.run(30); expect(g.peg.enabled).toBe(false); expect(g.down()).toBe(false); g.r.start(); g.r.wave!(2); expect(g.peg.enabled).toBe(true);
  });
  it('baissée, le col fait le tour par la brèche ; levée, il passe tout droit', () => {
    const { ctx } = fakeWorld(), l = bareLevel(ctx, PLAN), o = l.spawn.position, fire = new THREE.Vector3(o.x, 0, o.z - PLAN.spawn.z + PLAN.fire.z), hero = ctx.player().position.copy(fire).setX(fire.x + 5); l.rule!.start(); l.rule!.wave!(2);
    const from = l.gates.col!.slice(0, 5), before = from.map((p) => walk(l, p, fire)); l.targets![0]!.struck(); l.rule!.step(DT, 0); const after = from.map((p) => walk(l, p, fire));
    for (const b of before) { expect(b.length).toBeGreaterThan(20); expect(b.length).toBeLessThan(32); } for (const a of after) { expect(a.length).toBeGreaterThan(42); expect(a.length).toBeLessThan(66); expect(a.west).toBeLessThan(-20); }
    expect(l.lineOfSight(hero.clone().setY(1.7), new THREE.Vector3(hero.x, 1.7, hero.z + 26))).toBe(false); l.rule!.stop(); expect(walk(l, from[0]!, fire).length).toBeCloseTo(before[0]!.length, 1);
  });
  it('la veille et l’exercice gardent la terrasse sans règle : le directeur n’annonce rien', () => {
    for (const spec of [VIGIL_SPEC, NIGHTS[0]!]) {
      const { ctx } = fakeWorld(), l = bareLevel(ctx, PLAN); ctx.level = () => l; const foes = createFoes(ctx), dir = createDirector(ctx); ctx.foes = () => foes; const wave = vi.fn(l.rule!.wave!.bind(l.rule)); l.rule!.wave = wave; l.rule!.stop();
      dir.start(spec); for (let i = 0; i < 900; i++) dir.update(1 / 30, i / 30); expect(wave.mock.calls.length > 0).toBe(spec !== VIGIL_SPEC); expect(l.targets![0]!.enabled).toBe(false); dir.stop(); foes.clear();
    }
  });
});

describe('le lieu bâti', () => {
  it('la herse suit la règle, tient sous ses plafonds et rend la terrasse comme elle était', async () => {
    const { ctx } = fakeWorld(), l = await createLevel('forge', ctx); let meshes = 0, tris = 0, t = 0; const run = (s: number): void => { for (let i = Math.round(s / DT); i > 0; i--) { t += DT; l.rule!.step(DT, t); l.update(DT, t); } };
    l.group.traverse((n) => { if (!(n instanceof THREE.Mesh)) return; meshes++; const g = n.geometry as THREE.BufferGeometry; tris += (g.index?.count ?? g.attributes.position!.count) / 3 * (n instanceof THREE.InstancedMesh ? n.count : 1); });
    // La terrasse comptait 106 maillages et 222 644 triangles avant la herse : celle-ci n’a pas le droit de l’alourdir.
    expect(meshes).toBeLessThanOrEqual(115); expect(tris).toBeLessThan(230_000);
    const gate = l.group.getObjectByName('taquet')!.parent!.children.find((c) => c.name === 'herse' && c.userData.moving && Math.abs(c.position.z - PORTE.at[1]) < 0.5)!; const up = gate.position.y; expect(up).toBeGreaterThan(4); expect(gate.visible).toBe(true);
    l.rule!.start(); l.rule!.wave!(2); l.targets![0]!.struck(); run(1); expect(gate.position.y).toBe(0); run(DROP.time); run(4); expect(gate.position.y).toBeCloseTo(up, 1);
    l.rule!.start(); l.rule!.wave!(2); l.targets![0]!.struck(); run(1); l.rule!.stop(); expect(gate.position.y).toBe(up); l.dispose();
  }, 30_000);
});
