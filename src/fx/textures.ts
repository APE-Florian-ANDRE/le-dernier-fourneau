import * as THREE from 'three';
import { clamp, lerp, mulberry32 } from '../core/math';

/** Bruit de valeur 2D lissé, périodique sur `period` cellules. */
function makeNoise(seed: number, period = 64): (x: number, y: number) => number {
  const r = mulberry32(seed);
  const g = new Float32Array(period * period).map(() => r());
  const at = (x: number, y: number) => g[(((y % period) + period) % period) * period + (((x % period) + period) % period)];
  return (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y);
    let fx = x - xi, fy = y - yi;
    fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
    return lerp(lerp(at(xi, yi), at(xi + 1, yi), fx), lerp(at(xi, yi + 1), at(xi + 1, yi + 1), fx), fy);
  };
}
const smooth = (a: number, b: number, v: number) => { const k = clamp((v - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };

/** Tuiles de l'atlas de particules (4 × 2). R : densité, G : reflet ou détail. */
export const TILE = { puffA: 0, puffB: 1, drop: 2, clot: 3, flame: 4, chip: 5, glow: 6, flash: 7, ring: 8, embers: 9 } as const;

export function particleAtlas(): THREE.DataTexture {
  const S = 128, W = S * 4, H = S * 2;
  const data = new Uint8Array(W * H * 4);
  const n = makeNoise(11);
  const fbm = (x: number, y: number) => n(x, y) * 0.5 + n(x * 2.1 + 9, y * 2.1) * 0.28 + n(x * 4.3, y * 4.3 + 5) * 0.15 + n(x * 8.7 + 3, y * 8.7) * 0.07;
  const shape = (tile: number, x: number, y: number): [number, number] => {
    const r = Math.hypot(x, y), a = Math.atan2(y, x);
    switch (tile) {
      case 0: case 1: {
        const k = fbm(x * 3 + 12 + tile * 17, y * 3 + 12);
        const d = clamp((1 - r) * 1.5 - (1 - k) * 0.75 + 0.1, 0, 1) * smooth(1, 0.72, r);
        return [d, clamp(0.5 + y * 0.45 + (k - 0.5) * 0.9, 0, 1)];
      }
      case 2: {
        const d = smooth(0.92, 0.7, r);
        return [d, smooth(0.34, 0.05, Math.hypot(x + 0.22, y - 0.3)) + 0.25 * smooth(0.5, 0.85, r) * d];
      }
      case 3: {
        const k = fbm(x * 4 + 30, y * 4 + 30), arm = n(a * 3.2 + 20, 4.5) * 0.45;
        const d = smooth(0, 0.16, 0.45 + arm + (k - 0.5) * 0.9 - r) * smooth(0.98, 0.85, r);
        return [d, smooth(0.62, 0.78, k)];
      }
      case 4: {
        // Langue de feu : base ronde, pointe effilée vers +y.
        const v = (y + 1) / 2, w = 0.62 * Math.pow(Math.max(0, 1 - v), 0.62) * smooth(0, 0.16, v);
        const sway = (n(v * 4 + 3, 8.5) - 0.5) * 0.5 * v;
        const k = fbm(x * 3.2 + 50, y * 2.1 + 40);
        const d = clamp((w - Math.abs(x - sway)) / 0.42 + (k - 0.5) * 0.55 * smooth(0, 0.1, w), 0, 1);
        return [d * smooth(1, 0.85, Math.abs(y)), k];
      }
      case 5: {
        const edge = 0.5 + 0.28 * n(Math.round(a * 1.1) + 20, 2);
        return [smooth(edge, edge - 0.08, Math.abs(x) * 0.75 + Math.abs(y + x * 0.35)), clamp(0.5 + x * 0.6 + y * 0.5, 0, 1)];
      }
      case 6: { const g = Math.max(0, 1 - r); return [g * g * (0.35 + 0.65 * g * g) * 1.0, g]; }
      default: {
        const s = Math.pow(Math.abs(Math.cos(a * 3.5 + 0.4)), 26) * 0.8 + Math.pow(Math.abs(Math.cos(a * 2 + 1.1)), 40);
        const g = Math.max(0, 1 - r);
        return [clamp(Math.pow(g, 5) * 1.4 + s * g * g * 0.8, 0, 1), g];
      }
    }
  };
  for (let t = 0; t < 8; t++) for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
    const [d, g] = shape(t, ((i + 0.5) / S) * 2 - 1, ((j + 0.5) / S) * 2 - 1);
    const o = ((Math.floor(t / 4) * S + j) * W + (t % 4) * S + i) * 4;
    data[o] = clamp(d, 0, 1) * 255; data[o + 1] = clamp(g, 0, 1) * 255; data[o + 2] = 0; data[o + 3] = 255;
  }
  return finish(new THREE.DataTexture(data, W, H), 2);
}

/** Tuiles de sang (4 × 2). RG : normale, B : grain, A : champ d'épaisseur (seuillé dans le shader, ce qui permet la croissance). */
export const STAIN = { splats: 3, fine: 3, cast: 4, pool: 5, drips: 6 } as const;

export function stainAtlas(): THREE.DataTexture {
  const S = 256, W = S * 4, H = S * 2;
  const data = new Uint8Array(W * H * 4);
  const f = new Float32Array(S * S), grain = makeNoise(77), rnd = mulberry32(4207);
  /** Ajoute une goutte elliptique au champ (coordonnées 0-1). */
  const blob = (x: number, y: number, rx: number, ry = rx, rot = 0, gain = 1) => {
    const c = Math.cos(rot), s = Math.sin(rot), R = Math.max(rx, ry) * 1.6;
    const i0 = Math.max(0, Math.floor((x - R) * S)), i1 = Math.min(S - 1, Math.ceil((x + R) * S));
    const j0 = Math.max(0, Math.floor((y - R) * S)), j1 = Math.min(S - 1, Math.ceil((y + R) * S));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const dx = i / S - x, dy = j / S - y;
      const q = Math.pow((dx * c + dy * s) / (rx * 1.6), 2) + Math.pow((dy * c - dx * s) / (ry * 1.6), 2);
      if (q < 1) f[j * S + i] += gain * (1 - q) * (1 - q);
    }
  };
  const splat = (cx: number, cy: number, r: number, arms: number, sat: number) => {
    blob(cx, cy, r, r * (0.8 + rnd() * 0.3), rnd() * 3, 1.5);
    for (let i = 0; i < 7; i++) { const a = rnd() * 6.283; blob(cx + Math.cos(a) * r * 0.7, cy + Math.sin(a) * r * 0.7, r * (0.35 + rnd() * 0.35)); }
    for (let i = 0; i < arms; i++) {
      const a = (i + rnd()) / arms * 6.283, l = r * (1.1 + rnd() * 1.15);
      for (let k = 0; k < 7; k++) {
        const d = lerp(r * 0.5, l, k / 6), w = r * lerp(0.2, 0.05, k / 6);
        blob(cx + Math.cos(a) * d, cy + Math.sin(a) * d, w * 1.7, w, a);
      }
      blob(cx + Math.cos(a) * l * 1.05, cy + Math.sin(a) * l * 1.05, r * (0.07 + rnd() * 0.08));
    }
    for (let i = 0; i < sat; i++) {
      const a = rnd() * 6.283, d = r * (1.2 + rnd() * rnd() * 2.1), w = 0.004 + rnd() * rnd() * 0.02;
      blob(cx + Math.cos(a) * d, cy + Math.sin(a) * d, w * (1 + rnd()), w, a);
    }
  };
  const paint: (() => void)[] = [
    () => splat(0.5, 0.5, 0.155, 13, 40),
    () => { splat(0.44, 0.52, 0.12, 10, 26); splat(0.62, 0.42, 0.075, 8, 14); },
    () => { splat(0.52, 0.5, 0.135, 17, 55); blob(0.36, 0.6, 0.05); },
    () => { for (let i = 0; i < 95; i++) { const a = rnd() * 6.283, d = 0.42 * Math.sqrt(rnd()), w = 0.004 + rnd() ** 3 * 0.03; blob(0.5 + Math.cos(a) * d, 0.5 + Math.sin(a) * d, w * (1 + rnd() * 0.5), w, a); } },
    () => {
      // Projection allongée, sens du mouvement vers +x.
      for (let i = 0; i < 26; i++) {
        const x = 0.12 + rnd() * 0.72, y = 0.5 + (rnd() - 0.5) * 0.42 * (0.35 + x), w = 0.006 + rnd() * rnd() * 0.022, l = w * (2 + rnd() * 3);
        blob(x, y, l, w, (y - 0.5) * 0.9); blob(x + l * 1.9, y + (y - 0.5) * l * 1.7, w * 0.45);
      }
      blob(0.3, 0.5, 0.13, 0.05, 0, 1.3); blob(0.5, 0.52, 0.12, 0.03, 0.08);
    },
    () => { blob(0.5, 0.5, 0.285, 0.27, 0.4, 1.35); for (let i = 0; i < 12; i++) { const a = rnd() * 6.283, d = 0.15 + rnd() * 0.07; blob(0.5 + Math.cos(a) * d, 0.5 + Math.sin(a) * d, 0.09 + rnd() * 0.05, undefined, 0, 0.45); } },
    () => drips(7, 0.075), () => drips(5, 0.095),
  ];
  function drips(count: number, r: number): void {
    splat(0.5, 0.8, r, 9, 26);
    for (let i = 0; i < count; i++) {
      const x = 0.5 + (i / (count - 1) - 0.5) * r * 3.4, end = 0.08 + rnd() * 0.5;
      let px = x;
      for (let y = 0.8; y > end; y -= 0.007) { px += (rnd() - 0.5) * 0.0022; blob(px, y, 0.0085 * lerp(0.75, 1.25, y), 0.016, 0, 0.42); }
      blob(px, end, 0.0125, 0.02, 0, 1.1);
    }
  }
  const h = new Float32Array(S * S);
  for (let t = 0; t < 8; t++) {
    f.fill(0); paint[t]();
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
      const u = i / S, v = j / S, k = j * S + i;
      const warp = (grain(u * 22 + t * 9, v * 22) - 0.5) * 0.3 + (grain(u * 55, v * 55 + t * 7) - 0.5) * 0.14;
      const edge = smooth(0, 0.05, Math.min(u, v, 1 - u, 1 - v));
      f[k] = clamp(f[k] * (1 + warp), 0, 1) * edge;
      // Ménisque : bord bombé, centre presque plat avec de légères ondulations.
      h[k] = smooth(0.36, 0.72, f[k]) + (grain(u * 9 + t, v * 9) - 0.5) * 0.22 * smooth(0.5, 0.9, f[k]);
    }
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
      const k = j * S + i, l = h[j * S + Math.max(0, i - 1)], r = h[j * S + Math.min(S - 1, i + 1)];
      const d = h[Math.max(0, j - 1) * S + i], u = h[Math.min(S - 1, j + 1) * S + i];
      const nx = (l - r) * 2.4, ny = (d - u) * 2.4, inv = 1 / Math.hypot(nx, ny, 1);
      const o = ((Math.floor(t / 4) * S + j) * W + (t % 4) * S + i) * 4;
      data[o] = (nx * inv * 0.5 + 0.5) * 255; data[o + 1] = (ny * inv * 0.5 + 0.5) * 255;
      data[o + 2] = grain(i / S * 40, j / S * 40) * 255; data[o + 3] = f[k] * 255;
    }
  }
  return finish(new THREE.DataTexture(data, W, H), 8);
}

function finish(t: THREE.DataTexture, aniso: number): THREE.DataTexture {
  t.colorSpace = THREE.NoColorSpace;
  t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true; t.anisotropy = aniso; t.needsUpdate = true;
  return t;
}
