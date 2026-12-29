/** La corneille du chemin : posée sur une lanterne, sur son nid ou dans la neige, puis en vol jusqu'au perchoir suivant. Elle ne disparaît jamais sous les yeux. */
import * as THREE from 'three';
import type { Ctx, ModelInstance } from '../../core/types';
import { heightAt, LANTERNS } from '../chemin/plan';

/** Un peu grandie, pour la suivre du regard d'une lanterne à l'autre. */
const SIZE = 1.35;
/** Mètres : bout du poteau, bord du nid. */
const POST = 2.268, RIM = 1.03;
/** Mètres par seconde, et secondes pour s'élancer et se poser. */
const SPEED = 8.5, LAUNCH = 0.9;
type At = readonly [x: number, z: number];

export class Corneille {
  private readonly ground: ModelInstance; private readonly wings: ModelInstance; private readonly from = new THREE.Vector3(); private readonly to = new THREE.Vector3(); private readonly was = new THREE.Vector3();
  private state: 'absente' | 'posee' | 'vole' | 'part' = 'absente'; private t = 0; private time = 1; private yaw = 0; private wait = 2; private clip: 'Idle' | 'Peck' = 'Idle';
  /** Ce qui brille : une fois dans le bec du corps posé, une fois dans celui du corps en vol. */ private readonly loot: THREE.Object3D[];
  constructor(private readonly ctx: Ctx, group: THREE.Object3D, private readonly origin: At, private readonly nest: () => At | null) {
    this.ground = ctx.assets.spawn('a_corbeau'); this.wings = ctx.assets.spawn('a_corbeau_vol');
    for (const m of [this.ground, this.wings]) { m.root.scale.multiplyScalar(SIZE); group.add(m.root); }
    this.loot = ([[this.ground, 'tete', 0.3, 0.262], [this.wings, 'corps', 0.205, 0.325]] as const).map(([m, bone, y, z]) => { const { root } = ctx.assets.spawn('p_medaille'); root.scale.multiplyScalar(0.55); root.position.set(0, y - 0.03, z); root.rotation.set(1.35, 0, 0); m.root.add(root); m.root.updateMatrixWorld(true); m.root.getObjectByName(bone)?.attach(root); return root; }); this.carry(false);
    this.ground.play('Idle', { fade: 0 }); this.wings.play('Fly', { fade: 0 }); this.show();
  }
  private carry(on: boolean): void { for (const o of this.loot) o.visible = on; }
  private show(): void { this.ground.root.visible = this.state === 'posee'; this.wings.root.visible = this.state === 'vole' || this.state === 'part'; }
  private perch([x, z]: At, out: THREE.Vector3): void {
    const n = this.nest(), up = LANTERNS.some(([a, b]) => Math.hypot(a - x, b - z) < 0.05) ? POST : n && Math.hypot(n[0] - x, n[1] - z) < 0.05 ? RIM : 0;
    // Au nid, elle se tient sur le bord ; dans la neige, un rien enfoncée.
    out.set(x + (up === RIM ? 0.2 : 0), heightAt(x, z) + up, z);
  }
  /** Va se poser là, ou s'en va pour de bon. Rend la durée du vol, en secondes. */
  go(at: At | null, fly: boolean): number {
    if (!fly || (this.state === 'absente' && !at)) {
      this.carry(!!at && LANTERNS.some(([a, b]) => Math.hypot(a - at[0], b - at[1]) < 0.05)); this.state = at ? 'posee' : 'absente'; if (at) { this.perch(at, this.to); this.ground.root.position.copy(this.to); this.yaw = Math.atan2(7 - at[0], 29.5 - at[1]); this.ground.root.rotation.y = this.yaw; } this.show(); return 0;
    }
    const { root } = this.state === 'vole' || this.state === 'part' ? this.wings : this.ground;
    if (at) { this.perch(at, this.to); if (this.state === 'absente') this.from.set(this.to.x + 14, this.to.y + 11, this.to.z - 12); else this.from.copy(root.position); }
    else { this.from.copy(root.position); this.to.set(this.from.x + 16, this.from.y + 15, this.from.z - 18); }
    const crowd = { x: this.from.x + this.origin[0], y: this.from.y, z: this.from.z + this.origin[1] }; this.ctx.bus.emit('village:life', { what: 'envol', at: crowd }); this.ctx.bus.emit('village:life', { what: 'corbeau', at: crowd });
    this.state = at ? 'vole' : 'part'; this.t = 0; this.time = LAUNCH + this.from.distanceTo(this.to) / SPEED; this.wings.root.position.copy(this.from); this.was.copy(this.from); this.show(); return this.time;
  }
  update(dt: number, ex: number, ez: number): void {
    if (this.state === 'absente') return;
    if (this.state === 'posee') {
      const { root } = this.ground, want = Math.atan2(ex - root.position.x, ez - root.position.z);
      // Elle regarde qui vient, et pique du bec entre deux regards.
      this.yaw += Math.atan2(Math.sin(want - this.yaw), Math.cos(want - this.yaw)) * (1 - Math.exp(-3 * dt)); root.rotation.y = this.yaw;
      if ((this.wait -= dt) <= 0) { this.clip = this.clip === 'Idle' ? 'Peck' : 'Idle'; this.wait = this.clip === 'Peck' ? 2.95 : 5; this.ground.play(this.clip, { fade: 0.2, restart: true }); }
      this.ground.mixer.update(dt); return;
    }
    this.t += dt; const k = Math.min(1, this.t / this.time), q = k * k * (3 - 2 * k), p = this.wings.root.position, last = this.was.copy(p);
    p.lerpVectors(this.from, this.to, q); if (this.state === 'vole') p.y += Math.sin(q * Math.PI) * (1.6 + this.from.distanceTo(this.to) * 0.09);
    const h = Math.hypot(p.x - last.x, p.z - last.z); if (h > 1e-5) { this.yaw = Math.atan2(p.x - last.x, p.z - last.z); this.wings.root.rotation.set(-Math.atan2(p.y - last.y, h) * 0.5, this.yaw, 0, 'YXZ'); }
    this.wings.mixer.update(dt * (k > 0.8 ? 1.3 : 1.05));
    if (k >= 1) { if (this.state === 'vole') { this.state = 'posee'; this.ground.root.position.copy(this.to); this.ground.root.rotation.y = this.yaw; this.wait = 1.5; const n = this.nest(); if (n && Math.hypot(n[0] - this.to.x, n[1] - this.to.z) < 0.5) this.carry(false); } else this.state = 'absente'; this.show(); }
  }
}
