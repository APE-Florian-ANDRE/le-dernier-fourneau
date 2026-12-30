/** Traces de pas dans la neige : celles du héros et celles des Sourds. Une seule nappe instanciée, éclairée comme le sol ; les plus vieilles se comblent avant que leur place resserve. */
import * as THREE from 'three';
import type { Foe, Settings, TrailStep } from '../core/types';
import type { FxKit } from './kit';

/** Traces gardées selon la qualité, nombre de places qui s'effacent d'avance, secondes avant que la neige les comble, et durée de ce comblement. */
const KEEP: Record<Settings['quality'], number> = { low: 90, medium: 200, high: 320 }, AHEAD = 40;
/** Places à part, au début de la nappe, pour une piste qui attend d'être suivie : elle ne se comble pas. Un pied qui traîne creuse un sillon. */
export const FIXED = 112; const DRAG = 2.6, STAYS = 1e9;
export const TRACK = { life: 75, fade: 14, far: 45, side: 0.12, long: 0.36, wide: 0.17 } as const;

const VERT_HEAD = /* glsl */`
attribute vec2 aMark; // naissance, début du comblement
varying vec2 vFoot; varying vec2 vMark; varying vec3 vSideT; varying vec3 vToeT;
#include <common>`;
const VERT_BODY = /* glsl */`
#include <begin_vertex>
vFoot = uv * 2.0 - 1.0; vMark = aMark;
vSideT = normalize(normalMatrix * (mat3(instanceMatrix) * vec3(1.0, 0.0, 0.0)));
vToeT = normalize(normalMatrix * (mat3(instanceMatrix) * vec3(0.0, 1.0, 0.0)));`;
const FRAG_HEAD = /* glsl */`
uniform float uClock;
varying vec2 vFoot; varying vec2 vMark; varying vec3 vSideT; varying vec3 vToeT;
#include <common>`;
const FRAG_COLOR = /* glsl */`
#include <color_fragment>
// Botte d'un seul tenant : bout large, taille creusée, talon rond. d : 0 au centre, 1 au bord.
float tkArch = exp(-pow((vFoot.y + 0.2) / 0.2, 2.0));
float tkW = mix(0.36, 0.47, smoothstep(-0.3, 0.3, vFoot.y)) - 0.07 * tkArch;
float tkD = pow(pow(abs(vFoot.x) / tkW, 2.4) + pow(abs(vFoot.y) / 0.84, 3.4), 0.4);
vec2 tkOut = normalize(vec2(vFoot.x / tkW, vFoot.y * vFoot.y * vFoot.y * 1.4) + 0.0001);
float tkIn = 1.0 - smoothstep(0.84, 1.0, tkD), tkRim = smoothstep(0.94, 1.03, tkD) * (1.0 - smoothstep(1.04, 1.2, tkD));
float tkAge = 1.0 - clamp((uClock - vMark.y) / ${TRACK.fade.toFixed(1)}, 0.0, 1.0);
diffuseColor.rgb = mix(vec3(0.86, 0.9, 0.96), vec3(0.24, 0.3, 0.42), tkIn);
diffuseColor.a = (tkIn * (0.78 - 0.4 * tkArch) + tkRim * 0.22) * tkAge * tkAge;
if (diffuseColor.a < 0.01) discard;`;
/** Le bord creuse vers l'intérieur et se relève autour : la lumière rasante fait le relief. */
const FRAG_NORMAL = /* glsl */`
float tkTilt = tkRim * 0.4 - tkIn * smoothstep(0.55, 0.95, tkD) * 0.8;
normal = normalize(normal + (normalize(vSideT) * tkOut.x + normalize(vToeT) * tkOut.y) * tkTilt);`;

interface Gait { x: number; z: number; left: boolean }

export class Tracks {
  readonly mesh: THREE.InstancedMesh;
  private readonly mark: THREE.InstancedBufferAttribute;
  private readonly clock = { value: 0 };
  private head = 0; private used = 0; private laid = 0; private dirty = false; private left = false;
  /** Où chaque Sourd a posé son dernier pas. */ private readonly gaits = new WeakMap<Foe, Gait>();

  constructor(private readonly kit: FxKit) {
    const geo = new THREE.PlaneGeometry(1, 1), cap = FIXED + KEEP.high;
    this.mark = new THREE.InstancedBufferAttribute(new Float32Array(cap * 2), 2); this.mark.setUsage(THREE.DynamicDrawUsage); geo.setAttribute('aMark', this.mark);
    const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0, roughness: 0.92, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    mat.onBeforeCompile = (s) => {
      s.uniforms.uClock = this.clock;
      s.vertexShader = s.vertexShader.replace('#include <common>', VERT_HEAD).replace('#include <begin_vertex>', VERT_BODY);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', FRAG_HEAD).replace('#include <color_fragment>', FRAG_COLOR).replace('#include <normal_fragment_maps>', FRAG_NORMAL);
    };
    this.mesh = new THREE.InstancedMesh(geo, mat, cap); this.mesh.name = 'fx_traces'; this.mesh.count = 0; this.mesh.visible = false;
    this.mesh.instanceMatrix.array.fill(0); this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    // Sous les taches de sang, qui se posent dessus.
    this.mesh.frustumCulled = false; this.mesh.receiveShadow = true; this.mesh.castShadow = false; this.mesh.renderOrder = 0;
    kit.ctx.scene.add(this.mesh);
  }
  get count(): number { return this.used; }
  /** Pas de la piste encore visibles. */ get waiting(): number { return this.laid; }

