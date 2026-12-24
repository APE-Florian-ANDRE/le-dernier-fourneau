/** Un duelliste sans clavier. Mêmes machines que le héros (pas, lame, arc, garde, souffle, bourrade, compétences), donc mêmes coûts et mêmes délais.
 * Il ne décide de rien : brain.ts commande, ce fichier refuse ce que les règles refusent. */
import * as THREE from 'three';
import type { DuelAnim, DuelHit, DuelPose, DuelVerdict } from '../core/duel';
import { EventBus } from '../core/events';
import { clamp } from '../core/math';
import type { Ctx, Dir, Foe, FoeSystem, HeroStats, Level, OutgoingHit } from '../core/types';
import { AnvilStrike } from '../player/anvil';
import { arrowDamage, arrowReach, arrowSpeed, BowMachine } from '../player/bow';
import { Arrows } from '../player/arrows';
import { Momentum } from '../player/combo';
import { bearing, resolveDefense, wrap, type Defense, type DefenseState } from '../player/guard';
import { Haul } from '../player/haul';
import { Movement, type MoveIntent } from '../player/movement';
import { Shove } from '../player/shove';
import { Stamina } from '../player/stamina';
import { Striker } from '../player/strike';
import { SwingMachine, type SwingKind } from '../player/swing';
import { BOW, COMBO, GUARD, HAUL, MOVE, SHOVE, SKILL, STAMINA, WEAPONS, type WeaponTuning } from '../player/tuning';
import { drawn, facing, isShove, newPose, reel, RULES, toBlow } from './rules';

export interface Ground { level(): Level; rng(): number }
/** Celui d'en face, vu comme une cible par les machines du héros. */
class Mark implements Foe {
  readonly id = 1; readonly kind = 'rodeur'; readonly duelist = 'brenna' as const; readonly radius = RULES.radius; readonly height = RULES.height; readonly maxHp = 1; hp = 1; alive = true;
  readonly position = new THREE.Vector3();
  constructor(private readonly land: (h: OutgoingHit) => void) {}
  takeHit(h: OutgoingHit): number { this.land(h); return 0; }
  stagger(): void { /* porté par le coup */ }
}
const aim = new THREE.Vector3(), muzzle = new THREE.Vector3();
/** Vitesse de rotation du regard (rad/s), et part gardée pendant un coup. */
const TURN = { rate: 9, strike: 0.5 };

export class Fighter {
  readonly position = new THREE.Vector3(); readonly velocity = new THREE.Vector3(); private readonly eye = new THREE.Vector3();
  yaw = 0; pitch = 0; hp: number; alive = true;
  readonly foe: Mark; readonly w: WeaponTuning;
  readonly breath = new Stamina(); readonly swing = new SwingMachine(); readonly bow = new BowMachine(); readonly guard = { up: false, dir: 'left' as Dir };
  readonly skill = { cooldown: 0, active: 0 };
  stun = 0; riposte = 0; /** Coups arrêtés, garde ou parade. */ stops = 0;
  /** Ce que veulent les jambes et le regard. */ strafe = 0; forward = 0; run = false; lookYaw = 0; lookPitch = 0;
  /** La corde est tenue ; la lâcher tire. */ pull = false;
  /** Geste montré avant d'armer : le joueur le lit, et le champion y perd du temps. */ tell: { kind: SwingKind; dir: Dir; left: number; chained: boolean } | null = null;
  private readonly move: Movement; private readonly striker: Striker; private readonly arrows: Arrows; private readonly anvil: AnvilStrike; private readonly haul: Haul; private readonly bash: Shove;
  private readonly combo = new Momentum(() => undefined);
  private guardAge = Infinity; private lowered = 9; private mercy = 0; private reeled = 9; private hits = 0; private pose = newPose(); private show: { anim: DuelAnim; left: number } | null = null; private power = 0;
  private readonly intent: MoveIntent = { strafe: 0, forward: 0, run: false, factor: 1, speed: 4 };
  private readonly out: Defense = { result: 'hit', damage: 0, stamina: 0, sameSide: false };
  private readonly state: DefenseState = { dodging: false, guardUp: false, guardDir: 'left', guardAge: 0, parryWindow: 0, guardEfficiency: 1, armor: 0 };

