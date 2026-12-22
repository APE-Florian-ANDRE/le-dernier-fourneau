/** Carreaux d'arbalète : vrais projectiles, esquivables, réutilisés. */
import * as THREE from 'three';
import type { Ctx } from '../core/types';
import { PACK } from './specs';
import type { FoeUnit } from './unit';

interface Bolt { mesh: THREE.Group; live: boolean; passed: boolean; stuck: number; life: number; shot: number; vel: THREE.Vector3; from: THREE.Vector3; owner: FoeUnit; damage: number }
const HERO_RADIUS = 0.36;
const prev = new THREE.Vector3(), FWD = new THREE.Vector3(0, 0, 1), dirv = new THREE.Vector3();

export class Bolts {
  private all: Bolt[] = [];
  private shaft = new THREE.CylinderGeometry(0.014, 0.014, 0.52, 6).rotateX(Math.PI / 2);
  private tip = new THREE.ConeGeometry(0.032, 0.12, 6).rotateX(Math.PI / 2).translate(0, 0, 0.31);
  private vane = new THREE.BoxGeometry(0.09, 0.006, 0.12).translate(0, 0, -0.2);
  private wood = new THREE.MeshStandardMaterial({ color: 0x3a2a1e, roughness: 0.85 });
  // Pointe rougie : le carreau reste visible sur la neige comme dans le noir.
  private iron = new THREE.MeshStandardMaterial({ color: 0x40302a, roughness: 0.5, metalness: 0.6, emissive: 0xff4a18, emissiveIntensity: 1.6 });

  constructor(private ctx: Ctx) {}

  private build(owner: FoeUnit): Bolt {
    const mesh = new THREE.Group();
    const v2 = new THREE.Mesh(this.vane, this.wood);
    v2.rotation.z = Math.PI / 2;
    mesh.add(new THREE.Mesh(this.shaft, this.wood), new THREE.Mesh(this.tip, this.iron), new THREE.Mesh(this.vane, this.wood), v2);
    const b: Bolt = { mesh, live: false, passed: false, stuck: 0, life: 0, shot: 0, vel: new THREE.Vector3(), from: new THREE.Vector3(), owner, damage: 0 };
    this.all.push(b);
    return b;
  }

  fire(at: THREE.Vector3, dir: THREE.Vector3, owner: FoeUnit, damage: number): void {
    const b = this.all.find((k) => !k.live && k.stuck <= 0) ?? this.build(owner);
    b.live = true; b.passed = false; b.life = 2.2; b.stuck = 0; b.owner = owner; b.damage = damage; b.from.copy(at);
    const shot = ++b.shot;
    b.vel.copy(dir).multiplyScalar(PACK.boltSpeed);
    b.mesh.position.copy(at);
    b.mesh.quaternion.setFromUnitVectors(FWD, dirv.copy(dir).normalize());
    this.ctx.scene.add(b.mesh);
    this.ctx.bus.emit('projectile', { kind: 'bolt', object: b.mesh, alive: () => b.live && b.shot === shot });
  }

  update(dt: number): void {
    const level = this.ctx.level(), hero = this.ctx.player();
    for (const b of this.all) {
      if (!b.live) {
        if (b.stuck > 0 && (b.stuck -= dt) <= 0) b.mesh.removeFromParent();
        continue;
      }
      const p = b.mesh.position;
      prev.copy(p);
      p.addScaledVector(b.vel, dt);
      b.life -= dt;
      if (!b.passed && this.touchesHero(prev, p)) {
        const r = hero.receiveHit({ amount: b.damage, dir: 'up', kind: 'arrow', from: b.from.clone(), sourceId: b.owner.id });
        // Une esquive laisse filer le carreau ; il ne touche qu'une fois.
        if (r !== 'dodged' && r !== 'ignored') { this.end(b, 0); continue; }
        b.passed = true;
      }
      const ground = level.heightAt(p.x, p.z);
      if (p.y < ground + 0.03 || !level.lineOfSight(prev, p)) {
        this.ctx.bus.emit('world:clang', { point: prev.clone(), surface: level.surfaceAt(p.x, p.z) });
        p.copy(prev);
        this.end(b, 5);
      } else if (b.life <= 0) this.end(b, 0);
    }
  }

  /** Distance du segment parcouru à l'axe vertical du héros. */
  private touchesHero(a: THREE.Vector3, c: THREE.Vector3): boolean {
    const hero = this.ctx.player();
    if (!hero.alive) return false;
    const h = hero.position, dx = c.x - a.x, dz = c.z - a.z, l = dx * dx + dz * dz;
    const k = l > 0 ? Math.min(1, Math.max(0, ((h.x - a.x) * dx + (h.z - a.z) * dz) / l)) : 0;
    const y = a.y + (c.y - a.y) * k;
    return Math.hypot(a.x + dx * k - h.x, a.z + dz * k - h.z) < HERO_RADIUS && y < hero.eye.y + 0.2 && y > h.y - 0.1;
  }

  private end(b: Bolt, stuck: number): void {
    b.live = false; b.stuck = stuck;
    if (stuck <= 0) b.mesh.removeFromParent();
  }
  clear(): void { for (const b of this.all) this.end(b, 0); }
}
