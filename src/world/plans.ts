/** Plans des arènes, et le lieu sans image qu'en tire le banc d'équilibre : mêmes obstacles, mêmes hauteurs, mêmes portes que le jeu. */
import * as THREE from 'three';
import { ORIGIN, passagesOf } from '../core/route';
import type { Ctx, GateId, Level, NightPlace } from '../core/types';
import { rulesOf, type ArenaPlan, type RuleHost } from './build/arena-plan';
import { createBody } from './build/body';
import { Nav } from './build/nav';

export const PLANS: Readonly<Record<NightPlace, () => Promise<ArenaPlan>>> = {
  forge: async () => (await import('./forge/plan')).PLAN,
  neige: async () => (await import('./neige/plan')).PLAN,
  sape: async () => (await import('./sape/plan')).PLAN,
  fonte: async () => (await import('./fonte/plan')).PLAN,
  cloche: async () => (await import('./cloche/plan')).PLAN,
};

export function bareLevel(ctx: Ctx, plan: ArenaPlan): Level {
  let i = 0;
  const origin = ORIGIN[plan.id], world = (x: number, z: number, y = plan.heightAt(x, z, i)): THREE.Vector3 => new THREE.Vector3(x + origin[0], y, z + origin[1]);
  const solids = plan.solids(); solids.seal();
  const named = new Set(plan.grids.flat()), navs = plan.grids.map((on) => { for (const n of named) solids.toggle(n, on.includes(n)); return new Nav(plan.half, solids, plan.spawn); });
  const passages = passagesOf(plan.id), bodies = navs.map((nav, k) => createBody({ ...plan, origin, passages, heightAt: (x, z) => plan.heightAt(x, z, k), surfaceAt: plan.surfaceAt }, solids, nav));
  const grid = (k: number): void => { i = k; for (const n of named) solids.toggle(n, plan.grids[k]!.includes(n)); }; grid(0);
  const host: RuleHost = { world, grid, toggle: (n, on) => solids.toggle(n, on), lift: (n, top) => solids.lift(n, top), on: () => undefined, act: (what, at, k = 1) => ctx.bus.emit('place:act', { what, at, k }), say: () => undefined };
  const rules = rulesOf(plan, ctx, host);
  return {
    id: plan.id, group: new THREE.Group(), spawn: { position: world(plan.spawn.x, plan.spawn.z), yaw: plan.yaw }, interactables: [],
    gates: Object.fromEntries((Object.keys(plan.gates) as GateId[]).map((g) => [g, plan.gates[g].map((v) => world(v.x, v.z, v.y))])),
    heightAt: (x, z) => bodies[i].heightAt(x, z), surfaceAt: (x, z) => bodies[i].surfaceAt(x, z), covered: (x, z) => bodies[i].covered(x, z),
    resolve: (p, r) => bodies[i].resolve(p, r), steer: (a, b, o) => bodies[i].steer(a, b, o), lineOfSight: (a, b) => bodies[i].lineOfSight(a, b),
    ...rules, gateNames: plan.gateNames, seal: (id, shut) => solids.toggle(id === 'seuil' ? 'seuil' : `herse:${id}`, shut),
    setDawn: () => undefined, update: () => navs[i].tick(), dispose: () => undefined,
  };
}
