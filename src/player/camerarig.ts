/** Caméra du héros : œil, balancement discret, secousses, inclinaisons, champ de vision, chute à la mort. */
import * as THREE from 'three';
import type { Ctx, Dir } from '../core/types';
import { clamp, damp } from '../core/math';
import { MOVE } from './tuning';
import type { Movement } from './movement';
import { Spring3 } from './spring';

const KICK: Record<Dir, readonly [number, number, number]> = {
  left: [0, 0.16, 0.3], right: [0, -0.16, -0.3], up: [0.22, 0, 0], down: [-0.26, 0, 0],
};

export class CameraRig {
  private trauma = 0;
  private readonly kick = new Spring3(120, 14);
  private lean = 0;
  private fov = 0;
  private fall = 0;
  private clock = 0;

  constructor(private readonly ctx: Ctx) { ctx.camera.rotation.order = 'YXZ'; }
  shake(power: number): void { this.trauma = clamp(this.trauma + power, 0, 1); }
  /** Accompagne le coup, sans jamais déplacer la visée réelle. */
  swing(dir: Dir, power: number): void { const k = KICK[dir]; this.kick.kick(k[0] * power, k[1] * power, k[2] * power); }
  /** `angle` : provenance du coup, positive à gauche. */
  hurt(angle: number, power: number): void { this.kick.kick(0.5 * power * Math.cos(angle), 0, -0.9 * power * Math.sin(angle)); }
  reset(): void { this.trauma = 0; this.fall = 0; this.lean = 0; this.kick.reset(); }

  update(dt: number, m: Movement, eye: THREE.Vector3, yaw: number, pitch: number, side: number, draw: number, alive: boolean, zoom: number): void {
    const cam = this.ctx.camera, scale = this.ctx.settings.shake;
    this.clock = (this.clock + dt) % 1000;
    this.trauma = Math.max(0, this.trauma - dt * 1.9);
    this.kick.update(dt);
    this.lean = damp(this.lean, clamp(side, -1, 1) * 0.011 + (m.dodge > 0 ? m.dodgeSide * 0.05 : 0), 9, dt);
    this.fall = damp(this.fall, alive ? 0 : 1, 3.2, dt);
    const n = this.trauma * this.trauma * scale * 0.05, t = this.clock * 38;
    const a = m.stride * Math.PI, bob = m.pace * (1 - this.fall) * (0.4 + 0.6 * scale), k = this.kick.value;
    const swayX = Math.cos(a) * 0.012 * bob;
    cam.position.set(
      eye.x + Math.cos(yaw) * swayX,
      eye.y - m.dip - Math.abs(Math.sin(a)) * 0.024 * bob - this.fall * (MOVE.eyeHeight - 0.32),
      eye.z - Math.sin(yaw) * swayX,
    );
    cam.rotation.set(
      clamp(pitch, -MOVE.pitchLimit, MOVE.pitchLimit) + k.x * scale + n * (Math.sin(t) + Math.sin(t * 1.7 + 2)) * 0.6 + this.fall * 0.25,
      yaw + k.y * scale + n * (Math.sin(t * 1.13 + 1) + Math.sin(t * 2.1)) * 0.6,
      -this.lean + k.z * scale + n * Math.sin(t * 0.9 + 4) + this.fall * 1.05,
    );
    this.fov = damp(this.fov, (m.running ? 4 * m.pace : 0) - draw * zoom, 8, dt);
    const fov = this.ctx.settings.fov + this.fov;
    if (Math.abs(cam.fov - fov) > 0.01) { cam.fov = fov; cam.updateProjectionMatrix(); }
    cam.updateMatrixWorld();
  }
}
