/** Déplacement : accélération, saut, esquive, collisions, pas, balancement. Aucune allocation par image. */
import * as THREE from 'three';
import type { Ctx } from '../core/types';
import { HUSH } from '../core/hush';
import { clamp, damp } from '../core/math';
import { MOVE } from './tuning';

export interface MoveIntent { strafe: number; forward: number; run: boolean; factor: number; speed: number }

const next = new THREE.Vector3();

export class Movement {
  grounded = true;
  running = false;
  /** 0 à 1, part de la vitesse maximale : pilote balancement et animation. */
  pace = 0;
  /** Phase de foulée, en demi-pas ; chaque entier est un appui. */
  stride = 0;
  dodge = 0;
  dodgeSide = 0;
  /** L'esquive en cours passe entre les corps. */ slips = false; /** Part de la vitesse ordinaire. */ private reach = 1;
  invulnerable = 0;
  /** Enfoncement de la caméra à la réception d'un saut. */
  dip = 0;
  smoothY = 0;
  private vy = 0;
  private air = 0;
  private jumpWait = 0;
  private dodgeWait = 0;
  private readonly dodgeDir = new THREE.Vector3();
  private readonly stepEvent = { surface: 'stone' as ReturnType<ReturnType<Ctx['level']>['surfaceAt']>, run: false, soft: false };

  constructor(private readonly ctx: Ctx, readonly position: THREE.Vector3, readonly velocity: THREE.Vector3) {}

  reset(): void {
    this.velocity.set(0, 0, 0);
    this.vy = this.air = this.dodge = this.invulnerable = this.dip = this.pace = this.jumpWait = this.dodgeWait = 0;
    this.grounded = true; this.running = false; this.smoothY = this.position.y;
  }
  canJump(): boolean { return this.jumpWait <= 0 && this.dodge <= 0 && (this.grounded || this.air < MOVE.coyote); }
  /** L'esquive suivante peut partir plus tôt. */ hurry(wait: number): void { this.dodgeWait = Math.min(this.dodgeWait, wait); }
  jump(): void { this.vy = MOVE.jumpSpeed; this.grounded = false; this.air = MOVE.coyote; this.jumpWait = MOVE.jumpCooldown; }
  canDodge(): boolean { return this.dodgeWait <= 0 && this.grounded; }
  /** Direction prise au clavier ; sans touche, pas de côté opposé au précédent. `through` : droit devant, entre les corps. `reach` : portée, 1 d'ordinaire. */
  startDodge(strafe: number, forward: number, yaw: number, reach = 1, through = false): void {
    this.reach = reach; this.slips = through && forward > 0;
    if (!strafe && !forward) strafe = this.dodgeSide > 0 ? -1 : 1;
    // L'esquive est latérale : avancer ne fait que l'infléchir.
    if (this.slips) strafe *= 0.4; else if (forward > 0) { if (!strafe) strafe = this.dodgeSide > 0 ? -1 : 1; forward = 0.45; }
    const s = Math.sin(yaw), c = Math.cos(yaw);
    this.dodgeDir.set(-s * forward + c * strafe, 0, -c * forward - s * strafe).normalize();
    if (strafe) this.dodgeSide = strafe;
    this.dodge = MOVE.dodgeTime; this.dodgeWait = MOVE.dodgeCooldown; this.invulnerable = MOVE.dodgeInvulnerable;
  }
  shove(x: number, z: number): void { this.velocity.x += x; this.velocity.z += z; }

