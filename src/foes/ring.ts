/** Le cercle : une fois par partie, un Sourd arrête les siens au milieu d'une vague et veut le héros seul à seul. Les autres se rangent autour, sans se battre.
 * Rien ne se dit à l'écran que ce que les gestes décident : le frapper, frapper les autres, ou s'éloigner. */
import * as THREE from 'three';
import { isChief } from '../core/chief';
import type { AttackKind, Ctx } from '../core/types';
import { distXZ } from './shared';
import { RING, SPECS } from './specs';
import type { FoeUnit } from './unit';

type State = 'loin' | 'attend' | 'duel';
const at = new THREE.Vector3(), dir = new THREE.Vector3();

export class Ring {
  state: State = 'loin';
  readonly center = new THREE.Vector3(); private champ: FoeUnit | null = null; private hp = 0; private readonly around: FoeUnit[] = [];
  private t = 0; private look = 0; private touches = 0; private lastTouch = 0; private readonly off: (() => void)[] = [];
  constructor(private readonly ctx: Ctx) {}
  /** Celui qui le défie. */ get rival(): FoeUnit | null { return this.champ; }

  /** Tous les Sourds de la vague sont là : l'un d'eux s'avance, s'ils sont assez nombreux et qu'il est bien en vue. Vrai si le cercle se forme. */
  open(dt: number): boolean {
    if (this.state !== 'loin' || (this.look -= dt) > 0) return false; this.look = RING.look;
    const hero = this.ctx.player(), units = this.ctx.foes().list.filter((f) => f.alive) as FoeUnit[]; if (!hero.alive || units.length < RING.least) return false;
    if (units.some((u) => u.mild || u.bearer || u.claims || u.tag || isChief(u.kind))) return false;
    let best: FoeUnit | null = null, rank = Infinity;
    for (const u of units) { const d = distXZ(u.position, hero.position), k = RING.kinds.indexOf(u.kind); if (k < 0 || u.elite || u.busy || !u.seesHero || d < RING.near || d > RING.far) continue; if (k * 100 + d < rank) { rank = k * 100 + d; best = u; } }
    if (!best) return false;
    this.form(best, units.filter((u) => u !== best)); return true;
  }
  private form(champ: FoeUnit, others: FoeUnit[]): void {
    const { ctx } = this, level = ctx.level(), hero = ctx.player().position; this.stop(); this.state = 'attend'; this.t = this.touches = 0; this.champ = champ; this.around.push(...others);
    dir.set(champ.position.x - hero.x, 0, champ.position.z - hero.z).normalize(); this.center.copy(hero).addScaledVector(dir, RING.gap / 2);
    this.hp = champ.maxHp; champ.maxHp = champ.hp = Math.round(Math.max(champ.spec.hp, SPECS.piocheur.hp) * champ.hardness * RING.hp); champ.tag = 'duel'; champ.body.dress('meneur');
    level.resolve(at.copy(hero).addScaledVector(dir, RING.gap), champ.radius); champ.encircle(at, this.center);
    // Chacun prend la place la plus proche de son côté, pour que personne ne traverse le cercle.
    const turn = (u: FoeUnit): number => Math.atan2(u.position.x - this.center.x, u.position.z - this.center.z); others.sort((a, b) => turn(a) - turn(b));
    const from = others.length ? turn(others[0]!) : 0;
    others.forEach((u, i) => { const a = from + i / others.length * Math.PI * 2; level.resolve(at.set(this.center.x + Math.sin(a) * RING.radius, 0, this.center.z + Math.cos(a) * RING.radius), u.radius); u.encircle(at, this.center); });
    this.off.push(
      ctx.bus.on('foe:hit', (e) => { if (e.foe === this.champ && e.source === 'hero' && e.amount > 0 && this.state === 'attend') { this.state = 'duel'; this.say('duel'); } }),
      ctx.bus.on('foe:death', (e) => { if (e.foe === this.champ) this.won(); }),
      ctx.bus.on('circle:touch', (e) => { if (!this.stray(e.kind)) this.touched(); }),
    );
    ctx.bus.emit('foe:voice', { foe: champ, what: 'alert' }); this.say('offre');
  }
  private say(state: 'offre' | 'touche' | 'duel' | 'tenu' | 'trahi' | 'refus'): void { this.ctx.bus.emit('night:circle', { state, foe: this.champ! }); }

  step(dt: number): void {
    if (this.state === 'loin') return; const hero = this.ctx.player(), c = this.champ!; this.t += dt; this.lastTouch -= dt;
    // Le lieu s'est vidé sans eux : plus de cercle.
    if (!c.alive) { this.stop(); return; }
    if (!hero.alive) return;
    if (this.state === 'duel') this.giveWay();
    for (const u of this.around) if (u.alive && u.mild && u.warmed < 0 && u.t > (this.state === 'duel' ? RING.shift : RING.settle)) { u.warmed = 0; u.thinkIn = 0; }
    if (this.state === 'attend' && (this.t > RING.wait || distXZ(hero.position, this.center) > RING.leave)) { this.say('refus'); this.free(0); c.maxHp = this.hp; c.hp = Math.min(c.hp, this.hp); this.stop(); }
  }
  /** Pendant le combat, une lame qui déborde ou un trait qui manque ne trahit personne. */
  private stray(kind: AttackKind): boolean { return this.state === 'duel' && (kind === 'arrow' || distXZ(this.champ!.position, this.ctx.player().position) < RING.stray); }
  /** Le premier coup se pardonne. Le second les fait tous entrer, pris de court. */
  private touched(): void {
    if (this.state === 'loin' || this.lastTouch > 0) return; this.lastTouch = RING.pardon;
    if (++this.touches === 1) { this.say('touche'); return; }
    this.say('trahi'); this.free(RING.stun); this.stop();
  }
  /** Le combat se déplace : ceux qu'il approche reculent d'autant. */
  private giveWay(): void {
    const h = this.ctx.player().position, c = this.champ!.position;
    for (const u of this.around) {
      if (!u.alive || !u.mild || u.warmed < 0) continue; const near = distXZ(u.position, h) < distXZ(u.position, c) ? h : c, d = distXZ(u.position, near); if (d >= RING.room) continue;
      dir.set(u.position.x - near.x, 0, u.position.z - near.z); if (dir.lengthSq() < 1e-4) dir.set(1, 0, 0); u.aim.copy(u.position).addScaledVector(dir.normalize(), RING.back); this.ctx.level().resolve(u.aim, u.radius); u.warmed = -1; u.t = 0; u.thinkIn = 0;
    }
  }
  private won(): void {
    this.say('tenu'); const gates = Object.values(this.ctx.level().gates).flatMap((g) => g ?? []);
    for (const u of this.around) { if (!u.alive) continue; let best = u.position, far = Infinity; for (const g of gates) { const d = distXZ(g, u.position); if (d < far) { far = d; best = g; } } u.disband(best); }
    this.stop();
  }
  private free(stun: number): void { for (const u of this.around) if (u.alive) u.loose(stun); if (this.champ?.alive) this.champ.loose(this.state === 'duel' ? 0 : stun); }
  /** Oublie la scène ; les Sourds, eux, restent comme ils sont. */
  stop(): void { for (const f of this.off) f(); this.off.length = 0; this.around.length = 0; this.champ = null; this.state = 'loin'; }
}
