/** Textures PBR calculées : couleur sRVB avec rugosité en alpha, et normale. Gardées en mémoire entre deux lieux. */
import * as THREE from 'three';
import { mulberry32 } from '../../core/math';
import { cellsTile, fbmTile, mix, smooth } from './noise';

export type SurfaceId = 'roche' | 'neige' | 'paves' | 'dalles' | 'moellons' | 'bois' | 'rondins' | 'fer' | 'terre' | 'tavaillons' | 'crepi';
export interface SurfaceTex { map: THREE.DataTexture; normalMap: THREE.DataTexture; metres: number }
type Rgb = [number, number, number];
/** Écrit la hauteur (en mètres), la couleur sRVB et la rugosité. */
interface Px { h: number; r: number; g: number; b: number; rough: number }
interface Recipe { metres: number; big: boolean; make(size: number): (i: number, x: number, y: number, o: Px) => void }

const tint = (o: Px, a: Rgb, b: Rgb, k: number) => { o.r = mix(a[0], b[0], k); o.g = mix(a[1], b[1], k); o.b = mix(a[2], b[2], k); };
const shade = (o: Px, k: number) => { o.r *= k; o.g *= k; o.b *= k; };
const RECIPES: Record<SurfaceId, Recipe> = {
  roche: { metres: 5, big: true, make: (s) => {
    const a = fbmTile(s, 3, 7, 11), b = fbmTile(s, 6, 6, 23, 3), c = fbmTile(s, 24, 4, 37), v = fbmTile(s, 2, 3, 41);
    return (i, _x, _y, o) => {
      const rid = 1 - Math.abs(a[i] * 2 - 1) * 1.6, lay = 1 - Math.abs(b[i] * 2 - 1) * 1.7, crack = smooth(0.9, 1, rid);
      o.h = a[i] * 0.22 + lay * 0.05 + c[i] * 0.035 - crack * 0.05;
      tint(o, [0.30, 0.31, 0.34], [0.52, 0.51, 0.50], smooth(0.25, 0.75, a[i] * 0.5 + c[i] * 0.5));
      if (v[i] > 0.55) { const k = smooth(0.55, 0.75, v[i]) * 0.5; o.r = mix(o.r, 0.47, k); o.g = mix(o.g, 0.42, k); o.b = mix(o.b, 0.37, k); }
      shade(o, 1 - crack * 0.45); o.rough = 0.78 + c[i] * 0.2;
    };
  } },
  neige: { metres: 6, big: false, make: (s) => {
    const a = fbmTile(s, 3, 5, 51), b = fbmTile(s, 40, 3, 57), d = fbmTile(s, 9, 3, 59, 0.4);
    return (i, _x, _y, o) => {
      o.h = a[i] * 0.16 + b[i] * 0.012 + d[i] * 0.05;
      tint(o, [0.70, 0.75, 0.82], [0.85, 0.88, 0.92], smooth(0.2, 0.8, a[i] * 0.6 + b[i] * 0.4)); o.rough = 0.62 + b[i] * 0.25;
    };
  } },
  paves: { metres: 4, big: true, make: (s) => {
    const c = cellsTile(s, 13, 15, 61, 0.42), n = fbmTile(s, 16, 5, 67), l = fbmTile(s, 3, 3, 71);
    return (i, _x, _y, o) => {
      const e = smooth(0.03, 0.3, c.edge[i] + (n[i] - 0.5) * 0.12), id = c.id[i];
      o.h = e * (0.035 + id * 0.014) + n[i] * 0.012;
      tint(o, [0.36, 0.37, 0.40], [0.57, 0.55, 0.53], id * 0.65 + n[i] * 0.35);
      const j = 1 - e; o.r = mix(o.r, 0.25, j); o.g = mix(o.g, 0.235, j); o.b = mix(o.b, 0.22, j);
      shade(o, 0.88 + l[i] * 0.24); o.rough = mix(0.95, 0.52 + n[i] * 0.3, e);
    };
  } },
  dalles: { metres: 6, big: true, make: (s) => {
    const n = fbmTile(s, 8, 6, 81), l = fbmTile(s, 3, 4, 83), w = fbmTile(s, 5, 3, 85), r = mulberry32(87), rows = 6;
    const shift = Array.from({ length: rows }, () => r()), tone = Array.from({ length: rows * 4 }, () => r());
    return (i, x, y, o) => {
      const v = (y / s) * rows + (w[i] - 0.5) * 0.08, jy = Math.floor(v + rows) % rows, u = (x / s) * 4 + shift[jy] + (w[i] - 0.5) * 0.08, jx = Math.floor(u + 4) % 4;
      const fu = u - Math.floor(u), fv = v - Math.floor(v), e = Math.min(Math.min(fu, 1 - fu) * 1.5, Math.min(fv, 1 - fv));
      const k = smooth(0.008, 0.045, e + (n[i] - 0.5) * 0.03), id = tone[jy * 4 + jx];
      o.h = k * (0.03 + id * 0.01) + n[i] * 0.022;
      tint(o, [0.32, 0.32, 0.34], [0.50, 0.47, 0.44], id * 0.55 + n[i] * 0.45);
      shade(o, mix(0.55, 1, k) * (0.8 + l[i] * 0.35)); o.rough = mix(0.95, 0.42 + l[i] * 0.45, k);
    };
  } },
  moellons: { metres: 4, big: true, make: (s) => {
    const n = fbmTile(s, 12, 6, 91), w = fbmTile(s, 6, 3, 93), l = fbmTile(s, 2, 3, 95), r = mulberry32(97), rows = 10;
    const cols = Array.from({ length: rows }, () => 5 + Math.floor(r() * 3)), shift = cols.map(() => r()), tone = Array.from({ length: rows * 8 }, () => r());
    return (i, x, y, o) => {
      const v = (y / s) * rows + (w[i] - 0.5) * 0.24, jy = Math.floor(v + rows) % rows, c = cols[jy], u = (x / s) * c + shift[jy] + (w[i] - 0.5) * 0.22, jx = Math.floor(u + c) % c;
      const fu = u - Math.floor(u), fv = v - Math.floor(v), e = Math.min(Math.min(fu, 1 - fu) * (rows / c), Math.min(fv, 1 - fv));
      const k = smooth(0.02, 0.17, e + (n[i] - 0.5) * 0.09), id = tone[jy * 8 + jx];
      o.h = k * (0.045 + id * 0.025) + n[i] * 0.03;
      tint(o, [0.37, 0.37, 0.39], [0.60, 0.57, 0.53], id * 0.6 + n[i] * 0.4);
      const j = 1 - k; o.r = mix(o.r, 0.34, j); o.g = mix(o.g, 0.325, j); o.b = mix(o.b, 0.31, j);
      shade(o, 0.84 + l[i] * 0.3); o.rough = 0.8 + n[i] * 0.18;
    };
  } },
  bois: { metres: 2.4, big: true, make: (s) => {
    const g = fbmTile(s, 32, 4, 101, 0.06), f = fbmTile(s, 6, 4, 103, 0.35), l = fbmTile(s, 3, 3, 105), r = mulberry32(107), n = 10;
    const tone = Array.from({ length: n }, () => r()), cut = Array.from({ length: n }, () => r());
    return (i, x, y, o) => {
      const u = (x / s) * n, j = Math.floor(u) % n, fu = u - Math.floor(u), e = Math.min(fu, 1 - fu), v = y / s;
      const end = Math.abs(((v - cut[j] + 1.5) % 1) - 0.5) * 10, k = smooth(0.015, 0.07, e) * smooth(0.02, 0.06, end);
      const gr = g[i] * 0.65 + f[i] * 0.35, split = smooth(0.66, 0.78, g[i]);
      const nail = smooth(0.09, 0.05, Math.hypot((fu - 0.5) * 1.2, end - 0.35));
      o.h = k * (0.012 + tone[j] * 0.006) + gr * 0.007 - split * 0.006;
      tint(o, [0.29, 0.215, 0.155], [0.53, 0.42, 0.31], gr * 0.75 + tone[j] * 0.35 - 0.08);
      const grey = l[i] * 0.45; const m = (o.r + o.g + o.b) / 3; o.r = mix(o.r, m, grey); o.g = mix(o.g, m, grey); o.b = mix(o.b, m, grey);
      shade(o, mix(0.35, 1, k) * (1 - split * 0.35) * (1 - nail * 0.6)); o.rough = 0.72 + gr * 0.22;
    };
  } },
  rondins: { metres: 2, big: false, make: (s) => {
    const g = fbmTile(s, 24, 4, 111, 0.12), f = fbmTile(s, 5, 4, 113, 0.4);
    return (i, _x, _y, o) => {
      const ridge = 1 - Math.abs(g[i] * 2 - 1) * 1.5; o.h = ridge * 0.014 + f[i] * 0.012;
      tint(o, [0.235, 0.18, 0.135], [0.47, 0.375, 0.29], g[i] * 0.7 + f[i] * 0.4 - 0.05); shade(o, 0.75 + ridge * 0.3); o.rough = 0.85;
    };
  } },
  fer: { metres: 1.6, big: false, make: (s) => {
    const a = fbmTile(s, 10, 5, 121), b = fbmTile(s, 3, 5, 123), c = cellsTile(s, 16, 16, 125, 0.9);
    return (i, _x, _y, o) => {
      const rust = smooth(0.52, 0.72, b[i] * 0.6 + a[i] * 0.4), dent = smooth(0, 0.5, c.edge[i]);
      o.h = dent * 0.003 + a[i] * 0.006 + rust * 0.004;
      tint(o, [0.36, 0.365, 0.38], [0.52, 0.51, 0.50], a[i]); o.r = mix(o.r, 0.42, rust); o.g = mix(o.g, 0.26, rust); o.b = mix(o.b, 0.165, rust);
      o.rough = mix(0.42 + a[i] * 0.2, 0.92, rust);
    };
  } },
  terre: { metres: 5, big: false, make: (s) => {
    const a = fbmTile(s, 4, 7, 131), p = cellsTile(s, 26, 26, 133, 0.95), b = fbmTile(s, 2, 3, 135);
    return (i, _x, _y, o) => {
      const peb = p.id[i] > 0.68 ? smooth(0.12, 0.4, p.edge[i]) : 0;
      o.h = a[i] * 0.09 + peb * 0.022; tint(o, [0.27, 0.225, 0.19], [0.45, 0.39, 0.335], a[i]);
      if (peb > 0) { const k = peb * 0.8, t = 0.36 + (p.id[i] - 0.68) * 0.6; o.r = mix(o.r, t, k); o.g = mix(o.g, t, k); o.b = mix(o.b, t * 1.03, k); }
      shade(o, 0.85 + b[i] * 0.3); o.rough = 0.95 - peb * 0.2;
    };
  } },
  tavaillons: { metres: 2.4, big: false, make: (s) => {
    const g = fbmTile(s, 30, 4, 141, 0.15), r = mulberry32(143), rows = 10, cols = 14, t = Array.from({ length: rows * cols }, () => r());
    return (i, x, y, o) => {
      const v = (y / s) * rows, j = Math.floor(v) % rows, u = (x / s) * cols + (j & 1) * 0.5, c = Math.floor(u) % cols, id = t[j * cols + c];
      const fu = u - Math.floor(u), fv = v - Math.floor(v), e = smooth(0.02, 0.09, Math.min(fu, 1 - fu)), step = smooth(0, 0.1 + id * 0.12, fv);
      o.h = (1 - fv) * 0.022 * step + e * 0.006 + g[i] * 0.005;
      tint(o, [0.26, 0.23, 0.21], [0.46, 0.41, 0.365], id * 0.6 + g[i] * 0.5); shade(o, mix(0.42, 1, e * step)); o.rough = 0.88;
    };
  } },
  crepi: { metres: 4, big: false, make: (s) => {
    const a = fbmTile(s, 14, 5, 151), b = fbmTile(s, 3, 5, 153);
    return (i, _x, _y, o) => {
      const worn = smooth(0.6, 0.74, b[i]); o.h = a[i] * 0.018 + b[i] * 0.02 - worn * 0.012;
      tint(o, [0.60, 0.555, 0.48], [0.76, 0.715, 0.635], a[i] * 0.6 + b[i] * 0.4); shade(o, 1 - worn * 0.28); o.rough = 0.92;
    };
  } },
};

