/** Le Puits de relève : trois cloches, une volée chacune ; Vorgar les entend aussi ; le décor suit le plan et tient ses plafonds. */
import * as THREE from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Foe, FoeKind, Level, ModelId } from '../src/core/types';
import { createFoes } from '../src/foes';
import { MODELS } from '../src/game/places';
import { createShaft } from '../src/world/cloche';
import { BELLS, FIRE, LEGS, LOW, PLAN, SHAFT } from '../src/world/cloche/plan';
import { bellName, bellRule, CALL, CRACKED, RINGING, WELL, WHOLE } from '../src/world/cloche/rule';
import type { RuleHost } from '../src/world/build/arena-plan';
import { bareLevel } from '../src/world/plans';
import { FakeFoe, fakeWorld } from './aide';
import { modelSize, realModels } from './modeles';

afterEach(() => { vi.restoreAllMocks(); });
const DT = 1 / 60, v = (x: number, z: number): THREE.Vector3 => new THREE.Vector3(x, 0, z);
/** La règle seule, posée à l'origine : ce qu'elle montre, ce qu'elle dit. */
function rule() {
  const w = fakeWorld(), on = vi.fn(), act = vi.fn(), say = vi.fn();
  const host: RuleHost = { world: (x, z, y = 0) => new THREE.Vector3(x, y, z), grid: vi.fn(), toggle: vi.fn(), lift: vi.fn(), on, act, say };
  const made = bellRule(BELLS)(w.ctx, host), r = made.rule, targets = made.targets!;
  const run = (s: number): void => { for (let i = Math.round(s / DT); i > 0; i--) r.step(DT, 0); };
  /** Dernier état montré d'une pièce. */ const shown = (name: string): number | undefined => on.mock.calls.filter((c) => c[0] === name).at(-1)?.[1] as number | undefined;
  return { ...w, r, targets, on, act, say, run, shown, lure: (x: number, z: number, kind: FoeKind = 'rodeur') => r.lure!(kind, v(x, z)) };
}
/** Le lieu du banc, sans image, avec de vrais Sourds. Coordonnées locales de l'arène. */
function place() {
  const w = fakeWorld(3), level = bareLevel(w.ctx, PLAN), foes = createFoes(w.ctx), receiveHit = vi.fn(() => 'hit'), o = level.spawn.position, at = (x: number, z: number): THREE.Vector3 => v(o.x - PLAN.spawn.x + x, o.z - PLAN.spawn.z + z);
  w.ctx.level = () => level; w.ctx.foes = () => foes; const hero = w.ctx.player(); Object.assign(hero, { eye: new THREE.Vector3(), receiveHit });
  const put = (x: number, z: number): void => { hero.position.copy(at(x, z)); (hero as unknown as { eye: THREE.Vector3 }).eye.copy(hero.position).setY(1.7); };
  let t = 0; const run = (s: number, each?: () => void): void => { for (let i = Math.round(s / DT); i > 0; i--) { t += DT; level.update(DT, t); level.rule!.step(DT, t); foes.update(DT, t); each?.(); } };
  level.rule!.start(); return { ...w, level, foes, receiveHit, at, put, run };
}

