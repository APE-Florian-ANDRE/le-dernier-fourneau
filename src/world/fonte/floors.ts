/** Les deux planchers, tels qu'on les voit : entiers, fendus là où le bloc est tombé, tremblants, puis au fond de la fosse. */
import * as THREE from 'three';
import { boxGeo } from '../build/kit';
import type { Stage } from '../stage';
import { mulberry32 } from '../../core/math';
import { PIT, PITS, SIZE } from './plan';
import { BROKEN, GIVING, SPLIT, WHOLE } from './rule';

const ROWS = 20, SEGS = 3, W = (SIZE.x * 2) / ROWS, L = (SIZE.z * 2) / SEGS, T = 0.09;
const LIDS = 6, STRAPS = 8, SHARDS = 28, STUBS = 26;
/** Un madrier au repos : posé juste sous le sol, un peu de jeu. Puis sa chute : `lie`, sa place au fond ; `gone`, passé sous le sable. */
interface Piece { x: number; y: number; z: number; ry: number; flip: number; /** Sens de la pente vers la fente. */ row: number; seg: number; tx: number; ty: number; tz: number; tr: number; tl: number; wait: number }
interface Floor { state: number; age: number; fx: number; fz: number; boards: Piece[]; lids: Piece[]; straps: Piece[] }
const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3();
const FALL = 0.36;

