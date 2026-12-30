/** Halage d'Ilse : la chaîne part droit devant, s'accroche à ceux qu'elle croise, et les ramène au bout du fer. */
import * as THREE from 'three';
import { isChief } from '../core/chief';
import type { Ctx, Foe, SkillUse } from '../core/types';
import { Chain } from './chain';
import { blow } from './combo';
import { bearing } from './guard';
import { ACCENT, HAUL } from './tuning';

/** Ce que fait la prise. `far` : part de la portée ordinaire. */
export interface Grip { damage: number; stagger: number; far?: number }
/** La même prise, avec l'accent du héros. */
export function clasp({ damage, stagger }: Grip, use?: SkillUse): Grip {
  const a = ACCENT.chaine;
  return use === 'foule' ? { damage: damage * a.foule.damage, stagger: stagger * a.foule.stagger } : use === 'entree' ? { damage, stagger: stagger * a.entree.stagger, far: a.entree.reach } : { damage, stagger };
}
export type Cast = 'droit' | 'rafle' | 'treuil';
const from = new THREE.Vector3(), to = new THREE.Vector3(), fist = new THREE.Vector3(), head = new THREE.Vector3();

export interface HaulHooks {
  /** La chaîne vient de partir, puis de se tendre sur ses prises. */ thrown(): void; caught(first: Foe, count: number): void;
  touched(foe: Foe, finished: boolean, point: THREE.Vector3): void;
  /** Le poing qui tient la chaîne ; faux si personne ne le voit. */ hand(out: THREE.Vector3): boolean;
}

export class Haul {
  private stage: 'off' | 'windup' | 'out' | 'pull' | 'back' = 'off';
  private t = 0; private cast: Cast = 'droit'; /** Où finissent les prises : au bout de l'arme. */ private near: number = HAUL.near; private grip: Grip = HAUL;
  private dx = 0; private dz = -1; private yaw = 0;
  /** Chemin fait par le grappin, et là où il s'arrête. */ private run = 0; private stop = 0;
  private readonly at = new THREE.Vector3();
  private readonly held: Foe[] = [];
  private readonly chain: Chain;
  constructor(private readonly ctx: Ctx, private readonly hooks: HaulHooks) { this.chain = new Chain(ctx); }

  /** Tant que la chaîne tient quelqu'un ou s'en va le chercher, les mains sont prises. */
  get busy(): boolean { return this.stage !== 'off' && this.stage !== 'back'; }
  get arming(): boolean { return this.stage === 'windup'; }
  /** Treuil : c'est elle que la chaîne emporte, vers ce point. Null sinon. */
  get winch(): THREE.Vector3 | null { return this.stage === 'pull' && this.cast === 'treuil' && this.held[0] ? this.held[0].position : null; }
  /** `wait` : temps d'armement ; un champion le laisse voir plus longtemps. */
  begin(cast: Cast, wait: number = HAUL.windup, near: number = HAUL.near, grip: Grip = HAUL): void { this.cast = cast; this.near = near; this.grip = grip; this.stage = 'windup'; this.t = HAUL.windup - wait; this.held.length = 0; }

