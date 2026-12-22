/** Coup d'enclume d'Oric : armement, choc au sol, onde qui renverse à mesure qu'elle passe. */
import * as THREE from 'three';
import type { Ctx, Foe } from '../core/types';
import { blow } from './combo';
import { SKILL } from './tuning';

const from = new THREE.Vector3(), to = new THREE.Vector3();

export class AnvilStrike {
  private windup = 0;
  private radius = -1;
  private readonly at = new THREE.Vector3();
  private readonly touched: number[] = [];
  private reached = false;
  private readonly ring: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;

  constructor(private readonly ctx: Ctx, private readonly onSlam: () => void, private readonly onTouch: (first: boolean, foe: Foe, finished: boolean, point: THREE.Vector3) => void) {
    this.ring = new THREE.Mesh(
      new THREE.RingGeometry(0.86, 1, 72).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0xffa552, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
    );
    this.ring.name = 'hero_anvil_wave'; this.ring.visible = false; this.ring.renderOrder = 3;
  }
  get busy(): boolean { return this.windup > 0; }
  begin(): void { this.windup = SKILL.anvilWindup; }

  update(dt: number, feet: THREE.Vector3, yaw: number, damage: number): void {
    if (this.windup > 0) {
      this.windup -= dt;
      if (this.windup > 0) return;
      this.windup = 0;
      const level = this.ctx.level();
      this.at.set(feet.x - Math.sin(yaw) * 0.9, 0, feet.z - Math.cos(yaw) * 0.9);
      level.resolve(this.at, 0.1);
      this.at.y = level.heightAt(this.at.x, this.at.z);
      this.radius = 0; this.touched.length = 0; this.reached = false;
      if (this.ring.parent !== this.ctx.scene) this.ctx.scene.add(this.ring);
      this.ring.position.copy(this.at); this.ring.position.y += 0.07; this.ring.visible = true;
      this.ctx.bus.emit('world:clang', { point: this.at.clone(), surface: level.surfaceAt(this.at.x, this.at.z) });
      this.onSlam();
    }
    if (this.radius < 0) return;
    this.radius = Math.min(SKILL.anvilRadius, this.radius + SKILL.anvilSpeed * dt);
    const k = this.radius / SKILL.anvilRadius;
    this.ring.scale.setScalar(Math.max(0.05, this.radius));
    this.ring.material.opacity = 0.85 * (1 - k * k);
    this.wave(damage);
    if (k >= 1) { this.radius = -1; this.ring.visible = false; }
  }
  private wave(damage: number): void {
    const list = this.ctx.foes().list;
    from.copy(this.at); from.y += 1;
    for (let n = 0; n < list.length; n++) {
      const f = list[n];
      if (!f.alive || this.touched.includes(f.id)) continue;
      const dx = f.position.x - this.at.x, dz = f.position.z - this.at.z, d = Math.hypot(dx, dz);
      if (d - f.radius > this.radius || Math.abs(f.position.y - this.at.y) > 1.6) continue;
      this.touched.push(f.id);
      if (!this.ctx.level().lineOfSight(from, to.set(f.position.x, f.position.y + f.height * 0.6, f.position.z))) continue;
      const l = Math.max(0.05, d), force = SKILL.anvilPush * (1.15 - 0.4 * Math.min(1, d / SKILL.anvilRadius));
      const finish = f.finishable === true, point = new THREE.Vector3(f.position.x, f.position.y + Math.min(0.6, f.height * 0.5), f.position.z);
      f.takeHit({
        amount: blow(f, damage * SKILL.anvilDamage), dir: 'up', kind: 'slam', source: 'hero', stagger: SKILL.anvilStagger,
        point,
        push: new THREE.Vector3(dx / l * force, 2.5, dz / l * force),
      });
      this.onTouch(!this.reached, f, finish && !f.alive, point);
      this.reached = true;
    }
  }
  clear(): void { this.windup = 0; this.radius = -1; this.ring.visible = false; }
  dispose(): void { this.clear(); this.ring.removeFromParent(); this.ring.geometry.dispose(); this.ring.material.dispose(); }
}
