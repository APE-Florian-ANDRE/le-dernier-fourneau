/** Feux qui durent : braseros, chaînes ardentes, corps en flammes, sillages de projectiles. */
import * as THREE from 'three';
import type { GameEvents } from '../core/events';
import type { FxKit } from './kit';
import { M } from './recipes';

interface Zone { left: number; span: number; x: number; y: number; z: number; r: number; flames: number; embers: number; smoke: number }
interface Shot { e: GameEvents['projectile'] | null; last: THREE.Vector3; seen: boolean }
const now = new THREE.Vector3();

export class Fires {
  private readonly zones: Zone[] = Array.from({ length: 14 }, () => ({ left: 0, span: 1, x: 0, y: 0, z: 0, r: 1, flames: 0, embers: 0, smoke: 0 }));
  private readonly shots: Shot[] = Array.from({ length: 56 }, () => ({ e: null, last: new THREE.Vector3(), seen: false }));
  private chain = 0; private chainR = 2.4; private chainAcc = 0;
  constructor(private readonly kit: FxKit) {}

  open(at: THREE.Vector3, r: number, duration: number): void {
    const k = this.kit;
    let z = this.zones[0];
    for (const c of this.zones) { if (c.left <= 0) { z = c; break; } if (c.left < z.left) z = c; }
    z.left = z.span = duration; z.x = at.x; z.y = at.y; z.z = at.z; z.r = r; z.flames = z.embers = z.smoke = 0;
    k.matter.emit(M.fireBed, at.x, at.y + 0.05, at.z, 0, 0, 0, r * 2.15, duration);
    k.matter.emit(M.shockFire, at.x, at.y + 0.07, at.z, 0, 0, 0, r * 2.2);
    for (let i = k.n(26); i > 0; i--) k.matter.emit(M.ember, at.x, at.y + 0.3, at.z, k.r(-2.6, 2.6), k.r(1, 4), k.r(-2.6, 2.6), k.r(0.8, 1.6), k.r(0.5, 1.1));
  }
  chains(r: number, duration: number): void {
    const k = this.kit, q = k.ctx.player().position;
    this.chain = duration; this.chainR = r;
    k.matter.emit(M.shockFire, q.x, q.y + 0.08, q.z, 0, 0, 0, r * 2.1);
  }
  /** Morsure du feu sur un corps. */
  burn(at: THREE.Vector3, radius: number, height: number): void {
    const k = this.kit;
    for (let i = k.n(5); i > 0; i--) k.matter.emit(M.flame, at.x + k.r(-radius, radius) * 0.7, at.y + k.r(-0.4, 0.15) * height, at.z + k.r(-radius, radius) * 0.7, 0, k.r(0.4, 1), 0, k.r(0.35, 0.65), k.r(0.7, 1.2), k.r(0, 0.3));
    for (let i = k.n(4); i > 0; i--) k.matter.emit(M.ember, at.x, at.y, at.z, k.r(-0.8, 0.8), k.r(0.5, 2), k.r(-0.8, 0.8), k.r(0.5, 1), k.r(0.4, 0.9));
    k.matter.emit(M.smoke, at.x, at.y + 0.2, at.z, 0, 0.5, 0, 0.6, 0.7);
  }
  /** Éclatement d'un élite ardent : souffle au ras du sol sur tout le rayon touché, puis braises et fumée. */
  burst(at: THREE.Vector3, r: number): void {
    const k = this.kit, y = k.ground(at.x, at.z);
    k.matter.emit(M.shockFire, at.x, y + 0.08, at.z, 0, 0, 0, r * 2.1);
    k.matter.emit(M.scorch, at.x, y + 0.06, at.z, 0, 0, 0, r * 1.8, 1.4);
    for (let i = k.n(22), t = i; i > 0; i--) {
      const a = i / t * 6.283 + k.r(-0.1, 0.1), c = Math.cos(a), s = Math.sin(a), v = r * k.r(0.6, 1.5);
      k.matter.emit(M.flame, at.x + c * 0.3, y + 0.25, at.z + s * 0.3, c * v, k.r(0.5, 1.6), s * v, k.r(0.8, 1.4), k.r(0.7, 1.1));
    }
    for (let i = k.n(34); i > 0; i--) k.matter.emit(M.ember, at.x, y + 0.6, at.z, k.r(-3.2, 3.2), k.r(1.2, 4.5), k.r(-3.2, 3.2), k.r(0.7, 1.5), k.r(0.5, 1.1));
    for (let i = k.n(5); i > 0; i--) k.matter.emit(M.smoke, at.x + k.r(-0.6, 0.6), y + 0.7, at.z + k.r(-0.6, 0.6), k.r(-0.4, 0.4), 0.8, k.r(-0.4, 0.4), k.r(0.8, 1.2), 0.9);
    now.set(at.x, y + 0.8, at.z); k.flash(now, 0xff8a3c, 14, 0.35);
  }
  track(e: GameEvents['projectile']): void {
    for (const s of this.shots) if (!s.e) { s.e = e; s.seen = false; return; }
  }

