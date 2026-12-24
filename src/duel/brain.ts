/** L'esprit d'un champion. Il ne voit le joueur qu'avec un temps de retard, comme un humain, et ne sait rien de ses touches. */
import * as THREE from 'three';
import type { DuelPose } from '../core/duel';
import type { Dir, HeroId, Level } from '../core/types';
import { clamp } from '../core/math';
import { bearing, wrap } from '../player/guard';
import { BOW, HAUL, MOVE, SKILL, WEAPONS } from '../player/tuning';
import type { Fighter } from './fighter';
import { copyPose, facing, newPose, RULES } from './rules';

/** Probabilités de 0 à 1, durées en secondes, distances en mètres. */
export interface Style {
  /** Retard de perception : jamais sous un temps de réaction humain. */ react: number;
  /** Geste montré avant chaque coup, en plus de l'armement. */ tell: number;
  /** Garder un coup vu venir, du bon côté, au bon instant. */ guard: number; read: number; parry: number; dodge: number;
  /** Garde tenue d'avance, à portée. */ caution: number;
  /** Sang-froid : touché, il se couvre ou se dégage au lieu de subir la série. */ poise: number;
  /** Souffle sous lequel il se retire. */ rest: number;
  /** Repos entre deux assauts, et chance d'enchaîner. */ pace: readonly [number, number]; chain: number;
  /** Goût pour gauche, droite, haut, bas, estoc. */ taste: readonly [number, number, number, number, number];
  /** Frapper où la garde n'est pas ; changer de côté en plein geste ; punir une ouverture. */ cunning: number; feint: number; punish: number;
  shove: number; skill: number;
  /** Distance tenue entre deux assauts, au-delà de l'allonge. */ ring: number;
  /** Erreur de visée, en radians. */ wobble: number;
}
/** Plancher du temps de réaction, quel que soit le champion. */
export const HUMAN = 0.2;
const DIRS: readonly Dir[] = ['left', 'right', 'up', 'down'];
/** Poses gardées : une par pas de simulation, soit une seconde pour les plus lentes réactions. */
const SEEN = 64;
const from = new THREE.Vector3(), to = new THREE.Vector3();
/** Face à un archer : souffle gardé avant de courir, repos plus court que dans un duel d'armes. */
const CHASE = { sprint: 25, rest: 14, back: 15, dash: 50, close: 0.9 };
const BOWMAN = { near: 3.6, ideal: 7.5 };

export class Brain {
  private readonly past: DuelPose[] = Array.from({ length: SEEN }, newPose); private n = 0; private readonly saw = newPose(); private was = ''; private wasDir: Dir = 'left';
  private clock = 0; private next = 0; private orbit = 1; private orbitFor = 0; private hold = 0; private twist = -1; private links = 0; private react: number;
  /** Réponse en attente : garde, parade ou esquive. */ private reply: { at: number; what: 'guard' | 'parry' | 'dodge'; dir: Dir; /** Coup prédit à la cadence. */ sure?: true } | null = null;
  private keep = 0; private careIn = 0; private bash = 0; private wide = 0; private fled = 0; private spent = false; private life = 0; private stops = 0;
  /** Dernier coup reçu, écart avec le précédent, coups de la série, et coups qu'il doit rendre. */ private struck = -9; private gap = 0; private run = 0; private hurt = false; private burst = 0;
  /** Coups déjà vus, par côté : il apprend les habitudes. */ private readonly habit = [1, 1, 1, 1];

  /** Arme d'en face : dit combien de temps met sa lame à arriver. */ against: HeroId = 'brenna';
  constructor(private readonly f: Fighter, private readonly s: Style, private readonly level: () => Level, private readonly rng: () => number) { this.react = Math.max(HUMAN, s.react); }

  reset(): void {
    this.n = 0; this.was = ''; this.reply = null; this.keep = this.bash = this.clock = this.hold = this.fled = 0; this.twist = -1; this.links = 0; this.spent = false; this.orbitFor = 0; this.life = this.f.hp; this.stops = this.f.stops; this.struck = -9; this.gap = this.run = this.burst = 0; this.hurt = false;
    this.next = 0.4 + this.rng() * 0.8; this.careIn = 0.5;
  }
  watch(p: DuelPose): void { copyPose(this.past[this.n++ % SEEN]!, p).t = this.clock; }
  /** Un archer ne se laisse pas respirer : on colle à lui, d'autant mieux qu'on est rusé. */
  private get chase(): boolean { return this.against === 'sifa' && this.f.st.hero !== 'sifa' && this.s.cunning > 0.3; }
  private chance(p: number): boolean { return this.rng() < p; }
  private between(a: number, b: number): number { return a + (b - a) * this.rng(); }

