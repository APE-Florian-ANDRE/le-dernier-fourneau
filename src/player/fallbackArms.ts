/** Avant-bras et gants construits par code, affichés seulement tant que fps_arms.glb manque. */
import * as THREE from 'three';

const UP = new THREE.Vector3(0, 1, 0);
const d = new THREE.Vector3();

export class FallbackArms {
  readonly group = new THREE.Group();
  private readonly leather = new THREE.MeshStandardMaterial({ color: 0x3a2a20, roughness: 0.78 });
  private readonly cloth = new THREE.MeshStandardMaterial({ color: 0x4d4a45, roughness: 0.95 });
  private readonly iron = new THREE.MeshStandardMaterial({ color: 0x6d6a66, roughness: 0.42, metalness: 0.85 });
  private readonly geos: THREE.BufferGeometry[] = [];
  private readonly sides: THREE.Group[] = [];
  /** Coudes hors champ, à droite puis à gauche. */
  private readonly elbows = [new THREE.Vector3(0.5, -0.62, 0.02), new THREE.Vector3(-0.52, -0.64, 0.02)];

  constructor() {
    // Le long de +Y : du poignet (0) vers le coude (0,62).
    const sleeve = this.geo(new THREE.CylinderGeometry(0.068, 0.047, 0.5, 14, 1).translate(0, 0.36, 0));
    const cuff = this.geo(new THREE.CylinderGeometry(0.06, 0.05, 0.17, 14, 1).translate(0, 0.14, 0));
    const band = this.geo(new THREE.TorusGeometry(0.056, 0.007, 6, 18).rotateX(Math.PI / 2));
    const palm = this.geo(new THREE.SphereGeometry(0.052, 14, 10).scale(1, 1.05, 0.85));
    const finger = this.geo(new THREE.TorusGeometry(0.033, 0.0125, 8, 14, Math.PI * 1.5));
    for (let s = 0; s < 2; s++) {
      const arm = new THREE.Group();
      arm.add(new THREE.Mesh(sleeve, this.cloth), new THREE.Mesh(cuff, this.leather), new THREE.Mesh(palm, this.leather));
      for (const y of [0.09, 0.2]) { const b = new THREE.Mesh(band, this.iron); b.position.y = y; arm.add(b); }
      for (let i = 0; i < 4; i++) {
        const f = new THREE.Mesh(finger, this.leather);
        f.position.set((i - 1.5) * 0.022, -0.028, 0); f.rotation.y = Math.PI / 2;
        arm.add(f);
      }
      this.sides.push(arm); this.group.add(arm);
    }
  }
  private geo<T extends THREE.BufferGeometry>(g: T): T { this.geos.push(g); return g; }
  place(side: 0 | 1, hand: THREE.Vector3): void {
    const a = this.sides[side];
    a.position.copy(hand);
    a.quaternion.setFromUnitVectors(UP, d.subVectors(this.elbows[side], hand).normalize());
  }
  dispose(): void {
    this.group.removeFromParent();
    for (const g of this.geos) g.dispose();
    this.leather.dispose(); this.cloth.dispose(); this.iron.dispose();
  }
}