  update(dt: number, feet: THREE.Vector3, yaw: number, damage: number): void {
    if (this.stage === 'off') return;
    this.t += dt;
    if (this.stage === 'windup') {
      if (this.t < HAUL.windup) return;
      this.stage = 'out'; this.t = 0; this.run = 0; this.yaw = yaw; this.dx = -Math.sin(yaw); this.dz = -Math.cos(yaw);
      this.at.copy(feet); this.stop = this.cast === 'rafle' ? HAUL.sweep.range : this.free(HAUL.range * (this.grip.far ?? 1));
      this.hooks.thrown();
    }
    if (this.stage === 'out') { if (this.cast === 'rafle') this.sweep(damage); else this.fly(dt, damage); }
    else if (this.stage === 'pull') this.pull(feet);
    else if (this.stage === 'back') { this.run -= HAUL.speed * dt; if (this.run <= 0.4) { this.clear(); return; } }
    this.draw(feet);
  }
  /** Distance libre droit devant, à hauteur de poitrine. */
  private free(range: number): number {
    const level = this.ctx.level(); from.copy(this.at); from.y += 1.2;
    let lo = 0, hi = range;
    if (level.lineOfSight(from, to.set(from.x + this.dx * range, from.y, from.z + this.dz * range))) return range;
    for (let n = 0; n < 6; n++) { const k = (lo + hi) / 2; if (level.lineOfSight(from, to.set(from.x + this.dx * k, from.y, from.z + this.dz * k))) lo = k; else hi = k; }
    return lo;
  }
  private fly(dt: number, damage: number): void {
    const before = this.run, list = this.ctx.foes().list, most = this.cast === 'treuil' ? 1 : HAUL.most;
    this.run = Math.min(this.stop, this.run + HAUL.speed * dt);
    // Du plus proche au plus loin : la chaîne ne saute personne.
    for (;;) {
      let next: Foe | null = null, near = this.run;
      for (let n = 0; n < list.length; n++) {
        const f = list[n]!; if (!f.alive || this.held.includes(f)) continue;
        const x = f.position.x - this.at.x, z = f.position.z - this.at.z, along = x * this.dx + z * this.dz;
        if (along < -0.2 || along + f.radius < before || along - f.radius > near || Math.abs(x * this.dz - z * this.dx) > HAUL.lane + f.radius || !this.sees(f)) continue;
        next = f; near = Math.max(before, along - f.radius);
      }
      if (!next) break;
      this.take(next, damage);
      // Une carrure de fonte arrête la chaîne ; trois prises la chargent assez.
      if (this.held.length >= most || next.kind === 'enclume' || isChief(next.kind)) { this.run = near; this.tense(); return; }
    }
    if (this.run >= this.stop) { if (this.held.length) this.tense(); else { this.stage = 'back'; this.t = 0; } }
  }
  /** Rafle : la chaîne balaie de gauche à droite, à bout de bras. */
  private sweep(damage: number): void {
    const s = HAUL.sweep, k = Math.min(1, this.t / s.time), edge = s.half * (1 - 2 * k), list = this.ctx.foes().list;
    const range = s.range * (this.grip.far ?? 1); this.run = range;
    for (let n = 0; n < list.length && this.held.length < s.most; n++) {
      const f = list[n]!; if (!f.alive || this.held.includes(f)) continue;
      const a = bearing(this.at.x, this.at.z, this.yaw, f.position.x, f.position.z), d = Math.hypot(f.position.x - this.at.x, f.position.z - this.at.z);
      if (d - f.radius > range || Math.abs(a) > s.half || a < edge || !this.sees(f)) continue;
      this.take(f, damage);
    }
    if (k >= 1) { if (this.held.length) this.tense(); else { this.stage = 'back'; this.t = 0; } }
  }
  private sees(f: Foe): boolean {
    if (Math.abs(f.position.y - this.at.y) > 1.6) return false;
    from.copy(this.at); from.y += 1.2;
    return this.ctx.level().lineOfSight(from, to.set(f.position.x, f.position.y + f.height * 0.6, f.position.z));
  }
  private take(f: Foe, damage: number): void {
    this.held.push(f);
    const x = this.at.x - f.position.x, z = this.at.z - f.position.z, l = Math.max(0.05, Math.hypot(x, z));
    const point = new THREE.Vector3(f.position.x + x / l * f.radius * 0.75, f.position.y + f.height * 0.6, f.position.z + z / l * f.radius * 0.75), finish = f.finishable === true;
    // La poussée va vers elle : c'est aussi ce qui dit « traction » à un duelliste.
    const pull = f.duelist ? HAUL.duel : 1.5;
    f.takeHit({ amount: blow(f, damage * this.grip.damage), dir: 'up', kind: 'slam', source: 'hero', stagger: this.grip.stagger, point, push: new THREE.Vector3(x / l * pull, 0, z / l * pull) });
    this.hooks.touched(f, finish && !f.alive, point);
  }
  /** La chaîne se tend : chacun est ramené au bout du fer, côte à côte s'ils sont plusieurs. */
  private tense(): void {
    this.stage = 'pull'; this.t = 0;
    const kept = this.held.filter((f) => f.alive); this.hooks.caught(this.held[0]!, this.held.length);
    this.held.length = 0; this.held.push(...kept);
    if (!kept.length) { this.stage = 'back'; return; }
    if (this.cast === 'treuil') return;
    const n = kept.length;
    if (this.cast === 'rafle') {
      for (const f of kept) { const x = f.position.x - this.at.x, z = f.position.z - this.at.z, d = Math.max(0.05, Math.hypot(x, z)), k = Math.min(1, this.near / d); f.haul?.(this.at.x + x * k, this.at.z + z * k, HAUL.pull); }
      return;
    }
    kept.forEach((f, i) => {
      const side = (i - (n - 1) / 2) * HAUL.apart, d = Math.min(this.near, (f.position.x - this.at.x) * this.dx + (f.position.z - this.at.z) * this.dz);
      f.haul?.(this.at.x + this.dx * d - this.dz * side, this.at.z + this.dz * d + this.dx * side, HAUL.pull);
    });
  }
  private pull(feet: THREE.Vector3): void {
    const f = this.held[0];
    const done = !f || (this.cast === 'treuil' ? !f.alive || Math.hypot(f.position.x - feet.x, f.position.z - feet.z) - f.radius < HAUL.winch.near || this.t > 1.3 : this.t >= HAUL.pull);
    if (f) this.run = Math.hypot(f.position.x - feet.x, f.position.z - feet.z);
    if (done) { this.stage = 'back'; this.t = 0; this.held.length = 0; }
  }
  private draw(feet: THREE.Vector3): void {
    if (!this.hooks.hand(fist)) return;
    const f = this.held[0], y = feet.y + 1.15;
    if (this.stage === 'pull' && f) head.set(f.position.x, f.position.y + f.height * 0.6, f.position.z);
    else {
      const a = this.cast === 'rafle' && this.stage === 'out' ? this.yaw + HAUL.sweep.half * (1 - 2 * Math.min(1, this.t / HAUL.sweep.time)) : this.yaw;
      head.set(feet.x - Math.sin(a) * this.run, y, feet.z - Math.cos(a) * this.run);
    }
    this.chain.show(fist, head, this.stage === 'pull' ? 0.03 : 0.05 * this.run * (this.stage === 'back' ? 1.4 : 0.5));
  }
  /** Lâche tout. */
  clear(): void { this.stage = 'off'; this.held.length = 0; this.chain.hide(); }
  dispose(): void { this.clear(); this.chain.dispose(); }
}
