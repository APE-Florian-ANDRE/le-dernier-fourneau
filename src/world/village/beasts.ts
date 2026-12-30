/** Bêtes de Val-Tison : Suie, le chien qui suit Tobin, et quelques corbeaux qui s'envolent quand on approche. */
import * as THREE from 'three';
import { mulberry32 } from '../../core/math';
import type { Ctx, Interactable, ModelInstance } from '../../core/types';
import { WEATHER, type Air } from '../../core/weather';
import { NOON } from './npcs';
import { heightAt } from './plan';
import { crowsOut, dogAt, LEFT_AT, PERCHES } from './routine';
import { straight, Walker, type Body, type Steer } from './walker';

const eye = new THREE.Vector3();
/** Vitesse du clip Walk du chien (tools/blender/models/a_chien.py). */
export const TROT = 1.1;
const PAT = 1.45;
type DogClip = 'Idle' | 'Walk' | 'Sit' | 'Lie';
class Dog {
  readonly m: ModelInstance; readonly w: Walker; readonly spot: Interactable; private clip: DogClip | null = null; private going = false; private still = 0; private hour = NaN;
  constructor(ctx: Ctx, steer: Steer, private master: Body) {
    this.m = ctx.assets.spawn('a_chien'); this.w = new Walker(this.m.root, TROT, 0.3, steer);
    this.spot = { id: 'chien', label: 'Caresser Suie', position: this.w.at, radius: PAT };
  }
  private play(c: DogClip, fade = 0.4): void { if (c !== this.clip) { this.clip = c; this.m.play(c, { fade }); } }
  update(dt: number, hour: number, air: Readonly<Air>, bodies: readonly Body[], lost: 0 | 1 | null = null): void {
    const { w, master } = this, den = lost !== null ? LEFT_AT[lost]! : dogAt(hour, air), p = w.at, jump = !(Math.abs(hour - this.hour) < 0.4); this.hour = hour;
    // Au pied de Tobin, du côté où il se trouve déjà : il ne lui passe pas dans les jambes.
    let gx = den ? den.at[0] : p.x, gz = den ? den.at[1] : p.z; const far = Math.hypot(master.at.x - p.x, master.at.z - p.z);
    if (!den && (jump || far > (this.going ? 1.25 : 2.6))) { gx = master.at.x; gz = master.at.z; }
    if (jump) { if (den) w.put(gx, gz, den.yaw); else w.put(master.at.x - 0.9, master.at.z + 0.95, 0.6); this.going = false; this.still = 4; this.play(den ? 'Lie' : 'Sit', 0); }
    const hero = Math.hypot(eye.x - p.x, eye.z - p.z), away = Math.hypot(gx - p.x, gz - p.z), met = hero < (this.going ? 1.5 : 2);
    this.going = !jump && !met && away > (den ? 0.1 : 0.01);
    if (this.going) {
      this.still = 0; if (w.go(gx, gz, dt, bodies, away > 3 ? 1.45 : 1)) this.going = false; this.play('Walk', 0.25);
    } else {
      w.pace = 0; this.still += dt; const lie = den && away < 0.2;
      if (met && !lie) w.face(Math.atan2(eye.x - p.x, eye.z - p.z), dt, 3); else if (den && away < 0.2) w.face(den.yaw, dt, 2);
      this.play(lie ? (this.still > 1.2 ? 'Lie' : 'Idle') : this.still > (met ? 0.6 : 2.4) ? 'Sit' : 'Idle');
    }
    if (hero < 40) this.m.mixer.update(this.clip === 'Walk' ? dt * w.pace : dt);
  }
}

