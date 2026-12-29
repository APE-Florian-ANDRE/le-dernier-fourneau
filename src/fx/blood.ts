/** Sang : gerbe orientée, gouttes qui retombent en taches, brume, filets, projections murales, flaques. */
import * as THREE from 'three';
import type { GameEvents } from '../core/events';
import type { Dir, FoeKind } from '../core/types';
import { clamp } from '../core/math';
import type { FxKit } from './kit';
import type { Spec } from './particles';
import { B } from './recipes';
import { STAIN } from './textures';

/** Sens du tranchant à l'écran : (droite, haut). */
export const SWEEP: Record<Dir, readonly [number, number]> = { left: [-1, 0.12], right: [1, 0.12], up: [0, 1], down: [0, -0.7] };
/** Largeur de la flaque sous un mort, en mètres. */
const POOL: Record<FoeKind, number> = { rodeur: 1.25, piocheur: 1.4, arbaletrier: 1.25, fouisseur: 1.35, enclume: 2.1, sonneur: 2.9, bouclier: 1.5, lanterne: 1.25, fondeuse: 2.5 };
const G = 9.8;

interface Wound { left: number; next: number; foe: GameEvents['foe:hit']['foe'] | null; height: number; rate: number; dx: number; dz: number }
const spray = new THREE.Vector3(), side = new THREE.Vector3(), lift = new THREE.Vector3(), v = new THREE.Vector3(), at = new THREE.Vector3();

export class Blood {
  private readonly wounds: Wound[] = Array.from({ length: 14 }, () => ({ left: 0, next: 0, foe: null, height: 1, rate: 0.1, dx: 0, dz: 0 }));
  private woundHead = 0;
  constructor(private readonly kit: FxKit) {}

  /** Lance une goutte et, si `stain` > 0, réserve sa tache au point et à l'instant exacts de la chute. */
  private throwDrop(s: Spec, p: THREE.Vector3, vx: number, vy: number, vz: number, size: number, stain: number, delay = 0): void {
    const k = this.kit, d = s.drag;
    let floor = k.ground(p.x, p.z), t = 0, x = p.x, z = p.z;
    for (let pass = 0; pass < (stain > 0 ? 2 : 1); pass++) {
      t = this.fall(p.y - floor, vy, d);
      const e = (1 - Math.exp(-d * t)) / d;
      x = p.x + vx * e; z = p.z + vz * e;
      if (stain > 0) floor = k.ground(x, z);
    }
    // Une chute très longue sort de la vue : la goutte s'éteint, sans tache.
    const life = Math.min(t, 2.2);
    k.blood.emit(s, p.x, p.y, p.z, vx, vy, vz, size, life / s.life, delay);
    if (stain <= 0 || t > 2.2) return;
    const n = k.groundNormal(x, z), surf = k.surface(x, z), out = Math.exp(-d * t);
    const hx = vx * out, hz = vz * out, run = Math.hypot(hx, hz), fast = run > 2.2;
    const tile = fast ? STAIN.cast : k.r() < 0.35 ? STAIN.fine : Math.floor(k.r(0, STAIN.splats));
    const long = fast ? 1 + Math.min(1, run * 0.16) : 1, a = k.r(0, 6.283);
    k.decals.add(tile, x, floor, z, n.x, n.y, n.z, fast ? hx : Math.cos(a), 0, fast ? hz : Math.sin(a), stain * long, stain, surf === 'snow' ? 0.35 : surf === 'dirt' ? 0.6 : 1, 0.1, delay + t, k.r(38, 60));
  }
  /** Durée de chute depuis la hauteur h, traînée comprise (Newton, quatre pas). */
  private fall(h: number, vy: number, d: number): number {
    if (h <= 0.01) return 0.03;
    let t = (vy + Math.sqrt(vy * vy + 2 * G * h)) / G;
    const vt = -G / d;
    for (let i = 0; i < 4; i++) {
      const e = Math.exp(-d * t), y = h + (vy - vt) * (1 - e) / d + vt * t, s = (vy - vt) * e + vt;
      if (s > -0.2) { t += 0.1; continue; }
      t -= y / s;
    }
    return clamp(t, 0.03, 6);
  }

