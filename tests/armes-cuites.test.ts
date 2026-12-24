/** Occlusion cuite des armes : une pièce modelée à l'envers se croit enfermée et paraît noire dès que la lumière tourne. */
// @ts-expect-error — les types de Node ne sont pas installés ; vitest, lui, tourne bien dans Node.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/** Volume signé de chaque pièce fermée d'un modèle : négatif, ses faces regardent dedans. */
function reversed(id: string): number {
  const b = readFileSync(`public/models/${id}.glb`), n = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + n).toString()) as { meshes: { primitives: { attributes: Record<string, number>; indices: number }[] }[]; accessors: { bufferView: number; byteOffset?: number; count: number; componentType: number }[]; bufferViews: { byteOffset?: number; byteStride?: number }[] };
  const prim = j.meshes[0]!.primitives[0]!, at = (i: number): number => 28 + n + (j.bufferViews[j.accessors[i]!.bufferView]!.byteOffset ?? 0) + (j.accessors[i]!.byteOffset ?? 0);
  const P = prim.attributes.POSITION!, I = prim.indices, step = j.bufferViews[j.accessors[P]!.bufferView]!.byteStride ?? 12, wide = j.accessors[I]!.componentType === 5125;
  const seen = new Map<string, number>(), pts: number[][] = [], same: number[] = [];
  for (let i = 0; i < j.accessors[P]!.count; i++) {
    const o = at(P) + i * step, p = [b.readFloatLE(o), b.readFloatLE(o + 4), b.readFloatLE(o + 8)], k = p.map((v) => Math.round(v * 1e6)).join();
    let q = seen.get(k); if (q === undefined) { q = pts.length; seen.set(k, q); pts.push(p); } same.push(q);
  }
  const root = pts.map((_, i) => i), find = (i: number): number => { while (root[i] !== i) i = root[i] = root[root[i]!]!; return i; };
  const tri: [number, number, number][] = [];
  for (let i = 0; i < j.accessors[I]!.count; i += 3) { const v = [0, 1, 2].map((k) => same[wide ? b.readUInt32LE(at(I) + (i + k) * 4) : b.readUInt16LE(at(I) + (i + k) * 2)]!) as [number, number, number]; if (v[0] === v[1] || v[1] === v[2] || v[0] === v[2]) continue; tri.push(v); root[find(v[0])] = find(v[1]); root[find(v[1])] = find(v[2]); }
  const parts = new Map<number, [number, number, number][]>(); for (const t of tri) { const r = find(t[0]); (parts.get(r) ?? parts.set(r, []).get(r)!).push(t); }
  let bad = 0;
  for (const list of parts.values()) {
    const edges = new Map<string, number>(); for (const t of list) for (let k = 0; k < 3; k++) { const e = [t[k]!, t[(k + 1) % 3]!].sort((x, y) => x - y).join(); edges.set(e, (edges.get(e) ?? 0) + 1); }
    if ([...edges.values()].some((c) => c !== 2)) continue;
    const o = pts[list[0]![0]]!; let v = 0;
    for (const t of list) { const [a, c, d] = t.map((i) => pts[i]!.map((x, k) => x - o[k]!)) as [number[], number[], number[]]; v += a[0]! * (c[1]! * d[2]! - c[2]! * d[1]!) + a[1]! * (c[2]! * d[0]! - c[0]! * d[2]!) + a[2]! * (c[0]! * d[1]! - c[1]! * d[0]!); }
    if (v < -1e-9) bad++;
  }
  return bad;
}
describe('armes cuites', () => {
  it.each(['w_epee', 'w_bouclier', 'w_marteau', 'w_arc', 'w_fleche', 'w_dague', 'w_lance', 'w_grappin', 'w_javelot'])('%s : aucune pièce fermée n’est retournée', (id) => { expect(reversed(id)).toBe(0); });
});
