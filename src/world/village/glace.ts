/** La glace du puits : six quartiers pris entre les pierres. La masse en fait tomber deux par coup, les braises la rongent par le bord. */
import * as THREE from 'three';
import { heightAt, WELL } from './plan';

const PARTS = 6, RADIUS = 0.8, THICK = 0.05, TOP = 0.99;
export interface WellIce { readonly group: THREE.Group; readonly at: THREE.Vector3; show(melted: number, blows: number): void }
export function wellIce(mat: THREE.Material): WellIce {
  const group = new THREE.Group(), y = heightAt(WELL.x, WELL.z); group.position.set(WELL.x, y + TOP - THICK / 2, WELL.z);
  const parts = Array.from({ length: PARTS }, (_, i) => {
    const wide = Math.PI * 2 / PARTS, m = new THREE.Mesh(new THREE.CylinderGeometry(RADIUS, RADIUS * 0.97, THICK, 5, 1, false, i * wide, wide), mat); m.receiveShadow = true; group.add(m); return m;
  });
  const show = (melted: number, blows: number): void => {
    const k = Math.max(0, 1 - melted); group.scale.set(k, 1, k); group.visible = k > 0.02;
    // Un quartier sur trois tombe à chaque coup ; ceux qui restent ont bougé.
    parts.forEach((m, i) => { m.visible = i % 3 >= blows; m.rotation.set(blows * 0.035 * (i % 2 ? 1 : -1), 0, blows * 0.03 * (i % 4 < 2 ? 1 : -1)); });
  };
  show(0, 0); return { group, at: new THREE.Vector3(WELL.x, y + TOP, WELL.z), show };
}