  think(dt: number): void {
    this.clock += dt;
    if (!this.n) return;
    let i = 1; const most = Math.min(this.n, SEEN);
    while (i < most && this.past[(this.n - i) % SEEN]!.t > this.clock - this.react) i++;
    const saw = this.past[(this.n - i) % SEEN]!; copyPose(this.saw, saw);
    const { f, s } = this, p = this.saw, late = this.clock - saw.t;
    // Il prolonge l'allure vue, comme tout le monde.
    const x = p.x + p.vx * late * 0.8, z = p.z + p.vz * late * 0.8, dx = x - f.position.x, dz = z - f.position.z, d = Math.max(0.01, Math.hypot(dx, dz));
    const reach = f.st.reach + RULES.radius, armed = f.st.hero === 'sifa';
    if (p.anim !== this.was || (p.anim === 'windup' && p.dir !== this.wasDir)) this.notice(p, d, reach); this.was = p.anim; this.wasDir = p.dir;
    this.look(dt, x, z, d, p);
    f.run = false; f.strafe = 0; f.forward = 0;
    this.feel();
    if (!f.alive || f.stun > 0) { this.reply = null; this.hold = 0; this.keep = 0; return; }
    this.brace(d); this.answer(dt, d);
    const chase = this.chase, rest = chase ? Math.min(s.rest, CHASE.rest) : s.rest;
    if (f.breath.value < rest || f.breath.exhausted) this.spent = true; else if (f.breath.value > Math.min(90, s.rest + (chase ? CHASE.back : 38))) this.spent = false;
    this.steps(dt, d, armed ? BOWMAN.ideal : this.spent && !chase ? reach + s.ring + 1.4 : this.next > this.clock && !chase ? reach + s.ring : reach - (chase ? CHASE.close : 0.45), p);
    this.fled = Math.max(0, this.fled - dt);
    if (this.twist >= 0) this.feint(dt);
    if (this.bash > 0) { this.shove(dt, d); return; }
    // Au contact d'un archer, attendre la flèche suivante lui rend l'avantage : il frappe.
    if (chase && d < reach + 0.2 && this.next <= this.clock && !f.breath.exhausted) { this.reply = null; if (this.keep > 0) { this.keep = 0; f.lower(); } }
    if (this.reply || this.keep > 0) return;
    if (armed && d > BOWMAN.near) this.archery(dt, d); else this.fence(d, reach, p);
    if (f.free && !f.guard.up) this.power(d, p);
  }

