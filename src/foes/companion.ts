/** Mathurin près du héros : il ne frappe pas, il retient. Il attrape un Sourd et le tient quelques secondes ; si le héros n'y touche pas à temps, c'est lui qui prend le coup.
 * Il n'est pas dans la liste des Sourds : ni les armes du héros ni celles des Sourds ne le visent. */
import * as THREE from 'three';
import type { Ctx, Foe } from '../core/types';
import { damp } from '../core/math';
import { FoeBody } from './body';
import { distXZ, wrap } from './shared';
import { GUEST, HOLD, SPECS } from './specs';

/** Ce qui arrive : il en retient un, il saigne et n'a plus qu'une prise, il s'en va blessé, il tombe pour de bon. */
export type HoldNews = 'tient' | 'saigne' | 'part' | 'tombe';
type State = 'suit' | 'va' | 'tient' | 'sonne' | 'part' | 'salue' | 'couche' | 'loin';
const dir = new THREE.Vector3(), goal = new THREE.Vector3();

export class Companion {
  readonly position = new THREE.Vector3(); state: State = 'loin'; /** Prises qu'il peut encore rater. */ left = 0;
  private body: FoeBody | null = null; private heading = 0; private t = 0; private rest = 0; private speed = 0;
  private prey: Foe | null = null; private helped = false; private frail = false; private readonly off: (() => void)[] = [];
  constructor(private readonly ctx: Ctx, private readonly say: (what: HoldNews) => void) {}
  /** Celui qu'il tient en ce moment. */ get held(): Foe | null { return this.state === 'tient' ? this.prey : null; }

  /** `frail` : déjà tombé une fois, il ne se relèverait pas. */
  start(frail: boolean): void {
    this.stop(); const { ctx } = this, level = ctx.level(), hero = ctx.player(), fire = this.fire();
    this.body = new FoeBody('piocheur', ctx.assets, GUEST.model); ctx.scene.add(this.body.root); this.body.setShadow(true);
    // De l'autre côté du feu : il était là avant le héros.
    const x = fire.x - hero.position.x, z = fire.z - hero.position.z, l = Math.hypot(x, z); this.position.set(fire.x + (l > 0.1 ? x / l : 0) * GUEST.near, 0, fire.z + (l > 0.1 ? z / l : 1) * GUEST.near); level.resolve(this.position, HOLD.radius);
    this.position.y = level.heightAt(this.position.x, this.position.z); this.heading = Math.atan2(fire.x - this.position.x, fire.z - this.position.z);
    this.frail = frail; this.left = HOLD.strength; this.rest = HOLD.first; this.speed = 0; this.go('suit');
    this.off.push(ctx.bus.on('foe:hit', (e) => { if (e.foe === this.prey && e.source === 'hero') this.helped = true; }), ctx.bus.on('night:won', () => { if (this.fit) this.go('salue'); }));
  }
  stop(): void { for (const f of this.off) f(); this.off.length = 0; this.body?.dispose(); this.body = null; this.prey = null; this.state = 'loin'; }
  /** Encore en état d'aider. */ get fit(): boolean { return this.body !== null && this.state !== 'part' && this.state !== 'couche' && this.state !== 'loin'; }

  step(dt: number, time: number): void {
    const b = this.body; if (!b || dt <= 0) return; dt = Math.min(dt, 0.1); this.t += dt; const hero = this.ctx.player(); let want = 0, face: THREE.Vector3 | null = null;
    switch (this.state) {
      case 'suit': {
        if ((this.rest -= dt) <= 0) { this.rest = 0.4; if (hero.alive && (this.prey = this.pick())) { this.go('va'); break; } }
        const d = distXZ(this.position, hero.position), near = distXZ(this.position, this.fire());
        // Il reste au feu tant que le héros n'en est pas loin.
        const home = distXZ(hero.position, this.fire()) < HOLD.home; goal.copy(home ? this.fire() : hero.position); const gap = home ? near : d, stay = home ? GUEST.near : HOLD.follow;
        if (gap > stay + (this.speed > 0.2 ? 0.2 : 1.4)) want = gap > stay + 5 ? HOLD.run : HOLD.walk; else face = home ? goal : hero.position; break;
      }
      case 'va': {
        const p = this.prey!; if (!p.alive || p.mild || !hero.alive || this.t > HOLD.chase || distXZ(p.position, hero.position) > HOLD.near + 3) { this.prey = null; this.rest = 0.6; this.go('suit'); break; }
        if (distXZ(this.position, p.position) <= p.radius + HOLD.touch) { this.grab(p); break; } goal.copy(p.position); want = HOLD.run; break;
      }
      case 'tient': {
        const p = this.prey!; face = p.position; this.cling(p, dt);
        if (!p.alive || this.helped) { this.prey = null; this.rest = HOLD.every; this.go('suit'); } else if (this.t >= HOLD.time) this.hurt(p); break;
      }
      case 'sonne': if (this.t >= HOLD.dazed) this.go('suit'); break;
      case 'part': want = HOLD.limp; if (distXZ(this.position, goal) < 1.6 || this.t > HOLD.leave) { this.state = 'loin'; b.root.visible = false; } break;
      case 'salue': face = hero.position; break;
      default:
    }
    this.move(dt, want, face, hero.position);
    if (this.state === 'suit' || this.state === 'va' || this.state === 'part') {
      if (this.speed > HOLD.walk + 0.5) b.loop('Run', Math.min(1.6, this.speed / HOLD.clipRun)); else if (this.speed > 0.25) b.walk(0, this.speed, { Walk: GUEST.clip, Back: GUEST.clip, Side_L: GUEST.clip, Side_R: GUEST.clip });
      else b.loop(distXZ(this.position, this.fire()) < GUEST.near + 0.8 ? 'Warm' : 'Idle', 1, 0.4);
    }
    b.setSway(this.state === 'part' ? 0.6 : 0); b.update(dt, time, this.position, this.heading, this.speed, false, this.state === 'couche', true);
  }

