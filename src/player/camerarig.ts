/**
 * Caméra du héros. Règle de confort : l'horizon ne penche jamais, même à la mort, et le champ de vision ne bouge pas tout seul.
 * Le poids des coups se lit dans l'arme, l'ennemi, le sang et le son ; la vue ne fait que tressaillir.
 */
import * as THREE from 'three';
import type { Ctx, Dir } from '../core/types';
import { clamp, damp } from '../core/math';
import { MOVE } from './tuning';
import type { Movement } from './movement';
import { Spring3 } from './spring';

const KICK: Record<Dir, readonly [number, number, number]> = {
  left: [0, 0.035, 0], right: [0, -0.035, 0], up: [0.05, 0, 0], down: [-0.055, 0, 0],
};
/** Écart maximal imposé à la visée, tous effets confondus (rad) : environ un demi-degré. */
export const VIEW_LIMIT = 0.009;
const cap = (v: number) => VIEW_LIMIT * Math.tanh(v / VIEW_LIMIT);

export class CameraRig {
  private trauma = 0;
  private readonly kick = new Spring3(120, 14);
  private fov = 0;
  /** Chute du héros : l'œil descend tout droit, le regard reste au joueur. */
  private fall = 0;
  private clock = 0;

  constructor(private readonly ctx: Ctx) { ctx.camera.rotation.order = 'YXZ'; }
  shake(power: number): void { this.trauma = clamp(this.trauma + power, 0, 1); }
  /** Accompagne le coup, sans jamais déplacer la visée réelle. */
  swing(dir: Dir, power: number): void { const k = KICK[dir]; this.kick.kick(k[0] * power, k[1] * power, k[2] * power); }
  /** Le bras s'arme : la tête part un peu à contre-sens. */
  windup(dir: Dir, power: number): void { this.swing(dir, -0.4 * power); }
  /** La lame mord : la vue bute à peine contre le sens du coup. */
  impact(dir: Dir, power: number): void {
    const k = KICK[dir];
    this.kick.kick(-k[0] * 1.5 * power - 0.02 * power, -k[1] * 1.5 * power, 0);
  }
  /** `angle` : provenance du coup, positive à gauche. */
  hurt(angle: number, power: number): void { this.kick.kick(0.07 * power * Math.cos(angle), -0.07 * power * Math.sin(angle), 0); }
  reset(): void { this.trauma = 0; this.fall = 0; this.kick.reset(); }

  update(dt: number, m: Movement, eye: THREE.Vector3, yaw: number, pitch: number, alive: boolean): void {
    const cam = this.ctx.camera, scale = this.ctx.settings.shake, sway = this.ctx.settings.sway ? 1 : 0;
    this.clock = (this.clock + dt) % 1000;
    this.trauma = Math.max(0, this.trauma - dt * 1.9);
    this.kick.update(dt);
    this.fall = damp(this.fall, alive ? 0 : 1, 3.2, dt);
    const n = this.trauma * this.trauma * scale * 0.012, t = this.clock * 30;
    const a = m.stride * Math.PI, bob = m.pace * (1 - this.fall) * sway, k = this.kick.value;
    const swayX = Math.cos(a) * 0.012 * bob;
    cam.position.set(
      eye.x + Math.cos(yaw) * swayX,
      eye.y - m.dip * (0.4 + 0.6 * sway) - Math.abs(Math.sin(a)) * 0.024 * bob - this.fall * (MOVE.eyeHeight - 0.32),
      eye.z - Math.sin(yaw) * swayX,
    );
    cam.rotation.set(
      clamp(pitch, -MOVE.pitchLimit, MOVE.pitchLimit) + cap(k.x * scale + n * (Math.sin(t) + Math.sin(t * 1.7 + 2)) * 0.6),
      yaw + cap(k.y * scale + n * (Math.sin(t * 1.13 + 1) + Math.sin(t * 2.1)) * 0.6),
      0,
    );
    this.fov = damp(this.fov, m.running ? 4 * m.pace * sway : 0, 8, dt);
    const fov = this.ctx.settings.fov + this.fov;
    if (Math.abs(cam.fov - fov) > 0.01) { cam.fov = fov; cam.updateProjectionMatrix(); }
    cam.updateMatrixWorld();
  }
}
