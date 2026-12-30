/** Au retour d'une arène : un Sourd suit le héros, et s'arrête quand on le regarde (`game/suivi.ts` en tient les règles). */
import * as THREE from 'three';
import { isNight, ORIGIN, PASSAGES } from '../../core/route';
import type { LevelId } from '../../core/types';
import type { FoeUnit } from '../../foes/unit';
import { DROPPED, FOLLOW, followDue, type Follow, type FollowEnd } from '../suivi';
import { hold, muster } from '../muster';
import type { RoadHost } from '.';
import type { Around } from './recits';

type At = readonly [x: number, z: number];
/** Mètres et secondes. `off` : chemin fait avant qu'il paraisse, derrière. `gap` : il s'arrête là. `eye` : cosinus du regard, `sight` : jusqu'où. `blink` : un regard plus bref ne compte pas. `grace` : le temps de comprendre. `still` : le regarder sans bouger. `looks` : regards en marchant avant qu'il parte. `shy` : on va vers lui. `door`, `lag` : arrivé au portail, et lui pas loin. */
export const PAS = { off: 13, gap: 8, eye: 0.72, sight: 26, blink: 0.35, grace: 3, still: 3.5, stop: 0.4, looks: 3, shy: 4.8, door: 5.5, lag: 20, run: 5.8, span: 40, pace: 1.1, hardness: 0.85, crumb: 1 } as const;
/** Devant le portail, et le masque à son pied. */
export const GATE: At = [7, 27], MASK: At = [4.75, 30.5];
const NEVER = 1e3;

export class Suivi {
  private mood: 'absent' | 'attend' | 'suit' | 'assis' | 'part' = 'absent'; private from: LevelId = 'forge'; private u: FoeUnit | null = null; private readonly crumbs: THREE.Vector3[] = [];
  private t = 0; private gaze = 0; private still = 0; private looks = 0; private readonly dir = new THREE.Vector3(); private readonly eye = new THREE.Vector3();
  constructor(private readonly host: RoadHost, private readonly around: Around) {
    const { bus } = host.ctx; bus.on('foe:death', ({ foe }) => { if (foe === this.u && this.mood === 'suit') this.end('chasse'); });
  }
  private get tale(): Follow | undefined { return this.host.progress.village.tale.suivi; }
  /** Il est là, ou il part. */ get unit(): FoeUnit | null { return this.u; }

  /** `plain` : ni expédition ni défi. */
  enter(from: LevelId, won: number, plain: boolean): void {
    this.leave(); const { village: v } = this.host.progress, f = this.tale; this.from = from; if (plain && isNight(from) && followDue(f, v.lot, won)) this.mood = 'attend';
    this.around.show('butin:suivi:masque', f?.did === 'mene' ? MASK : null); this.around.show('butin:suivi:assis', f?.did === 'assis' ? f.at! : null); this.around.show('butin:suivi:sac', null);
  }
  leave(): void { this.mood = 'absent'; this.u = null; this.crumbs.length = 0; this.t = this.gaze = this.still = this.looks = 0; }