  update(dt: number, i: MoveIntent, yaw: number): void {
    const { position: p, velocity: v } = this;
    const level = this.ctx.level();
    this.jumpWait -= dt; this.dodgeWait -= dt; this.invulnerable = Math.max(0, this.invulnerable - dt);
    const len = Math.hypot(i.strafe, i.forward);
    let tx = 0, tz = 0;
    this.running = i.run && i.forward > 0 && this.dodge <= 0;
    const top = i.speed * i.factor * (this.running ? MOVE.runFactor : 1) * (i.forward < 0 ? MOVE.backFactor : 1);
    if (len > 0) {
      const s = Math.sin(yaw), c = Math.cos(yaw), f = i.forward / len, r = i.strafe / len;
      tx = (-s * f + c * r) * top; tz = (-c * f - s * r) * top;
    }
    if (this.dodge > 0) {
      const k = this.dodge / MOVE.dodgeTime, sp = MOVE.dodgeSpeed * this.reach * (0.35 + 0.65 * k);
      v.x = this.dodgeDir.x * sp; v.z = this.dodgeDir.z * sp;
      this.dodge = Math.max(0, this.dodge - dt);
    } else {
      const rate = !this.grounded ? MOVE.airAccel : len > 0 ? MOVE.accel : MOVE.brake;
      v.x = damp(v.x, tx, rate, dt); v.z = damp(v.z, tz, rate, dt);
    }
    // Pas de déplacement plus long que le rayon d'un coup : on ne traverse pas un mur sur une image lente.
    const steps = clamp(Math.ceil(Math.hypot(v.x, v.z) * dt / (MOVE.radius * 0.7)), 1, 6);
    const x0 = p.x, z0 = p.z;
    for (let n = 0; n < steps; n++) {
      p.x += v.x * dt / steps; p.z += v.z * dt / steps;
      this.separate();
      level.resolve(p, MOVE.radius);
    }
    const moved = Math.hypot(p.x - x0, p.z - z0);
    const real = dt > 0 ? moved / dt : 0;
    // Contre un mur, la vitesse retenue est celle réellement obtenue.
    const wanted = Math.hypot(v.x, v.z);
    if (wanted > 0.5 && real < wanted * 0.5) { const k = damp(1, real / wanted, 14, dt); v.x *= k; v.z *= k; }

    this.vertical(dt, level.heightAt(p.x, p.z));
    v.y = this.grounded ? 0 : this.vy;
    this.pace = damp(this.pace, this.grounded && this.dodge <= 0 ? clamp(real / Math.max(0.1, i.speed * MOVE.runFactor), 0, 1) : 0, 9, dt);
    if (this.grounded && this.dodge <= 0 && real > 0.6) {
      const before = Math.floor(this.stride);
      this.stride += moved / (this.running ? MOVE.strideRun : MOVE.strideWalk);
      if (Math.floor(this.stride) !== before) this.step();
    }
    this.dip = damp(this.dip, 0, 9, dt);
    this.smoothY = this.grounded ? damp(this.smoothY, p.y, 18, dt) : p.y;
  }
  private vertical(dt: number, ground: number): void {
    const p = this.position;
    if (this.grounded && p.y - ground > 0.45) { this.grounded = false; this.vy = 0; this.air = 0; }
    if (this.grounded) { p.y = ground; return; }
    this.air += dt;
    this.vy -= MOVE.gravity * dt;
    p.y += this.vy * dt;
    if (p.y > ground || this.vy > 0) return;
    this.dip = clamp(-this.vy * 0.022, 0, 0.2);
    this.smoothY = p.y;
    p.y = ground; this.vy = 0; this.grounded = true;
    this.step(); this.air = 0;
  }
  private step(): void {
    this.stepEvent.surface = this.ctx.level().surfaceAt(this.position.x, this.position.z);
    this.stepEvent.run = this.running; this.stepEvent.soft = this.air === 0 && Math.hypot(this.velocity.x, this.velocity.z) < HUSH;
    this.ctx.bus.emit('player:step', this.stepEvent);
  }
  /** Les corps se repoussent : on ne marche pas au travers d'un Sourd. */
  private separate(): void {
    if (this.slips && this.dodge > 0) return;
    const p = this.position, list = this.ctx.foes().list;
    for (let n = 0; n < list.length; n++) {
      const f = list[n];
      if (!f.alive || p.y > f.position.y + f.height) continue;
      next.subVectors(p, f.position); next.y = 0;
      const r = f.radius + MOVE.radius * 0.8, d = next.length();
      if (d >= r || d < 1e-4) continue;
      // Une esquive se faufile davantage.
      p.addScaledVector(next, (r - d) / d * (this.dodge > 0 ? 0.25 : 0.6));
    }
  }
}
