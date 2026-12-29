/** Traces de pas dans la neige, et souffle de la porte de la Fosse. */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { Foe } from '../src/core/types';
import { FxKit } from '../src/fx/kit';
import { FIXED, TRACK, Tracks } from '../src/fx/tracks';
import { fakeWorld } from './aide';

const field = () => {
  const { ctx } = fakeWorld(), level = ctx.level(); level.surfaceAt = (x) => (x < 50 ? 'snow' : 'stone');
  const kit = new FxKit(ctx), tracks = new Tracks(kit), at = ctx.player().position, m = tracks.mesh.instanceMatrix.array;
  kit.forward.set(0, 0, -1);
  const spot = (k: number, i = k + FIXED): THREE.Vector3 => new THREE.Vector3(m[i * 16 + 12], m[i * 16 + 13], m[i * 16 + 14]);
  return { ctx, kit, tracks, at, spot };
};
describe('traces de pas', () => {
  it('le héros marque la neige, un pied après l’autre ; la pierre ne garde rien', () => {
    const { tracks, at, spot } = field(); tracks.step(); at.z = -0.8; tracks.step(); tracks.update(1); expect(tracks.count).toBe(2); expect(tracks.mesh.visible).toBe(true);
    expect(Math.sign(spot(0).x)).toBe(-Math.sign(spot(1).x)); expect(Math.abs(spot(0).x)).toBeCloseTo(TRACK.side, 5); expect(spot(1).z).toBeCloseTo(-0.8, 5);
    at.x = 60; tracks.step(); tracks.update(2); expect(tracks.count).toBe(2);
    // La face regarde le ciel, la pointe va où va le héros.
    const e = new THREE.Matrix4(); tracks.mesh.getMatrixAt(FIXED, e); expect(e.elements[9]).toBeCloseTo(1, 5); expect(e.elements[6]).toBeLessThan(0); expect(e.determinant()).toBeGreaterThan(0);
  });
  it('un Sourd laisse sa piste en marchant, pas en bondissant, ni de très loin', () => {
    const { ctx, tracks } = field(), foe = { alive: true, height: 1.8, position: new THREE.Vector3(3, 0, 0) } as unknown as Foe; (ctx.foes().list as Foe[]).push(foe);
    tracks.update(0); expect(tracks.count).toBe(0); for (let i = 1; i <= 40; i++) { foe.position.z = i * 0.1; tracks.update(i / 60); } expect(tracks.count).toBe(5);
    foe.position.z += 6; tracks.update(1); expect(tracks.count).toBe(5); foe.position.z = 200; tracks.update(2); foe.position.z = 201; tracks.update(3); expect(tracks.count).toBe(5);
  });
  it('la nappe garde un nombre fixe de traces, et la plus vieille se comble avant de resservir', () => {
    const { ctx, tracks, at } = field(); ctx.settings.quality = 'low'; for (let i = 0; i < 300; i++) { at.z = -i; tracks.update(i * 0.4); tracks.step(); } tracks.update(120); expect(tracks.count).toBe(90);
    const t = tracks.mesh.geometry.getAttribute('aMark'), next = FIXED + 300 % 90; expect(t.getY(next)).toBeLessThan(120 - TRACK.fade); tracks.clear(); expect(tracks.count).toBe(0); expect(tracks.mesh.visible).toBe(false);
  });
});
