/** Fonte au sol : jaillissement à la versée, puis braises et vapeur au ras de la flaque tant qu'elle brûle. */
import * as THREE from 'three';
import type { FxKit } from './kit';
import { M } from './recipes';

interface Melt { x: number; y: number; z: number; r: number; left: number; next: number }
const at = new THREE.Vector3();

export class Melts {
  private readonly all: Melt[] = Array.from({ length: 14 }, () => ({ x: 0, y: 0, z: 0, r: 1, left: 0, next: 0 }));
  private head = 0;
  constructor(private readonly kit: FxKit) {}

  open(p: THREE.Vector3, r: number, time: number, from: THREE.Vector3 | null): void {
    const k = this.kit, m = this.all[this.head]!; this.head = (this.head + 1) % this.all.length;
    m.x = p.x; m.y = p.y; m.z = p.z; m.r = r; m.left = time; m.next = 0;
    k.matter.emit(M.shockFire, p.x, p.y + 0.09, p.z, 0, 0, 0, r * 1.9);
    for (let i = k.n(34); i > 0; i--) { const a = k.r(0, 6.283), v = r * k.r(0.5, 1.9); k.matter.emit(M.ember, p.x, p.y + 0.15, p.z, Math.cos(a) * v, k.r(1, 4.2), Math.sin(a) * v, k.r(0.8, 1.7), k.r(0.5, 1.1)); }
    // Le jet : des gouttes semées le long de la courbe, de la poche à la flaque.
    if (from) {
      const dx = p.x - from.x, dy = p.y - from.y, dz = p.z - from.z, d = Math.hypot(dx, dz), rise = 0.5 + d * 0.12;
      for (let i = k.n(Math.min(70, 18 + d * 6)); i > 0; i--) {
        const s = k.r(), w = 0.12 + 0.2 * s;
        k.matter.emit(M.ember, from.x + dx * s + k.r(-w, w), from.y + dy * s + 4 * rise * s * (1 - s) + k.r(-w, w), from.z + dz * s + k.r(-w, w), dx * 0.7, dy + 4 * rise * (1 - 2 * s), dz * 0.7, k.r(1.4, 2.6), k.r(0.25, 0.55));
      }
    }
    // La neige part en vapeur, la terre fume à peine.
    const snow = k.surface(p.x, p.z) === 'snow';
    for (let i = k.n(snow ? 14 : 5); i > 0; i--) k.matter.emit(snow ? M.fog : M.smoke, p.x + k.r(-r, r) * 0.7, p.y + 0.15, p.z + k.r(-r, r) * 0.7, 0, k.r(0.4, 1.1), 0, k.r(0.7, 1.2), k.r(0.8, 1.2));
    at.set(p.x, p.y + 0.5, p.z); k.flash(at, 0xff7a2c, 16, 0.35);
  }
  clear(): void { for (const m of this.all) m.left = 0; }
  update(dt: number): void {
    const k = this.kit;
    for (const m of this.all) {
      if (m.left <= 0) continue;
      m.left -= dt; if ((m.next -= dt) > 0) continue;
      m.next = k.r(0.07, 0.16) / Math.max(0.3, k.budget.density);
      const a = k.r(0, 6.283), d = m.r * 0.8 * Math.sqrt(k.r()), x = m.x + Math.cos(a) * d, z = m.z + Math.sin(a) * d;
      k.matter.emit(M.ember, x, m.y + 0.08, z, k.r(-0.2, 0.2), k.r(0.5, 1.5), k.r(-0.2, 0.2), k.r(0.6, 1.2), k.r(0.6, 1.2));
      if (k.r() < 0.18) k.matter.emit(M.smoke, x, m.y + 0.12, z, 0, k.r(0.3, 0.7), 0, k.r(0.5, 0.9), k.r(0.7, 1.1));
    }
  }
}