  constructor(private readonly ground: Ground, readonly st: HeroStats, say: (h: DuelHit) => void) {
    this.hp = st.maxHp; this.w = WEAPONS[st.hero];
    this.foe = new Mark((h) => say(toBlow(++this.hits, h, this.position.x, this.position.y, this.position.z)));
    const list: readonly Foe[] = [this.foe];
    // Le monde du champion : le vrai sol, une seule cible, et ni son, ni image, ni héros.
    const ctx = {
      scene: new THREE.Scene(), bus: new EventBus(), assets: { spawn: () => ({ root: new THREE.Object3D() }) }, level: () => ground.level(), rng: () => ground.rng(), stats: () => st,
      foes: () => ({ list }) as unknown as FoeSystem,
    } as unknown as Ctx;
    this.move = new Movement(ctx, this.position, this.velocity);
    this.striker = new Striker(ctx, { contact: (first) => { this.swing.bite(this.w.bite * (first ? 1 : 0.45), this.w.biteRate); this.combo.gain(this.w.heavy ? COMBO.heavy : COMBO.hit); }, clang: () => undefined });
    this.arrows = new Arrows(ctx, (h) => {
      h.foe.takeHit({ amount: h.damage, dir: h.dir, kind: 'arrow', point: h.point, push: h.push, source: 'hero', crit: h.head || h.riposte }); this.combo.gain(COMBO.hit);
      return false;
    });
    this.anvil = new AnvilStrike(ctx, () => undefined, () => this.combo.gain(COMBO.hit));
    this.haul = new Haul(ctx, { thrown: () => undefined, caught: () => this.combo.gain(COMBO.hit), touched: () => undefined, hand: () => false });
    this.bash = new Shove(ctx, () => undefined);
  }

  reset(x: number, z: number, yaw: number): void {
    this.position.set(x, this.ground.level().heightAt(x, z), z); this.yaw = this.lookYaw = yaw; this.pitch = this.lookPitch = 0;
    this.hp = this.st.maxHp; this.alive = true; this.foe.alive = true; this.drop(); this.breath.reset(this.st.maxStamina); this.combo.reset(); this.move.reset(); this.bash.reset(); this.arrows.clear(); this.anvil.clear(); this.haul.clear();
    this.skill.cooldown = this.skill.active = this.stun = this.riposte = this.mercy = 0; this.reeled = this.lowered = 9; this.show = null;
  }
  dispose(): void { this.arrows.dispose(); this.anvil.dispose(); this.haul.dispose(); }

