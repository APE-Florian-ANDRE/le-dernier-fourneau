import * as THREE from 'three';
import { PARTICLE_FRAG, PARTICLE_VERT } from './particleShader';

/** Recette immuable d'une particule ; les émetteurs ne passent que position, vitesse et facteurs. */
export interface Spec {
  mode: number; tile: number; s0: number; s1: number; drag: number; grav: number; life: number;
  /** Rotation (rad/s) en mode sprite, étirement (s) en mode streak. */ spin: number;
  /** 0 : matière éclairée ; 1 : lumière pure. */ add: number;
  r: number; g: number; b: number; a: number;
}
const STRIDE = 20;

export class ParticlePool {
  readonly mesh: THREE.Mesh;
  private data: Float32Array;
  private buffer: THREE.InstancedInterleavedBuffer;
  private geo = new THREE.InstancedBufferGeometry();
  private mat: THREE.ShaderMaterial;
  private head = 0; private pending = 0; private lastEnd = 0; private limit: number;
  clock = 0;

  constructor(private capacity: number, atlas: THREE.Texture, order: number) {
    this.limit = capacity;
    this.data = new Float32Array(capacity * STRIDE);
    this.buffer = new THREE.InstancedInterleavedBuffer(this.data, STRIDE, 1);
    this.buffer.setUsage(THREE.DynamicDrawUsage);
    // `position` reste nul : les passes à matériau imposé (normales, GTAO) n'affichent que des triangles dégénérés.
    this.geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(12), 3));
    this.geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0]), 3));
    this.geo.setAttribute('aCorner', new THREE.BufferAttribute(new Float32Array([-0.5, -0.5, 0.5, -0.5, 0.5, 0.5, -0.5, 0.5]), 2));
    this.geo.setIndex([0, 1, 2, 0, 2, 3]);
    for (let i = 0; i < 5; i++) this.geo.setAttribute(`a${i}`, new THREE.InterleavedBufferAttribute(this.buffer, 4, i * 4));
    this.geo.instanceCount = capacity;
    this.mat = new THREE.ShaderMaterial({
      uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.lights, THREE.UniformsLib.fog, { uTime: { value: 0 }, uAtlas: { value: null } }]),
      vertexShader: PARTICLE_VERT, fragmentShader: PARTICLE_FRAG,
      lights: true, fog: true, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    });
    this.mat.uniforms.uAtlas.value = atlas;
    this.mesh = new THREE.Mesh(this.geo, this.mat);
    this.mesh.frustumCulled = false; this.mesh.renderOrder = order; this.mesh.visible = false;
    this.mesh.name = 'fx_particules';
  }

  setLimit(n: number): void {
    const l = Math.min(n, this.capacity);
    if (l === this.limit) return;
    this.limit = l; this.geo.instanceCount = l; this.head = 0; this.pending = l;
  }

  /** `delay` permet de programmer une naissance future (jets pulsés, rebonds). */
  emit(s: Spec, x: number, y: number, z: number, vx: number, vy: number, vz: number, size = 1, life = 1, delay = 0, alpha = 1): void {
    const d = this.data, o = this.head * STRIDE, birth = this.clock + delay, dur = s.life * life;
    d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = birth;
    d[o + 4] = vx; d[o + 5] = vy; d[o + 6] = vz; d[o + 7] = dur;
    d[o + 8] = s.r; d[o + 9] = s.g; d[o + 10] = s.b; d[o + 11] = s.a * alpha;
    d[o + 12] = s.s0 * size; d[o + 13] = s.s1 * size; d[o + 14] = s.drag; d[o + 15] = s.grav;
    d[o + 16] = s.mode; d[o + 17] = s.tile; d[o + 18] = s.spin; d[o + 19] = s.add;
    this.head = (this.head + 1) % this.limit;
    if (this.pending < this.limit) this.pending++;
    if (birth + dur > this.lastEnd) this.lastEnd = birth + dur;
  }

  update(clock: number): void {
    this.clock = clock;
    this.mat.uniforms.uTime.value = clock;
  }
  /** À appeler une fois par image, après toutes les émissions. */
  flush(): void {
    this.mesh.visible = this.lastEnd > this.clock;
    if (!this.pending) return;
    const b = this.buffer, n = this.pending;
    if (b.updateRanges.length > 6 || n >= this.limit) { b.clearUpdateRanges(); b.addUpdateRange(0, this.limit * STRIDE); }
    else {
      const start = this.head - n;
      if (start >= 0) b.addUpdateRange(start * STRIDE, n * STRIDE);
      else {
        b.addUpdateRange((this.limit + start) * STRIDE, -start * STRIDE);
        if (this.head > 0) b.addUpdateRange(0, this.head * STRIDE);
      }
    }
    b.needsUpdate = true; this.pending = 0;
  }
  clear(): void {
    this.data.fill(0); this.head = 0; this.pending = this.limit; this.lastEnd = 0;
  }
  dispose(): void { this.geo.dispose(); this.mat.dispose(); this.mesh.removeFromParent(); }
}
