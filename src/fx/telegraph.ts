/** Annonces au sol. Une grille par annonce, posée sur le relief ; toutes partagent un seul appel de dessin.
 * Chaque forme a son motif, lisible sans la couleur :
 *   circle : hachures croisées, remplies du centre vers le bord ;
 *   ring   : rayons, remplis comme une horloge ;
 *   line   : trait fin et chevrons serrés, rempli du tireur vers la cible ;
 *   charge : couloir bordé, larges chevrons et marque d'arrivée. */
import * as THREE from 'three';
import type { GameEvents } from '../core/events';
import type { FxKit } from './kit';

type Tele = GameEvents['telegraph'];
const SLOTS = 20, SEG = 20, SIDE = SEG + 1, VERTS = SIDE * SIDE;
const SHAPE: Record<Tele['shape'], number> = { circle: 0, ring: 1, line: 2, charge: 3 };
const OUT = 0.22, MARGIN = 0.18;

const VERT = /* glsl */`
#include <common>
#include <fog_pars_vertex>
attribute vec2 aLocal; attribute vec4 aShape; attribute vec3 aTime;
varying vec2 vL; varying vec4 vS; varying vec3 vT;
void main() {
  vL = aLocal; vS = aShape; vT = aTime;
  vec4 mvPosition = viewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;
const FRAG = /* glsl */`
#include <common>
#include <fog_pars_fragment>
uniform float uTime; uniform vec3 uFill; uniform vec3 uRim; uniform vec3 uDark;
varying vec2 vL; varying vec4 vS; varying vec3 vT;
float band(float d, float w) { float aa = fwidth(d) + 0.002; return 1.0 - smoothstep(w - aa, w + aa, abs(d)); }
float stripe(float x, float duty) { float f = abs(fract(x) - 0.5) * 2.0, aa = min(fwidth(x) * 2.0 + 0.001, 0.5); return 1.0 - smoothstep(duty - aa, duty + aa, f); }
void main() {
  float age = uTime - vT.x, k = clamp(age / vT.y, 0.0, 1.0);
  float after = max(0.0, age - vT.y);
  float fade = smoothstep(0.0, 0.1, age) * (1.0 - smoothstep(0.0, ${OUT.toFixed(2)}, after));
  if (vT.z > 0.0) fade *= 1.0 - smoothstep(0.0, 0.14, uTime - vT.z);
  if (fade < 0.004) discard;
  float inside, rim, dark, pat, fill, front;
  if (vS.x < 1.5) {
    float R = vS.y, r = length(vL);
    inside = 1.0 - smoothstep(R - 0.03, R, r);
    rim = band(r - R + 0.05, 0.05);
    dark = band(r - R + 0.05, 0.12);
    if (vS.x < 0.5) {
      float g = r - R * k;
      pat = max(stripe((vL.x + vL.y) * 1.9, 0.22), stripe((vL.x - vL.y) * 1.9, 0.22));
      fill = 1.0 - smoothstep(-0.03, 0.03, g); front = band(g, 0.045);
    } else {
      float an = atan(vL.x, vL.y) / 6.2831853 + 0.5;
      pat = smoothstep(0.3, 0.7, r) * (1.0 - smoothstep(0.35, 0.5, abs(fract(an * 24.0) - 0.5) * 2.0));
      rim = max(rim, band(r - R * 0.8, 0.025));
      fill = step(an, k); front = band((an - k) * 6.2831853 * r, 0.05) * step(0.25, r);
    }
  } else {
    float L = vS.y, W = vS.z * 0.5, x = abs(vL.x), y = vL.y, g = y - L * k;
    float ends = step(0.0, y) * step(y, L);
    inside = (1.0 - smoothstep(W - 0.02, W, x)) * ends;
    fill = 1.0 - smoothstep(-0.05, 0.05, g); front = band(g, 0.06) * step(x, W);
    if (vS.x < 2.5) {
      pat = stripe(y * 1.6 + x * 1.6 - uTime * 2.2, 0.5);
      rim = band(x, 0.022) * ends; dark = band(x, W) * ends;
    } else {
      pat = stripe(y * 0.95 + x * 0.95 - uTime * 1.3, 0.3);
      rim = max(band(x - W + 0.045, 0.045), band(y - L + 0.05, 0.05) * step(x, W)) * ends;
      dark = max(band(x - W + 0.045, 0.1), band(y - L + 0.05, 0.1) * step(x, W)) * ends;
      float c = length(vec2(vL.x, y - L + W));
      rim = max(rim, band(c - W * 0.6, 0.04));
    }
  }
  // Dernière fraction : tout le motif clignote, puis éclate en blanc à l'impact.
  float late = smoothstep(0.72, 1.0, k), blink = 0.75 + 0.25 * sin(uTime * 38.0) * late;
  float a = inside * (0.1 + 0.26 * fill + pat * mix(0.2, 0.5, fill));
  a = max(a, dark * 0.5); a = max(a, max(rim * 0.95, front * 0.95)) * blink;
  float hot = max(rim, front);
  vec3 c = mix(uDark, uFill * (0.55 + 0.75 * fill * (0.6 + pat)), clamp(inside * 1.5 - dark * 0.8, 0.0, 1.0));
  c = mix(c, uRim, hot);
  float boom = step(1.0, k);
  c = mix(c, vec3(2.4, 2.1, 1.8), boom * 0.8); a = max(a, boom * inside * 0.55);
  gl_FragColor = vec4(c, clamp(a, 0.0, 1.0) * fade);
  if (gl_FragColor.a < 0.004) discard;
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;

interface Slot { on: boolean; owner: number; start: number; time: number; cancel: number; /** Hauteur que l'annonce ne dépasse pas. */ top: number; e: Tele | null }

export class Telegraphs {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private readonly pos: THREE.BufferAttribute;
  private readonly local: THREE.BufferAttribute;
  private readonly shape: THREE.BufferAttribute;
  private readonly time: THREE.BufferAttribute;
  private readonly slots: Slot[] = Array.from({ length: SLOTS }, () => ({ on: false, owner: -1, start: 0, time: 1, cancel: 0, top: 0, e: null }));

  /** `onImpact` : appelé quand une annonce arrive à terme sans avoir été annulée. */
  constructor(private readonly kit: FxKit, private readonly onImpact: (e: Tele) => void) {
    const attr = (n: number) => new THREE.BufferAttribute(new Float32Array(SLOTS * VERTS * n), n).setUsage(THREE.DynamicDrawUsage);
    this.pos = attr(3); this.local = attr(2); this.shape = attr(4); this.time = attr(3);
    const index = new Uint16Array(SLOTS * SEG * SEG * 6);
    for (let s = 0, o = 0; s < SLOTS; s++) for (let j = 0; j < SEG; j++) for (let i = 0; i < SEG; i++) {
      const a = s * VERTS + j * SIDE + i;
      index[o++] = a; index[o++] = a + 1; index[o++] = a + SIDE; index[o++] = a + 1; index[o++] = a + SIDE + 1; index[o++] = a + SIDE;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', this.pos); geo.setAttribute('aLocal', this.local); geo.setAttribute('aShape', this.shape); geo.setAttribute('aTime', this.time);
    geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(SLOTS * VERTS * 3).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
    geo.setIndex(new THREE.BufferAttribute(index, 1));
    const mat = new THREE.ShaderMaterial({
      uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
        uTime: { value: 0 }, uFill: { value: new THREE.Color() }, uRim: { value: new THREE.Color() }, uDark: { value: new THREE.Color() },
      }]),
      vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: true,
      polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6,
    });
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.name = 'fx_annonces'; this.mesh.frustumCulled = false; this.mesh.renderOrder = 3; this.mesh.visible = false;
    kit.ctx.scene.add(this.mesh);
    this.applySettings();
  }
  applySettings(): void {
    const u = this.mesh.material.uniforms, safe = this.kit.ctx.settings.safeColors;
    // Palette sûre : jaune vif et liseré bleu nuit, distincts par la luminosité pour toutes les visions.
    if (safe) (u.uFill.value as THREE.Color).setRGB(1.5, 0.95, 0.05); else (u.uFill.value as THREE.Color).setRGB(1.5, 0.09, 0.03);
    if (safe) (u.uRim.value as THREE.Color).setRGB(2.4, 2, 0.7); else (u.uRim.value as THREE.Color).setRGB(2.6, 0.5, 0.14);
    if (safe) (u.uDark.value as THREE.Color).setRGB(0.004, 0.012, 0.07); else (u.uDark.value as THREE.Color).setRGB(0.035, 0.004, 0.003);
  }

  open(e: Tele): void {
    let i = -1, oldest = 0;
    for (let s = 0; s < SLOTS; s++) {
      if (this.slots[s].on && this.slots[s].owner === e.ownerId) { i = s; break; }
      if (!this.slots[s].on && i < 0) i = s;
      if (this.slots[s].start < this.slots[oldest].start) oldest = s;
    }
    if (i < 0) i = oldest;
    const slot = this.slots[i], start = this.kit.clock, time = Math.max(0.05, e.time);
    slot.on = true; slot.owner = e.ownerId; slot.start = start; slot.time = time; slot.cancel = 0; slot.e = e; slot.top = e.at.y + 1.6;
    const round = e.shape === 'circle' || e.shape === 'ring';
    const R = e.radius ?? 2, L = e.length ?? 4, W = Math.max(e.width ?? 0.5, e.shape === 'line' ? 0.34 : 0.7);
    let dx = e.dir?.x ?? 0, dz = e.dir?.z ?? -1; const dl = Math.hypot(dx, dz) || 1; dx /= dl; dz /= dl;
    const halfW = (round ? R : W / 2) + MARGIN, y0 = round ? -R - MARGIN : -MARGIN, y1 = (round ? R : L) + MARGIN;
    for (let j = 0, v = i * VERTS; j < SIDE; j++) for (let k = 0; k < SIDE; k++, v++) {
      const u = (k / SEG * 2 - 1) * halfW, w = y0 + (y1 - y0) * j / SEG;
      const x = e.at.x + dx * w - dz * u, z = e.at.z + dz * w + dx * u;
      // Une annonce ne grimpe pas sur les murets : l'écart de hauteur est borné.
      const y = Math.min(this.kit.ground(x, z), slot.top);
      this.pos.setXYZ(v, x, y + 0.05, z); this.local.setXY(v, u, w);
      this.shape.setXYZW(v, SHAPE[e.shape], round ? R : L, W, 0); this.time.setXYZ(v, start, time, 0);
    }
    this.touch(this.pos, i); this.touch(this.local, i); this.touch(this.shape, i); this.touch(this.time, i);
  }
  /** Le sol vient de changer sous les annonces ouvertes : elles s'y reposent, sans rien changer à leur heure ni à leur portée. */
  settle(): void {
    const p = this.pos.array as Float32Array;
    for (let i = 0; i < SLOTS; i++) {
      const s = this.slots[i]; if (!s.on) continue;
      for (let v = i * VERTS * 3, e = v + VERTS * 3; v < e; v += 3) p[v + 1] = Math.min(this.kit.ground(p[v], p[v + 2]), s.top) + 0.05;
      this.touch(this.pos, i);
    }
  }
  private touch(a: THREE.BufferAttribute, slot: number): void {
    const n = VERTS * a.itemSize;
    if (a.updateRanges.length > SLOTS) { a.clearUpdateRanges(); a.addUpdateRange(0, a.array.length); } else a.addUpdateRange(slot * n, n);
    a.needsUpdate = true;
  }
  cancel(owner: number): void {
    for (let i = 0; i < SLOTS; i++) {
      const s = this.slots[i];
      if (!s.on || s.owner !== owner || s.cancel > 0 || this.kit.clock - s.start >= s.time) continue;
      s.cancel = Math.max(0.001, this.kit.clock);
      for (let v = i * VERTS, e = v + VERTS; v < e; v++) this.time.setZ(v, s.cancel);
      this.touch(this.time, i);
    }
  }
  /** Efface tout de suite l'annonce d'un Sourd, sans éclair blanc : autre chose montre déjà l'impact. */
  drop(owner: number): void { for (let i = 0; i < SLOTS; i++) if (this.slots[i].on && this.slots[i].owner === owner) this.close(i); }
  private close(i: number): void {
    this.slots[i].on = false; this.slots[i].e = null;
    // Grille repliée : rien à dessiner, y compris dans les passes à matériau imposé.
    (this.pos.array as Float32Array).fill(0, i * VERTS * 3, (i + 1) * VERTS * 3);
    this.touch(this.pos, i);
  }
  update(): void {
    const now = this.kit.clock; let any = false;
    this.mesh.material.uniforms.uTime.value = now;
    for (let i = 0; i < SLOTS; i++) {
      const s = this.slots[i];
      if (!s.on) continue;
      any = true;
      if (s.cancel > 0) { if (now - s.cancel > 0.15) this.close(i); continue; }
      if (s.e && now - s.start >= s.time) { const e = s.e; s.e = null; this.onImpact(e); }
      if (now - s.start > s.time + OUT) this.close(i);
    }
    this.mesh.visible = any;
  }
  clear(): void { for (let i = 0; i < SLOTS; i++) if (this.slots[i].on) this.close(i); this.mesh.visible = false; }
  dispose(): void { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}
