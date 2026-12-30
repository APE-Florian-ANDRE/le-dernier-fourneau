/** Traverser la place : par la porte la plus éloignée du héros, vers la plus éloignée de celle-là. */
import type * as THREE from 'three';
import type { Level } from '../core/types';

const flat = (a: THREE.Vector3, b: THREE.Vector3): number => Math.hypot(a.x - b.x, a.z - b.z);
/** Null s'il n'y a pas deux portes. En dessous de `reach` mètres on n'aurait pas le temps de choisir : ils font un détour par une troisième. */
export function crossing(level: Level, hero: THREE.Vector3, reach: number): { from: THREE.Vector3; way: THREE.Vector3[] } | null {
  const gates = Object.values(level.gates).flatMap((g) => g ?? []); if (gates.length < 2) return null;
  const far = (at: THREE.Vector3, but?: THREE.Vector3): THREE.Vector3 => gates.filter((g) => g !== but).reduce((a, b) => (flat(b, at) > flat(a, at) ? b : a)), from = far(hero), way = [far(from, from)];
  if (flat(from, way[0]!) < reach && gates.length > 2) way.push(gates.filter((g) => g !== way[0] && g !== from).reduce((a, b) => (flat(b, way[0]!) > flat(a, way[0]!) ? b : a)));
  return { from: from.clone(), way };
}
