/** L'exercice : un seul Sourd à la fois sur la terrasse, pour apprendre ses coups. On n'y meurt pas et l'on n'y gagne rien. */
import * as THREE from 'three';
import type { Answer, AttackKind, Foe, FoeKind, HitResult, LevelId } from '../core/types';
import { Drill, pen } from '../game/foebook';
import type { GameHost, GameMode } from './mode';
import type { NightMode } from './night';

/** `night` : la nuit perdue d'où l'on vient, à proposer en sortant. */
export interface PracticeOrder { kind: FoeKind; night?: number }
/** Secondes : avant le premier Sourd, entre deux, calme avant de rendre la vie. `near`, `far` : distance d'apparition ; l'arbalétrier a besoin de champ. */
const PACE = { first: 2, next: 1.4, calm: 2.5, near: 6.5, far: 12 };
/** Coups qui s'évitent d'un pas, et temps laissé après l'impact pour en être sûr : le carreau doit arriver. */
const STEP: Partial<Record<AttackKind, number>> = { slam: 0.35, leap: 1, arrow: 0.9 };

export class PracticeMode implements GameMode<PracticeOrder> {
  readonly id = 'essai';
  readonly live: ReadonlySet<string> = new Set(['play']);
  private order: PracticeOrder | null = null; private drill = new Drill();
  private foe: Foe | null = null; private next = 0; private quiet = 0;
  /** Coup annoncé qui peut s'éviter d'un pas : temps avant l'impact, puis avant de conclure. */
  private due = 0; private grace = 0;

  /** Même lieu et mêmes corps que les nuits : tout ce qui tient au lieu leur est emprunté. */
  constructor(private readonly host: GameHost, private readonly night: NightMode) {
    const { bus } = host.ctx, on = (): boolean => host.phase === 'essai';
    bus.on('foe:windup', (e) => { if (!on() || e.foe !== this.foe) return; const s = STEP[e.kind]; this.due = s ? e.time : 0; this.grace = s ?? 0; });
    // Annulé avant l'impact, le coup n'a pas eu lieu : rien à compter.
    bus.on('telegraph:cancel', (e) => { if (on() && e.ownerId === this.foe?.id && this.due > 0) this.forget(); });
    bus.on('foe:death', (e) => { if (!on() || e.foe !== this.foe) return; this.foe = null; this.forget(); this.next = PACE.next; });
    bus.on('player:hurt', (e) => { if (on()) this.hurt(e.result, e.amount); });
  }
  get foes(): NightMode['foes'] { return this.night.foes; }
  placeOf(): LevelId { return 'forge'; }

  enter(order: PracticeOrder): void {
    const { host } = this;
    this.order = order; this.drill = new Drill(); this.foe = null; this.forget(); this.next = PACE.first; this.quiet = 0;
    host.progress.bare(); host.place(true); host.phase = 'essai'; host.ctx.level().seal?.('seuil', true); host.ctx.level().rule?.stop(); host.ctx.level().vigil?.stop();
    host.ui.show('play');
    host.ctx.bus.emit('practice:start', { kind: order.kind, night: order.night });
  }
  leave(): void { this.order = null; this.foe = null; this.forget(); this.night.tidy(); this.host.ctx.level().seal?.('seuil', false); }

  step(dt: number, time: number): void {
    const { order } = this, hero = this.host.ctx.player();
    this.foes.update(dt, time);
    if (!order) return;
    if (!this.foe && (this.next -= dt) <= 0) this.foe = this.foes.spawn(order.kind, this.spot(order.kind === 'arbaletrier' ? PACE.far : PACE.near));
    if (this.due > 0) this.due -= dt; else if (this.grace > 0 && (this.grace -= dt) <= 0) this.count('ecart');
    if ((this.quiet += dt) > PACE.calm && hero.hp < this.host.ctx.stats().maxHp) hero.heal(40 * dt);
  }
  mood(): 'calm' { return 'calm'; }

  private forget(): void { this.due = this.grace = 0; }
  private hurt(result: HitResult, amount: number): void {
    const hero = this.host.ctx.player();
    this.forget(); this.quiet = 0;
    // L'événement précède la mort : rendre la vie ici suffit à ne jamais tomber.
    if (hero.hp < this.host.ctx.stats().maxHp * 0.4) hero.heal(Infinity);
    this.count(result === 'parried' ? 'parade' : result === 'dodged' ? 'esquive' : amount > 0 ? (result === 'blocked' ? 'travers' : 'touche') : 'garde');
  }
  private count(answer: Answer): void {
    const { order, drill, host } = this; if (!order) return;
    const won = drill.note(answer), { profile } = host.progress;
    host.ctx.bus.emit('practice:score', { kind: order.kind, answer, streak: drill.streak, won });
    if (won && !profile.foes[order.kind]?.learned) { pen(profile, order.kind).learned = true; host.progress.save(); }
  }

  /** Devant le héros si la place est libre, sinon au plus près sur le côté : jamais dans un mur ni derrière lui sans raison. */
  private spot(far: number): THREE.Vector3 {
    const { ctx } = this.host, { position: p, yaw } = ctx.player(), level = ctx.level(), at = new THREE.Vector3(), free = new THREE.Vector3();
    for (const d of [far, far * 0.7, far * 0.5]) for (const turn of [0, 0.5, -0.5, 1, -1, 1.6, -1.6, 2.4, -2.4, Math.PI]) {
      at.set(p.x - Math.sin(yaw + turn) * d, 0, p.z - Math.cos(yaw + turn) * d); free.copy(at); level.resolve(free, 0.7);
      if (Math.hypot(free.x - at.x, free.z - at.z) < 0.05 && level.lineOfSight(p.clone().setY(1.2), free.clone().setY(1.2))) return free.setY(level.heightAt(free.x, free.z));
    }
    at.set(p.x, 0, p.z + 3); level.resolve(at, 0.7); return at.setY(level.heightAt(at.x, at.z));
  }
}
