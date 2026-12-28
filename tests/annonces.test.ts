/** Annonces au sol : elles suivent le relief, même quand un plancher s'ouvre sous elles. */
import * as THREE from 'three';
import { expect, it } from 'vitest';
import type { Level } from '../src/core/types';
import { createFx } from '../src/fx';
import type { RuleHost } from '../src/world/build/arena-plan';
import { PIT, PITS, PLAN } from '../src/world/fonte/plan';
import { bareLevel } from '../src/world/plans';
import { fakeWorld } from './aide';

it('un cercle et un trait ouverts sur le plancher descendent avec lui, sans changer de place ni d’heure', () => {
  const w = fakeWorld(), { ctx } = w; let host: RuleHost | null = null; const level: Level = bareLevel(ctx, { ...PLAN, rule: (c, h) => { host = h; return PLAN.rule(c, h); } }); ctx.level = () => level;
  const fx = createFx(ctx), o = level.spawn.position, at = (x: number, z: number): THREE.Vector3 => new THREE.Vector3(o.x - PLAN.spawn.x + x, 0, o.z - PLAN.spawn.z + z), [px, pz] = PITS[0]!;
  ctx.bus.emit('telegraph', { ownerId: 1, shape: 'circle', at: at(px, pz), radius: 2.4, time: 1.5 });
  ctx.bus.emit('telegraph', { ownerId: 2, shape: 'line', at: at(px, pz + 9), dir: new THREE.Vector3(0, 0, -1), length: 14, width: 0.4, time: 1.5 });
  const mesh = ctx.scene.getObjectByName('fx_annonces') as THREE.Mesh, pos = mesh.geometry.attributes.position as THREE.BufferAttribute, before = Float32Array.from(pos.array), time = Float32Array.from(mesh.geometry.attributes.aTime!.array);
  const live = (f: (i: number) => void): void => { for (let i = 0; i < pos.count; i++) if (pos.getX(i) !== 0 || pos.getZ(i) !== 0) f(i); };
  /** Écart au sol réel, sous chaque point. */
  const gap = (): number => { let m = 0; live((i) => { m = Math.max(m, Math.abs(pos.getY(i) - 0.05 - level.heightAt(pos.getX(i), pos.getZ(i)))); }); return m; };
  fx.update(1 / 60, 0); expect(gap()).toBeLessThan(1e-4);
  host!.grid(1); expect(gap()).toBeCloseTo(-PIT, 2); host!.act('plancher', at(px, pz), 1); expect(gap()).toBeLessThan(1e-4);
  let low = 0, high = 0; live((i) => { expect([pos.getX(i), pos.getZ(i)]).toEqual([before[i * 3], before[i * 3 + 2]]); if (pos.getY(i) < -0.5) low++; else high++; });
  expect(low).toBeGreaterThan(400); expect(high).toBeGreaterThan(40); expect(Float32Array.from(mesh.geometry.attributes.aTime!.array)).toEqual(time);
  fx.dispose();
});
