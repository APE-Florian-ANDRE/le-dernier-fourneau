/** Champs de flux sur une grille de 0,5 m, calculés à la demande et gardés en cache par case d'arrivée. */
import type * as THREE from 'three';
import type { Solids } from './collide';

const STEP = 0.5, CLEAR = 0.6, SLOTS = 10, BUCKETS = 128;
const DX = [1, -1, 0, 0, 1, 1, -1, -1], DZ = [0, 0, 1, -1, 1, -1, 1, -1];
interface Field { target: number; next: Int32Array; used: number }
export class Nav {
  readonly n: number; readonly open: Uint8Array; readonly nearest: Int32Array;
  private extra: Uint8Array; private fields: Field[] = []; private clock = 0; private budget = 2;
  private dist: Int32Array; private head = new Int32Array(BUCKETS); private pool: Int32Array; private link: Int32Array; private cost: Int32Array;
  constructor(private half: number, solids: Solids, start: THREE.Vector3) {
    const n = (this.n = Math.ceil((half * 2) / STEP)), N = n * n;
    const free = new Uint8Array(N); this.open = new Uint8Array(N); this.nearest = new Int32Array(N).fill(-1); this.extra = new Uint8Array(N);
    this.dist = new Int32Array(N); this.pool = new Int32Array(N * 8); this.link = new Int32Array(N * 8); this.cost = new Int32Array(N * 8);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const d = solids.distance(this.at(i), this.at(j)), c = j * n + i;
      free[c] = d >= CLEAR ? 1 : 0; this.extra[c] = d < 1 ? 9 : d < 1.4 ? 4 : 0;
    }
    // Seules les cases reliées au départ comptent : rien ne peut s'égarer derrière un décor.
    const queue = new Int32Array(N); let q0 = 0, q1 = 0;
    const s = this.cell(start.x, start.z); this.open[s] = 1; queue[q1++] = s;
    while (q0 < q1) {
      const c = queue[q0++], x = c % n, z = (c / n) | 0;
      for (let k = 0; k < 4; k++) { const X = x + DX[k], Z = z + DZ[k]; if (X < 0 || Z < 0 || X >= n || Z >= n) continue; const e = Z * n + X; if (free[e] && !this.open[e]) { this.open[e] = 1; queue[q1++] = e; } }
    }
    q0 = q1 = 0;
    for (let c = 0; c < N; c++) if (this.open[c]) { this.nearest[c] = c; queue[q1++] = c; }
    while (q0 < q1) {
      const c = queue[q0++], x = c % n, z = (c / n) | 0;
      for (let k = 0; k < 8; k++) { const X = x + DX[k], Z = z + DZ[k]; if (X < 0 || Z < 0 || X >= n || Z >= n) continue; const e = Z * n + X; if (this.nearest[e] < 0) { this.nearest[e] = this.nearest[c]; queue[q1++] = e; } }
    }
  }
  at(i: number): number { return (i + 0.5) * STEP - this.half; }
  cell(x: number, z: number): number {
    const m = this.n - 1, i = Math.min(m, Math.max(0, Math.floor((x + this.half) / STEP))), j = Math.min(m, Math.max(0, Math.floor((z + this.half) / STEP)));
    return j * this.n + i;
  }
  /** À appeler une fois par image : rend le droit de calculer deux nouveaux champs. */
  tick(): void { this.budget = 2; }
  walkable(x0: number, z0: number, x1: number, z1: number): boolean {
    const d = Math.hypot(x1 - x0, z1 - z0), k = Math.ceil(d / 0.3);
    for (let i = 1; i <= k; i++) { const t = i / k; if (!this.open[this.cell(x0 + (x1 - x0) * t, z0 + (z1 - z0) * t)]) return false; }
    return true;
  }
  private field(target: number): Field {
    const n = this.n, tx = target % n, tz = (target / n) | 0; let near: Field | null = null, nd = 1e9, old: Field | null = null;
    for (let k = 0; k < this.fields.length; k++) {
      const f = this.fields[k]; if (f.target === target) { f.used = ++this.clock; return f; }
      const d = Math.abs((f.target % n) - tx) + Math.abs(((f.target / n) | 0) - tz);
      if (d < nd) { nd = d; near = f; }
      if (!old || f.used < old.used) old = f;
    }
    if (near && (nd <= 1 || (this.budget <= 0 && nd <= 12))) { near.used = ++this.clock; return near; }
    if (this.fields.length < SLOTS) { old = { target: -1, next: new Int32Array(n * n), used: 0 }; this.fields.push(old); }
    const f = old as Field; f.target = target; f.used = ++this.clock; this.budget--;
    this.flood(f); return f;
  }
  /** Dijkstra à seaux depuis l'arrivée ; longer un mur coûte plus cher. */
  private flood(f: Field): void {
    const { n, dist, head, pool, link, cost, open, extra } = this, next = f.next;
    dist.fill(1e9); next.fill(-1); head.fill(-1);
    let used = 0, live = 1, d = 0;
    dist[f.target] = 0; next[f.target] = f.target; pool[0] = f.target; cost[0] = 0; link[0] = -1; head[0] = 0; used = 1;
    while (live > 0) {
      const b = d % BUCKETS; let e = head[b];
      if (e < 0) { d++; continue; }
      head[b] = link[e]; live--;
      const c = pool[e]; if (cost[e] !== dist[c]) continue;
      const x = c % n, z = (c / n) | 0;
      for (let k = 0; k < 8; k++) {
        const X = x + DX[k], Z = z + DZ[k]; if (X < 0 || Z < 0 || X >= n || Z >= n) continue;
        const o = Z * n + X; if (!open[o]) continue;
        if (k > 3 && (!open[z * n + X] || !open[Z * n + x])) continue;
        const v = dist[c] + (k > 3 ? 14 : 10) + extra[o];
        if (v < dist[o]) { dist[o] = v; next[o] = c; e = used++; if (e >= pool.length) return; pool[e] = o; cost[e] = v; link[e] = head[v % BUCKETS]; head[v % BUCKETS] = e; live++; }
      }
    }
  }
  steer(from: THREE.Vector3, to: THREE.Vector3, out: THREE.Vector3): THREE.Vector3 {
    let gx = to.x, gz = to.z;
    if (!this.walkable(from.x, from.z, gx, gz)) {
      const n = this.n, a = this.nearest[this.cell(from.x, from.z)], b = this.nearest[this.cell(to.x, to.z)];
      if (a !== b) {
        const next = this.field(b).next; let c = a; gx = this.at(a % n); gz = this.at((a / n) | 0);
        // Viser la case la plus lointaine encore atteignable en ligne droite : trajectoires lisses.
        for (let k = 0; k < 14; k++) {
          const m = next[c]; if (m < 0 || m === c) break; c = m;
          const x = this.at(c % n), z = this.at((c / n) | 0);
          if (k > 1 && !this.walkable(from.x, from.z, x, z)) break;
          gx = x; gz = z;
        }
      }
    }
    const x = gx - from.x, z = gz - from.z, l = Math.hypot(x, z);
    return l < 1e-4 ? out.set(0, 0, 0) : out.set(x / l, 0, z / l);
  }
}
