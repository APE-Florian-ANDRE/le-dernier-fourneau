/** Traits de l'adversaire, pour les yeux seulement : le coup, lui, arrive par le lien. Même vol que les flèches du héros. */
import * as THREE from 'three';
import type { DuelPose } from '../core/duel';
import type { Ctx } from '../core/types';
import { arrowSpeed } from '../player/bow';
import { BOW, MOVE } from '../player/tuning';
import { RULES } from './rules';

const UP = new THREE.Vector3(0, 1, 0), before = new THREE.Vector3(), way = new THREE.Vector3();
interface Shaft { object: THREE.Object3D; v: THREE.Vector3; fly: boolean; life: number; shot: number }

export class Quiver {
  private readonly all: Shaft[] = [];
  constructor(private readonly ctx: Ctx) {}
  /** `spread` : écart de lacet d'un trait de volée. */
  loose(p: DuelPose, power: number, spread = 0): void {
    const s = this.take(), yaw = p.yaw + spread, c = Math.cos(p.pitch);
    way.set(-Math.sin(yaw) * c, Math.sin(p.pitch), -Math.cos(yaw) * c);
    s.object.position.set(p.x + way.x * 0.45, p.y + MOVE.eyeHeight - 0.1 + way.y * 0.45, p.z + way.z * 0.45); s.object.quaternion.setFromUnitVectors(UP, way);
    s.v.copy(way).multiplyScalar(arrowSpeed(power)); s.fly = true; s.life = BOW.life; s.object.visible = true;
    if (s.object.parent !== this.ctx.scene) this.ctx.scene.add(s.object);
    const shot = ++s.shot;
    // 'arrow' ferait claquer la corde du héros : ce son est le sien.
    this.ctx.bus.emit('projectile', { kind: 'bolt', object: s.object, alive: () => s.shot === shot && s.fly });
  }
  private take(): Shaft {
    let s = this.all.find((k) => k.life <= 0);
    if (!s && this.all.length >= 14) s = this.all.reduce((a, b) => (b.life < a.life ? b : a));
    if (!s) { s = { object: this.ctx.assets.spawn('w_fleche').root, v: new THREE.Vector3(), fly: false, life: 0, shot: 0 }; this.all.push(s); }
    return s;
  }
  /** `me` : qui arrête les traits, le héros sauf dans un film. */
  update(dt: number, me: { x: number; y: number; z: number } = this.ctx.player().position): void {
    const level = this.ctx.level();
    for (let i = 0; i < this.all.length; i++) {
      const s = this.all[i]!; if (s.life <= 0) continue;
      s.life -= dt; if (s.life <= 0) { this.drop(s); continue; }
      if (!s.fly) continue;
      const p = s.object.position; before.copy(p); s.v.y -= BOW.gravity * dt; p.addScaledVector(s.v, dt);
      // Point du vol le plus proche du héros : le trait s'arrête à lui.
      const dx = p.x - before.x, dz = p.z - before.z, l2 = dx * dx + dz * dz, k = l2 > 1e-8 ? Math.min(1, Math.max(0, ((me.x - before.x) * dx + (me.z - before.z) * dz) / l2)) : 0, y = before.y + (p.y - before.y) * k - me.y;
      if (Math.hypot(before.x + dx * k - me.x, before.z + dz * k - me.z) < RULES.radius && y > 0 && y < RULES.height) { this.drop(s); continue; }
      const ground = level.heightAt(p.x, p.z), wall = !level.lineOfSight(before, p);
      way.copy(s.v).normalize();
      if (!wall && p.y > ground + 0.02) { s.object.quaternion.setFromUnitVectors(UP, way); continue; }
      if (wall) p.copy(before); else p.y = ground + 0.02;
      s.fly = false; s.life = 6;
      this.ctx.bus.emit('world:clang', { point: p.clone(), surface: level.surfaceAt(p.x, p.z) });
      p.addScaledVector(way, -0.55);
    }
  }
  private drop(s: Shaft): void { s.fly = false; s.life = 0; s.object.visible = false; }
  clear(): void { for (const s of this.all) this.drop(s); }
  dispose(): void { this.clear(); for (const s of this.all) s.object.removeFromParent(); this.all.length = 0; }
}