const cache = new Map<string, SurfaceTex>();
let noiseTex: THREE.DataTexture | null = null;
function wrapTex(data: Uint8Array, size: number, srgb: boolean, aniso: number): THREE.DataTexture {
  const t = new THREE.DataTexture(data as Uint8Array<ArrayBuffer>, size, size, THREE.RGBAFormat, THREE.UnsignedByteType);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = aniso; if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}
function bake(id: SurfaceId, size: number, aniso: number): SurfaceTex {
  const rec = RECIPES[id], f = rec.make(size), n = size * size;
  const col = new Uint8Array(n * 4), nor = new Uint8Array(n * 4), h = new Float32Array(n), o: Px = { h: 0, r: 0, g: 0, b: 0, rough: 1 };
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = y * size + x, k = i * 4; f(i, x, y, o); h[i] = o.h;
    col[k] = Math.min(255, Math.max(0, o.r * 255)); col[k + 1] = Math.min(255, Math.max(0, o.g * 255)); col[k + 2] = Math.min(255, Math.max(0, o.b * 255));
    col[k + 3] = Math.min(255, Math.max(20, o.rough * 255));
  }
  const inv = size / rec.metres / 2, m = size - 1;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = y * size + x, k = i * 4;
    const dx = (h[y * size + ((x - 1) & m)] - h[y * size + ((x + 1) & m)]) * inv, dy = (h[((y - 1) & m) * size + x] - h[((y + 1) & m) * size + x]) * inv;
    const l = 127.5 / Math.sqrt(dx * dx + dy * dy + 1);
    nor[k] = dx * l + 127.5; nor[k + 1] = dy * l + 127.5; nor[k + 2] = l + 127.5; nor[k + 3] = 255;
  }
  const map = wrapTex(col, size, true, aniso), normalMap = wrapTex(nor, size, false, aniso);
  map.repeat.setScalar(1 / rec.metres); normalMap.repeat.setScalar(1 / rec.metres);
  return { map, normalMap, metres: rec.metres };
}
/** Calcule les surfaces demandées en rendant la main entre deux, pour que l'écran de chargement vive. */
export async function bakeSurfaces(ids: readonly SurfaceId[], low: boolean): Promise<Record<SurfaceId, SurfaceTex>> {
  const out: Partial<Record<SurfaceId, SurfaceTex>> = {};
  for (const id of ids) {
    const size = RECIPES[id].big && !low ? 1024 : 512, key = id + size;
    let t = cache.get(key);
    if (!t) { t = bake(id, size, low ? 2 : 8); cache.set(key, t); await new Promise<void>((r) => setTimeout(r, 0)); }
    out[id] = t;
  }
  return out as Record<SurfaceId, SurfaceTex>;
}
/** Quatre bruits raccordables, un par canal. */
export function noiseTexture(): THREE.DataTexture {
  if (noiseTex) return noiseTex;
  const s = 256, d = new Uint8Array(s * s * 4), ch = [fbmTile(s, 4, 5, 201), fbmTile(s, 8, 5, 211), fbmTile(s, 16, 4, 221), fbmTile(s, 3, 3, 231)];
  for (let i = 0; i < s * s; i++) for (let c = 0; c < 4; c++) d[i * 4 + c] = Math.min(255, Math.max(0, ((ch[c][i] - 0.5) * 1.5 + 0.5) * 255));
  return (noiseTex = wrapTex(d, s, false, 1));
}
/** Lieux qui se servent des surfaces en ce moment : à pied, il y en a deux. */
let users = 0;
export function holdTextures(): void { users++; }
/** Le dernier lieu parti libère la mémoire vidéo ; les pixels restent en cache et repartent seuls au prochain usage. */
export function releaseTextures(): void {
  users = Math.max(0, users - 1); if (users > 0) return;
  for (const t of cache.values()) { t.map.dispose(); t.normalMap.dispose(); }
  noiseTex?.dispose();
}