describe('la volée', () => {
  it('frappée, la cloche attire quatre secondes, puis se fend pour la nuit ; une seule volée chacune', () => {
    const g = rule(); g.r.start(); expect(g.targets.map((t) => t.enabled)).toEqual([true, true, true]); const [x, z] = BELLS[0]!;
    expect(g.lure(x + 5, z)).toBeNull(); g.targets[0]!.struck(); expect(g.shown(bellName(0))).toBe(RINGING); expect(g.lure(x + 5, z)!.distanceTo(v(x, z))).toBeLessThan(1e-6);
    g.run(CALL.time - 0.1); expect(g.lure(x + 5, z)).not.toBeNull(); g.run(0.2); expect(g.lure(x + 5, z)).toBeNull(); expect(g.shown(bellName(0))).toBe(CRACKED);
    // Fendue : la frapper encore ne fait rien. Les autres restent entières.
    const acts = g.act.mock.calls.length; expect(g.targets[0]!.enabled).toBe(false); g.targets[0]!.struck(); g.run(0.5); expect(g.act).toHaveBeenCalledTimes(acts); expect(g.lure(x + 5, z)).toBeNull();
    expect(g.targets.slice(1).map((t) => t.enabled)).toEqual([true, true]); expect(g.shown(bellName(1))).toBe(WHOLE);
  });
  it('elle porte à dix-huit mètres, pas plus ; de deux cloches, la plus proche l’emporte', () => {
    const g = rule(); g.r.start(); const [x, z] = BELLS[1]!; g.targets[1]!.struck();
    expect(g.lure(x, z + CALL.reach - 0.05)).not.toBeNull(); expect(g.lure(x, z + CALL.reach + 0.05)).toBeNull();
    g.targets[2]!.struck(); const [a, b] = BELLS[2]!; expect(g.lure(a + 1, b)!.distanceTo(v(a, b))).toBeLessThan(1e-6); expect(g.lure(x + 1, z)!.distanceTo(v(x, z))).toBeLessThan(1e-6);
  });
  it('la phrase se dit une fois par nuit', () => { const g = rule(); g.r.start(); g.targets[0]!.struck(); g.targets[1]!.struck(); expect(g.say.mock.calls).toEqual([['La cloche de relève', 'Une volée par cloche. Lui aussi l’entendra.']]); g.r.start(); g.targets[0]!.struck(); expect(g.say).toHaveBeenCalledTimes(2); });
  it('rangée deux fois : tout est entier, muet, éteint ; elle repart à neuf', () => {
    const g = rule(); g.r.stop(); g.r.start(); const boss = new FakeFoe(g.ctx.bus, 0, 9, 900, 'sonneur'); g.foes.push(boss); g.targets[0]!.struck(); g.run(0.2); expect(g.shown(WELL)).toBe(1);
    g.r.stop(); g.r.stop(); for (let i = 0; i < 3; i++) { expect(g.shown(bellName(i))).toBe(WHOLE); expect(g.targets[i]!.enabled).toBe(false); g.targets[i]!.struck(); }
    expect(g.shown(WELL)).toBe(0); g.run(1); expect(g.shown(WELL)).toBe(0); expect(g.lure(BELLS[0]![0], BELLS[0]![1])).toBeNull(); g.r.start(); expect(g.targets.every((t) => t.enabled)).toBe(true);
  });
  it('Vorgar sur elle, elle se brise avant la fin ; le puits rougeoie tant qu’il est debout', () => {
    const g = rule(); g.r.start(); const [x, z] = BELLS[0]!, boss = new FakeFoe(g.ctx.bus, x + 12, z, 900, 'sonneur'); g.foes.push(boss); g.run(0.1); expect(g.shown(WELL)).toBe(1);
    g.targets[0]!.struck(); expect(g.lure(x + 12, z, 'sonneur')).not.toBeNull(); g.run(1); expect(g.shown(bellName(0))).toBe(RINGING); boss.position.set(x + CALL.smash - 0.1, 0, z); g.run(0.1); expect(g.shown(bellName(0))).toBe(CRACKED); expect(g.act.mock.calls.at(-1)![2]).toBe(1);
    // Frappée à son pied, elle sonne quand même un instant.
    boss.position.set(BELLS[1]![0], 0, BELLS[1]![1] + 2); g.targets[1]!.struck(); g.run(CALL.hold - 0.1); expect(g.shown(bellName(1))).toBe(RINGING); g.run(0.2); expect(g.shown(bellName(1))).toBe(CRACKED);
    boss.alive = false; g.run(0.1); expect(g.shown(WELL)).toBe(0);
  });
});

