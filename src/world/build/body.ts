/** Corps d'un lieu sans image : obstacles, navigation, hauteurs. Le jeu et le banc d'équilibre marchent sur le même.
 * Les plans parlent en coordonnées locales ; tout ce qui sort d'ici est dans le repère du monde. */
import * as THREE from 'three';
import { GALLERY, inGallery, type Passage } from '../../core/route';
import type { Level, Surface } from '../../core/types';
import type { Solids } from './collide';
import type { Nav } from './nav';

export interface BodyPlan {
  origin?: readonly [number, number]; passages?: readonly Passage[]; roof?: THREE.Vector4;
  heightAt(x: number, z: number): number; surfaceAt(x: number, z: number): Surface;
}
export type Body = Pick<Level, 'heightAt' | 'surfaceAt' | 'resolve' | 'steer' | 'lineOfSight'> & { covered(x: number, z: number): boolean };
const a = new THREE.Vector3(), b = new THREE.Vector3();

/** Intérieur d'une galerie, murs exclus : son sol est plat et dur, le même des deux côtés du plan. */
const inside = (p: Passage, x: number, z: number): boolean => inGallery(p, x, z);

export function createBody(plan: BodyPlan, solids: Solids, nav: Nav): Body {
  const [ox, oz] = plan.origin ?? [0, 0], ways = plan.passages ?? [], { roof } = plan;
  const way = (x: number, z: number): Passage | null => { for (let i = 0; i < ways.length; i++) if (inside(ways[i], x, z)) return ways[i]; return null; };
  return {
    heightAt: (x, z) => way(x, z)?.floor ?? plan.heightAt(x - ox, z - oz),
    surfaceAt: (x, z) => (way(x, z) ? 'dirt' : plan.surfaceAt(x - ox, z - oz)),
    covered: (x, z) => !!way(x, z) || (!!roof && x - ox > roof.x && z - oz > roof.y && x - ox < roof.z && z - oz < roof.w),
    resolve: (pos, radius) => {
      a.set(pos.x - ox, pos.y, pos.z - oz); const x0 = a.x, z0 = a.z;
      const lost = solids.push(a, radius), c = nav.cell(a.x, a.z), near = nav.nearest[c];
      if (near >= 0 && near !== c) {
        // Coincé dans un angle ou passé derrière un décor : retour vers la case libre la plus proche.
        const x = nav.at(near % nav.n), z = nav.at((near / nav.n) | 0), d = Math.hypot(a.x - x, a.z - z);
        if (d > 1.6) { a.x = x; a.z = z; } else if (lost > 0.01) { a.x += (x - a.x) * 0.5; a.z += (z - a.z) * 0.5; }
      }
      // Rien n'a poussé : la position reste la même au bit près.
      if (a.x !== x0) pos.x = a.x + ox; if (a.z !== z0) pos.z = a.z + oz;
    },
    steer: (from, to, out) => nav.steer(a.set(from.x - ox, from.y, from.z - oz), b.set(to.x - ox, to.y, to.z - oz), out),
    lineOfSight: (from, to) => solids.clear(a.set(from.x - ox, from.y, from.z - oz), b.set(to.x - ox, to.y, to.z - oz)),
  };
}
/** Emprise d'une galerie en coordonnées locales, élargie de `m` : xmin, zmin, xmax, zmax. */
export function footprint(p: Passage, origin: readonly [number, number], m = 0): THREE.Vector4 {
  const x = p.at[0] - origin[0], z = p.at[1] - origin[1], w = GALLERY.offset + GALLERY.width / 2 + GALLERY.wall + m, l = GALLERY.length / 2 + m;
  return new THREE.Vector4(x - w, z - l, x + w, z + l);
}
export const within = (r: THREE.Vector4, x: number, z: number): boolean => x > r.x && z > r.y && x < r.z && z < r.w;
