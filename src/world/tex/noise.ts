/** Bruits déterministes : version raccordable (textures) et version monde (déplacement de sommets). */
import { mulberry32 } from '../../core/math';

const fade = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
export const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const mix = (a: number, b: number, k: number) => a + (b - a) * k;

/** Bruit de gradient raccordable, ~[-1, 1], ajouté dans `out`. fx et fy : périodes sur l'image. */
export function addNoise(out: Float32Array, size: number, fx: number, fy: number, seed: number, amp: number): void {
  const r = mulberry32(seed), n = fx * fy, gx = new Float32Array(n), gy = new Float32Array(n);
  for (let i = 0; i < n; i++) { const a = r() * Math.PI * 2; gx[i] = Math.cos(a); gy[i] = Math.sin(a); }
  const ix = new Int32Array(size), ux = new Float32Array(size), wx = new Float32Array(size);
  for (let x = 0; x < size; x++) { const p = (x / size) * fx; ix[x] = Math.floor(p); ux[x] = p - ix[x]; wx[x] = fade(ux[x]); }
  for (let y = 0; y < size; y++) {
    const p = (y / size) * fy, y0 = Math.floor(p), v = p - y0, w = fade(v), r0 = y0 * fx, r1 = ((y0 + 1) % fy) * fx;
    for (let x = 0; x < size; x++) {
      const x0 = ix[x], x1 = (x0 + 1) % fx, u = ux[x], k = wx[x];
      const a = gx[r0 + x0] * u + gy[r0 + x0] * v, b = gx[r0 + x1] * (u - 1) + gy[r0 + x1] * v;
      const c = gx[r1 + x0] * u + gy[r1 + x0] * (v - 1), d = gx[r1 + x1] * (u - 1) + gy[r1 + x1] * (v - 1);
      const e = a + (b - a) * k, f = c + (d - c) * k;
      out[y * size + x] += (e + (f - e) * w) * 1.5 * amp;
    }
  }
}
/** Somme d'octaves raccordable, ~[0, 1]. */
export function fbmTile(size: number, freq: number, octaves: number, seed: number, stretchY = 1): Float32Array {
  const out = new Float32Array(size * size);
  let amp = 0.5, f = freq;
  for (let o = 0; o < octaves && f < size / 2; o++, f *= 2, amp *= 0.5) addNoise(out, size, f, Math.max(1, Math.round(f * stretchY)), seed + o * 101, amp);
  for (let i = 0; i < out.length; i++) out[i] = Math.min(1, Math.max(0, out[i] * 0.85 + 0.5));
  return out;
}
/** Cellules raccordables : distance au bord et identifiant de la cellule. */
export function cellsTile(size: number, nx: number, ny: number, seed: number, jitter: number): { edge: Float32Array; id: Float32Array } {
  const r = mulberry32(seed), px = new Float32Array(nx * ny), py = new Float32Array(nx * ny), pid = new Float32Array(nx * ny);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const k = j * nx + i, shift = (j & 1) * 0.5;
    px[k] = i + 0.5 + shift * 0.9 - 0.22 + (r() - 0.5) * jitter; py[k] = j + 0.5 + (r() - 0.5) * jitter; pid[k] = r();
  }
  const edge = new Float32Array(size * size), id = new Float32Array(size * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = (x / size) * nx, v = (y / size) * ny, cx = Math.floor(u), cy = Math.floor(v);
    let d1 = 1e9, d2 = 1e9, b = 0;
    for (let j = -1; j <= 1; j++) for (let i = -2; i <= 1; i++) {
      const gx = cx + i, gy = cy + j, k = ((gy + ny) % ny) * nx + ((gx + nx) % nx);
      const wx = gx - ((gx + nx) % nx), wy = gy - ((gy + ny) % ny);
      const dx = px[k] + wx - u, dy = py[k] + wy - v, d = dx * dx + dy * dy;
      if (d < d1) { d2 = d1; d1 = d; b = k; } else if (d < d2) d2 = d;
    }
    edge[y * size + x] = Math.sqrt(d2) - Math.sqrt(d1); id[y * size + x] = pid[b];
  }
  return { edge, id };
}

function hash(x: number, y: number, z: number): number {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483647 - 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
/** Bruit de valeur monde, [0, 1]. */
export function noise3(x: number, y: number, z: number): number {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), u = fade(x - X), v = fade(y - Y), w = fade(z - Z);
  const a = mix(mix(hash(X, Y, Z), hash(X + 1, Y, Z), u), mix(hash(X, Y + 1, Z), hash(X + 1, Y + 1, Z), u), v);
  const b = mix(mix(hash(X, Y, Z + 1), hash(X + 1, Y, Z + 1), u), mix(hash(X, Y + 1, Z + 1), hash(X + 1, Y + 1, Z + 1), u), v);
  return mix(a, b, w);
}
export function fbm3(x: number, y: number, z: number, oct = 4): number {
  let s = 0, a = 0.5, t = 0;
  for (let i = 0; i < oct; i++) { s += noise3(x, y, z) * a; t += a; a *= 0.5; x = x * 2.03 + 7.1; y = y * 2.03 + 3.7; z = z * 2.03 + 1.3; }
  return s / t;
}
/** Crêtes, [0, 1] : arêtes de roche. */
export function ridge3(x: number, y: number, z: number, oct = 4): number {
  let s = 0, a = 0.5, t = 0;
  for (let i = 0; i < oct; i++) { const n = 1 - Math.abs(noise3(x, y, z) * 2 - 1); s += n * n * a; t += a; a *= 0.5; x = x * 2.07 + 5.2; y = y * 2.07 + 1.9; z = z * 2.07 + 8.4; }
  return s / t;
}
