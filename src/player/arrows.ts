/** Flèches de Sifa : vol balistique, choc continu contre les corps et les murs, réserve fixe. */
import * as THREE from 'three';
import type { Ctx, Dir, Foe } from '../core/types';
import { BOW, GUARD } from './tuning';

/** Trait parti de la corde : pleine, ou lâchée tôt. Rien pour une volée ou un ricochet. */
export type Draw = 'plein' | 'vif' | null;
export interface ArrowHit { foe: Foe; draw: Draw; head: boolean; damage: number; push: THREE.Vector3; point: THREE.Vector3; dir: Dir; /** Première cible de ce trait. */ first: boolean; /** Trait plein arc qui rebondira. */ bounce: boolean; /** Trait de riposte. */ riposte: boolean; /** Cible à achever, repérée quand l'arc s'est bandé. */ marked: boolean }
interface Arrow {
  object: THREE.Object3D; velocity: THREE.Vector3; state: 'free' | 'fly' | 'stuck'; life: number; damage: number;
  shot: number; pierce: boolean; bounce: boolean; last: number;
  /** Riposte à porter : vaut pour la première cible seulement. */
  riposte: boolean;
  draw: Draw;
  /** A déjà fait sonner une pièce du décor. */ rang: boolean;
  /** Sourds à achever repérés au départ du geste ; seuls les `marks` premiers valent. */
  readonly prey: Int32Array; marks: number;
}
const UP = new THREE.Vector3(0, 1, 0);
/** Mètres : au-delà, une flèche n'actionne plus une pièce du décor. */
const FAR = 12;
const prev = new THREE.Vector3(), d = new THREE.Vector3(), stop = new THREE.Vector3();

export class Arrows {
  private readonly all: Arrow[] = [];
  /** `strike` inflige les dégâts et renvoie vrai si la cible meurt. */
  constructor(private readonly ctx: Ctx, private readonly strike: (h: ArrowHit) => boolean) {}

