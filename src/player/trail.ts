/** Sillage du tranchant : ruban additif dans le repère caméra, tampon fixe. */
import * as THREE from 'three';

const N = 18, LIFE = 0.16;

export class BladeTrail {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private readonly pos = new Float32Array(N * 6);
  private readonly col = new Float32Array(N * 6);
  private readonly tip = Array.from({ length: N }, () => new THREE.Vector3());
  private readonly base = Array.from({ length: N }, () => new THREE.Vector3());
  private readonly age = new Float32Array(N).fill(LIFE);
  private count = 0;
  private readonly tint = new THREE.Color();

  constructor() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('color', new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage));
    const index: number[] = [];
    for (let i = 0; i < N - 1; i++) { const a = i * 2; index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    g.setIndex(index);
    this.mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({
      vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false,
    }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 5; this.mesh.visible = false; this.mesh.name = 'hero_trail';
  }
  add(tip: THREE.Vector3, base: THREE.Vector3): void {
    // Le plus récent en tête : décale sans allouer.
    const t = this.tip[N - 1], b = this.base[N - 1];
    for (let i = N - 1; i > 0; i--) { this.tip[i] = this.tip[i - 1]; this.base[i] = this.base[i - 1]; this.age[i] = this.age[i - 1]; }
    this.tip[0] = t.copy(tip); this.base[0] = b.copy(base); this.age[0] = 0;
    this.count = Math.min(N, this.count + 1);
  }
  update(dt: number, flaming: boolean, boost: boolean): void {
    while (this.count > 0 && this.age[this.count - 1] >= LIFE) this.count--;
    this.mesh.visible = this.count > 1;
    if (!this.mesh.visible) { if (this.count === 1) this.age[0] += dt; return; }
    if (flaming) this.tint.setRGB(1.5, 0.5, 0.1); else if (boost) this.tint.setRGB(0.6, 0.42, 0.2); else this.tint.setRGB(0.32, 0.35, 0.4);
    for (let i = 0; i < N; i++) {
      const j = Math.min(i, this.count - 1), o = i * 6, t = this.tip[j], b = this.base[j];
      const k = Math.max(0, 1 - this.age[j] / LIFE) * (1 - i / N);
      this.pos[o] = t.x; this.pos[o + 1] = t.y; this.pos[o + 2] = t.z;
      this.pos[o + 3] = b.x; this.pos[o + 4] = b.y; this.pos[o + 5] = b.z;
      this.col[o] = this.tint.r * k; this.col[o + 1] = this.tint.g * k; this.col[o + 2] = this.tint.b * k;
      this.col[o + 3] = this.col[o + 4] = this.col[o + 5] = 0;
    }
    for (let i = 0; i < this.count; i++) this.age[i] += dt;
    this.mesh.geometry.attributes.position.needsUpdate = true;
    this.mesh.geometry.attributes.color.needsUpdate = true;
  }
  clear(): void { this.count = 0; this.mesh.visible = false; }
  dispose(): void { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}