  /* ---------- défendre ---------- */
  private notice(p: DuelPose, d: number, reach: number): void {
    const { f, s } = this, blade = p.anim === 'windup' || p.anim === 'thrust', slam = p.anim === 'skill' && d < (this.against === 'ilse' ? HAUL.range : SKILL.anvilRadius) + 0.6;
    if (this.reply?.sure) return;
    if (blade) this.habit[DIRS.indexOf(facing(p.dir))]! += 1;
    if (p.anim !== 'draw' && p.anim !== 'loose' && !slam && !(blade && d < reach + 1.5)) return;
    // Le corps à corps se garde aussitôt vu ; une flèche, dès que la corde se tend ; une onde s'esquive.
    if (p.anim === 'draw') { if (this.chance(s.dodge)) this.orbit = -this.orbit; if (d > 2.5 && this.chance(this.chase ? s.guard * 0.35 : s.guard)) this.reply = { at: this.clock + 0.12, what: 'guard', dir: f.guard.dir }; return; }
    const right = facing(p.dir), dir = this.chance(s.read) ? right : DIRS[Math.floor(this.rng() * 4)]!;
    if (slam || this.chance(s.dodge * 0.5)) { if (this.chance(slam ? s.guard : 1)) this.reply = { at: this.clock + (slam ? 0.12 : 0), what: 'dodge', dir }; return; }
    // Sans souffle, chaque garde rapproche de l'épuisement.
    if (!this.chance(s.guard) || (f.breath.value < 26 && this.chance(s.poise))) return;
    // Une parade se place à l'instant du choc : il retient son geste d'ici là.
    const w = WEAPONS[this.against], parry = this.chance(s.parry);
    this.reply = { at: this.clock + (parry ? Math.max(0, w.time * (w.windup + w.active * 0.5) - this.react - 0.1) : 0), what: parry ? 'parry' : 'guard', dir };
  }
  /** Même chancelant, il sent la cadence des coups reçus. */
  private feel(): void {
    const { f } = this; if (f.hp >= this.life - 0.5) { this.life = f.hp; return; }
    const gap = this.clock - this.struck; this.life = f.hp; this.hurt = true; this.struck = this.clock;
    this.run = gap < WEAPONS[this.against].time * 1.7 ? this.run + 1 : 1; this.gap = gap;
  }
  /** Une série se subit coup après coup si l'on ne réagit qu'au geste : l'aguerri compte la cadence et pare le coup d'après, se couvre, se dégage, ou frappe à son tour. */
  private brace(d: number): void {
    const { f, s } = this, hit = this.hurt, stopped = f.stops !== this.stops; this.hurt = false; this.stops = f.stops;
    // Un coup arrêté laisse la main : il lâche sa garde et répond.
    if (stopped && this.burst) { this.strike(); return; }
    if (stopped && d < f.st.reach + 0.8 && this.chance(s.poise * s.punish)) { f.lower(); this.keep = 0; this.reply = null; this.next = Math.min(this.next, this.clock); return; }
    if (!hit || d > 4.2) return;
    // Deux coups à la même cadence : le troisième est attendu à son heure, puis rendu.
    if (this.run > 1 && s.poise > 0.5 && this.chance(s.poise)) {
      const hop = f.breath.value > 45 && this.chance(s.dodge); f.lower(); this.keep = 0; this.burst = 2;
      this.reply = { at: Math.max(this.clock, this.struck + this.gap - (hop ? 0.16 : 0.1)), what: hop ? 'dodge' : 'parry', dir: this.saw.dir, sure: true }; return;
    }
    if (this.reply || !this.chance(s.poise)) return;
    const side = this.chance(s.read * 0.7) ? facing(this.saw.dir) : DIRS[this.dread()]!, wind = f.breath.value;
    if (this.chance(s.parry)) this.reply = { at: this.clock + Math.max(0, WEAPONS[this.against].time * 1.1 - 0.15), what: 'parry', dir: side };
    else if (wind > 25 && this.chance(s.dodge)) this.reply = { at: this.clock + 0.08, what: 'dodge', dir: side };
    else if (wind > 50 && !f.guard.up && this.chance(s.guard * 0.6)) { f.raise(side, false); if (f.guard.up) { this.keep = 0.74; this.twist = -1; this.hold = 0; } }
    else this.next = Math.min(this.next, this.clock);
  }
  /** Rendre, tout de suite et sans traîner. */
  private strike(): void { this.f.lower(); this.keep = 0; this.reply = null; this.links = 0; this.next = Math.min(this.next, this.clock); }
  private answer(dt: number, d: number): void {
    const { f, s } = this, r = this.reply;
    // Le trait est parti : la garde ne sert plus qu'à ralentir.
    if (this.saw.anim === 'loose' && this.keep > 0.12) this.keep = 0.12;
    if (r && this.clock >= r.at) {
      this.reply = null;
      if (r.sure) r.dir = this.chance(s.read) ? facing(this.saw.dir) : DIRS[this.dread()]!;
      if (r.what === 'dodge') { if (f.dodge(this.orbit, r.sure ? 0 : -0.4)) { if (r.sure) this.strike(); return; } }
      // Déjà engagé dans son propre coup : tant pis, il échange.
      if (!f.swing.busy || f.swing.phase === 'windup') { if (r.what === 'parry') f.lower(); f.raise(r.dir, r.what === 'parry'); this.keep = Math.max(this.keep, this.saw.anim === 'draw' ? 0.85 : 0.42 + s.poise * 0.32); this.twist = -1; this.hold = 0; }
    }
    if (this.keep > 0 && (this.keep -= dt) <= 0) { f.lower(); this.burst = 0; if (this.chance(s.poise * s.punish)) this.next = Math.min(this.next, this.clock); }
    // À portée et sans rien à faire, un prudent lève la garde du côté qu'il redoute.
    if ((this.careIn -= dt) > 0) return;
    this.careIn = this.between(0.35, 0.8);
    if (this.keep <= 0 && !this.spent && !this.chase && f.free && !f.guard.up && d < 4.2 && this.chance(s.caution)) { f.raise(DIRS[this.dread()]!, false); this.keep = this.between(0.35, 0.9); }
  }
  private dread(): number { let k = 0; const h = this.habit; let r = this.rng() * (h[0]! + h[1]! + h[2]! + h[3]!); while (k < 3 && (r -= h[k]!) > 0) k++; return k; }