  private go(s: State): void {
    this.state = s; this.t = 0; const b = this.body; if (!b) return;
    if (s === 'tient') b.loop('Hold', 1, 0.12); else if (s === 'sonne') b.act('Stagger', HOLD.dazed, 0.05); else if (s === 'couche') b.die('Death'); else if (s === 'salue') b.act('Greet', 0, 0.3);
  }
  /** Le plus proche de lui, parmi ceux qui serrent le héros ; jamais un chef, un élite, un lourd, ni une bête au ras du sol. */
  private pick(): Foe | null {
    const { list } = this.ctx.foes(), hero = this.ctx.player().position; let best: Foe | null = null, far: number = HOLD.seek;
    for (let i = 0; i < list.length; i++) {
      const f = list[i]!; if (!f.alive || f.mild || f.bearer || f.elite || f.polite || f.tag === 'duel' || SPECS[f.kind].mass > HOLD.mass || f.height < HOLD.tall || distXZ(f.position, hero) > HOLD.near) continue;
      const d = distXZ(f.position, this.position); if (d < far) { far = d; best = f; }
    }
    return best;
  }
  private grab(f: Foe): void { this.helped = false; f.stagger(HOLD.time); this.go('tient'); this.ctx.bus.emit('foe:voice', { foe: f, what: 'pain' }); this.say('tient'); }
  /** Il le serre de près, les mains sur lui, même si l'autre titube. */
  private cling(f: Foe, dt: number): void {
    const p = this.position, x = p.x - f.position.x, z = p.z - f.position.z, d = Math.hypot(x, z) || 1, k = damp(d, f.radius + HOLD.grip, 10, dt) / d; p.x = f.position.x + x * k; p.z = f.position.z + z * k;
  }
  /** Personne n'est venu : le Sourd se dégage, et le coup est pour lui. */
  private hurt(f: Foe): void {
    this.prey = null; this.left--; this.rest = HOLD.every; const dx = this.position.x - f.position.x, dz = this.position.z - f.position.z, l = Math.hypot(dx, dz) || 1, c = Math.cos(this.heading), s = Math.sin(this.heading);
    this.body!.recoil((dx * c - dz * s) / l, (dx * s + dz * c) / l, 5); goal.copy(this.position); goal.y += 1.2; this.ctx.bus.emit('world:clang', { point: goal.clone(), surface: 'wood' });
    if (this.left > 0) { this.go('sonne'); if (this.left === 1) this.say('saigne'); return; }
    if (this.frail) { this.go('couche'); this.say('tombe'); return; }
    goal.copy(this.gate()); this.exit.copy(goal); this.go('part'); this.say('part');
  }
  private readonly exit = new THREE.Vector3();
  private fire(): THREE.Vector3 { const l = this.ctx.level(); for (let i = 0; i < l.interactables.length; i++) if (l.interactables[i]!.id === 'feu') return l.interactables[i]!.position; return l.spawn.position; }
  private gate(): THREE.Vector3 {
    const { gates, spawn } = this.ctx.level(); let best = spawn.position, far = Infinity; for (const list of Object.values(gates)) for (const g of list ?? []) { const d = distXZ(g, this.position); if (d < far) { far = d; best = g; } } return best;
  }
  private move(dt: number, want: number, face: THREE.Vector3 | null, hero: THREE.Vector3): void {
    const p = this.position, level = this.ctx.level(); if (this.state === 'couche' || this.state === 'loin') { this.speed = 0; return; }
    if (this.state === 'part') goal.copy(this.exit);
    this.speed = damp(this.speed, want, want ? 6 : 10, dt);
    if (want) { level.steer(p, goal, dir); this.turn(Math.atan2(dir.x, dir.z), 7, dt); p.x += dir.x * this.speed * dt; p.z += dir.z * this.speed * dt; } else if (face) this.turn(Math.atan2(face.x - p.x, face.z - p.z), 4, dt);
    // Il s'écarte du héros, jamais l'inverse.
    const x = p.x - hero.x, z = p.z - hero.z, d = Math.hypot(x, z); if (d < HOLD.room && d > 1e-3) { const k = Math.min(HOLD.room - d, 3 * dt) / d; p.x += x * k; p.z += z * k; }
    level.resolve(p, HOLD.radius); p.y = damp(p.y, level.heightAt(p.x, p.z), 16, dt);
  }
  private turn(to: number, rate: number, dt: number): void { const d = wrap(to - this.heading), m = rate * dt; this.heading = wrap(this.heading + Math.max(-m, Math.min(m, d))); }
}
