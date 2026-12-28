/** Le sol sous les pas : dans chaque lieu à pied, partout où l'on peut se tenir, il y a de la matière sous la semelle. Un jour de dix centimètres se voit. */
import * as THREE from 'three';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { NIGHT_PLACES, ORIGIN } from '../src/core/route';
import type { Level, LevelId } from '../src/core/types';
import { createLevel } from '../src/world';
import { groundMesh } from '../src/world/build/terrain';
import { fakeWorld } from './aide';

beforeAll(() => { vi.spyOn(console, 'warn').mockImplementation(() => undefined); });
afterAll(() => { vi.restoreAllMocks(); });

/** Faces du lieu tournées vers le haut, à un mètre près de la hauteur attendue (le fond d’une fosse se voit entre deux planches), rangées par case d’un mètre. Une série se compte exemplaire par exemplaire. */
function floors(l: Level): (x: number, z: number, y: number) => boolean {
  const cells = new Map<string, number[][]>(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), m = new THREE.Matrix4(), v = new THREE.Vector3();
  l.group.updateMatrixWorld(true);
  l.group.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return; const g = o.geometry as THREE.BufferGeometry, p = g.attributes.position as THREE.BufferAttribute, n = g.index?.count ?? p.count, at = (i: number): number => g.index?.getX(i) ?? i;
    for (let k = 0; k < (o instanceof THREE.InstancedMesh ? o.count : 1); k++) {
      m.copy(o.matrixWorld); if (o instanceof THREE.InstancedMesh) { const one = new THREE.Matrix4(); o.getMatrixAt(k, one); m.multiply(one); }
      for (let i = 0; i < n; i += 3) {
        a.fromBufferAttribute(p, at(i)).applyMatrix4(m); b.fromBufferAttribute(p, at(i + 1)).applyMatrix4(m); c.fromBufferAttribute(p, at(i + 2)).applyMatrix4(m);
        const up = (b.z - a.z) * (c.x - a.x) - (b.x - a.x) * (c.z - a.z); if (up <= 1e-7) continue;
        const t = [a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z];
        for (let x = Math.floor(Math.min(a.x, b.x, c.x)); x <= Math.max(a.x, b.x, c.x); x++) for (let z = Math.floor(Math.min(a.z, b.z, c.z)); z <= Math.max(a.z, b.z, c.z); z++) { const key = `${x},${z}`, l2 = cells.get(key); if (l2) l2.push(t); else cells.set(key, [t]); }
      }
    }
  });
  return (x, z, y) => (cells.get(`${Math.floor(x)},${Math.floor(z)}`) ?? []).some((t) => {
    const [ax, ay, az, bx, by, bz, cx, cy, cz] = t as [number, number, number, number, number, number, number, number, number], d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz), u = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / d, w = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / d;
    if (u < -1e-6 || w < -1e-6 || u + w > 1 + 1e-6) return false; v.y = u * ay + w * by + (1 - u - w) * cy; return Math.abs(v.y - y) < 1;
  });
}

describe('le sol', () => {
  it('une grille finit exactement au bord demandé, quel que soit son pas', () => {
    for (const [z0, z1, step] of [[-6.5, 9, 0.7], [9, 25, 0.7], [-9.5, 0, 0.6], [30, 40, 0.8]] as const) { const g = groundMesh(-5, 5, z0, z1, step, () => 0, () => 0, new THREE.MeshBasicMaterial()).geometry; g.computeBoundingBox(); expect(g.boundingBox!.min.z).toBeCloseTo(z0, 4); expect(g.boundingBox!.max.z).toBeCloseTo(z1, 4); expect(g.boundingBox!.max.x).toBeCloseTo(5, 4); }
  });
  it.each<LevelId>(['chemin', ...NIGHT_PLACES])('%s : aucun jour sous les pas du héros', async (id) => {
    const l = await createLevel(id, fakeWorld().ctx), under = floors(l), [ox, oz] = ORIGIN[id], p = new THREE.Vector3(), holes: string[] = []; let stood = 0;
    // Passé le bout des galeries (48 m), on est dans la roche : personne n’y va.
    const look = (x: number, z: number): void => { if (Math.abs(z) > 48) return; p.set(x + ox, 0, z + oz); p.y = l.heightAt(p.x, p.z); l.resolve(p, 0.3); if (Math.hypot(p.x - ox - x, p.z - oz - z) > 1e-3) return; stood++; if (!under(p.x, p.z, l.heightAt(p.x, p.z))) holes.push(`${x.toFixed(2)} ; ${z.toFixed(2)}`); };
    // Deux peignes serrés, l'un en travers de l'autre : une fente de dix centimètres ne passe pas entre les dents.
    for (let a = -50; a < 50; a += 1.37) for (let b = -50; b < 50; b += 0.07) { look(a, b); look(b, a); }
    expect(stood).toBeGreaterThan(5000); expect(holes, holes.slice(0, 12).join(' | ')).toHaveLength(0); l.dispose();
  }, 60_000);
});
