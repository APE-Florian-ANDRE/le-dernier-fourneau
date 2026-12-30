/** Feux qui durent : braseros, chaînes ardentes, corps en flammes, sillages de projectiles. */
import * as THREE from 'three';
import type { GameEvents } from '../core/events';
import type { Foe } from '../core/types';
import type { FxKit } from './kit';
import { M } from './recipes';

interface Zone { /** Flammes par surface : un petit foyer les serre. */ thick: number; /** Hauteur des langues : 1 au ras du sol, plus pour un feu du décor, qui fume noir. */ tall: number; left: number; span: number; x: number; y: number; z: number; r: number; flames: number; embers: number; smoke: number }
interface Shot { e: GameEvents['projectile'] | null; last: THREE.Vector3; seen: boolean }
interface Torch { foe: Foe | null; left: number; x: number; z: number; vx: number; vz: number; flames: number; embers: number; smoke: number }
interface Fuse { foe: Foe | null; left: number; span: number; acc: number }
/** Le feu mord toutes les demi-secondes : un peu plus, pour que les flammes ne s'éteignent pas entre deux morsures. */
const TORCH = 0.6;
const now = new THREE.Vector3();

export class Fires {
  private readonly zones: Zone[] = Array.from({ length: 14 }, () => ({ thick: 1, tall: 1, left: 0, span: 1, x: 0, y: 0, z: 0, r: 1, flames: 0, embers: 0, smoke: 0 }));
  private readonly shots: Shot[] = Array.from({ length: 56 }, () => ({ e: null, last: new THREE.Vector3(), seen: false }));
  private readonly torches: Torch[] = Array.from({ length: 28 }, () => ({ foe: null, left: 0, x: 0, z: 0, vx: 0, vz: 0, flames: 0, embers: 0, smoke: 0 }));
  private readonly fuses: Fuse[] = Array.from({ length: 6 }, () => ({ foe: null, left: 0, span: 1, acc: 0 }));
  private chain = 0; private chainR = 2.4; private chainAcc = 0;
  constructor(private readonly kit: FxKit) {}

