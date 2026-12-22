/** Arc qui plie : une seule déformation, calculée sur le modèle, ploie les branches et tire la corde vers la main. */
import * as THREE from 'three';

/** Repère du modèle : corde vers +Z. */
export const NOCK = { y: 0.045, rest: 0.177, draw: 0.34 };
/** Point d'appui de la flèche sur la poignée. */
export const REST = new THREE.Vector3(0.022, 0.08, 0);
const TIP = 0.664;
const stringZ = (y: number): number => { const a = Math.abs(y); return a < 0.6 ? 0.177 - (0.004 * a) / 0.6 : 0.173 - (0.008 * (a - 0.6)) / 0.064; };
const bendZ = (y: number): number => { const t = Math.max(0, (Math.abs(y) - 0.07) / 0.63); return 0.13 * t * t; };
const bendY = (y: number): number => { const t = Math.max(0, (Math.abs(y) - 0.07) / 0.63); return -Math.sign(y) * 0.07 * t * t * t; };

export const isString = (x: number, y: number, z: number): boolean => Math.abs(y) <= TIP + 0.001 && Math.hypot(x, z - stringZ(y)) < 0.0045;
/** Déplacement d'un point du modèle à pleine tension. */
export function flexAt(x: number, y: number, z: number, out: THREE.Vector3): THREE.Vector3 {
  if (!isString(x, y, z)) return out.set(0, bendY(y), bendZ(y));
  const end = y >= NOCK.y ? TIP : -TIP, s = (y - NOCK.y) / (end - NOCK.y);
  const ty = NOCK.y + (end + bendY(end) - NOCK.y) * s, tz = (NOCK.rest + NOCK.draw) * (1 - s) + (stringZ(end) + bendZ(end)) * s;
  return out.set(0, ty - y, tz - stringZ(y));
}
/** Prépare le modèle ; la fonction rendue règle la tension (0 au repos, 1 à fond). */
export function bowFlex(root: THREE.Object3D): (k: number) => void {
  const meshes: THREE.Mesh[] = [], d = new THREE.Vector3();
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const g = mesh.geometry, p = g.attributes['position'];
    if (!p) return;
    if (!g.morphAttributes['position']) {
      const a = new Float32Array(p.count * 3);
      for (let i = 0; i < p.count; i++) flexAt(p.getX(i), p.getY(i), p.getZ(i), d).toArray(a, i * 3);
      g.morphAttributes['position'] = [new THREE.Float32BufferAttribute(a, 3)];
      g.morphTargetsRelative = true;
    }
    mesh.updateMorphTargets(); meshes.push(mesh);
  });
  return (k) => { for (const o of meshes) if (o.morphTargetInfluences) o.morphTargetInfluences[0] = k; };
}
