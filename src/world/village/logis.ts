/** Qui a reçu la clé de la maison de l'entrée : son corps sur le seuil, et ce qu'il y a posé. */
import * as THREE from 'three';
import type { Ctx, Interactable, ModelId, NpcClip, TenantId } from '../../core/types';
import type { PropId } from '../build/props';
import type { Materials } from '../build/materials';
import { heightAt, HOUSES, local } from './plan';
import { Walker, straight, type Body } from './walker';

/** Rang de la maison dans le plan, la première en entrant. */
export const HOME = 5;
const h = HOUSES[HOME]!, front = h.d / 2;
/** Sur le côté de la porte, face à la place : on frappe encore sans le gêner. */
export const STAND = local(h, -0.95, front + 1.15);
interface Goods { prop: PropId; x: number; z: number; ry: number; solid: number; scale?: number }
const at = (prop: PropId, lx: number, out: number, ry: number, solid: number, scale?: number): Goods => { const [x, z] = local(h, lx, front + out); return { prop, x, z, ry: h.ry + ry, solid, scale }; };
export const GOODS: Readonly<Record<TenantId, readonly Goods[]>> = {
  aubin: [at('p_ratelier', -2.5, 0.75, 0, 0.75)],
  mathurin: [at('p_ferraille', -3, 1, 0.3, 0.3, 1.7), at('p_cuir', -2.4, 1.05, -0.2, 0.25, 1.4), at('p_resine', -1.85, 1, 0.5, 0.2, 2.4), at('p_wagonnet', -4.3, 1.1, 0.35, 0.75)],
  thecle: [at('p_lanterne', -2.1, 1.2, 0, 0.14), at('p_lanterne', 2.3, 1.2, Math.PI, 0.14)],
};
/** Modèles que l'habitant demande en plus de ceux du village. */
export const goodsOf = (who: TenantId): ModelId[] => [`n_${who}`, ...new Set(GOODS[who].map((g) => g.prop as ModelId))];
const LABELS: Readonly<Record<TenantId, string>> = { aubin: 'Parler à Aubin', mathurin: 'S’approcher de Mathurin', thecle: 'Parler à Thècle' };
/** La feuille clouée à hauteur d'yeux, et la clé dessous, engagée dans la serrure. */
export function notice(ctx: Ctx, mats: Materials): { sheet: THREE.Group; key: THREE.Object3D } {
  const g = new THREE.Group(), door = h.w * 0.12, face = front + 0.155; g.position.set(h.x, heightAt(h.x, h.z) - 0.1, h.z); g.rotation.y = h.ry;
  const put = (mat: string, w: number, t: number, d: number, x: number, y: number, z: number, tilt = 0): void => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, t, d), mats.get(mat)); o.position.set(door + x, y, face + z); o.rotation.z = tilt; o.castShadow = o.receiveShadow = true; g.add(o); };
  put('papier', 0.3, 0.38, 0.008, -0.08, 1.36, 0, 0.05); put('fer', 0.025, 0.025, 0.03, -0.09, 1.52, 0.008);
  for (let i = 0; i < 6; i++) put('ombre', 0.13 + ((i * 5) % 3) * 0.045, 0.009, 0.004, -0.1 + ((i * 5) % 3) * 0.02, 1.455 - i * 0.043, 0.005, 0.05);
  put('fer', 0.12, 0.17, 0.02, 0.36, 0.93, 0);
  const { root } = ctx.assets.spawn('p_cle'); const [x, z] = local(h, door + 0.36, face + 0.06); root.position.set(x, g.position.y + 0.93, z); root.rotation.set(0, h.ry + Math.PI / 2, 0); return { sheet: g, key: root };
}
const NOTICE = 6.5, LEAVE = 8, CHAT = 3.1, FORGET = 24, SEEN = 40, eye = new THREE.Vector3();

export class Resident {
  readonly body: Body; readonly spot: Interactable; private readonly m; private readonly w: Walker; private clip: NpcClip = 'Talk'; private left = 0; private near = false; private met = false;
  constructor(private readonly ctx: Ctx, who: TenantId) {
    this.m = ctx.assets.spawn(`n_${who}`); this.w = new Walker(this.m.root, 1, 0.38, straight); this.w.put(STAND[0], STAND[1], h.ry); this.body = this.w;
    this.spot = { id: 'logis', label: LABELS[who], position: new THREE.Vector3(STAND[0], heightAt(STAND[0], STAND[1]), STAND[1]), radius: 2.2 }; this.loop('Idle', 0); this.m.mixer.update(0.7);
  }
  get root(): THREE.Object3D { return this.m.root; }
  private loop(c: NpcClip, fade = 0.35): void { if (c !== this.clip) { this.clip = c; this.m.play(c, { fade }); } }
  update(dt: number): void {
    this.ctx.camera.getWorldPosition(eye); const { w, m } = this, dx = eye.x - w.at.x, dz = eye.z - w.at.z, d = Math.hypot(dx, dz); if (d > FORGET) this.met = false; if (d > SEEN) return;
    this.near = d < (this.near ? LEAVE : NOTICE); this.left -= dt; w.face(this.near ? Math.atan2(dx, dz) : h.ry, dt);
    if (this.near && !this.met && this.left <= 0) { this.met = true; const hi = m.clips.find((c) => c.name === 'Greet'); if (hi) { this.left = hi.duration - 0.25; this.clip = 'Greet'; m.play('Greet', { fade: 0.25, loop: false, restart: true }); } }
    if (this.left <= 0) this.loop(d < (this.clip === 'Talk' ? CHAT + 0.6 : CHAT) ? 'Talk' : 'Idle');
    m.mixer.update(dt);
  }
  dispose(): void { this.m.mixer.stopAllAction(); }
}