export class Floors {
  private readonly boards: THREE.InstancedMesh; private readonly lids: THREE.InstancedMesh; private readonly straps: THREE.InstancedMesh; private readonly shards: THREE.InstancedMesh; private readonly stubs: THREE.InstancedMesh;
  private readonly floors: Floor[]; private readonly rnd = mulberry32(404);
  constructor(st: Stage) {
    const n = PITS.length, wood = st.mats.get('ais'), make = (name: string, g: THREE.BufferGeometry, mat: THREE.Material, count: number, cast: boolean): THREE.InstancedMesh => {
      const o = new THREE.InstancedMesh(g, mat, count * n); o.name = name; o.castShadow = cast; o.receiveShadow = true; o.matrixAutoUpdate = false; st.ground.add(o); return o;
    };
    this.boards = make('madriers', boxGeo(W - 0.018, T, L - 0.02), wood, ROWS * SEGS, true); this.lids = make('trappe_pente', boxGeo(SIZE.slope / LIDS - 0.018, T, SIZE.mouth * 2 - 0.02), wood, LIDS, true);
    this.straps = make('ferrures', boxGeo(SIZE.x / 2 - 0.03, 0.022, 0.15), st.mats.get('fer'), STRAPS, false);
    // Échardes : du bois frais, clair, que l'on repère de loin.
    this.shards = make('echardes', new THREE.ConeGeometry(0.065, 0.5, 4).translate(0, 0.12, 0), st.mats.get('echarde'), SHARDS, false); this.stubs = make('chicots', boxGeo(W * 0.8, T, 0.5), wood, STUBS, false);
    const r = this.rnd, rest = (x: number, y: number, z: number, row: number, seg: number, out: boolean): Piece => ({
      x, y: y + (r() - 0.5) * 0.01, z, ry: (r() - 0.5) * 0.008, flip: r() < 0.5 ? 0 : Math.PI, row, seg, tx: out ? 0 : (r() - 0.5) * 6.6, ty: out || r() < 0.55 ? PIT - 0.3 : PIT + 0.05 + r() * 0.05, tz: (r() - 0.5) * 4.4, tr: (r() - 0.5) * 2.6, tl: (r() - 0.5) * 0.07, wait: r() * 0.12,
    });
    this.floors = PITS.map(([cx]) => ({
      state: WHOLE, age: 0, fx: 0, fz: 0,
      boards: Array.from({ length: ROWS * SEGS }, (_, i) => { const row = Math.floor(i / SEGS), seg = i % SEGS; return rest((row + 0.5) * W - SIZE.x, 0.004 - T / 2, (seg + 0.5) * L - SIZE.z, row, seg, false); }),
      lids: Array.from({ length: LIDS }, (_, i) => rest(Math.sign(cx) * (SIZE.x + (i + 0.5) * SIZE.slope / LIDS), 0.004 - T / 2, 0, i, 0, true)),
      straps: Array.from({ length: STRAPS }, (_, i) => rest(((i % 4) + 0.5) * SIZE.x / 2 - SIZE.x, 0.012, i < 4 ? -L / 2 : L / 2, i % 4, i < 4 ? 0 : 1, false)),
    }));
    for (let i = 0; i < n; i++) { this.bristle(i, false); this.pose(i); }
    for (const o of this.all) { o.computeBoundingSphere(); o.boundingSphere!.radius += 1.5; }
  }
  private get all(): THREE.InstancedMesh[] { return [this.boards, this.lids, this.straps, this.shards, this.stubs]; }
  /** `plancher0` : état ; `fente0x`, `fente0z` : où le premier bloc est tombé, depuis le milieu. */
  show(piece: string, state: number): void {
    const i = Number(/\d/.exec(piece)?.[0] ?? -1), f = this.floors[i]; if (!f) return;
    if (piece.endsWith('x')) { f.fx = Math.max(1 - SIZE.x, Math.min(SIZE.x - 1, state)); return; }
    // Un madrier casse à son joint : la fente court le long du plus proche.
    if (piece.endsWith('z')) { f.fz = state < 0 ? -L / 2 : L / 2; return; }
    if (f.state === state) return; f.state = state; f.age = 0; this.bristle(i, state === SPLIT || state === GIVING); this.pose(i);
  }
  update(dt: number): void {
    for (let i = 0; i < this.floors.length; i++) {
      const f = this.floors[i]!; if (f.state < GIVING || (f.state === BROKEN && f.age > FALL + 0.2)) continue;
      f.age += dt; this.pose(i);
    }
  }
  /** Enfoncement de ce qui est à `dx` de la fente ; il grandit quand le bois cède. */
  private sag(f: Floor, x: number): number {
    if (f.state === WHOLE || f.state === BROKEN) return 0;
    const near = Math.max(0, 1 - Math.abs(x - f.fx) / 2.1), all = Math.max(0, 1 - Math.abs(x - f.fx) / 5), more = f.state === GIVING ? Math.min(1, f.age / 1.1) : 0;
    return near * 0.24 + more * (near * 0.12 + all * 0.09);
  }
  private pose(i: number): void {
    const f = this.floors[i]!, [cx, cz] = PITS[i]!, down = f.state === BROKEN, shake = f.state === GIVING ? 0.006 + f.age * 0.013 : 0;
    const set = (o: THREE.InstancedMesh, at: number, d: Piece, kind: 0 | 1 | 2): void => {
      let { x, y, z } = d, rx = 0, ry = d.ry, rz = 0, k = 1;
      if (down) {
        const t = Math.min(1, Math.max(0, (f.age - d.wait) / FALL)), u = t * t; x += ((kind === 1 ? d.x : d.tx) - x) * t; z += (d.tz - z) * t * (kind === 1 ? 0.2 : 1); y += (d.ty - y) * u; ry += d.tr * t * (kind === 1 ? 0.1 : 1); rx = d.tl * 6 * Math.sin(t * Math.PI) + d.tl * t; k = t >= 1 && d.ty < PIT ? 0 : 1;
      } else if (kind === 0) {
        // Les deux madriers d'un même joint basculent l'un vers l'autre.
        const dip = this.sag(f, d.x) * (0.75 + 0.5 * Math.abs(Math.sin(d.row * 2.3))), end = f.fz - d.z;
        if (Math.abs(end) < L * 0.6) { rx = Math.sign(end) * Math.asin(Math.min(0.5, dip / L)); y -= dip / 2; } else y -= dip * 0.1;
        // Celui qui a pris le bloc est tombé : on voit le noir de la fosse.
        if (f.state !== WHOLE && Math.abs(d.x - f.fx) < W * 0.95 && Math.abs(end) < L * 0.6 && end * (f.fz || 1) > 0) k = 0;
      } else if (kind === 2 && Math.abs(d.z - f.fz) < 0.1) { y -= this.sag(f, d.x) * 0.8; rz = (this.sag(f, d.x + 0.5) - this.sag(f, d.x - 0.5)) * -0.5; }
      if (shake) { y += Math.sin(f.age * 61 + d.row * 1.9 + d.seg * 2.7) * shake; rx += Math.sin(f.age * 47 + d.row * 3.1) * shake * 0.5; }
      m4.compose(p.set(cx + x, y, cz + z), q.setFromEuler(e.set(rx, ry + (k ? d.flip : 0), rz, 'YXZ')), s.setScalar(k)); o.setMatrixAt(at, m4);
    };
    for (let n = 0; n < f.boards.length; n++) set(this.boards, i * ROWS * SEGS + n, f.boards[n]!, 0);
    for (let n = 0; n < LIDS; n++) set(this.lids, i * LIDS + n, f.lids[n]!, 1);
    for (let n = 0; n < STRAPS; n++) set(this.straps, i * STRAPS + n, f.straps[n]!, 2);
    this.boards.instanceMatrix.needsUpdate = this.lids.instanceMatrix.needsUpdate = this.straps.instanceMatrix.needsUpdate = true;
  }
  /** Échardes dressées autour de la fente ; bouts de madriers restés pris dans le cadre, une fois le reste tombé. */
  private bristle(i: number, up: boolean): void {
    const f = this.floors[i]!, [cx, cz] = PITS[i]!, r = mulberry32(31 + i), open = f.state === BROKEN;
    for (let n = 0; n < SHARDS; n++) {
      const x = f.fx + (r() - 0.5) * 3.2, z = f.fz + (r() - 0.5) * 0.5, dip = this.sag(f, x) * 0.7;
      m4.compose(p.set(cx + x, -dip, cz + z), q.setFromEuler(e.set((r() - 0.5) * 1.9, r() * 6, (r() - 0.5) * 1.3, 'YXZ')), s.set(up ? 0.7 + r() : 0, up ? 0.5 + r() * 0.7 : 0, up ? 0.5 + r() : 0)); this.shards.setMatrixAt(i * SHARDS + n, m4);
    }
    for (let n = 0; n < STUBS; n++) {
      const side = n & 1 ? 1 : -1, l = 0.12 + r() * 0.42, x = (Math.floor(n / 2) + 0.5) * (SIZE.x * 2 / (STUBS / 2)) - SIZE.x, tilt = r() * 0.25;
      m4.compose(p.set(cx + x, -0.05 - l * tilt * 0.5, cz + side * (SIZE.z - l / 2)), q.setFromEuler(e.set(-side * -tilt, (r() - 0.5) * 0.12, 0, 'YXZ')), s.set(open ? 0.7 + r() * 0.4 : 0, open ? 1 : 0, open ? l / 0.5 : 0)); this.stubs.setMatrixAt(i * STUBS + n, m4);
    }
    this.shards.instanceMatrix.needsUpdate = this.stubs.instanceMatrix.needsUpdate = true;
  }
}
