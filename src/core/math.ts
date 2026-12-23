export const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
/** Lissage exponentiel indépendant du pas de temps. */
export const damp = (a: number, b: number, rate: number, dt: number) => lerp(a, b, 1 - Math.exp(-rate * dt));
/** Passage adouci de 0 à 1 entre a et b. */
export const smooth = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
/** Tirage propre à un endroit précis : même graine et mêmes rangs, mêmes valeurs, quoi qu'il se soit passé avant. */
export function stream(seed: number, ...at: number[]): () => number {
  let h = Math.imul(seed ^ 0x9e3779b9, 0x85ebca6b);
  for (const n of at) { h = Math.imul(h ^ (h >>> 13) ^ (n + 1), 0xc2b2ae35); h ^= h >>> 16; }
  return mulberry32(h);
}