  /* ---------- ce que l'esprit peut demander ---------- */
  private get casting(): boolean { return this.anvil.busy || this.haul.busy; }
  /** Temps qu'il laisse voir en plus avant de jeter la chaîne. */ get hauling(): number { return this.haul.arming ? HAUL.warn : 0; }
  /** Libre de lancer un geste. */
  get free(): boolean { return this.alive && this.stun <= 0 && this.breath.canAct && !this.swing.busy && !this.bash.busy && !this.casting && !this.bow.drawing && !this.tell && this.move.dodge <= 0; }
  get dodging(): boolean { return this.move.dodge > 0; }
  get shoveReady(): boolean { return this.bash.wait <= 0; }
  /** Montre le coup pendant `left` secondes, puis le lance. */
  threaten(kind: SwingKind, dir: Dir, left: number, chained = false): boolean {
    if (!this.free) return false;
    this.lower(); this.tell = { kind, dir, left, chained };
    return true;
  }
  /** Lève la garde, ou la tourne. `sharp` : appui franc, qui peut parer. */
  raise(dir: Dir, sharp: boolean): void {
    if (this.guard.up) { this.guard.dir = dir; return; }
    if (!this.alive || this.stun > 0 || !this.breath.canAct || this.swing.phase === 'active' || this.casting || this.bash.busy || this.dodging) return;
    this.tell = null; this.swing.cancel(); this.bow.cancel(); this.pull = false;
    this.guard.up = true; this.guard.dir = dir; this.guardAge = sharp && this.lowered >= GUARD.rearm ? 0 : Infinity;
  }
  lower(): void { if (this.guard.up) { this.guard.up = false; this.guardAge = Infinity; this.lowered = 0; } }
  dodge(strafe: number, forward: number): boolean {
    if (!this.alive || this.stun > 0 || !this.breath.canAct || !this.move.canDodge() || this.swing.phase === 'active' || this.casting) return false;
    this.breath.spend(STAMINA.dodge); this.tell = null; this.swing.cancel(); this.bow.cancel(); this.pull = false; this.bash.cancel(); this.lower();
    this.move.startDodge(strafe, forward, this.yaw);
    return true;
  }
  shove(): boolean {
    if (!this.guard.up || this.bash.wait > 0 || this.bash.busy || !this.breath.canAct || this.stun > 0) return false;
    this.breath.spend(SHOVE.cost); this.bash.begin(); this.show = { anim: 'shove', left: SHOVE.time };
    return true;
  }
  cast(): boolean {
    if (!this.free || this.skill.cooldown > 0 || this.skill.active > 0) return false;
    const id = this.st.hero; this.skill.cooldown = this.st.skillCooldown; this.lower();
    if (id === 'brenna') { this.skill.active = SKILL.rallyTime; this.breath.free = true; this.breath.exhausted = false; this.show = { anim: 'skill', left: 0.6 }; }
    else if (id === 'oric') { this.anvil.begin(); this.show = { anim: 'skill', left: SKILL.anvilWindup + 0.3 }; }
    else if (id === 'ilse') { this.haul.begin('droit', HAUL.windup + HAUL.warn); this.show = { anim: 'skill', left: HAUL.windup + HAUL.warn + 0.6 }; }
    else { const half = (BOW.volleyCount - 1) / 2; for (let n = 0; n < BOW.volleyCount; n++) this.loose(BOW.volleyDraw, (n - half) * BOW.volleyStep, false); this.show = { anim: 'skill', left: 0.4 }; }
    return true;
  }
  /** Bande l'arc ; `pull` à faux lâche la corde. */
  draw(): boolean {
    if (this.st.hero !== 'sifa' || !this.free || !this.bow.ready) return false;
    this.lower(); this.bow.begin(BOW.drawTime); this.pull = true;
    return true;
  }