  /** Pas du héros : le pied suit le corps, même à reculons. */
  step(): void { const k = this.kit, q = k.ctx.player().position; this.left = !this.left; this.press(q.x, q.z, k.forward.x, k.forward.z, this.left, 1); }
  /** La piste du tour, posée d'un coup ; elle remplace la précédente. */
  trail(steps: readonly TrailStep[]): void {
    this.mesh.instanceMatrix.array.fill(0, 0, FIXED * 16); this.laid = 0; this.dirty = true;
    for (const s of steps) if (this.laid < FIXED && this.stamp(this.laid, s.x, s.z, s.dx, s.dz, s.left, 1.05 * (s.size ?? 1), s.drag ? DRAG : 1, s.life ?? STAYS)) this.laid++;
  }
  private press(x: number, z: number, fx: number, fz: number, left: boolean, size: number): void {
    const limit = KEEP[this.kit.ctx.settings.quality], i = this.head % limit; if (!this.stamp(FIXED + i, x, z, fx, fz, left, size, 1, TRACK.life)) return;
    this.head = (i + 1) % limit; this.used = Math.min(limit, Math.max(this.used, i + 1));
    // Nappe pleine : la prochaine à resservir se comble d'abord.
    if (this.used >= limit) { const t = this.mark.array, f = (FIXED + (i + AHEAD) % limit) * 2 + 1; t[f] = Math.min(t[f]!, this.clock.value); }
  }
  /** Un pied dans la neige ; ailleurs, rien ne marque. */
  private stamp(i: number, x: number, z: number, fx: number, fz: number, left: boolean, size: number, long: number, life: number): boolean {
    const k = this.kit, l = Math.hypot(fx, fz); if (l < 1e-4) return false; fx /= l; fz /= l;
    const side = (left ? 1 : -1) * TRACK.side * size; x += fz * side; z -= fx * side;
    if (k.surface(x, z) !== 'snow') return false;
    const n = k.groundNormal(x, z), nx = n.x, ny = n.y, nz = n.z;
    // La semelle épouse la pente.
    const fy = -(fx * nx + fz * nz) / Math.max(0.2, ny), m = Math.hypot(fx, fy, fz), ax = fx / m, ay = fy / m, az = fz / m, w = TRACK.wide * size * 1.5, h = TRACK.long * size * 1.25 * long;
    const a = this.mesh.instanceMatrix.array as Float32Array, o = i * 16, lift = 0.01 + (i % 5) * 0.0008;
    a[o] = (ay * nz - az * ny) * w; a[o + 1] = (az * nx - ax * nz) * w; a[o + 2] = (ax * ny - ay * nx) * w; a[o + 3] = 0;
    a[o + 4] = ax * h; a[o + 5] = ay * h; a[o + 6] = az * h; a[o + 7] = 0; a[o + 8] = nx; a[o + 9] = ny; a[o + 10] = nz; a[o + 11] = 0;
    a[o + 12] = x + nx * lift; a[o + 13] = k.ground(x, z) + ny * lift; a[o + 14] = z + nz * lift; a[o + 15] = 1;
    const now = this.clock.value, t = this.mark.array; t[i * 2] = now; t[i * 2 + 1] = now + life;
    this.dirty = true; return true;
  }
  /** Une rafale passe : dans la bande qu'elle balaie, les pas laissés en marchant se comblent plus tôt. La piste du tour, plus profonde, tient. */
  sweep(x: number, z: number, wx: number, wz: number, half: number, delay: number): void {
    const a = this.mesh.instanceMatrix.array, t = this.mark.array, soon = this.clock.value + delay;
    for (let i = FIXED; i < FIXED + this.used; i++) {
      const dx = a[i * 16 + 12]! - x, dz = a[i * 16 + 14]! - z; if (t[i * 2 + 1]! <= soon || Math.abs(dx * wx + dz * wz) > 1 || Math.abs(dz * wx - dx * wz) > half) continue;
      t[i * 2 + 1] = soon; this.dirty = true;
    }
  }
  private foes(): void {
    const { ctx } = this.kit, me = ctx.player().position;
    for (const f of ctx.foes().list) {
      if (!f.alive) continue; const q = f.position; if ((q.x - me.x) ** 2 + (q.z - me.z) ** 2 > TRACK.far ** 2) continue;
      let g = this.gaits.get(f); if (!g) { g = { x: q.x, z: q.z, left: false }; this.gaits.set(f, g); continue; }
      const dx = q.x - g.x, dz = q.z - g.z, d = Math.hypot(dx, dz), size = f.height / 1.8; if (d < 0.68 * size) continue;
      // Un bond, une sortie de terre : aucun pas entre les deux.
      if (d < 2.5 * size) { g.left = !g.left; this.press(q.x, q.z, dx, dz, g.left, size); }
      g.x = q.x; g.z = q.z;
    }
  }
  update(clock: number): void {
    this.clock.value = clock; this.foes(); this.mesh.count = this.used || this.laid ? FIXED + this.used : 0; this.mesh.visible = this.mesh.count > 0;
    if (this.dirty) { this.dirty = false; this.mesh.instanceMatrix.needsUpdate = true; this.mark.needsUpdate = true; }
  }
  clear(): void { this.trail([]); this.head = this.used = 0; this.mesh.count = 0; this.mesh.visible = false; }
  dispose(): void { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose(); this.mesh.dispose(); }
}