  hit(e: GameEvents['foe:hit']): void {
    const k = this.kit;
    if (k.gore <= 0 || e.amount <= 0) return;
    const pl = Math.hypot(e.push.x, e.push.z);
    // Brûlure continue (push nul) : la chaleur cautérise, pas de gerbe.
    if (e.kind === 'area' && pl < 1e-3) return;
    const hero = e.source === 'hero', blunt = e.kind === 'area' ? 0.3 : e.kind === 'slam' ? 0.6 : 1;
    let power = clamp(0.45 + e.amount / 45, 0.45, 1.25) * blunt;
    if (e.crit) power *= 1.25;
    if (e.killed) power *= 1.4;
    power = Math.min(power, 1.8) * k.gore;
    const px = pl > 1e-3 ? e.push.x / pl : k.forward.x, pz = pl > 1e-3 ? e.push.z / pl : k.forward.z;
    spray.set(px, 0.18, pz);
    const pierce = e.kind === 'thrust' || e.kind === 'arrow';
    if (hero && !pierce) {
      const [sx, sy] = SWEEP[e.dir];
      spray.multiplyScalar(0.55).addScaledVector(k.right, sx * 0.9).addScaledVector(k.up, sy * 0.85);
    }
    spray.normalize();
    this.burst(e.point, power, pierce ? 0.2 : 0.42, 1 + Math.min(0.5, pl * 0.05));
    // Estoc : un peu de sang revient vers la lame.
    if (hero && pierce && e.kind === 'thrust') { spray.set(-px, 0.25, -pz).normalize(); this.burst(e.point, power * 0.35, 0.35, 0.55); }
    if (blunt >= 0.6) this.bleed(e.foe, e.point.y - e.foe.position.y, e.killed ? 1.1 : 0.9 + e.amount * 0.012, e.killed ? 0.05 : 0.13, px, pz);
    if (e.killed && blunt >= 0.6) this.pulses(e.point, px, pz, k.gore);
  }

  /** Gerbe autour de `spray` (unitaire). */
  private burst(p: THREE.Vector3, power: number, cone: number, speed: number): void {
    const k = this.kit, S = spray;
    side.set(-S.z, 0, S.x); if (side.lengthSq() < 0.02) side.copy(k.right); side.normalize();
    lift.crossVectors(side, S).normalize();
    const drops = k.n(26 * power), stains = Math.max(1, Math.round(5 * power * k.budget.density));
    for (let i = 0; i < drops; i++) {
      // Peu de gouttes rapides, beaucoup de lentes ; l'éventail s'ouvre à mesure que la vitesse baisse.
      const f = k.r(), sp = (1.3 + 6 * f * f) * speed, a = k.r(0, 6.283), c = cone * Math.sqrt(k.r()) * (1.5 - f * 0.8);
      const ca = Math.cos(a) * c, sa = Math.sin(a) * c * 0.8;
      const vx = (S.x + side.x * ca + lift.x * sa) * sp, vy = (S.y + side.y * ca + lift.y * sa) * sp + k.r(0.2, 1.3), vz = (S.z + side.z * ca + lift.z * sa) * sp;
      const big = i < stains;
      this.throwDrop(big ? B.heavy : B.drop, p, vx, vy, vz, k.r(0.65, 1.35), big ? k.r(0.14, 0.42) * (0.75 + power * 0.35) : 0);
    }
    for (let i = k.n(5 * power); i > 0; i--) {
      const sp = k.r(1, 3.4) * speed;
      this.throwDrop(B.clot, p, S.x * sp + k.r(-0.7, 0.7), S.y * sp + k.r(0.3, 1.8), S.z * sp + k.r(-0.7, 0.7), k.r(0.6, 1.3), 0);
    }
    for (let i = k.n(3 * power); i > 0; i--) k.blood.emit(B.sheet, p.x, p.y, p.z, S.x * k.r(1.5, 4.5) + k.r(-0.5, 0.5), S.y * 3 + k.r(-0.4, 0.8), S.z * k.r(1.5, 4.5) + k.r(-0.5, 0.5), 0.6 + power * 0.5, k.r(0.8, 1.2));
    for (let i = k.n(4 * power); i > 0; i--) k.blood.emit(B.mist, p.x, p.y, p.z, S.x * k.r(0.8, 3.4) + k.r(-0.5, 0.5), S.y * 2 + k.r(0, 0.7), S.z * k.r(0.8, 3.4) + k.r(-0.5, 0.5), 0.6 + power * 0.45, k.r(0.7, 1.3));
    if (power > 0.4) this.onWall(p, power);
  }

