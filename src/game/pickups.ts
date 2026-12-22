/** Renommée (braises aimantées) et provisions laissées par les Sourds. */
import * as THREE from 'three';
import { modsOf } from '../core/mods';
import type { Ctx } from '../core/types';
import { PICKUP, XP_BY_KIND } from './balance';

interface Item { on: boolean; food: boolean; value: number; age: number; pull: number; ground: number; p: THREE.Vector3; v: THREE.Vector3 }
const m = new THREE.Matrix4(); const q = new THREE.Quaternion(); const e = new THREE.Euler(); const s = new THREE.Vector3(); const d = new THREE.Vector3();
const GRAVITY = 14;
/** Un élite vaut deux Sourds. */
const ELITE_XP = 2;

export class Pickups {
  private readonly items: Item[] = [];
  private readonly embers: THREE.InstancedMesh;
  private readonly food: THREE.InstancedMesh;
  private readonly glow: THREE.InstancedMesh;
  private readonly group = new THREE.Group();
  private calling = false;
  private readonly off: () => void;
  private readonly offBoss: () => void;

  constructor(private readonly ctx: Ctx, private readonly gain: (xp: number) => void) {
    // Au-delà de 1, la couleur passe dans le bloom : la braise luit sans lumière réelle.
    this.embers = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.075, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 1.25, 0.32) }), PICKUP.xpMax);
    this.food = new THREE.InstancedMesh(loaf(), new THREE.MeshStandardMaterial({ color: 0xb9763a, roughness: 0.85 }), PICKUP.foodMax);
    this.food.castShadow = true;
    this.glow = new THREE.InstancedMesh(
      new THREE.RingGeometry(0.34, 0.4, 28).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(0.7, 1.5, 0.7), transparent: true, opacity: 0.7, depthWrite: false }), PICKUP.foodMax);
    for (const k of [this.embers, this.food, this.glow]) { k.count = 0; k.frustumCulled = false; k.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.group.add(k); }
    this.off = ctx.bus.on('foe:death', (ev) => this.drop(XP_BY_KIND[ev.foe.kind] * (ev.foe.elite ? ELITE_XP : 1), ev.foe.position, ev.foe.height));
    const a = ctx.bus.on('boss:phase', (ev) => this.feed(ev.foe.position, ev.foe.height)), b = ctx.bus.on('boss:open', (ev) => { if (ev.why === 'bell') this.feed(ev.foe.position, ev.foe.height); });
    this.offBoss = () => { a(); b(); };
  }

  /** Une provision sûre à chaque phase du chef, et une pour qui brise sa cloche, même sous serment de disette. */
  private feed(at: THREE.Vector3, height: number): void { this.add(true, PICKUP.foodHeal, at, height); }
  private drop(xp: number, at: THREE.Vector3, height: number): void {
    // Quelques braises suffisent, même pour un chef.
    const n = Math.min(xp, 6);
    for (let i = 0; i < n; i++) this.add(false, Math.floor(xp / n) + (i < xp % n ? 1 : 0), at, height);
    const hp = this.ctx.player().hp / Math.max(1, this.ctx.stats().maxHp);
    if (this.ctx.rng() < (hp < PICKUP.lowHp ? PICKUP.foodChanceLow : PICKUP.foodChance) * modsOf(this.ctx).food) this.add(true, PICKUP.foodHeal, at, height);
  }

  private add(food: boolean, value: number, at: THREE.Vector3, height: number): void {
    let same = 0; let free: Item | null = null; let merge: Item | null = null; let best = Infinity;
    for (const i of this.items) {
      if (!i.on) { free = i; continue; }
      if (i.food !== food) continue;
      same++;
      const l = i.p.distanceToSquared(at);
      if (l < best) { best = l; merge = i; }
    }
    if (same >= (food ? PICKUP.foodMax : PICKUP.xpMax)) { if (merge && !food) merge.value += value; return; }
    if (!free) { free = { on: false, food, value, age: 0, pull: 0, ground: 0, p: new THREE.Vector3(), v: new THREE.Vector3() }; this.items.push(free); }
    const a = this.ctx.rng() * Math.PI * 2; const r = 0.8 + this.ctx.rng() * 1.6;
    free.on = true; free.food = food; free.value = value; free.age = 0; free.pull = 0;
    free.p.set(at.x, at.y + height * 0.5, at.z);
    free.v.set(Math.cos(a) * r, 3 + this.ctx.rng() * 1.6, Math.sin(a) * r);
    free.ground = at.y;
  }

  /** Fin de vague ou aube : tout ce qui reste au sol vient au héros. */
  callAll(): void { this.calling = true; }

  update(dt: number, time: number): void {
    if (this.group.parent !== this.ctx.scene) this.ctx.scene.add(this.group);
    const pl = this.ctx.player(); const level = this.ctx.level(); const hungry = pl.alive && pl.hp < this.ctx.stats().maxHp - 0.5;
    let left = false; let ne = 0; let nf = 0;
    for (let k = 0; k < this.items.length; k++) {
      const i = this.items[k] as Item;
      if (!i.on) continue;
      i.age += dt;
      d.set(pl.position.x - i.p.x, pl.position.y + (i.food ? 0.4 : 1) - i.p.y, pl.position.z - i.p.z);
      const flat = Math.hypot(d.x, d.z);
      // L'appel tient tant qu'il reste une braise, y compris celles qui viennent de tomber.
      if (!i.food) left = true;
      if (i.food) {
        if (hungry && i.age > 0.4 && flat < PICKUP.grab + 0.35) { this.take(i); continue; }
      } else if (pl.alive && i.age > 0.35) {
        if (i.pull > 0 || this.calling || flat < PICKUP.magnet) {
          // L'attraction accélère : la braise décolle, puis file vers la poitrine.
          i.pull += dt;
          const l = d.length(); const step = Math.min(l, (3 + i.pull * 26) * dt);
          if (l < PICKUP.grab) { this.take(i); continue; }
          i.p.addScaledVector(d, step / l);
        }
      }
      if (i.pull === 0) this.fall(i, dt, level.heightAt(i.p.x, i.p.z));
      const bob = i.pull > 0 ? 0 : Math.sin(time * 2.6 + k) * 0.05;
      if (i.food) {
        q.setFromEuler(e.set(0, time * 0.8 + k, 0));
        this.food.setMatrixAt(nf, m.compose(d.set(i.p.x, i.p.y + bob + 0.12, i.p.z), q, s.setScalar(1)));
        this.glow.setMatrixAt(nf++, m.compose(d.set(i.p.x, i.ground + 0.04, i.p.z), q, s.setScalar(1 + 0.12 * Math.sin(time * 3 + k))));
      } else {
        q.setFromEuler(e.set(time * 2 + k, time * 3 + k * 2, 0));
        this.embers.setMatrixAt(ne++, m.compose(d.set(i.p.x, i.p.y + bob, i.p.z), q, s.setScalar(Math.min(1.7, 0.8 + i.value * 0.12))));
      }
    }
    if (!left) this.calling = false;
    this.embers.count = ne; this.food.count = this.glow.count = nf;
    if (ne) this.embers.instanceMatrix.needsUpdate = true;
    if (nf) { this.food.instanceMatrix.needsUpdate = true; this.glow.instanceMatrix.needsUpdate = true; }
  }

  private fall(i: Item, dt: number, ground: number): void {
    i.ground = ground;
    const rest = ground + (i.food ? 0.1 : 0.32);
    if (i.v.y === 0 && i.p.y <= rest + 0.01) return;
    i.v.y -= GRAVITY * dt;
    i.p.addScaledVector(i.v, dt);
    this.ctx.level().resolve(i.p, 0.2);
    if (i.p.y > rest) return;
    i.p.y = rest;
    if (i.v.y < -2) { i.v.y *= -0.35; i.v.x *= 0.5; i.v.z *= 0.5; } else i.v.set(0, 0, 0);
  }

  private take(i: Item): void {
    i.on = false;
    this.ctx.bus.emit('pickup', { what: i.food ? 'food' : 'xp', at: i.p.clone() });
    // heal() applique lui-même la règle de soin de la nuit.
    if (i.food) this.ctx.player().heal(i.value); else this.gain(i.value);
  }

  clear(): void {
    for (const i of this.items) i.on = false;
    this.calling = false; this.embers.count = this.food.count = this.glow.count = 0;
    this.group.removeFromParent();
  }
  dispose(): void {
    this.off(); this.offBoss(); this.clear();
    for (const k of [this.embers, this.food, this.glow]) { k.geometry.dispose(); (k.material as THREE.Material).dispose(); k.dispose(); }
  }
}

/** Miche fendue : une sphère aplatie, creusée de trois entailles. */
function loaf(): THREE.BufferGeometry {
  const g = new THREE.SphereGeometry(0.17, 28, 18);
  const p = g.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i); const y = p.getY(i);
    const cut = y > 0.05 ? Math.max(0, Math.cos(x * 62)) ** 6 * 0.022 : 0;
    p.setXYZ(i, x * 1.35, Math.max(-0.07, y * 0.72) - cut, p.getZ(i));
  }
  g.computeVertexNormals();
  return g;
}