  shoot(from: THREE.Vector3, direction: THREE.Vector3, speed: number, damage: number, pierce: boolean, riposte: boolean, prey: readonly number[] | null = null, bounce = false, last = -1, draw: Draw = null): void {
    const a = this.acquire();
    d.copy(direction).normalize();
    a.object.position.copy(from);
    a.object.quaternion.setFromUnitVectors(UP, d);
    a.object.visible = true;
    a.velocity.copy(d).multiplyScalar(speed);
    a.state = 'fly'; a.life = BOW.life; a.damage = damage; a.pierce = pierce; a.bounce = bounce; a.last = last; a.riposte = riposte; a.draw = draw; a.rang = false;
    a.marks = prey ? Math.min(prey.length, a.prey.length) : 0;
    for (let n = 0; n < a.marks; n++) a.prey[n] = prey![n]!;
    if (a.object.parent !== this.ctx.scene) this.ctx.scene.add(a.object);
    const shot = ++a.shot;
    this.ctx.bus.emit('projectile', { kind: 'arrow', object: a.object, alive: () => a.shot === shot && a.state === 'fly' });
  }
  private acquire(): Arrow {
    let old: Arrow | null = null;
    for (const a of this.all) {
      if (a.state === 'free') return a;
      if (!old || (a.state === 'stuck' && old.state === 'fly') || (a.state === old.state && a.life < old.life)) old = a;
    }
    if (old && this.all.length >= BOW.pool) return old;
    const object = this.ctx.assets.spawn('w_fleche').root;
    object.name = 'hero_arrow';
    const a: Arrow = { object, velocity: new THREE.Vector3(), state: 'free', life: 0, damage: 0, shot: 0, pierce: false, bounce: false, last: -1, riposte: false, draw: null, rang: false, prey: new Int32Array(BOW.marks), marks: 0 };
    this.all.push(a);
    return a;
  }
  update(dt: number): void {
    if (dt <= 0) return;
    for (let n = 0; n < this.all.length; n++) {
      const a = this.all[n];
      if (a.state === 'free') continue;
      a.life -= dt;
      if (a.life <= 0) { this.release(a); continue; }
      if (a.state === 'fly') this.fly(a, dt);
    }
  }
  private fly(a: Arrow, dt: number): void {
    const p = a.object.position, level = this.ctx.level();
    prev.copy(p);
    a.velocity.y -= BOW.gravity * dt;
    p.addScaledVector(a.velocity, dt);
    // Le mur d'abord : il borne le segment où l'on cherche un corps.
    const wall = !level.lineOfSight(prev, p);
    if (wall) this.bisect(prev, p);
    if (this.touch(a, prev, p)) return;
    if (!a.rang) this.ring(a, prev, p);
    const ground = level.heightAt(p.x, p.z);
    if (wall || p.y <= ground + 0.02) {
      if (!wall) p.y = ground + 0.02;
      a.state = 'stuck'; a.life = 6;
      // Le modèle est tenu par la queue : la pointe s'enfonce un peu.
      d.copy(a.velocity).normalize();
      p.addScaledVector(d, -0.55);
      this.ctx.bus.emit('world:clang', { point: p.clone().addScaledVector(d, 0.55), surface: level.surfaceAt(p.x, p.z) });
      return;
    }
    a.object.quaternion.setFromUnitVectors(UP, d.copy(a.velocity).normalize());
  }
  /** Le trait passe contre une pièce du décor, assez près du tireur. Il n'en est pas arrêté : le mur derrière s'en charge. */
  private ring(a: Arrow, from: THREE.Vector3, to: THREE.Vector3): void {
    const { targets } = this.ctx.level(); if (!targets) return;
    const h = this.ctx.player().position;
    for (let n = 0; n < targets.length; n++) {
      const t = targets[n]!; if (!t.enabled || Math.hypot(t.at.x - h.x, t.at.z - h.z) > FAR) continue;
      d.subVectors(to, from); const l2 = d.lengthSq(), k = l2 > 1e-8 ? Math.min(1, Math.max(0, stop.subVectors(t.at, from).dot(d) / l2)) : 0;
      if (stop.copy(from).addScaledVector(d, k).distanceTo(t.at) > t.radius) continue;
      a.rang = true; t.struck(); return;
    }
  }
  /** Ramène `b` au dernier point visible depuis `a`. */
  private bisect(a: THREE.Vector3, b: THREE.Vector3): void {
    let lo = 0, hi = 1;
    for (let n = 0; n < 5; n++) {
      const k = (lo + hi) / 2;
      if (this.ctx.level().lineOfSight(a, stop.lerpVectors(a, b, k))) lo = k; else hi = k;
    }
    b.copy(stop.lerpVectors(a, b, lo));
  }
  private touch(a: Arrow, from: THREE.Vector3, to: THREE.Vector3): boolean {
    const list = this.ctx.foes().list, dx = to.x - from.x, dz = to.z - from.z, l2 = dx * dx + dz * dz;
    let best: Foe | null = null, at = 2;
    for (let n = 0; n < list.length; n++) {
      const f = list[n];
      if (!f.alive || f.id === a.last) continue;
      const k = l2 > 1e-8 ? Math.min(1, Math.max(0, ((f.position.x - from.x) * dx + (f.position.z - from.z) * dz) / l2)) : 0;
      if (k >= at) continue;
      const r = f.radius + 0.08, x = from.x + dx * k - f.position.x, z = from.z + dz * k - f.position.z;
      const y = from.y + (to.y - from.y) * k - f.position.y;
      if (x * x + z * z > r * r || y < -0.05 || y > f.height + 0.08) continue;
      best = f; at = k;
    }
    if (!best) return false;
    const point = new THREE.Vector3().lerpVectors(from, to, at);
    const head = best.height > 1.2 && point.y - best.position.y > best.height * 0.82;
    const push = a.velocity.clone().setY(0).normalize().multiplyScalar(BOW.push);
    const riposte = a.riposte, bounce = a.bounce;
    let marked = false;
    for (let n = 0; n < a.marks; n++) if (a.prey[n] === best.id) marked = true;
    const killed = this.strike({ foe: best, draw: a.draw, head, damage: a.damage * (head ? BOW.headBonus : 1) * (riposte ? GUARD.riposteBonus : 1), push, point, dir: 'up', first: a.last < 0, riposte, marked, bounce });
    a.last = best.id; a.riposte = false;
    // Pleinement bandé, le trait traverse celui qu'il tue et garde l'essentiel de sa force.
    if (killed && a.pierce) { a.pierce = false; a.damage *= 0.75; return false; }
    this.release(a);
    return true;
  }
  private release(a: Arrow): void { a.state = 'free'; a.object.visible = false; }
  clear(): void { for (const a of this.all) this.release(a); }
  dispose(): void { this.clear(); for (const a of this.all) a.object.removeFromParent(); this.all.length = 0; }
}
