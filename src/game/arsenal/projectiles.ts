import * as THREE from 'three';
import type { Foe } from '../../core/types';
import type { ArsenalKit, HitExtra } from './common';

interface Shot {
  object: THREE.Object3D; state: 'free' | 'fly' | 'stuck'; velocity: THREE.Vector3; life: number; damage: number;
  pierce: number; force: number; hits: number[]; generation: number; quiet: boolean;
}
export interface ShotOptions { damage: number; pierce: number; speed: number; force: number; quiet?: boolean }

const UP = new THREE.Vector3(0, 1, 0);
const dir = new THREE.Vector3();
const prev = new THREE.Vector3();
const SHOT_EXTRA: HitExtra = { kind: 'arrow', stagger: 0.25 };

/** Projectiles alliés recyclés. Le modèle pointe vers +Y, comme toutes les armes. */
export class ProjectilePool {
  private readonly shots: Shot[] = [];
  constructor(private readonly kit: ArsenalKit, private readonly kind: 'javelin' | 'bolt', private readonly make: () => THREE.Object3D, private readonly max: number) {}

  launch(from: THREE.Vector3, to: THREE.Vector3, o: ShotOptions): void {
    const s = this.acquire();
    if (!s) return;
    dir.subVectors(to, from);
    if (dir.lengthSq() < 1e-4) dir.set(0, -1, 0);
    dir.normalize();
    s.object.position.copy(from);
    s.object.quaternion.setFromUnitVectors(UP, dir);
    s.object.visible = true;
    s.velocity.copy(dir).multiplyScalar(o.speed);
    s.state = 'fly'; s.life = 2.2; s.damage = o.damage; s.pierce = o.pierce; s.force = o.force; s.hits.length = 0; s.quiet = o.quiet ?? false;
    const g = ++s.generation;
    this.kit.ctx.bus.emit('projectile', { kind: this.kind, object: s.object, alive: () => s.generation === g && s.state === 'fly' });
  }

  private acquire(): Shot | null {
    let old: Shot | null = null;
    for (const s of this.shots) {
      if (s.state === 'free') return s;
      if (s.state === 'stuck' && (!old || s.life < old.life)) old = s;
    }
    if (this.shots.length < this.max) {
      const object = this.make();
      object.visible = false;
      this.kit.group.add(object);
      const s: Shot = { object, state: 'free', velocity: new THREE.Vector3(), life: 0, damage: 0, pierce: 1, force: 0, hits: [], generation: 0, quiet: false };
      this.shots.push(s);
      return s;
    }
    return old;
  }

  update(dt: number): void {
    for (let i = 0; i < this.shots.length; i++) {
      const s = this.shots[i] as Shot;
      if (s.state === 'free') continue;
      s.life -= dt;
      if (s.life <= 0) { this.release(s); continue; }
      if (s.state === 'stuck') { if (s.life < 0.4) s.object.position.y -= dt * 1.2; continue; }
      const p = s.object.position;
      prev.copy(p);
      p.addScaledVector(s.velocity, dt);
      this.collide(s, prev, p);
      if (s.state !== 'fly') continue;
      const ground = this.kit.ctx.level().heightAt(p.x, p.z);
      if (p.y <= ground + 0.15 && s.velocity.y <= 0) {
        // Planté dans le sol : il reste un instant, puis s'enfonce.
        p.y = ground + 0.1; s.state = 'stuck'; s.life = 1.8;
        if (!s.quiet) this.kit.ctx.bus.emit('world:clang', { point: p.clone(), surface: this.kit.ctx.level().surfaceAt(p.x, p.z) });
      }
    }
  }

  private collide(s: Shot, a: THREE.Vector3, b: THREE.Vector3): void {
    const list = this.kit.ctx.foes().list;
    const dx = b.x - a.x; const dz = b.z - a.z; const l2 = dx * dx + dz * dz;
    for (let i = 0; i < list.length; i++) {
      const f = list[i] as Foe;
      if (!f.alive || s.hits.includes(f.id)) continue;
      const k = l2 > 1e-6 ? Math.min(1, Math.max(0, ((f.position.x - a.x) * dx + (f.position.z - a.z) * dz) / l2)) : 0;
      const ex = a.x + dx * k - f.position.x; const ez = a.z + dz * k - f.position.z;
      const r = f.radius + 0.18;
      if (ex * ex + ez * ez > r * r) continue;
      const low = Math.min(a.y, b.y); const high = Math.max(a.y, b.y);
      if (high < f.position.y - 0.1 || low > f.position.y + f.height + 0.15) continue;
      s.hits.push(f.id);
      this.kit.hit(f, s.damage, s.velocity.x, s.velocity.z, s.force, SHOT_EXTRA);
      if (--s.pierce <= 0) { this.release(s); return; }
    }
  }

  private release(s: Shot): void { s.state = 'free'; s.object.visible = false; }
  clear(): void { for (const s of this.shots) this.release(s); }
  /** Les géométries viennent de la bibliothèque partagée : on détache sans les détruire. */
  dispose(): void { for (const s of this.shots) { this.release(s); s.object.removeFromParent(); } this.shots.length = 0; }
}