  /* ---------- ce qu'il encaisse ---------- */
  receive(h: DuelHit): DuelVerdict {
    const no = (result: DuelVerdict['result']): DuelVerdict => ({ n: h.n, result, damage: 0, hp: Math.max(0, this.hp) });
    if (!this.alive) return no('ignored');
    const s = this.state, { st } = this, shove = isShove(h);
    s.dodging = this.move.invulnerable > 0; s.guardUp = this.guard.up; s.guardDir = this.guard.dir; s.guardAge = this.guardAge; s.parryWindow = st.parryWindow; s.guardEfficiency = st.guardEfficiency; s.armor = st.armor;
    const d = resolveDefense(s, h.amount, facing(h.dir), h.kind, bearing(this.position.x, this.position.z, this.yaw, h.from[0], h.from[2]), shove, this.out);
    if (d.result === 'dodged') return no('dodged');
    if (d.result === 'hit' && this.mercy > 0) return no('ignored');
    if (d.result === 'parried' || d.result === 'blocked') this.stops++;
    if (d.result === 'parried') { this.spend(STAMINA.parry); this.riposte = GUARD.riposteWindow; this.combo.gain(COMBO.parry); this.show = { anim: 'parry', left: 0.3 }; return no('parried'); }
    const heavy = clamp(h.amount / 30, 0.35, 1.3), px = this.position.x - h.from[0], pz = this.position.z - h.from[2], l = Math.max(0.1, Math.hypot(px, pz)), tow = d.result === 'hit' ? drawn(h, this.position.x, this.position.z) : 0, push = tow ? -tow : shove ? SHOVE.push : (d.result === 'blocked' ? 2.2 : 3.4) * heavy;
    this.move.shove(px / l * push, pz / l * push);
    if (d.damage > 0) { this.hp -= d.damage; this.mercy = GUARD.mercy; this.combo.wound(); }
    if (d.result === 'blocked') this.spend(d.stamina);
    const span = reel(h, d.result, this.reeled); if (span > 0) this.stagger(span);
    if (this.hp <= 0.001) { this.hp = 0; this.alive = false; this.drop(); }
    return { n: h.n, result: d.result, damage: d.damage, hp: this.hp };
  }
  /** Son propre coup vient d'être tranché en face : une lame parée le laisse ouvert. */
  judged(r: DuelVerdict, kind: DuelHit['kind']): void { if (this.alive && r.result === 'parried' && kind !== 'arrow' && kind !== 'area') this.stagger(GUARD.parryStagger); }
  private stagger(seconds: number): void { this.drop(); this.stun = Math.max(this.stun, seconds); this.reeled = 0; }
  private drop(): void { this.tell = null; this.swing.cancel(); this.bow.cancel(); this.pull = false; this.anvil.clear(); this.haul.clear(); this.bash.cancel(); this.lower(); }
  private spend(n: number): void { if (this.breath.spend(n)) this.lower(); }
  private get might(): number { return (this.breath.free ? SKILL.rallyDamage : 1) * this.combo.damage; }

