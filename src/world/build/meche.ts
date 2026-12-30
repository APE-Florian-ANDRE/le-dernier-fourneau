/** La petite lumière d'une lampe à main : le disque de sa lueur, et une mèche allumée qui se suffit, pour une lampe posée hors du décor. */
import * as THREE from 'three';

/** Un disque qui s'efface vers le bord : la lueur d'une petite flamme, vue de loin. Une seule image pour toutes, gardée d'un lieu à l'autre. */
let disc: THREE.DataTexture | null = null;
export function bloom(): THREE.DataTexture {
  if (disc) return disc; const n = 32, px = new Uint8Array(n * n * 4);
  for (let i = 0; i < n * n; i++) { const d = Math.hypot((i % n) - 15.5, Math.floor(i / n) - 15.5) / 15.5, k = Math.max(0, 1 - d), v = Math.round(255 * k * k); px.set([v, v, v, 255], i * 4); }
  const t = new THREE.DataTexture(px, n, n); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return (disc = t);
}
/** Au milieu du verre de `p_lampe_guet`. `dispose` : une fois éteinte. */
export function taper(): { root: THREE.Group; dispose(): void } {
  const root = new THREE.Group(), geo = new THREE.CylinderGeometry(0.01, 0.034, 0.13, 10), body = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 1.35, 0.5) }), halo = new THREE.SpriteMaterial({ map: bloom(), color: 0xffa850, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  const flame = new THREE.Mesh(geo, body), glow = new THREE.Sprite(halo); flame.position.set(0, 0.765, 0.17); glow.position.set(0, 0.79, 0.17); glow.scale.setScalar(1.5); root.add(flame, glow);
  return { root, dispose: () => { root.removeFromParent(); geo.dispose(); body.dispose(); halo.dispose(); } };
}
