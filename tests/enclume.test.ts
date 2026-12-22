/** Enclume de Maud : le marteau tombe d'arrière en avant, vers le fer. */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { FIST, mixPose, newPose, type Pose } from '../src/player/poses';

const along = (p: Pose): THREE.Vector3 => new THREE.Vector3(0, 1, 0).applyQuaternion(p.q);
/** Tête du marteau : à 0,6 m du poing. */
const head = (p: Pose): THREE.Vector3 => along(p).multiplyScalar(0.6).add(p.p);

describe('frappe à l’enclume', () => {
  it('levé, le manche monte et penche en arrière ; frappé, il pointe devant', () => {
    const up = along(FIST.raised), down = along(FIST.struck);
    expect(up.y).toBeGreaterThan(0.9); expect(up.z).toBeGreaterThan(0); expect(down.z).toBeLessThan(-0.9);
  });
  it('la tête finit devant et plus bas, sans traverser l’écran', () => {
    const a = head(FIST.raised), b = head(FIST.struck), p = newPose(); expect(b.z).toBeLessThan(a.z - 0.4); expect(b.y).toBeLessThan(a.y);
    let y = Infinity;
    for (let i = 0; i <= 10; i++) { mixPose(p, FIST.raised, FIST.struck, i / 10); const h = head(p); expect(Math.abs(h.x)).toBeLessThan(0.4); expect(h.y).toBeLessThan(y + 0.02); y = h.y; }
  });
});
