/** Suie sur le chemin : il court devant celui qu'il suit, s'arrête avec lui, va creuser ou tenir un Sourd. Il ne se téléporte jamais : distancé, il galope. */
import * as THREE from 'three';
import type { Ctx, ModelInstance, RoadDog } from '../../core/types';
import { heightAt } from '../chemin/plan';

type At = readonly [x: number, z: number];
/** Vitesses des clips (tools/blender/models/a_chien.py). */
const WALK = 1.1, RUN = 4.2;
/** Mètres par seconde : au-delà, il galope ; en deçà, il remarche. `top` : jamais plus vite. */
const GAIT = { up: 2.3, down: 1.8, top: 8 } as const;
/** Mètres : devant et à côté de qui marche ; de trop près, il s'écarte ; de trop loin, il revient. */
const LEAD = { ahead: 3.4, side: 1.5, near: 2.2, far: 4.4 } as const;
type Clip = 'Idle' | 'Walk' | 'Run' | 'Sit' | 'Dig';
const turn = (from: number, to: number): number => Math.atan2(Math.sin(to - from), Math.cos(to - from));

export class Suie implements RoadDog {
  /** Au repère du monde. */ readonly at = new THREE.Vector3(); there = false;
  private readonly m: ModelInstance; private what: 'suit' | 'assis' | 'creuse' | 'tient' = 'assis'; private readonly goal = new THREE.Vector3(); private readonly dir = new THREE.Vector3(); private readonly step = new THREE.Vector3();
  private clip: Clip | '' = ''; private speed = 0; private yaw = 0; private still = 0; private moving = false; private quick = false;
  constructor(private readonly ctx: Ctx, group: THREE.Object3D, private readonly origin: At) { this.m = ctx.assets.spawn('a_chien'); this.m.root.visible = false; group.add(this.m.root); }
  get shown(): boolean { return this.m.root.visible; }
  private play(c: Clip, fade = 0.2): void { if (c !== this.clip) { this.clip = c; this.m.play(c, { fade }); } }
  private place(): void { const x = this.at.x - this.origin[0], z = this.at.z - this.origin[1]; this.at.y = heightAt(x, z); this.m.root.position.set(x, this.at.y, z); this.m.root.rotation.y = this.yaw; }
  /** Il était là avant nous. */
  put(at: At | null): void {
    this.m.root.visible = !!at; if (!at) return; this.at.set(at[0] + this.origin[0], 0, at[1] + this.origin[1]); this.ctx.level().resolve(this.at, 0.35); const p = this.ctx.player().position;
    this.yaw = Math.atan2(p.x - this.at.x, p.z - this.at.z); this.speed = 0; this.still = 9; this.moving = this.quick = false; this.what = 'assis'; this.goal.copy(this.at); this.there = true; this.clip = ''; this.play('Sit', 0); this.place(); this.m.mixer.update(0);
  }
  go(what: 'suit' | 'assis' | 'creuse' | 'tient', at?: At): void { this.what = what; this.there = false; if (at) this.goal.set(at[0] + this.origin[0], 0, at[1] + this.origin[1]); else if (what !== 'suit') this.goal.copy(this.at); }

  update(dt: number): void {
    if (!this.shown || dt <= 0) return; const { at, goal, what } = this, hero = this.ctx.player(), h = hero.position, v = hero.velocity, pace = Math.hypot(v.x, v.z), gap = Math.hypot(h.x - at.x, h.z - at.z);
    let stop = 0.18;
    if (what === 'suit') {
      if (pace > 0.6) {
        // Devant, du côté où il se trouve déjà : il ne coupe pas la route.
        const fx = v.x / pace, fz = v.z / pace, s = (at.x - h.x) * -fz + (at.z - h.z) * fx < 0 ? -1 : 1; goal.set(h.x + fx * LEAD.ahead - fz * s * LEAD.side, 0, h.z + fz * LEAD.ahead + fx * s * LEAD.side); this.ctx.level().resolve(goal, 0.45); stop = 0.35;
      } else if (gap > LEAD.far) { goal.copy(h); stop = 2; }
      else if (gap < LEAD.near) { const k = gap > 0.05 ? 2.9 / gap : 0; goal.set(h.x + (k ? (at.x - h.x) * k : 2.9), 0, h.z + (at.z - h.z) * k); } else if (!this.moving) goal.copy(at);
    } else if (what === 'tient') stop = 0.75; else if (what === 'creuse') stop = 0.62;
    const left = Math.hypot(goal.x - at.x, goal.z - at.z); this.moving = left > (this.moving ? stop : stop + 0.35); this.there = !this.moving;
    // Il règle son allure sur le chemin qui reste, et sur celle du héros quand il l'accompagne.
    const want = !this.moving ? 0 : what === 'suit' ? Math.min(GAIT.top, Math.max(1.1, pace * 0.9 + (left - 0.6) * 1.5)) : what === 'tient' ? 6 : Math.min(5, 0.9 + left * 1.6);
    this.speed += (want - this.speed) * (1 - Math.exp(-(want > this.speed ? 5 : 9) * dt)); if (!this.moving && this.speed < 0.15) this.speed = 0;
    if (this.speed > 0 && left > 0.02) {
      this.ctx.level().steer(at, goal, this.dir); const face = Math.atan2(this.dir.x, this.dir.z), off = Math.abs(turn(this.yaw, face)); this.yaw += turn(this.yaw, face) * (1 - Math.exp(-7 * dt));
      // Il avance dans l'axe de son corps : jamais en crabe, et il ralentit pour tourner.
      const s = Math.min(left, this.speed * Math.max(0.15, Math.cos(Math.min(off, 1.45))) * dt); this.step.copy(at); at.x += Math.sin(this.yaw) * s; at.z += Math.cos(this.yaw) * s; this.ctx.level().resolve(at, 0.3); this.still = 0;
      const real = Math.hypot(at.x - this.step.x, at.z - this.step.z) / dt; this.quick = real > (this.quick ? GAIT.down : GAIT.up); this.play(this.quick ? 'Run' : 'Walk', 0.16); this.place(); this.m.mixer.update(dt * Math.min(2, real / (this.quick ? RUN : WALK))); return;
    }
    // Le Sourd lui marche dessus : il cède du terrain sans lâcher.
    if (what === 'tient' && left < 0.75) { const k = Math.min(0.75 - left, 3 * dt), x = left > 0.05 ? (at.x - goal.x) / left : -Math.sin(this.yaw), z = left > 0.05 ? (at.z - goal.z) / left : -Math.cos(this.yaw); at.x += x * k; at.z += z * k; this.ctx.level().resolve(at, 0.3); }
    this.still += dt; const at_ = what === 'suit' || what === 'assis' ? h : goal; if (what !== 'creuse' || this.clip !== 'Dig') this.yaw += turn(this.yaw, Math.atan2(at_.x - at.x, at_.z - at.z)) * (1 - Math.exp(-4 * dt));
    this.play(what === 'creuse' || what === 'tient' ? 'Dig' : this.still > (what === 'assis' ? 0.4 : 1.6) ? 'Sit' : 'Idle', 0.3); this.place(); this.m.mixer.update(dt);
  }
}
