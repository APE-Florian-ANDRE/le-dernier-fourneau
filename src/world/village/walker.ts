/** Un corps qui se déplace au sol à l'allure exacte de son clip : ses pieds ne glissent pas. */
import * as THREE from 'three';
import { heightAt } from './plan';

/** Rend la direction à suivre pour contourner les murs. */
export type Steer = (from: THREE.Vector3, to: THREE.Vector3, out: THREE.Vector3) => THREE.Vector3;
/** À vol d'oiseau, faute de plan. */
export const straight: Steer = (a, b, out) => { const x = b.x - a.x, z = b.z - a.z, l = Math.hypot(x, z); return l < 1e-4 ? out.set(0, 0, 0) : out.set(x / l, 0, z / l); };
export const turn = (from: number, to: number): number => Math.atan2(Math.sin(to - from), Math.cos(to - from));
/** Un corps qui en gêne un autre ; le héros en est repoussé. */
export interface Body { readonly at: THREE.Vector3; readonly r: number }
const dir = new THREE.Vector3(), to = new THREE.Vector3();
/** Distance où l'on s'écarte d'un autre. */
const ROOM = 1.05;

export class Walker implements Body {
  yaw = 0; /** Cadence du clip de marche, 1 : celle d'origine ; 0 : à l'arrêt. */ pace = 0;
  constructor(readonly root: THREE.Object3D, readonly speed: number, readonly r: number, private steer: Steer) {}
  get at(): THREE.Vector3 { return this.root.position; }
  put(x: number, z: number, yaw: number): void { this.root.position.set(x, heightAt(x, z), z); this.yaw = yaw; this.root.rotation.y = yaw; this.pace = 0; }
  /** Tourne sur place vers un cap. */
  face(yaw: number, dt: number, quick = 4.2): void { this.yaw += turn(this.yaw, yaw) * (1 - Math.exp(-quick * dt)); this.root.rotation.y = this.yaw; }
  /** Avance vers le but ; vrai une fois arrivé. `hurry` : cadence voulue. */
  go(x: number, z: number, dt: number, others: readonly Body[] = [], hurry = 1): boolean {
    const p = this.root.position, d = Math.hypot(x - p.x, z - p.z); if (d < 0.07) { this.pace = 0; return true; }
    this.steer(p, to.set(x, p.y, z), dir);
    if (d > 0.6) for (const o of others) {
      if (o === this) continue; const ax = p.x - o.at.x, az = p.z - o.at.z, a = Math.hypot(ax, az);
      // On contourne par la droite : deux passants face à face ne se bloquent pas.
      if (a < ROOM && a > 1e-3) { const k = (1 - a / ROOM) * 1.6; dir.x += (ax / a - az / a * 0.8) * k; dir.z += (az / a + ax / a * 0.8) * k; }
    }
    const want = Math.atan2(dir.x, dir.z), off = Math.abs(turn(this.yaw, want)); this.face(want, dt, 5.5);
    // Dans un virage serré, on ralentit d'abord ; on ralentit aussi pour s'arrêter.
    const goal = hurry * Math.max(0.12, Math.cos(Math.min(off, 1.5))) * Math.min(1, 0.4 + d); this.pace += (goal - this.pace) * (1 - Math.exp(-7 * dt));
    const l = Math.hypot(dir.x, dir.z) || 1, s = Math.min(d, this.speed * this.pace * dt);
    p.x += (dir.x / l) * s; p.z += (dir.z / l) * s; p.y = heightAt(p.x, p.z);
    return false;
  }
}
/** Repousse un point hors des corps ; vrai s'il a bougé. */
export function shove(bodies: readonly Body[], pos: THREE.Vector3, radius: number): boolean {
  let moved = false;
  for (const b of bodies) {
    const dx = pos.x - b.at.x, dz = pos.z - b.at.z, m = b.r + radius, d = Math.hypot(dx, dz); if (d >= m) continue;
    moved = true; if (d > 1e-4) { pos.x = b.at.x + (dx / d) * m; pos.z = b.at.z + (dz / d) * m; } else pos.x += m;
  }
  return moved;
}