  /* ---------- se placer ---------- */
  private look(dt: number, x: number, z: number, d: number, p: DuelPose): void {
    const { f, s } = this; this.wide += dt;
    const flight = f.bow.drawing ? d / (BOW.speedMin + (BOW.speedMax - BOW.speedMin) * Math.max(0.3, f.bow.draw)) : 0, w = s.wobble * (f.bow.drawing ? 1 : 0.6);
    // Deux ondes lentes : une main qui cherche, sans tirage au sort à chaque pas.
    f.lookYaw = wrap(f.yaw + bearing(f.position.x, f.position.z, f.yaw, x + p.vx * flight * 0.7, z + p.vz * flight * 0.7) + Math.sin(this.wide * 2.3) * w + Math.sin(this.wide * 5.1) * w * 0.4);
    const rise = p.y + (f.bow.drawing ? 1.15 : 1.2) - f.position.y - MOVE.eyeHeight + (f.bow.drawing ? 0.1 + BOW.gravity * flight * flight / 2 : 0);
    f.lookPitch = clamp(Math.atan2(rise, d) + (f.bow.drawing ? Math.sin(this.wide * 3.7) * w * 0.6 : 0), -0.9, 0.6);
  }
  private steps(dt: number, d: number, goal: number, p: DuelPose): void {
    const { f } = this, away = d < goal - 0.35, near = d > goal + 0.25, gap = Math.abs(d - goal);
    f.forward = near ? 1 : away ? -1 : 0;
    // Pendant son geste, il suit sa cible plutôt que de reprendre ses distances.
    if (f.tell || f.swing.phase === 'windup' || f.swing.phase === 'active') f.forward = d > f.st.reach - 0.25 ? 1 : 0;
    if (p.anim === 'stagger' && f.st.hero !== 'sifa') f.forward = d > f.st.reach ? 1 : 0;
    f.run = f.forward > 0 && gap > (this.chase ? 0.5 : 2.2) && !this.spent && (!this.chase || f.breath.value > CHASE.sprint || p.anim === 'draw');
    if ((this.orbitFor -= dt) <= 0) { this.orbitFor = this.between(0.9, 2.4); if (this.chance(0.45)) this.orbit = -this.orbit; }
    f.strafe = (gap < 1.6 && !this.chase) || away ? this.orbit * (away ? 0.7 : 1) : this.orbit * 0.3;
    // Dos au mur : il glisse de l'autre côté.
    if ((f.strafe || f.forward) && !f.dodging && Math.hypot(f.velocity.x, f.velocity.z) < 0.25 && this.orbitFor < 1.6 && !f.swing.busy) { this.orbit = -this.orbit; this.orbitFor = 2; }
    if (f.dodging || f.stun > 0) return;
    const pinned = away && !this.fled && (f.st.hero === 'sifa' ? d < 2.8 : f.st.hero === 'ilse' && d < 1.9);
    if (this.chase && d > 2.6 && d < 5 && this.saw.anim === 'draw' && f.breath.value > CHASE.dash && this.chance(this.s.dodge * dt * 2.5)) f.dodge(this.orbit, 1);
    if (pinned && this.chance(this.s.dodge * dt * 2.5) && f.dodge(this.orbit, -0.8)) this.fled = 0.8;
  }