  update(dt: number): void {
    if (dt <= 0) return;
    const k = this.kit, m = k.matter, hero = k.ctx.player().position, d = k.budget.density;
    for (const z of this.zones) {
      if (z.left <= 0) continue;
      z.left -= dt;
      const life = Math.min(1, z.left / 0.8), area = z.r * z.r;
      z.flames += dt * 9.5 * area * d * life; z.embers += dt * 3 * area * d * life; z.smoke += dt * 0.8 * area * d * life;
      for (; z.flames >= 1; z.flames--) {
        const f = Math.sqrt(k.r()), a = k.r(0, 6.283), r = z.r * 0.92 * f;
        m.emit(M.flame, z.x + Math.cos(a) * r, z.y + 0.12, z.z + Math.sin(a) * r, k.r(-0.2, 0.2), k.r(0.3, 0.9), k.r(-0.2, 0.2), k.r(0.7, 1.25) * (1.25 - f * 0.6), k.r(0.7, 1.25));
      }
      for (; z.embers >= 1; z.embers--) {
        const a = k.r(0, 6.283), r = z.r * Math.sqrt(k.r());
        m.emit(M.ember, z.x + Math.cos(a) * r, z.y + 0.15, z.z + Math.sin(a) * r, k.r(-0.6, 0.6), k.r(0.6, 2.2), k.r(-0.6, 0.6), k.r(0.5, 1.1), k.r(0.6, 1.3));
      }
      for (; z.smoke >= 1; z.smoke--) m.emit(M.smoke, z.x + k.r(-0.5, 0.5) * z.r, z.y + 0.9, z.z + k.r(-0.5, 0.5) * z.r, k.r(-0.2, 0.2), 0.7, k.r(-0.2, 0.2), k.r(0.7, 1.2), k.r(0.7, 1.1));
      const dx = z.x - hero.x, dz = z.z - hero.z;
      k.fireGlow(z.x, z.y + 0.9, z.z, life * (6 + z.r * 5) / (1 + (dx * dx + dz * dz) / 220));
    }
    if (this.chain > 0) {
      this.chain -= dt; this.chainAcc += dt * 46 * d;
      for (; this.chainAcc >= 1; this.chainAcc--) {
        const a = k.r(0, 6.283), r = this.chainR * k.r(0.45, 1), c = Math.cos(a), s = Math.sin(a), v = 3.5 * r * 0.6;
        m.emit(M.ember, hero.x + c * r, hero.y + 0.8 + k.r(-0.12, 0.12), hero.z + s * r, -s * v + c * 0.6, k.r(-0.3, 0.7), c * v + s * 0.6, k.r(0.5, 1.1), k.r(0.25, 0.55));
      }
    }
    this.trails(dt);
  }
  private trails(dt: number): void {
    const k = this.kit, flaming = k.ctx.stats().flaming;
    for (const s of this.shots) {
      if (!s.e) continue;
      if (!s.e.alive()) { s.e = null; continue; }
      const o = s.e.object; o.updateWorldMatrix(true, false); now.setFromMatrixPosition(o.matrixWorld);
      if (s.seen) {
        const x = now.x - s.last.x, y = now.y - s.last.y, z = now.z - s.last.z, l2 = x * x + y * y + z * z;
        if (l2 < 1e-5) continue;
        // Bond irréaliste : l'objet a été recyclé, on ne tire pas de trait à travers la carte.
        if (l2 < Math.max(9, 14400 * dt * dt)) {
          const fire = flaming && s.e.kind === 'arrow';
          k.matter.emit(fire ? M.trailFire : s.e.kind === 'bolt' ? M.trailBolt : M.trailAlly, s.last.x, s.last.y, s.last.z, x, y, z);
          if (fire && k.r() < 0.6) k.matter.emit(M.ember, now.x, now.y, now.z, k.r(-0.4, 0.4), k.r(-0.2, 0.5), k.r(-0.4, 0.4), 0.7, 0.4);
        }
      }
      s.last.copy(now); s.seen = true;
    }
  }
  clear(): void { for (const z of this.zones) z.left = 0; for (const s of this.shots) s.e = null; this.chain = 0; }
}
