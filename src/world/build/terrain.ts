/** Sols, falaises, rochers et montagnes lointaines. */
import * as THREE from 'three';
import { HURRY, type Pacer } from '../../core/pace';
import { fbm3, mix, noise3, ridge3, smooth } from '../tex/noise';
import { place, type Kit } from './kit';

/** Sol en grille ; `snow` donne la couverture neigeuse, `skip` retire des mailles. Les mailles font à peu près `step` : elles s'ajustent pour finir
 * exactement au bord demandé, sinon un jour s'ouvre entre deux bandes voisines. */
export function groundMesh(x0: number, x1: number, z0: number, z1: number, step: number, height: (x: number, z: number) => number, snow: (x: number, z: number) => number, mat: THREE.Material, skip?: (x: number, z: number) => boolean): THREE.Mesh {
  const nx = Math.round((x1 - x0) / step), nz = Math.round((z1 - z0) / step), n = (nx + 1) * (nz + 1), dx = (x1 - x0) / nx, dz = (z1 - z0) / nz;
  const pos = new Float32Array(n * 3), uv = new Float32Array(n * 2), sn = new Float32Array(n), idx: number[] = [];
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const k = j * (nx + 1) + i, x = x0 + i * dx, z = z0 + j * dz;
    pos[k * 3] = x; pos[k * 3 + 1] = height(x, z); pos[k * 3 + 2] = z; uv[k * 2] = x; uv[k * 2 + 1] = -z; sn[k] = snow(x, z);
    if (i < nx && j < nz && !skip?.(x + dx / 2, z + dz / 2)) idx.push(k, k + nx + 1, k + 1, k + 1, k + nx + 1, k + nx + 2);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setAttribute('aSnow', new THREE.BufferAttribute(sn, 1)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.matrixAutoUpdate = false; m.name = 'sol'; return m;
}
export interface CliffOptions { height: number; back: number; amp: number; seed: number; base?: number; step?: number }
/** Falaise le long d'une ligne brisée ; la face regarde à droite du sens de parcours. */
export function cliff(kit: Kit, mat: string, line: readonly (readonly [number, number])[], o: CliffOptions): void {
  const step = o.step ?? 0.9, cols: { x: number; z: number; nx: number; nz: number; /** Même place que la précédente : une arête vive. */ edge?: boolean }[] = [];
  for (let s = 0; s < line.length - 1; s++) {
    const [ax, az] = line[s], [bx, bz] = line[s + 1], l = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(l / step)), last = cols.at(-1);
    // Angle franc : la colonne se dédouble. Une normale commune aux deux pans y ferait filer la matière, projetée selon trois axes.
    const edge = !!last && last.nx * -(bz - az) + last.nz * (bx - ax) < 0.5 * l; if (edge) cols.push({ x: ax, z: az, nx: -(bz - az) / l, nz: (bx - ax) / l, edge });
    for (let i = s ? 1 : 0; i <= n; i++) cols.push({ x: mix(ax, bx, i / n), z: mix(az, bz, i / n), nx: -(bz - az) / l, nz: (bx - ax) / l });
  }
  const rows = Math.max(5, Math.round(o.height / 1.1)), pos: number[] = [], uv: number[] = [], idx: number[] = [], base = o.base ?? -1;
  for (let c = 0; c < cols.length; c++) {
    const a = cols[Math.max(0, c - 1)], b = cols[Math.min(cols.length - 1, c + 1)], k = cols[c];
    let nx = a.nx + b.nx, nz = a.nz + b.nz; const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l;
    const top = o.height * mix(0.72, 1.2, fbm3(k.x * 0.09 + o.seed, 0, k.z * 0.09, 3));
    for (let r = 0; r <= rows; r++) {
      const t = r / rows, y = base + t * (top - base), cr = ridge3(k.x * 0.16 + o.seed, y * 0.11, k.z * 0.16, 4), f = fbm3(k.x * 0.7, y * 0.7 + o.seed, k.z * 0.7, 2);
      // Le pied reste derrière l'obstacle de collision ; le relief se creuse vers l'arrière.
      const out = -o.back * t * t - o.amp * (1 - cr) * (0.35 + t) - (f - 0.5) * 0.7 + 0.15;
      pos.push(k.x + nx * out, y, k.z + nz * out); uv.push(c * step, y);
    }
  }
  for (let c = 0; c < cols.length - 1; c++) if (!cols[c + 1].edge) for (let r = 0; r < rows; r++) { const p = c * (rows + 1) + r, s = p + rows + 1; idx.push(p, s, p + 1, p + 1, s, s + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  kit.add(mat, g);
}
export function boulder(kit: Kit, mat: string, x: number, y: number, z: number, r: number, seed: number, squash = 0.8): void {
  const g = new THREE.SphereGeometry(r, 18, 12), p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const a = p.getX(i) / r, b = p.getY(i) / r, c = p.getZ(i) / r;
    let k = 0.62 + ridge3(a * 0.9 + seed, b * 0.9, c * 0.9 + seed, 3) * 0.62;
    // Quelques plans de cassure : le bloc paraît fendu, pas fondu.
    for (let f = 0; f < 5; f++) { const fx = noise3(seed + f, 1.5, 2.5) * 2 - 1, fy = noise3(seed, f + 0.5, 4.5) * 1.4 - 0.4, fz = noise3(1.5, seed, f + 7.5) * 2 - 1, l = Math.hypot(fx, fy, fz) || 1, d = (a * fx + b * fy + c * fz) / l; if (d * k > 0.72) k = 0.72 / d; }
    p.setXYZ(i, a * r * k, b * r * k * squash, c * r * k);
  }
  g.computeVertexNormals(); kit.add(mat, g, place(x, y, z, seed * 2.1));
}

const MV = `varying vec3 vN; varying vec3 vP; void main(){ vN = normal; vP = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position = p; }`;
const MF = `varying vec3 vN; varying vec3 vP; uniform vec3 uSun, uSunCol, uSky, uHaze, uWarm; uniform float uFar;
float h(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
float n2(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
void main(){
  vec3 n = normalize(vN); float d = length(vP.xz);
  float g = n2(vP.xz*.18+vP.y*.11)*.6 + n2(vP.xz*.7+vP.y*.45)*.4;
  float s = smoothstep(.34,.58, n.y + (g-.5)*.5);
  vec3 alb = mix(vec3(.085,.09,.105)*(.6+g*.8), vec3(.55,.6,.68), s);
  vec3 c = alb * (uSunCol * max(dot(n,uSun),0.) * .32 + uSky * (.35+.35*n.y));
  float haze = clamp(1. - exp(-d/uFar), 0., 1.) * (1. - .45*smoothstep(10., 90., vP.y));
  c = mix(c, uHaze, haze); c += uWarm * exp(-abs(vP.y)*.05) * .5;
  gl_FragColor = vec4(c, 1.); }`;
interface Gap { angle: number; width: number }
/** Trois chaînes l'une derrière l'autre, un arc par étape. */
function* ranges(seed: number, rise: number, gap?: Gap): Generator<void, THREE.BufferGeometry> {
  const pos: number[] = [], idx: number[] = [], N = 220, R = 14; let off = 0;
  for (const [r0, r1, h] of [[62, 120, 38], [125, 200, 78], [205, 310, 128]] as const) {
    for (let i = 0; i <= N; i++) { if (i % 37 === 36) yield; for (let j = 0; j <= R; j++) {
      const a = (i / N) * Math.PI * 2, t = j / R, r = mix(r0, r1, t), x = Math.sin(a), z = -Math.cos(a), q = r0 * 0.02;
      const peak = Math.pow(ridge3(x * 2.4 * q + seed, h, z * 2.4 * q, 5), 1.5) * 1.15 + 0.12;
      const fine = ridge3(x * r * 0.05 + seed, 3, z * r * 0.05, 4) - 0.45;
      let y = h * peak * Math.sin(Math.min(1, t * 1.25) * Math.PI * 0.5) * rise + fine * h * 0.3 * t;
      if (gap) { const d = Math.abs(Math.atan2(Math.sin(a - gap.angle), Math.cos(a - gap.angle))); y *= mix(0.25, 1, smooth(gap.width * 0.5, gap.width, d)); }
      pos.push(x * r, y - (r0 < 100 ? 22 : 16), z * r);
    } }
    for (let i = 0; i < N; i++) for (let j = 0; j < R; j++) { const p = off + i * (R + 1) + j, s = p + R + 1; idx.push(p, s, p + 1, p + 1, s, s + 1); }
    off += (N + 1) * (R + 1);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); yield; g.computeVertexNormals(); return g;
}
/** Trois couronnes de crêtes de plus en plus lointaines, un seul maillage. */
export class Mountains {
  readonly mesh: THREE.Mesh; readonly mat: THREE.ShaderMaterial;
  /** En marchant : le même relief, étalé sur plusieurs images. D'un bloc, il en coûte une longue. */
  static async paced(pace: Pacer = HURRY, seed: number, rise: number, gap?: Gap): Promise<Mountains> {
    const work = ranges(seed, rise, gap); for (;;) { const s = work.next(); if (s.done) return new Mountains(seed, rise, gap, s.value); await pace.rest(); }
  }
  constructor(seed: number, rise: number, gap?: Gap, shape?: THREE.BufferGeometry) {
    let g = shape; if (!g) { const work = ranges(seed, rise, gap); for (;;) { const s = work.next(); if (s.done) { g = s.value; break; } } }
    const v = () => ({ value: new THREE.Vector3() }), c = () => ({ value: new THREE.Color() });
    this.mat = new THREE.ShaderMaterial({ vertexShader: MV, fragmentShader: MF, side: THREE.DoubleSide, uniforms: { uSun: v(), uSunCol: c(), uSky: c(), uHaze: c(), uWarm: { value: new THREE.Color(0, 0, 0) }, uFar: { value: 230 } } });
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.name = 'montagnes'; this.mesh.frustumCulled = false; this.mesh.renderOrder = -5; this.mesh.matrixAutoUpdate = false;
  }
}
