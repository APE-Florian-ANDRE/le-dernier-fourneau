/** Porte-lanterne : sa lampe presse les siens, et l’éteindre les ralentit. */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { Foe, FoeKind } from '../src/core/types';
import { createFoes, VIGIL_SPEC } from '../src/foes';
import { NIGHTS } from '../src/foes/nights';
import { LANTERN } from '../src/foes/specs';
import type { FoeUnit } from '../src/foes/unit';
import { fakeWorld } from './aide';

const V = (x: number, z: number): THREE.Vector3 => new THREE.Vector3(x, 0, z);
function scene() {
  const { ctx } = fakeWorld(), foes = createFoes(ctx); ctx.foes = () => foes; let t = 0;
  const add = (k: FoeKind, x: number, z: number): FoeUnit => { const u = foes.spawn(k, V(x, z)) as Foe as FoeUnit; u.rest = 99; return u; };
  const run = (s: number, each?: () => void): void => { for (let i = 0; i < Math.round(s * 60); i++) { foes.update(1 / 60, t += 1 / 60); each?.(); } };
  return { ctx, add, run };
}
describe('Porte-lanterne', () => {
  it('presse les Sourds à portée, pas les lointains, ni lui-même, ni Vorgar ; deux lampes ne s’ajoutent pas', () => {
    const s = scene(), l = s.add('lanterne', 0, -14), near = s.add('rodeur', 2, -14), far = s.add('rodeur', 0, -14 - LANTERN.reach - 4), boss = s.add('sonneur', -3, -14); s.add('lanterne', 1, -15); s.run(1 / 60);
    expect(near.haste / near.pace).toBeCloseTo(LANTERN.pace, 5); for (const u of [l, far, boss]) expect(u.haste).toBe(u.pace);
  });
  it('un Rôdeur éclairé arrive plus vite', () => {
    const go = (lamp: boolean): number => { const s = scene(), r = s.add('rodeur', 0, -22); const l = lamp ? s.add('lanterne', 0, -23) : null; s.run(1.5, () => l?.position.set(r.position.x, 0, r.position.z - 2)); return -r.position.z; };
    expect(22 - go(true)).toBeGreaterThan((22 - go(false)) * 1.12);
  });
  it('bourrade ou parade : la lampe s’éteint puis se rallume ; sa mort l’éteint pour de bon', () => {
    const s = scene(), l = s.add('lanterne', 0, -14), r = s.add('rodeur', 2, -14); s.run(0.1); expect(l.burning).toBe(true);
    l.stagger(0.5); s.run(0.1); expect(l.burning).toBe(false); expect(r.haste).toBe(r.pace);
    s.run(LANTERN.out); expect(l.burning).toBe(true);
    l.takeHit({ amount: 999, dir: 'left', kind: 'light', point: l.position.clone(), push: V(0, -1), source: 'hero' }); r.position.copy(l.position); s.run(0.1); expect(r.haste).toBe(r.pace);
  });
  it('reste en retrait, sans frapper de loin', () => {
    const s = scene(), l = s.add('lanterne', 0, -12); l.rest = 0; let near = 99, struck = false; s.run(8, () => { near = Math.min(near, l.position.length()); struck ||= l.state === 'windup'; }); expect(near).toBeGreaterThan(5); expect(struck).toBe(false);
  });
  it('dans la veille seulement, avec sa réponse annoncée', () => {
    expect(JSON.stringify(NIGHTS)).not.toContain('lanterne');
    const at = Array.from({ length: 10 }, (_, i) => VIGIL_SPEC.next!(i)).filter((w) => w.groups.some((g) => g.kind === 'lanterne')); expect(at).toHaveLength(1); expect(at[0]!.line).toContain('Éteignez');
  });
});
