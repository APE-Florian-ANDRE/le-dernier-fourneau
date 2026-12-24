/** Chaîne et grappin d'Ilse : un maillon répété le long d'une courbe, du poing jusqu'au fer. Image seule. */
import * as THREE from 'three';
import type { Ctx } from '../core/types';

const MOST = 150, STEP = 0.078;
const UP = new THREE.Vector3(0, 1, 0), HALF = new THREE.Quaternion().setFromAxisAngle(UP, Math.PI / 2);
const a = new THREE.Vector3(), b = new THREE.Vector3(), dir = new THREE.Vector3(), q = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1), m = new THREE.Matrix4();

export class Chain {
  private links: THREE.InstancedMesh | null = null;
  private hook: THREE.Object3D | null = null;
  private built = false;
  constructor(private readonly ctx: Ctx) {}

  /** `sag` : mou au milieu, en mètres. */
  show(from: THREE.Vector3, to: THREE.Vector3, sag: number): void {
    if (!this.built) this.build();
    const { links, hook } = this; if (!links || !hook) return;
    const span = from.distanceTo(to), n = Math.min(MOST, Math.max(1, Math.ceil(span / STEP)));
    a.copy(from);
    for (let i = 0; i < n; i++) {
      const k = (i + 1) / n; b.lerpVectors(from, to, k); b.y -= sag * 4 * k * (1 - k);
      dir.subVectors(b, a); const l = dir.length();
      if (l > 1e-5) q.setFromUnitVectors(UP, dir.multiplyScalar(1 / l)); if (i % 2) q.multiply(HALF);
      links.setMatrixAt(i, m.compose(a.add(b).multiplyScalar(0.5), q, one)); a.copy(b);
    }
    links.count = n; links.instanceMatrix.needsUpdate = true;
    hook.position.copy(to); if (dir.lengthSq() > 0) hook.quaternion.setFromUnitVectors(UP, dir.normalize());
    links.visible = hook.visible = true;
  }
  hide(): void { if (this.links) this.links.visible = false; if (this.hook) this.hook.visible = false; }
  private build(): void {
    this.built = true;
    const { assets, scene } = this.ctx; let mesh: THREE.Mesh | null = null;
    assets.spawn('w_maillon').root.traverse((o) => { if ((o as THREE.Mesh).isMesh) mesh ??= o as THREE.Mesh; });
    const link = mesh as THREE.Mesh | null; if (!link) return;
    this.links = new THREE.InstancedMesh(link.geometry, link.material, MOST);
    this.links.name = 'chaine'; this.links.frustumCulled = false; this.links.castShadow = true;
    this.hook = assets.spawn('w_grappin').root; this.hook.name = 'grappin';
    scene.add(this.links, this.hook); this.hide();
  }
  /** Forme et matière du maillon appartiennent à la bibliothèque : on ne rend que les places. */
  dispose(): void { this.links?.removeFromParent(); this.links?.dispose(); this.hook?.removeFromParent(); this.links = this.hook = null; this.built = false; }
}