describe('les Sourds et la cloche', () => {
  it('ils quittent le héros pour elle, puis reviennent', () => {
    const near = (ring: boolean): number => { const g = place(), [x, z] = BELLS[0]!; g.put(x - 1, z + 14); const pack = [-2, 0, 2].map((d) => g.foes.spawn('rodeur', g.at(x + d, z + 6))); if (ring) g.level.targets![0]!.struck(); g.run(3); const bell = g.at(x, z), m = pack.reduce((s, f) => s + f.position.distanceTo(bell), 0) / 3; g.run(5); const back = Math.min(...pack.map((f) => f.position.distanceTo(g.ctx.player().position))); expect(back).toBeLessThan(6); g.foes.clear(); return m; };
    expect(near(true)).toBeLessThan(4); expect(near(false)).toBeGreaterThan(7);
  });
  it('attiré, un Sourd frappe encore le héros à sa portée', () => {
    const g = place(), [x, z] = BELLS[0]!; g.put(x + 2.2, z); for (const d of [-1.5, 0, 1.5]) g.foes.spawn('rodeur', g.at(x + 4.5, z + d));
    let during = 0; for (let k = 0; k < 6 && !during; k++) { g.level.rule!.start(); g.level.targets![0]!.struck(); g.run(CALL.time - 0.2, () => { during = g.receiveHit.mock.calls.length; }); }
    expect(during).toBeGreaterThan(0); g.foes.clear();
  });
  it('Vorgar : mêmes phases, aux mêmes points de vie, avec ou sans cloche ; la cloche ne le blesse pas', () => {
    const fight = (ring: boolean): { phases: [number, number][]; lost: number } => {
      const g = place(), [x, z] = BELLS[0]!; g.put(x, z + 10); const boss: Foe = g.foes.spawn('sonneur', g.at(x + 6, z + 4)), phases: [number, number][] = []; g.ctx.bus.on('boss:phase', (e) => phases.push([e.phase, Math.round((boss.hp / boss.maxHp) * 100)]));
      g.run(1); if (ring) g.level.targets![0]!.struck(); g.run(2); const lost = boss.maxHp - boss.hp;
      for (let i = 0; i < 20 && boss.hp > boss.maxHp * 0.12; i++) { if (ring && i === 8) g.level.targets![1]!.struck(); boss.takeHit({ amount: boss.maxHp * 0.05, dir: 'left', kind: 'light', source: 'hero', point: boss.position.clone().setY(1.4), push: new THREE.Vector3() }); g.run(1.2); }
      g.foes.clear(); return { phases, lost };
    };
    const bare = fight(false), rung = fight(true); expect(bare.phases.map((p) => p[0])).toEqual([1, 2]); expect(rung.phases.map((p) => p[0])).toEqual([1, 2]); expect(rung.lost).toBe(0);
    for (const i of [0, 1]) expect(Math.abs(rung.phases[i]![1] - bare.phases[i]![1])).toBeLessThanOrEqual(6);
  });
});