  open(at: THREE.Vector3, r: number, duration: number): void {
    const k = this.kit;
    let z = this.zones[0];
    for (const c of this.zones) { if (c.left <= 0) { z = c; break; } if (c.left < z.left) z = c; }
    z.tall = z.thick = 1; z.left = z.span = duration; z.x = at.x; z.y = at.y; z.z = at.z; z.r = r; z.flames = z.embers = z.smoke = 0;
    k.matter.emit(M.fireBed, at.x, at.y + 0.05, at.z, 0, 0, 0, r * 2.15, duration);
    k.matter.emit(M.shockFire, at.x, at.y + 0.07, at.z, 0, 0, 0, r * 2.2);
    for (let i = k.n(26); i > 0; i--) k.matter.emit(M.ember, at.x, at.y + 0.3, at.z, k.r(-2.6, 2.6), k.r(1, 4), k.r(-2.6, 2.6), k.r(0.8, 1.6), k.r(0.5, 1.1));
  }
  /** Un feu du décor, redit tant qu'il brûle : il grossit sur place. À zéro, il meurt ; mouillé, il part en vapeur. */
  keep(at: THREE.Vector3, heat: number, wet: boolean, small = false): void {
    const k = this.kit; let z = this.zones.find((c) => c.left > 0 && c.x === at.x && c.z === at.z) ?? null;
    if (wet) for (let i = k.n(16); i > 0; i--) k.matter.emit(M.fog, at.x + k.r(-0.8, 0.8), at.y + k.r(-0.2, 0.5), at.z + k.r(-0.8, 0.8), k.r(-0.3, 0.3), k.r(0.8, 1.8), k.r(-0.3, 0.3), k.r(0.8, 1.4), k.r(0.7, 1.1));
    if (heat <= 0) { if (z) z.left = Math.min(z.left, wet ? 0.25 : 0.5); return; }
    if (!z) { z = this.zones.find((c) => c.left <= 0) ?? this.zones[0]!; z.flames = z.embers = z.smoke = 0; z.x = at.x; z.y = at.y; z.z = at.z; }
    z.left = z.span = 4; z.r = small ? 0.3 : 0.6 + heat * 0.6; z.thick = small ? 5 : 1; z.tall = 1.5 + heat * 1.3;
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
  /** Corps en flammes : à redire à chaque morsure du feu. Quelques langues au buste et aux épaules le suivent tant qu'il brûle. */
  torch(foe: Foe): void {
    let t: Torch | null = null;
    for (const c of this.torches) { if (c.foe === foe) { t = c; break; } if (!c.foe && !t) t = c; }
    if (!t) return;
    if (t.foe !== foe) { t.foe = foe; t.x = foe.position.x; t.z = foe.position.z; t.vx = t.vz = 0; t.flames = 0.9; t.embers = t.smoke = 0; }
    t.left = TORCH;
  }
  /** Ardent tombé : sa hotte s'emballe jusqu'à l'éclatement. */
  fuse(foe: Foe, time: number): void {
    for (const f of this.fuses) if (!f.foe) { f.foe = foe; f.left = f.span = time; f.acc = 0; return; }
  }
  douse(id: number): void { for (const f of this.fuses) if (f.foe?.id === id) f.foe = null; }

  /** Éclatement d'un élite ardent : couronne de flammes jusqu'au bord exact du rayon touché, tisons, fumée noire, et la suie qui reste. */
  burst(at: THREE.Vector3, r: number): void {
    const k = this.kit, y = k.ground(at.x, at.z);
    // L'onde n'est plus qu'un souffle au ras du sol : ce sont les flammes qui montrent la portée.
    k.matter.emit(M.shockFire, at.x, y + 0.08, at.z, 0, 0, 0, r * 2.1, 0.7, 0, 0.22);
    // Freinage de la recette : une langue lancée à la vitesse v s'arrête v × REACH plus loin.
    const drag = M.burstFlame.drag, REACH = (1 - Math.exp(-drag * M.burstFlame.life)) / drag;
    for (let ring = 0; ring < 3; ring++) {
      const far = ring === 0 ? r * 0.93 : ring === 1 ? r * 0.62 : r * 0.28, tall = ring === 0 ? 1 : ring === 1 ? 1.2 : 1.45;
      for (let i = k.n(ring === 0 ? 46 : ring === 1 ? 18 : 7), n = i; i > 0; i--) {
        const a = i / n * 6.283 + k.r(-0.13, 0.13) + ring, c = Math.cos(a), s = Math.sin(a), from = Math.min(0.5, far * 0.4), v = (far * k.r(0.88, 1) - from) / REACH;
        const fx = at.x + c * far, fz = at.z + s * far;
        k.matter.emit(M.burstFlame, at.x + c * from, y + 0.24 * tall, at.z + s * from, c * v, k.r(0.2, 0.9) * tall + (k.ground(fx, fz) - y) / REACH, s * v, tall * (0.55 + 0.65 * k.r()), k.r(0.72, 1.12), k.r(0, 0.07));
      }
    }
    // Le pied de la couronne prend feu à son tour : les grandes langues ne restent pas isolées en s'éteignant.
    for (let i = k.n(56), n = i; i > 0; i--) {
      const a = i / n * 6.283 + k.r(-0.1, 0.1), f = r * k.r(0.72, 0.95), x = at.x + Math.cos(a) * f, z = at.z + Math.sin(a) * f;
      k.matter.emit(M.flame, x, k.ground(x, z) + 0.08, z, k.r(-0.3, 0.3), k.r(0.1, 0.5), k.r(-0.3, 0.3), k.r(0.7, 1.5), k.r(0.55, 0.72), k.r(0.1, 0.17));
    }
    for (let i = k.n(38); i > 0; i--) k.matter.emit(M.ember, at.x, y + 0.6, at.z, k.r(-3.2, 3.2), k.r(1.2, 5.5), k.r(-3.2, 3.2), k.r(0.7, 1.4), k.r(0.6, 1.4));
    for (let i = k.n(22); i > 0; i--) { const a = k.r(0, 6.283), v = k.r(1.5, 5); k.matter.emit(M.brand, at.x, y + 0.5, at.z, Math.cos(a) * v, k.r(2, 6), Math.sin(a) * v, k.r(0.6, 1.3), k.r(0.6, 1.1)); }
    for (let i = k.n(14); i > 0; i--) k.matter.emit(M.chip, at.x, y + 0.5, at.z, k.r(-3.5, 3.5), k.r(1.5, 5), k.r(-3.5, 3.5), k.r(0.7, 1.7), k.r(0.8, 1.2), 0, 0.9);
    // La fumée suit les flammes : née trop tôt, elle les cacherait.
    for (let i = k.n(9); i > 0; i--) k.matter.emit(M.soot, at.x + k.r(-0.4, 0.4) * r, y + k.r(0.5, 1.2), at.z + k.r(-0.4, 0.4) * r, k.r(-0.5, 0.5), k.r(0.6, 1.3), k.r(-0.5, 0.5), k.r(0.8, 1.2), k.r(0.8, 1.1), k.r(0.14, 0.4));
    now.set(at.x, y + 1, at.z); k.flash(now, 0xff6a20, 9, 0.45);
    k.decals.soot(at.x, y, at.z, k.groundNormal(at.x, at.z), r * 1.9, k.r(0, 6.283));
  }
  /** Le sol a changé : ce qui brûlait dessus brûle au fond. */
  settle(): void { for (const z of this.zones) if (z.left > 0) z.y = this.kit.ground(z.x, z.z); }
  track(e: GameEvents['projectile']): void {
    for (const s of this.shots) if (!s.e) { s.e = e; s.seen = false; return; }
  }

  update(dt: number): void {
    if (dt <= 0) return;
    const k = this.kit, m = k.matter, hero = k.ctx.player().position, d = k.budget.density;
    for (const z of this.zones) {
      if (z.left <= 0) continue;
      z.left -= dt;
      const life = Math.min(1, z.left / 0.8), area = z.r * z.r * z.thick;
      z.flames += dt * (z.tall > 1 ? 26 : 9.5) * area * d * life; z.embers += dt * 3 * area * d * life; z.smoke += dt * (z.tall > 1 ? 6 * d * life : 0.8 * area * d * life);
      for (; z.flames >= 1; z.flames--) {
        const f = Math.sqrt(k.r()), a = k.r(0, 6.283), r = z.r * 0.92 * f;
        m.emit(M.flame, z.x + Math.cos(a) * r, z.y + 0.12, z.z + Math.sin(a) * r, k.r(-0.2, 0.2), k.r(0.3, 0.9) * z.tall, k.r(-0.2, 0.2), k.r(0.7, 1.25) * (1.25 - f * 0.6) * z.tall, k.r(0.7, 1.25));
      }
      for (; z.embers >= 1; z.embers--) {
        const a = k.r(0, 6.283), r = z.r * Math.sqrt(k.r());
        m.emit(M.ember, z.x + Math.cos(a) * r, z.y + 0.15, z.z + Math.sin(a) * r, k.r(-0.6, 0.6), k.r(0.6, 2.2), k.r(-0.6, 0.6), k.r(0.5, 1.1), k.r(0.6, 1.3));
      }
      if (z.tall > 1) for (; z.smoke >= 1; z.smoke--) m.emit(M.soot, z.x + k.r(-0.5, 0.5) * z.r, z.y + 0.6 * z.tall, z.z + k.r(-0.5, 0.5) * z.r, k.r(-0.2, 0.3), k.r(1.2, 2.2), k.r(-0.2, 0.2), k.r(1, 1.6), k.r(1.3, 2));
      for (; z.smoke >= 1; z.smoke--) m.emit(M.smoke, z.x + k.r(-0.5, 0.5) * z.r, z.y + 0.9, z.z + k.r(-0.5, 0.5) * z.r, k.r(-0.2, 0.2), 0.7, k.r(-0.2, 0.2), k.r(0.7, 1.2), k.r(0.7, 1.1));
      const dx = z.x - hero.x, dz = z.z - hero.z;
      k.fireGlow(z.x, z.y + 0.9, z.z, life * (6 + z.r * 5) / (1 + (dx * dx + dz * dz) / 220));
    }
    this.bodies(dt);
    if (this.chain > 0) {
      this.chain -= dt; this.chainAcc += dt * 46 * d;
      for (; this.chainAcc >= 1; this.chainAcc--) {
        const a = k.r(0, 6.283), r = this.chainR * k.r(0.45, 1), c = Math.cos(a), s = Math.sin(a), v = 3.5 * r * 0.6;
        m.emit(M.ember, hero.x + c * r, hero.y + 0.8 + k.r(-0.12, 0.12), hero.z + s * r, -s * v + c * 0.6, k.r(-0.3, 0.7), c * v + s * 0.6, k.r(0.5, 1.1), k.r(0.25, 0.55));
      }
    }
    this.trails(dt);
  }
  /** Flammes portées par les corps. */
  private bodies(dt: number): void {
    if (dt <= 0) return;
    const k = this.kit, m = k.matter, d = k.budget.density, eye = k.eye;
    for (const t of this.torches) {
      const f = t.foe;
      if (!f) continue;
      if ((t.left -= dt) <= 0) { t.foe = null; continue; }
      const p = f.position, blend = Math.min(1, dt * 12);
      // Les langues partent avec le corps, sinon elles restent en l'air derrière lui.
      t.vx += (Math.max(-6, Math.min(6, (p.x - t.x) / dt)) - t.vx) * blend; t.vz += (Math.max(-6, Math.min(6, (p.z - t.z) / dt)) - t.vz) * blend; t.x = p.x; t.z = p.z;
      const far = Math.hypot(p.x - eye.x, p.z - eye.z), thin = d * (far > 20 ? 0.5 : 1), beast = f.kind === 'fouisseur', bulk = Math.min(1.5, f.radius / 0.42);
      t.flames += dt * 15 * thin; t.embers += dt * 5 * thin; t.smoke += dt * 1.6 * thin;
      for (; t.flames >= 1; t.flames--) {
        // Deux sur trois prennent aux épaules, les autres au buste ; à terre, tout le corps brûle bas.
        const a = k.r(0, 6.283), up = f.alive ? (beast ? k.r(0.5, 0.85) : k.r() < 0.66 ? k.r(0.7, 0.8) : k.r(0.42, 0.65)) * f.height : k.r(0.1, 0.35), r = f.radius * (f.alive ? k.r(0.35, 0.6) : k.r(0, 1.5));
        m.emit(M.flame, p.x + Math.cos(a) * r, p.y + up, p.z + Math.sin(a) * r, t.vx * 0.9, k.r(0.2, 0.7), t.vz * 0.9, k.r(0.45, 0.85) * bulk, k.r(0.6, 1.05));
      }
      for (; t.embers >= 1; t.embers--) m.emit(M.ember, p.x + k.r(-0.3, 0.3), p.y + f.height * (f.alive ? 0.7 : 0.15), p.z + k.r(-0.3, 0.3), t.vx * 0.5 + k.r(-0.5, 0.5), k.r(0.5, 1.8), t.vz * 0.5 + k.r(-0.5, 0.5), k.r(0.4, 0.8), k.r(0.4, 0.9));
      for (; t.smoke >= 1; t.smoke--) m.emit(M.smoke, p.x, p.y + f.height * (f.alive ? 0.95 : 0.4), p.z, t.vx * 0.5, 0.6, t.vz * 0.5, 0.55, 0.7);
    }
    for (const f of this.fuses) {
      if (!f.foe) continue;
      if ((f.left -= dt) <= -0.3) { f.foe = null; continue; }
      const u = 1 - Math.max(0, f.left) / f.span, p = f.foe.position;
      // Le jet de braises s'accélère : l'éclatement s'entend venir à l'œil, en plus du cercle.
      f.acc += dt * (14 + 70 * u * u) * d;
      for (; f.acc >= 1; f.acc--) {
        if (k.r() < 0.28) m.emit(M.flame, p.x + k.r(-0.35, 0.35), p.y + 0.2, p.z + k.r(-0.35, 0.35), 0, k.r(0.4, 1.2), 0, k.r(0.5, 0.8) * (0.7 + 0.6 * u), k.r(0.6, 1));
        else m.emit(M.ember, p.x + k.r(-0.3, 0.3), p.y + 0.25, p.z + k.r(-0.3, 0.3), k.r(-0.8, 0.8), k.r(1, 3) * (0.7 + u), k.r(-0.8, 0.8), k.r(0.5, 1.1), k.r(0.3, 0.7));
      }
      k.fireGlow(p.x, p.y + 0.6, p.z, 3 + 9 * u);
    }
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
  clear(): void { for (const z of this.zones) z.left = 0; for (const s of this.shots) s.e = null; this.chain = 0; for (const t of this.torches) t.foe = null; for (const f of this.fuses) f.foe = null; }
}