  step(dt: number): void {
    if (this.mood === 'absent' || this.mood === 'part') return; const { ctx } = this.host, hero = ctx.player(), h = hero.position, [ox, oz] = ORIGIN.chemin;
    if (this.mood === 'attend') { this.appear(h); return; }
    const u = this.u!; if (!u.alive) { this.leave(); return; }
    hold(u); if (this.mood === 'assis') { u.quits = NEVER; return; } if (this.around.awake() || !hero.alive) return;
    const p = u.position, d = Math.hypot(h.x - p.x, h.z - p.z), seen = this.sees(p, d); this.t += dt;
    if (d < PAS.shy) { this.flee(); return; }
    if (seen) {
      const was = this.gaze; this.gaze += dt; this.still = Math.hypot(hero.velocity.x, hero.velocity.z) < PAS.stop ? this.still + dt : 0; u.turnTo(Math.atan2(h.x - p.x, h.z - p.z), 3, dt);
      if (this.still >= PAS.still) { this.sit(); return; }
      if (was < PAS.blink && this.gaze >= PAS.blink && this.t > PAS.grace) { this.looks++; if (this.looks >= PAS.looks) { this.flee(); return; } if (this.looks === PAS.looks - 1) this.note(FOLLOW.wary, FOLLOW.waryLine, 4); }
      return;
    }
    this.gaze = this.still = 0;
    if (Math.hypot(h.x - ox - GATE[0], h.z - oz - GATE[1]) < PAS.door && d < PAS.lag) { this.end('mene'); this.around.show('butin:suivi:masque', MASK); this.go(); return; }
    if (d <= PAS.gap) { if (Math.hypot(hero.velocity.x, hero.velocity.z) < PAS.stop) u.turnTo(Math.atan2(h.x - p.x, h.z - p.z), 3, dt); return; }
    // Au pas du héros, un peu plus vite s'il a pris du retard.
    ctx.level().steer(p, h, this.dir); u.wish.copy(this.dir); u.wishSpeed = Math.min(PAS.run, 1.4 + (d - PAS.gap) * 1.3);
  }
  /** Sur les pas du héros, dans son dos. */
  private appear(h: THREE.Vector3): void {
    const { crumbs } = this, last = crumbs.at(-1); if (!last || Math.hypot(last.x - h.x, last.z - h.z) >= PAS.crumb) { crumbs.push(h.clone()); if (crumbs.length > 48) crumbs.shift(); }
    if (crumbs.length * PAS.crumb < PAS.off || this.around.awake()) return; const band = this.host.band(); if (!band) return;
    const at = [...crumbs].reverse().find((c) => { const d = Math.hypot(c.x - h.x, c.z - h.z); return d >= PAS.gap + 2 && !this.sees(c, d); }); if (!at) return;
    this.u = muster(this.host.ctx, band, 'rodeur', at.clone(), PAS.hardness); hold(this.u); this.u.heading = Math.atan2(h.x - at.x, h.z - at.z); this.mood = 'suit'; this.t = 0; this.note(FOLLOW.title, FOLLOW.seen, 9);
  }
  private sees(p: THREE.Vector3, d: number): boolean {
    const hero = this.host.ctx.player(), h = hero.position; if (d > PAS.sight || d < 1e-3 || (-Math.sin(hero.yaw) * (p.x - h.x) - Math.cos(hero.yaw) * (p.z - h.z)) / d < PAS.eye) return false;
    return this.host.ctx.level().lineOfSight(hero.eye, this.eye.set(p.x, p.y + 1.3, p.z));
  }
  private sit(): void { const p = this.u!.position, [ox, oz] = ORIGIN.chemin, near = (n: number): number => Math.round(n * 10) / 10; this.end('assis', [near(p.x - ox), near(p.z - oz)]); this.mood = 'assis'; this.u!.seated = true; this.u!.quits = NEVER; }
  private flee(): void { this.host.ctx.bus.emit('foe:voice', { foe: this.u!, what: 'alert' }); this.end('chasse'); this.go(); }
  /** Il s'en va par où il est venu. */
  private go(): void {
    const [ox, oz] = ORIGIN.chemin, x = PASSAGES[this.from as 'forge'].at[0] - ox; this.mood = 'part'; this.u!.bolt([new THREE.Vector3(x + ox, 0, -22 + oz), new THREE.Vector3(x + ox, 0, -36 + oz)], PAS.span, PAS.pace, false);
  }
  private end(did: FollowEnd, at?: At): void {
    this.host.progress.trailed(did, at); if (did === 'chasse') { this.mood = 'part'; const p = this.u!.position; this.around.show('butin:suivi:sac', [p.x - ORIGIN.chemin[0], p.z - ORIGIN.chemin[1]]); }
    const [title, line] = did === 'mene' ? [FOLLOW.led, FOLLOW.ledLine] as const : did === 'assis' ? [FOLLOW.sat, FOLLOW.satLine] as const : [FOLLOW.gone, FOLLOW.goneLine] as const; this.note(title, line, 8);
  }
  /** Vrai si l'objet est à lui. */
  take(loot: string): boolean {
    if (!loot.startsWith('suivi:')) return false; if (this.around.awake()) return true; if (loot === 'suivi:sac') { if (this.host.progress.takeMatter('suivi:sac', DROPPED)) this.around.took('butin:suivi:sac', true); } else if (loot === 'suivi:masque') this.around.say(FOLLOW.mask, FOLLOW.maskLine); else this.around.say(FOLLOW.man, FOLLOW.manLine); return true;
  }
  private note(title: string, line: string, time: number): void { this.host.ctx.bus.emit('village:note', { title, line, time }); }
}