describe('le lieu bâti', () => {
  const PROPS = MODELS.cloche as ModelId[];
  const build = async (): Promise<{ w: ReturnType<typeof fakeWorld>; level: Level }> => { const w = fakeWorld(); await realModels(w.ctx, PROPS); return { w, level: await createShaft(w.ctx) }; };
  it('plafonds : 190 000 triangles, 100 maillages, 450 Ko pour la cloche ; aucun relief sur l’aire de combat', async () => {
    const { level } = await build(); let meshes = 0, tris = 0; const p = new THREE.Vector3(), m = new THREE.Matrix4(), low: string[] = [];
    level.group.updateMatrixWorld(true); const o = level.spawn.position;
    level.group.traverse((n) => {
      if (!(n instanceof THREE.Mesh || n instanceof THREE.Points)) return; meshes++; const g = n.geometry as THREE.BufferGeometry, count = n instanceof THREE.InstancedMesh ? n.count : 1, pos = g.attributes.position!; tris += ((g.index?.count ?? pos.count) / 3) * count;
      // Rien de bâti ne dépasse du sol là où le plan laisse passer.
      if (!(n instanceof THREE.Mesh) || !/\|/.test(n.name) || /passage|galerie/.test(n.name)) return; m.copy(n.matrixWorld);
      for (let i = 0; i < pos.count; i++) { p.fromBufferAttribute(pos as THREE.BufferAttribute, i).applyMatrix4(m); const x = p.x - o.x + PLAN.spawn.x, z = p.z - o.z + PLAN.spawn.z, r = Math.hypot(x, z); if (p.y < 0.09 || p.y > 2.1 || r > 28 || r < SHAFT.r + 0.45) continue; if (Math.hypot(x - FIRE.x, z - FIRE.z) < 1.3 || LEGS.some(([a, b]) => Math.hypot(x - a, z - b) < 1.35) || LOW.some(([d, q]) => Math.hypot(x - Math.sin(d * Math.PI / 180) * q, z - Math.cos(d * Math.PI / 180) * q) < 2.1) || BELLS.some(([a, b]) => Math.hypot(x - a, z - b) < 1.5)) continue; low.push(`${n.name} ${x.toFixed(1)} ${p.y.toFixed(2)} ${z.toFixed(1)}`); }
    });
    expect(low.slice(0, 5)).toEqual([]); expect(tris).toBeLessThan(190_000); expect(meshes).toBeLessThanOrEqual(100); expect(modelSize('p_cloche' as ModelId)).toBeLessThanOrEqual(450 * 1024); level.dispose();
  }, 30_000);
  it('la cloche entière cède la place à la fendue, sa lanterne s’éteint ; tout revient au rangement', async () => {
    const { level } = await build(), rule = level.rule!, first = (n: string): THREE.Object3D => level.group.getObjectByName(n)!; let t = 0; const run = (s: number): void => { for (let i = Math.round(s / DT); i > 0; i--) { t += DT; rule.step(DT, t); level.update(DT, t); } };
    const on = (n: string): boolean => first(n).scale.x > 0.5; rule.start(); run(0.1); expect(first('saine').parent!.name).toBe('cloche'); expect(on('saine')).toBe(true); expect(on('fendue')).toBe(false);
    const rest = first('saine').parent!.quaternion.clone(); level.targets![0]!.struck(); run(0.3); expect(first('saine').parent!.quaternion.angleTo(rest)).toBeGreaterThan(0.02); expect(on('saine')).toBe(true); expect(on('fendue')).toBe(false);
    run(CALL.time); expect(on('saine')).toBe(false); expect(on('fendue')).toBe(true); expect(first('fendue').position.distanceTo(first('saine').position)).toBeLessThan(1e-6); run(2); expect(first('saine').parent!.quaternion.angleTo(rest)).toBeLessThan(1e-3);
    rule.stop(); rule.stop(); expect(on('saine')).toBe(true); expect(on('fendue')).toBe(false); level.dispose();
  }, 30_000);
  it('le puits rougeoie à l’arrivée de Vorgar, puis s’éteint', async () => {
    const { w, level } = await build(), pool = level.group.getObjectByName('metal_puits')!; let t = 0; const run = (s: number): void => { for (let i = Math.round(s / DT); i > 0; i--) { t += DT; level.rule!.step(DT, t); level.update(DT, t); } };
    level.rule!.start(); run(0.5); expect(pool.visible).toBe(false); const boss = new FakeFoe(w.ctx.bus, 0, 0, 900, 'sonneur'); w.foes.push(boss); run(4); expect(pool.visible).toBe(true); expect(pool.position.y).toBeCloseTo(-6.2, 1); expect(pool.position.y).toBeLessThan(0);
    boss.alive = false; run(6); expect(pool.visible).toBe(false); level.dispose();
  }, 30_000);
});