  /* ---------- à chaque pas ---------- */
  update(dt: number, watch: DuelPose): void {
    const { foe, swing, st, w } = this, hot = this.alive;
    foe.position.set(watch.x, watch.y, watch.z); foe.alive = watch.hp > 0 && watch.anim !== 'dead';
    this.stun -= dt; this.riposte -= dt; this.mercy -= dt; this.reeled = this.stun > 0 ? 0 : this.reeled + dt; this.lowered += dt; if (this.guard.up) this.guardAge += dt;
    if (this.show && (this.show.left -= dt) <= 0) this.show = null;
    if (this.skill.active > 0) { if ((this.skill.active -= dt) <= 0) { this.skill.active = 0; this.breath.free = false; } } else this.skill.cooldown = Math.max(0, this.skill.cooldown - dt);
    this.combo.update(dt);
    // La chaîne part dans la direction annoncée au sol : il ne la corrige plus.
    const turn = this.haul.busy ? 0 : TURN.rate * (swing.busy && swing.phase !== 'recover' ? TURN.strike : 1) * dt;
    if (hot && this.stun <= 0) { this.yaw = wrap(this.yaw + clamp(wrap(this.lookYaw - this.yaw), -turn, turn)); this.pitch += clamp(this.lookPitch - this.pitch, -turn, turn); }
    if (this.guard.up) { this.spend(STAMINA.guardPerSecond * dt / Math.max(0.5, st.guardEfficiency)); if (!this.breath.canAct) this.lower(); }
    this.launch(dt); this.blade(dt); this.string(dt);
    const i = this.intent, still = !hot || this.stun > 0, held = this.guard.up || swing.busy || this.bow.drawing || this.casting || !!this.tell;
    i.strafe = still ? 0 : this.strafe; i.forward = still ? 0 : this.forward; i.speed = st.speed; i.run = !still && this.run && !held && !this.breath.exhausted;
    i.factor = this.casting ? 0.3 : this.guard.up ? MOVE.guardFactor : this.bow.drawing ? MOVE.drawFactor : swing.busy || this.tell ? MOVE.swingFactor : this.breath.exhausted ? MOVE.exhaustedFactor : 1;
    this.move.update(dt, i, this.yaw); if (this.move.running) this.spend(st.runCost * dt);
    this.eye.set(this.position.x, this.position.y + MOVE.eyeHeight, this.position.z);
    if (hot) this.striker.update(swing, w, st, this.might, this.eye, this.yaw, this.pitch);
    this.bash.update(dt, this.eye, this.yaw); this.anvil.update(dt, this.position, this.yaw, st.damage * this.might); this.haul.update(dt, this.position, this.yaw, st.damage * this.might); this.arrows.update(dt);
    this.breath.update(dt, st.staminaRegen * this.combo.regen, held || this.move.running);
  }
  /** Le geste montré arrive à son terme : le vrai coup part, avec sa durée d'armement entière. */
  private launch(dt: number): void {
    const t = this.tell; if (!t || (t.left -= dt) > 0) return;
    this.tell = null; if (!this.free) return;
    const { w, st } = this;
    this.swing.begin(t.kind, t.dir, t.kind === 'thrust' ? w.thrustTime * st.swingTime / w.time : st.swingTime, w, t.chained);
  }
  private blade(dt: number): void {
    const m = this.swing, { w, st } = this; if (!m.busy) return;
    const before = m.phase, engaged = m.advance(dt), thrust = m.kind === 'thrust';
    if (before === 'windup' && m.phase === 'active' && this.forward >= 0) { const step = thrust ? 3 : w.heavy ? 1.9 : 1.2; this.move.shove(-Math.sin(this.yaw) * step, -Math.cos(this.yaw) * step); }
    if (!engaged) return;
    this.striker.begin(this.riposte > 0, this.eye, this.yaw, st.reach); this.riposte = 0;
    this.spend(thrust ? w.thrustCost : m.dir === 'up' || m.dir === 'down' ? w.verticalCost : w.sideCost);
  }
  private string(dt: number): void {
    const power = this.bow.update(dt, this.pull); if (power < 0) return;
    this.pull = false; this.spend(BOW.cost); this.power = power; this.show = { anim: 'loose', left: BOW.recover };
    this.loose(power, 0, this.riposte > 0); this.riposte = 0;
  }
  private loose(power: number, spread: number, riposte: boolean): void {
    const yaw = this.yaw + spread, c = Math.cos(this.pitch), { st } = this;
    aim.set(-Math.sin(yaw) * c, Math.sin(this.pitch), -Math.cos(yaw) * c);
    muzzle.set(this.position.x, this.position.y + MOVE.eyeHeight, this.position.z).addScaledVector(aim, 0.3); muzzle.y -= 0.1;
    this.arrows.shoot(muzzle, aim, arrowSpeed(power) * arrowReach(st.reach), st.damage * this.might * arrowDamage(power), false, riposte);
  }

  /** Ce qu'il montre de lui ; toujours le même objet. */
  read(t: number): DuelPose {
    const p = this.pose, m = this.swing, { velocity: v } = this;
    p.t = t; p.x = this.position.x; p.y = this.position.y; p.z = this.position.z; p.yaw = this.yaw; p.pitch = this.pitch; p.vx = v.x; p.vz = v.z; p.hp = this.hp; p.maxHp = this.st.maxHp; p.stamina = this.breath.value;
    p.guard = this.guard.up; p.dir = this.tell?.dir ?? (m.busy ? m.dir : this.guard.dir); p.draw = this.bow.drawing ? this.bow.draw : this.show?.anim === 'loose' ? this.power : 0;
    const pace = Math.hypot(v.x, v.z);
    p.anim = !this.alive ? 'dead' : this.stun > 0 ? 'stagger' : this.dodging ? 'dodge' : this.show?.anim === 'shove' || this.show?.anim === 'skill' ? this.show.anim
      : this.tell ? (this.tell.kind === 'thrust' ? 'thrust' : 'windup') : m.busy ? (m.kind === 'thrust' ? 'thrust' : m.phase === 'windup' ? 'windup' : m.phase === 'active' ? 'swing' : 'recover')
      : this.bow.drawing ? 'draw' : this.show ? this.show.anim : this.guard.up ? 'guard' : this.move.running ? 'run' : pace > 0.4 ? 'move' : 'idle';
    return p;
  }
}