  private onWall(p: THREE.Vector3, power: number): void {
    const k = this.kit, w = k.wall(p, spray.x, spray.y * 0.5, spray.z, 2.6);
    if (!w) return;
    const near = 1 - w.distance / 3.4, q = w.point, n = w.normal, t = w.distance / 5, s = k.r(0.75, 1.15) * (0.6 + power * 0.4);
    // Coulures : l'axe vertical de la tuile suit la gravité, et le filet descend pendant plusieurs secondes.
    side.set(n.z, 0, -n.x).normalize();
    k.decals.add(STAIN.drips + (k.r() < 0.5 ? 0 : 1), q.x, q.y - s * 0.28, q.z, n.x, n.y, n.z, side.x, 0, side.z, s, s, 0.95, 5.5, t, 60, 0.6 + near * 0.4);
    for (let i = 0; i < 2; i++) {
      const u = k.r(-0.45, 0.45), h = k.r(-0.3, 0.5), z = k.r(0.35, 0.7);
      k.decals.add(STAIN.fine, q.x + side.x * u, q.y + h, q.z + side.z * u, n.x, n.y, n.z, side.x, 0, side.z, z, z, 0.95, 0.08, t, 45, near);
    }
  }

  /** Jets courts et décroissants au rythme du cœur. */
  private pulses(p: THREE.Vector3, px: number, pz: number, gore: number): void {
    const k = this.kit;
    for (let b = 0; b < 3; b++) for (let i = k.n(8 * gore * (1 - b * 0.25)); i > 0; i--) {
      const sp = k.r(1.1, 2.6) * (1 - b * 0.25);
      at.set(p.x + px * 0.05, p.y - b * 0.28, p.z + pz * 0.05);
      this.throwDrop(B.drop, at, px * sp + k.r(-0.35, 0.35), k.r(1, 2.4) * (1 - b * 0.2), pz * sp + k.r(-0.35, 0.35), k.r(0.8, 1.4), i === 1 ? k.r(0.18, 0.32) : 0, 0.14 + b * 0.3 + k.r(0, 0.11));
    }
  }

  /** La plaie goutte en suivant le corps, puis se tarit. */
  private bleed(foe: Wound['foe'], height: number, time: number, rate: number, dx: number, dz: number): void {
    const w = this.wounds[this.woundHead]; this.woundHead = (this.woundHead + 1) % this.wounds.length;
    w.foe = foe; w.height = Math.max(0.3, height); w.left = time; w.rate = rate / Math.max(0.35, this.kit.gore); w.next = 0.1; w.dx = dx; w.dz = dz;
  }
  update(dt: number): void {
    const k = this.kit;
    for (const w of this.wounds) {
      if (!w.foe) continue;
      w.left -= dt; w.next -= dt;
      if (w.left <= 0 || k.gore <= 0) { w.foe = null; continue; }
      if (w.next > 0) continue;
      w.next = w.rate * k.r(0.7, 1.5);
      const f = w.foe.position, r = w.foe.radius * 0.7;
      if (!w.foe.alive) w.height = Math.max(0.25, w.height - 0.12);
      at.set(f.x - w.dx * r + k.r(-0.09, 0.09), f.y + w.height, f.z - w.dz * r + k.r(-0.09, 0.09));
      this.throwDrop(B.drip, at, k.r(-0.2, 0.2), k.r(-0.3, 0.1), k.r(-0.2, 0.2), k.r(0.8, 1.5), k.r() < 0.4 ? k.r(0.06, 0.15) : 0);
    }
  }