  /* ---------- attaquer ---------- */
  private pick(p: DuelPose): { kind: 'cut' | 'thrust'; dir: Dir } {
    const t = this.s.taste, sum = t[0] + t[1] + t[2] + t[3] + t[4], shut = p.guard && this.chance(this.s.cunning) ? facing(p.dir) : null;
    for (let tries = 0; tries < 4; tries++) {
      let r = this.rng() * sum, k = 0; while (k < 4 && (r -= t[k]!) > 0) k++;
      if (k === 4) { const dir: Dir = this.chance(0.5) ? 'left' : 'right'; if (dir !== shut) return { kind: 'thrust', dir }; continue; }
      if (DIRS[k] !== shut) return { kind: 'cut', dir: DIRS[k]! };
    }
    return { kind: 'cut', dir: shut === 'left' ? 'right' : 'left' };
  }
  private fence(d: number, reach: number, p: DuelPose): void {
    const { f, s } = this, open = p.anim === 'stagger' || p.anim === 'recover', close = d < reach - 0.1;
    // Même à bout de souffle, on ne laisse pas passer un adversaire qui chancelle.
    if (!f.free || !close || (this.spent && !(p.anim === 'stagger' && s.poise > 0.5)) || this.clock < 0.25) return;
    if (open && this.next > this.clock && this.chance(s.punish)) this.next = this.clock; else if (open && this.next > this.clock) this.next += 0.12;
    if (this.next > this.clock) return;
    // Collé à elle, la lance ne blesse plus : elle repousse d'abord.
    if ((p.guard || f.st.hero === 'ilse') && f.shoveReady && d < 1.6 && this.chance(s.shove)) { f.raise(DIRS[this.dread()]!, false); this.bash = 0.45; return; }
    const { kind, dir } = this.pick(p), tell = Math.max(0.06, s.tell * this.between(0.85, 1.2) * (this.links ? 0.6 : 1));
    if (!f.threaten(kind, dir, tell, this.links > 0)) return;
    this.twist = kind === 'cut' && this.chance(s.feint) ? tell * 0.5 : -1;
    if (this.burst ? --this.burst > 0 : this.links < 3 && this.chance(s.chain)) { this.links++; this.next = this.clock + tell + f.st.swingTime * 0.9; } else { this.links = 0; this.next = this.clock + tell + f.st.swingTime + this.between(s.pace[0], s.pace[1]); }
  }
  private feint(dt: number): void {
    if ((this.twist -= dt) > 0) return;
    this.twist = -1; const t = this.f.tell; if (t) t.dir = t.dir === 'left' ? 'right' : t.dir === 'right' ? (this.chance(0.5) ? 'left' : 'down') : 'left';
  }
  private shove(dt: number, d: number): void {
    const { f } = this; this.bash -= dt; f.forward = 1;
    if (d < 1.9 && f.shove()) { this.bash = 0; this.keep = 0.32; this.next = this.clock + 0.34; } else if (this.bash <= 0) f.lower();
  }
  private archery(dt: number, d: number): void {
    const { f } = this;
    if (f.pull) {
      this.hold -= dt; const off = Math.abs(wrap(f.lookYaw - f.yaw));
      if (this.hold <= 0 && off < 0.12) { f.pull = false; this.next = this.clock + this.between(this.s.pace[0], this.s.pace[1]); }
      return;
    }
    if (this.next > this.clock || this.spent || !this.level().lineOfSight(from.copy(f.position).setY(f.position.y + MOVE.eyeHeight), to.set(this.saw.x, this.saw.y + 1.2, this.saw.z))) return;
    if (f.draw()) this.hold = this.between(0.5, 0.8) + (d > 8 ? 0.1 : 0);
  }
  private power(d: number, p: DuelPose): void {
    const { f, s } = this, id = f.st.hero;
    if (f.skill.cooldown > 0 || this.careIn > 0.05 || !this.chance(s.skill)) return;
    if (id === 'brenna' ? d < 4.5 && f.breath.value < 70 : id === 'oric' ? d < 3.6 && p.anim !== 'dodge' : id === 'ilse' ? d > 2.8 && d < 7.5 && p.anim !== 'dodge' && p.anim !== 'guard' : d > 3 && d < 9 && p.anim !== 'dodge') f.cast();
  }
}
