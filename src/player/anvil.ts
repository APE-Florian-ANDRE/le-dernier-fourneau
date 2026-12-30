/** Coup d'enclume d'Oric : armement, choc au sol, onde qui renverse à mesure qu'elle passe. */
import * as THREE from 'three';
import type { Ctx, Foe, SkillUse } from '../core/types';
import { blow } from './combo';
import { ACCENT, ART, SKILL, NOEUD } from './tuning';

const from = new THREE.Vector3(), to = new THREE.Vector3();
/** Une onde : cercle autour du choc, ou couloir de demi-largeur `lane` droit devant. `push` négatif : elle ramène. */
export interface Slam { windup: number; ahead: number; radius: number; speed: number; damage: number; push: number; stagger: number; lane?: number }
export const SLAM: Slam = { windup: SKILL.anvilWindup, ahead: 0.9, radius: SKILL.anvilRadius, speed: SKILL.anvilSpeed, damage: SKILL.anvilDamage, push: SKILL.anvilPush, stagger: SKILL.anvilStagger };
export const FAILLE: Slam = { ...SLAM, radius: 12, speed: 24, lane: 1.2 };
export const APPEL: Slam = { ...SLAM, push: -SKILL.anvilPush };
/** La même onde, avec l'accent du héros. */
export function accented(s: Slam, use?: SkillUse): Slam {
  const a = ACCENT.onde;
  return use === 'foule' ? { ...s, radius: s.radius * a.foule.radius, damage: s.damage * a.foule.damage } : use === 'peine' ? { ...s, push: s.push * a.peine.push }
    : use === 'entree' ? { ...s, radius: s.radius * a.entree.radius, damage: s.damage * a.entree.damage, stagger: s.stagger * a.entree.stagger } : s;
}
/** Fin d'un coup porté de haut en bas : courte, elle bouscule plus qu'elle ne blesse. */
export const FRACAS: Slam = { windup: 0, ahead: ART.fracas.ahead, radius: 2.6, speed: 14, damage: 0.3, push: 4, stagger: 0.45 };
/** Le même, nœud défait. */
export const FRACAS_WIDE: Slam = { ...FRACAS, radius: FRACAS.radius * NOEUD.fracas };

export class AnvilStrike {
  private windup = 0;
  private radius = -1;
  private readonly at = new THREE.Vector3();
  private readonly touched: number[] = [];
  private reached = false;
  private spec: Slam = SLAM;
  private due = false; private dx = 0; private dz = 0; private spare: ((id: number) => boolean) | null = null;
  private readonly ring: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;

  constructor(private readonly ctx: Ctx, private readonly onSlam: () => void, private readonly onTouch: (first: boolean, foe: Foe, finished: boolean, point: THREE.Vector3) => void) {
    this.ring = new THREE.Mesh(
      new THREE.RingGeometry(0.86, 1, 72).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0xffa552, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
    );
    this.ring.name = 'hero_anvil_wave'; this.ring.visible = false; this.ring.renderOrder = 3;
  }
  get busy(): boolean { return this.windup > 0; }
  /** `spare` : Sourds que l'onde ignore, parce que le coup vient de les toucher. */
  begin(spec: Slam = SLAM, spare: ((id: number) => boolean) | null = null): void { this.spec = spec; this.windup = spec.windup; this.due = true; this.spare = spare; }

  update(dt: number, feet: THREE.Vector3, yaw: number, damage: number): void {
    if (this.due) {
      this.windup -= dt;
      if (this.windup > 0) return;
      this.windup = 0; this.due = false; this.dx = -Math.sin(yaw); this.dz = -Math.cos(yaw);
      const level = this.ctx.level();
      this.at.set(feet.x + this.dx * this.spec.ahead, 0, feet.z + this.dz * this.spec.ahead);
      level.resolve(this.at, 0.1);
      this.at.y = level.heightAt(this.at.x, this.at.z);
      this.radius = 0; this.touched.length = 0; this.reached = false;
      if (this.ring.parent !== this.ctx.scene) this.ctx.scene.add(this.ring);
      this.ring.position.copy(this.at); this.ring.position.y += 0.07; this.ring.visible = true;
      this.ctx.bus.emit('world:clang', { point: this.at.clone(), surface: level.surfaceAt(this.at.x, this.at.z) });
      this.onSlam();
    }
    if (this.radius < 0) return;
    const s = this.spec;
    this.radius = Math.min(s.radius, this.radius + s.speed * dt);
    const k = this.radius / s.radius;
    this.ring.scale.setScalar(Math.max(0.05, s.lane ?? this.radius));
    if (s.lane) this.crawl();
    this.ring.material.opacity = 0.85 * (1 - k * k);
    this.wave(damage);
    if (k >= 1) { this.radius = -1; this.ring.visible = false; }
  }
  /** Le couloir avance au ras du sol et s'arrête au premier mur. */
  private crawl(): void {
    const p = this.ring.position, x = this.at.x + this.dx * this.radius, z = this.at.z + this.dz * this.radius, y = this.ctx.level().heightAt(x, z);
    from.copy(this.at); from.y += 1;
    if (!this.ctx.level().lineOfSight(from, to.set(x, y + 1, z))) { this.ring.visible = false; return; }
    if (this.ring.visible) p.set(x, y + 0.07, z);
  }
  private wave(damage: number): void {
    const s = this.spec;
    const list = this.ctx.foes().list;
    from.copy(this.at); from.y += 1;
    for (let n = 0; n < list.length; n++) {
      const f = list[n];
      if (!f.alive || this.touched.includes(f.id) || this.spare?.(f.id)) continue;
      const dx = f.position.x - this.at.x, dz = f.position.z - this.at.z, d = Math.hypot(dx, dz);
      if (s.lane) {
        const along = dx * this.dx + dz * this.dz;
        if (along < -0.6 || along - f.radius > this.radius || Math.abs(dx * this.dz - dz * this.dx) > s.lane + f.radius) continue;
      } else if (d - f.radius > this.radius) continue;
      if (Math.abs(f.position.y - this.at.y) > 1.6) continue;
      this.touched.push(f.id);
      if (!this.ctx.level().lineOfSight(from, to.set(f.position.x, f.position.y + f.height * 0.6, f.position.z))) continue;
      const l = Math.max(0.05, d), force = s.push < 0 ? s.push * Math.min(1, d / 2) : s.push * (1.15 - 0.4 * Math.min(1, d / s.radius));
      const finish = f.finishable === true, point = new THREE.Vector3(f.position.x, f.position.y + Math.min(0.6, f.height * 0.5), f.position.z);
      f.takeHit({
        amount: blow(f, damage * s.damage), dir: 'up', kind: 'slam', source: 'hero', stagger: s.stagger,
        point,
        push: new THREE.Vector3(dx / l * force, s.push < 0 ? 0 : 2.5, dz / l * force),
      });
      this.onTouch(!this.reached, f, finish && !f.alive, point);
      this.reached = true;
    }
  }
  clear(): void { this.windup = 0; this.due = false; this.radius = -1; this.ring.visible = false; }
  dispose(): void { this.clear(); this.ring.removeFromParent(); this.ring.geometry.dispose(); this.ring.material.dispose(); }
}