  death(e: GameEvents['foe:death']): void {
    const k = this.kit;
    if (k.gore <= 0) return;
    const p = e.foe.position, size = POOL[e.foe.kind] * (k.gore < 1 ? 0.6 : 1) * k.r(0.88, 1.12), a = k.r(0, 6.283);
    const x = p.x + k.r(-0.15, 0.15), z = p.z + k.r(-0.15, 0.15), y = k.ground(x, z), n = k.groundNormal(x, z), wet = k.surface(x, z) === 'snow' ? 0.5 : 1;
    // Étalement de onze secondes ; une flaque sèche bien plus lentement qu'une goutte.
    k.decals.add(STAIN.pool, x, y, z, n.x, n.y, n.z, Math.cos(a), 0, Math.sin(a), size, size * 0.85, wet, 11, 0.7, 150);
    if (k.gore === 1) k.decals.add(Math.floor(k.r(0, STAIN.splats)), x, y, z, n.x, n.y, n.z, Math.sin(a), 0, Math.cos(a), size * 0.8, size * 0.8, wet, 0.25, 0.35, 70);
  }

  /** Mise à mort : gerbe haute et large qui fuit le héros, jets qui suivent, éclaboussure sous le corps. */
  execute(e: GameEvents['player:execute']): void {
    const k = this.kit;
    if (k.gore <= 0) return;
    const h = k.ctx.player().position;
    v.set(e.point.x - h.x, 0, e.point.z - h.z);
    if (v.lengthSq() < 1e-4) v.set(k.forward.x, 0, k.forward.z);
    v.normalize();
    const px = v.x, pz = v.z;
    spray.set(px * 0.75, 0.65, pz * 0.75).normalize();
    this.burst(e.point, 1.3 * k.gore, 0.55, 1.15);
    this.pulses(e.point, px, pz, k.gore);
    if (k.gore < 1) return;
    const f = e.foe.position, x = f.x + px * 0.5, z = f.z + pz * 0.5, g = k.groundNormal(x, z), s = k.r(1, 1.4);
    k.decals.add(STAIN.cast, x, k.ground(x, z), z, g.x, g.y, g.z, px, 0, pz, s * 1.5, s, k.surface(x, z) === 'snow' ? 0.5 : 1, 0.2, 0.3, 80);
  }

  /** Sang du héros, vu de l'intérieur : gerbe basse, jamais devant le viseur. */
  hero(from: THREE.Vector3, amount: number, dir: Dir): void {
    const k = this.kit;
    if (k.gore <= 0) return;
    const p = k.ctx.player();
    v.set(p.position.x - from.x, 0, p.position.z - from.z);
    if (v.lengthSq() < 1e-4) v.set(-k.forward.x, 0, -k.forward.z);
    v.normalize();
    const power = clamp(0.4 + amount / 35, 0.4, 1.2) * k.gore, [sx, sy] = SWEEP[dir];
    at.copy(k.eye).addScaledVector(v, -0.42); at.y -= 0.42;
    // Vu par le héros, un coup venu de gauche file vers la droite.
    spray.copy(v).multiplyScalar(-0.25).addScaledVector(k.right, -sx * 0.8); spray.y += 0.15 + (dir === 'up' ? -0.3 : sy * 0.2);
    spray.normalize();
    this.burst(at, power * 0.6, 0.45, 0.75);
    at.set(p.position.x, p.position.y + 1.05, p.position.z);
    for (let i = k.n(4 * power); i > 0; i--) this.throwDrop(B.drip, at, k.r(-0.7, 0.7), 0, k.r(-0.7, 0.7), 1.2, k.r(0.1, 0.26), k.r(0.05, 0.9));
  }

  /** Goutte arrachée à une lame sanglante. */
  fling(p: THREE.Vector3, vel: THREE.Vector3): void {
    const k = this.kit;
    if (k.gore <= 0) return;
    this.throwDrop(B.drop, p, vel.x + k.r(-0.5, 0.5), vel.y + k.r(-0.5, 0.5), vel.z + k.r(-0.5, 0.5), k.r(0.6, 1.1), k.r() < 0.35 ? k.r(0.08, 0.2) : 0);
  }
  clear(): void { for (const w of this.wounds) { w.foe = null; w.left = 0; } }
}
