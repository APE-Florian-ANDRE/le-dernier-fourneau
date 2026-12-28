/** Obstacles : cercles et boîtes orientées, rangés dans une grille. Aucune allocation après `seal`. */
import type * as THREE from 'three';

/** `ghost` : ignoré par la navigation, qui passe comme s'il était ouvert. */
export interface SolidTag { name?: string; ghost?: boolean }
interface Solid { box: boolean; x: number; z: number; r: number; hx: number; hz: number; c: number; s: number; bottom: number; top: number; name: string; ghost: boolean; on: boolean }
const CELL = 4, REACH = 1.6;
export class Solids {
  readonly list: Solid[] = [];
  private cells: Solid[][] = []; private n = 0;
  constructor(readonly half: number) {}
  circle(x: number, z: number, r: number, top: number, bottom = -5, tag: SolidTag = {}): void { this.list.push({ box: false, x, z, r, hx: r, hz: r, c: 1, s: 0, bottom, top, name: tag.name ?? '', ghost: tag.ghost ?? false, on: true }); }
  /** w selon x local, d selon z local ; ry = rotation.y de three. */
  box(x: number, z: number, w: number, d: number, ry: number, top: number, bottom = -5, tag: SolidTag = {}): void {
    this.list.push({ box: true, x, z, r: 0, hx: w / 2, hz: d / 2, c: Math.cos(ry), s: Math.sin(ry), bottom, top, name: tag.name ?? '', ghost: tag.ghost ?? false, on: true });
  }
  /** Boîte alignée donnée par ses bords. */
  rect(x0: number, x1: number, z0: number, z1: number, top: number, tag?: SolidTag): void { this.box((x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0, 0, top, -5, tag); }
  /** Met ou retire les obstacles de ce nom : une herse qui tombe, un plancher qui cède. */
  toggle(name: string, on: boolean): void { for (const o of this.list) if (o.name === name) o.on = on; }
  /** Change leur hauteur : un mur de neige qui se tasse. */
  lift(name: string, top: number): void { for (const o of this.list) if (o.name === name) o.top = top; }
  seal(): void {
    this.n = Math.ceil((this.half * 2) / CELL);
    this.cells = Array.from({ length: this.n * this.n }, () => []);
    for (const o of this.list) {
      const ex = (o.box ? Math.abs(o.c) * o.hx + Math.abs(o.s) * o.hz : o.r) + REACH, ez = (o.box ? Math.abs(o.s) * o.hx + Math.abs(o.c) * o.hz : o.r) + REACH;
      const x0 = this.ix(o.x - ex), x1 = this.ix(o.x + ex), z0 = this.ix(o.z - ez), z1 = this.ix(o.z + ez);
      for (let j = z0; j <= z1; j++) for (let i = x0; i <= x1; i++) this.cells[j * this.n + i].push(o);
    }
  }
  private ix(v: number): number { return Math.min(this.n - 1, Math.max(0, Math.floor((v + this.half) / CELL))); }
  /** Distance signée au plus proche obstacle (négative à l'intérieur), bornée à REACH ; pour la navigation. */
  distance(x: number, z: number): number {
    const cell = this.cells[this.ix(z) * this.n + this.ix(x)]; let best = REACH;
    for (let k = 0; k < cell.length; k++) {
      const o = cell[k], dx = x - o.x, dz = z - o.z; let d: number; if (o.ghost || !o.on) continue;
      if (!o.box) d = Math.sqrt(dx * dx + dz * dz) - o.r;
      else {
        const ax = Math.abs(dx * o.c - dz * o.s) - o.hx, az = Math.abs(dx * o.s + dz * o.c) - o.hz;
        const ox = Math.max(ax, 0), oz = Math.max(az, 0); d = Math.sqrt(ox * ox + oz * oz) + Math.min(Math.max(ax, az), 0);
      }
      if (d < best) best = d;
    }
    return best;
  }
  /** Pousse hors des obstacles ; rend la pénétration restante. */
  push(p: THREE.Vector3, radius: number): number {
    const r = Math.min(radius, REACH - 0.1); let left = 0;
    for (let pass = 0; pass < 6; pass++) {
      left = 0;
      const cell = this.cells[this.ix(p.z) * this.n + this.ix(p.x)];
      for (let k = 0; k < cell.length; k++) {
        const o = cell[k], dx = p.x - o.x, dz = p.z - o.z; if (!o.on) continue;
        if (!o.box) {
          const m = o.r + r, q = dx * dx + dz * dz;
          if (q >= m * m) continue;
          const d = Math.sqrt(q), g = m - d; left = Math.max(left, g);
          if (d > 1e-5) { p.x += (dx / d) * g; p.z += (dz / d) * g; } else p.x += g;
          continue;
        }
        const lx = dx * o.c - dz * o.s, lz = dx * o.s + dz * o.c;
        if (Math.abs(lx) >= o.hx + r || Math.abs(lz) >= o.hz + r) continue;
        const qx = Math.min(o.hx, Math.max(-o.hx, lx)), qz = Math.min(o.hz, Math.max(-o.hz, lz));
        let ux = lx - qx, uz = lz - qz, g: number;
        const q = ux * ux + uz * uz;
        if (q > 1e-9) {
          if (q >= r * r) continue;
          const d = Math.sqrt(q); g = r - d; ux /= d; uz /= d;
        } else {
          const gx = o.hx - Math.abs(lx), gz = o.hz - Math.abs(lz);
          if (gx < gz) { ux = lx < 0 ? -1 : 1; uz = 0; g = gx + r; } else { ux = 0; uz = lz < 0 ? -1 : 1; g = gz + r; }
        }
        left = Math.max(left, g);
        p.x += (ux * o.c + uz * o.s) * g; p.z += (-ux * o.s + uz * o.c) * g;
      }
      if (left < 1e-4) return 0;
    }
    return left;
  }
  /** Vrai si aucun obstacle ne coupe le segment, hauteur comprise. */
  clear(a: THREE.Vector3, b: THREE.Vector3): boolean {
    const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z;
    for (let k = 0; k < this.list.length; k++) {
      const o = this.list[k], ex = a.x - o.x, ez = a.z - o.z; let t0 = 0, t1 = 1; if (!o.on) continue;
      if (!o.box) {
        const A = dx * dx + dz * dz, B = ex * dx + ez * dz, C = ex * ex + ez * ez - o.r * o.r;
        if (A < 1e-9) { if (C > 0) continue; } else {
          const D = B * B - A * C; if (D <= 0) continue;
          const q = Math.sqrt(D); t0 = Math.max(0, (-B - q) / A); t1 = Math.min(1, (-B + q) / A);
        }
      } else {
        const lx = ex * o.c - ez * o.s, lz = ex * o.s + ez * o.c, vx = dx * o.c - dz * o.s, vz = dx * o.s + dz * o.c;
        if (Math.abs(vx) < 1e-9) { if (Math.abs(lx) > o.hx) continue; } else {
          const u = (-o.hx - lx) / vx, v = (o.hx - lx) / vx; t0 = Math.max(t0, Math.min(u, v)); t1 = Math.min(t1, Math.max(u, v));
        }
        if (Math.abs(vz) < 1e-9) { if (Math.abs(lz) > o.hz) continue; } else {
          const u = (-o.hz - lz) / vz, v = (o.hz - lz) / vz; t0 = Math.max(t0, Math.min(u, v)); t1 = Math.min(t1, Math.max(u, v));
        }
      }
      if (t0 >= t1) continue;
      const y0 = a.y + dy * t0, y1 = a.y + dy * t1;
      if (Math.min(y0, y1) < o.top && Math.max(y0, y1) > o.bottom) return false;
    }
    return true;
  }
}
