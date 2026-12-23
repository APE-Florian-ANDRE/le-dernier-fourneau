/** La Fosse aux étincelles. Bouchon : un sol plat et nu, que le chantier de l'arène remplace en entier. */
import * as THREE from 'three';
import type { Ctx, Level } from '../../core/types';

/** Rayon où l'on se bat, en mètres. */
const REACH = 9;

export async function createArena(_ctx: Ctx): Promise<Level> {
  const group = new THREE.Group(); group.name = 'arene';
  return {
    id: 'arene', group, spawn: { position: new THREE.Vector3(0, 0, 5), yaw: 0 }, gates: {}, interactables: [],
    heightAt: () => 0, surfaceAt: () => 'stone',
    resolve: (p, r) => { const d = Math.hypot(p.x, p.z), max = REACH - r; if (d > max) { p.x *= max / d; p.z *= max / d; } },
    steer: (a, b, out) => { out.subVectors(b, a).setY(0); return out.lengthSq() > 1e-8 ? out.normalize() : out; },
    lineOfSight: () => true, setDawn: () => undefined, update: () => undefined, dispose: () => undefined,
  };
}
