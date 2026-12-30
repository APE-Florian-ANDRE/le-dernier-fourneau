/** La table du conseil : dressée entre le foyer et l'arrivée, le temps du vote. Un caillou de plus dans une jatte se voit tomber. */
import * as THREE from 'three';
import type { Ctx, ModelId } from '../../core/types';
import type { PropAt } from '../build/props';
import { heightAt, local } from './plan';

export const COUNCIL_AT = { x: -6.4, z: 6.6, ry: 0.87, radius: 2.1 } as const;
export const COUNCIL_LABEL = 'Voir la table du conseil';
export const councilModels: readonly ModelId[] = ['p_conseil', 'p_caillou'];
/** Un tréteau de chaque côté : on n'y passe pas. */
export const councilSolids = (): { x: number; z: number; r: number }[] => [-0.42, 0, 0.42].map((lx) => { const [x, z] = local(COUNCIL_AT, lx, 0); return { x, z, r: 0.38 }; });
export const councilTable = (): PropAt => ({ x: COUNCIL_AT.x, y: heightAt(COUNCIL_AT.x, COUNCIL_AT.z), z: COUNCIL_AT.z, ry: COUNCIL_AT.ry });
/** Jattes dans le repère de la table : la noire à droite, la claire à gauche. */
const BOWL_X = [0.4, -0.4], BOWL_Z = 0.02, FLOOR = 0.758, MOST = 7, EVERY = 0.32, FALL = 0.16, HIGH = 0.3;

/** Les cailloux : posés d'emblée si le vote est passé, sinon un à un. */
export class Pebbles {
  readonly group = new THREE.Group(); private readonly bowls: THREE.Object3D[][]; private readonly shown: [number, number] = [0, 0]; private wait = 0; private fall: { o: THREE.Object3D; y: number; t: number } | null = null;
  constructor(private readonly ctx: Ctx) {
    this.bowls = BOWL_X.map((bx) => Array.from({ length: MOST }, (_, i) => {
      const { root } = ctx.assets.spawn('p_caillou'), a = i * 1.047 + 0.3, r = i ? 0.054 : 0, y = FLOOR + (i ? 0.007 : 0); root.position.set(bx + Math.cos(a) * r, y, BOWL_Z + Math.sin(a) * r); root.rotation.y = i * 2.3; root.scale.setScalar(0.92 + ((i * 3) % 5) * 0.04); root.visible = false; this.group.add(root); return root;
    }));
    const t = councilTable(); this.group.position.set(t.x, t.y, t.z); this.group.rotation.y = t.ry!; const n = this.goal; for (const b of [0, 1] as const) while (this.shown[b] < n[b]) this.next(b).visible = true;
  }
  private get goal(): readonly [number, number] { return this.ctx.council?.() ?? [0, 0]; }
  private next(b: 0 | 1): THREE.Object3D { return this.bowls[b]![this.shown[b]++]!; }
  update(dt: number): void {
    const { fall } = this; if (fall) { fall.t = Math.min(FALL, fall.t + dt); const k = fall.t / FALL; fall.o.position.y = fall.y + HIGH * (1 - k * k); if (k === 1) { this.fall = null; this.ctx.bus.emit('village:act', { what: 'pebble' }); } }
    this.wait -= dt; if (this.wait > 0 || this.fall) return;
    const n = this.goal, left0 = n[0] - this.shown[0], left1 = n[1] - this.shown[1]; if (left0 <= 0 && left1 <= 0) return;
    const b = left0 >= left1 ? 0 : 1, o = this.next(b), y = o.position.y; o.position.y = y + HIGH; o.visible = true; this.fall = { o, y, t: 0 }; this.wait = EVERY;
  }
}