/** Distances : le corbeau s'envole, puis ose revenir. */
const SCARE = 5.2, SAFE = 12, FLIGHT = 3.2;
type CrowState = 'pose' | 'part' | 'loin' | 'revient';
class Crow {
  readonly ground: ModelInstance; readonly wings: ModelInstance; state: CrowState = 'loin'; private t = 0; private wait: number; private clip = 'Idle'; private far = new THREE.Vector3(); private readonly home: THREE.Vector3; private yaw: number;
  constructor(ctx: Ctx, at: readonly [number, number], private rnd: () => number) {
    this.ground = ctx.assets.spawn('a_corbeau'); this.wings = ctx.assets.spawn('a_corbeau_vol'); this.home = new THREE.Vector3(at[0], heightAt(at[0], at[1]), at[1]);
    this.yaw = rnd() * 6.28; this.wait = 2 + rnd() * 3; this.ground.root.position.copy(this.home); this.ground.play('Idle', { fade: 0 }); this.wings.play('Fly', { fade: 0 }); this.show();
  }
  private show(): void { this.ground.root.visible = this.state === 'pose'; this.wings.root.visible = this.state === 'part' || this.state === 'revient'; this.ground.root.rotation.y = this.yaw; }
  /** Déjà là, sans l'avoir vu venir. */
  put(out: boolean): void { this.state = out ? 'pose' : 'loin'; this.t = 0; this.show(); }
  /** Fuit à l'opposé d'un point, en prenant de la hauteur. */
  flee(x: number, z: number): void {
    const a = Math.atan2(this.home.x - x, this.home.z - z) + (this.rnd() - 0.5) * 0.9, r = 17 + this.rnd() * 5;
    this.far.set(this.home.x + Math.sin(a) * r, this.home.y + 13 + this.rnd() * 4, this.home.z + Math.cos(a) * r); this.state = 'part'; this.t = 0; this.show();
  }
  get startled(): boolean { return this.state === 'pose' && Math.hypot(eye.x - this.home.x, eye.z - this.home.z) < SCARE; }
  get at(): THREE.Vector3 { return this.home; }
  update(dt: number, out: boolean): void {
    this.t += dt; const { state } = this;
    if (state === 'pose') {
      if (!out) { this.flee(eye.x, eye.z); return; }
      if ((this.wait -= dt) <= 0) { const peck = this.clip === 'Idle'; this.clip = peck ? 'Peck' : 'Idle'; this.wait = peck ? 2.95 : 2 + this.rnd() * 5; this.ground.play(this.clip, { fade: 0.2, restart: true }); }
      this.ground.mixer.update(dt); return;
    }
    if (state === 'loin') {
      if (this.t > 26 && out && Math.hypot(eye.x - this.home.x, eye.z - this.home.z) > SAFE) { this.state = 'revient'; this.t = 0; this.show(); } else if (this.t > 26) this.t = 20 + this.rnd() * 5;
      return;
    }
    const back = state === 'revient', k = Math.min(1, this.t / FLIGHT), q = back ? (1 - k) ** 1.5 : k ** 1.5, p = this.wings.root.position, x = p.x, y = p.y, z = p.z;
    p.lerpVectors(this.home, this.far, q); p.y = this.home.y + (this.far.y - this.home.y) * Math.sin((q * Math.PI) / 2);
    if (this.t > dt) { const h = Math.hypot(p.x - x, p.z - z); if (h > 1e-5) this.wings.root.rotation.set(-Math.atan2(p.y - y, h) * 0.55, Math.atan2(p.x - x, p.z - z), 0, 'YXZ'); }
    this.wings.mixer.update(dt * (back ? 0.75 : 1.15));
    if (k >= 1) { if (back) this.yaw = this.wings.root.rotation.y; this.state = back ? 'pose' : 'loin'; this.t = 0; this.wait = 0.8; this.clip = 'Peck'; this.show(); }
  }
}

export class Beasts {
  readonly group = new THREE.Group(); readonly interactables: Interactable[]; readonly bodies: Body[]; private dog: Dog; private crows: Crow[]; private hour = NaN; private startle: { c: Crow; in: number }[] = [];
  constructor(private ctx: Ctx, master: Body, steer: Steer = straight) {
    this.group.userData.shared = true; const rnd = mulberry32(77);
    this.dog = new Dog(ctx, steer, master); this.crows = PERCHES.map((p) => new Crow(ctx, p, rnd)); this.group.add(this.dog.m.root); for (const c of this.crows) this.group.add(c.ground.root, c.wings.root);
    this.interactables = [this.dog.spot]; this.bodies = [this.dog.w]; this.update(0, []);
  }
  update(dt: number, folk: readonly Body[]): void {
    const { ctx, crows } = this; ctx.camera.getWorldPosition(eye);
    const hour = ctx.hour?.() ?? NOON, air = WEATHER[ctx.weather?.() ?? 'calme'], out = crowsOut(hour, air), jump = !(Math.abs(hour - this.hour) < 0.4); this.hour = hour;
    this.dog.update(dt, hour, air, folk, this.ctx.strayed?.() ?? null);
    if (jump) for (const c of crows) c.put(out && Math.hypot(eye.x - c.at.x, eye.z - c.at.z) > SCARE);
    for (const c of crows) if (c.startled && !this.startle.some((s) => s.c === c)) {
      // L'un part, ses voisins le suivent aussitôt.
      for (const [i, o] of crows.entries()) if (o.state === 'pose' && Math.hypot(o.at.x - c.at.x, o.at.z - c.at.z) < 4 && !this.startle.some((s) => s.c === o)) this.startle.push({ c: o, in: o === c ? 0 : 0.12 + i * 0.05 });
      ctx.bus.emit('village:life', { what: 'envol', at: c.at });
    }
    this.startle = this.startle.filter((s) => { if ((s.in -= dt) > 0) return true; if (s.c.state === 'pose') s.c.flee(eye.x, eye.z); return false; });
    for (const c of crows) c.update(dt, out);
  }
  dispose(): void { this.dog.m.mixer.stopAllAction(); for (const c of this.crows) { c.ground.mixer.stopAllAction(); c.wings.mixer.stopAllAction(); } }
}
