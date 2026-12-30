/** Sur le chemin : un porte-lanterne à l'écart des Sourds qui barrent la route. Il compte les gestes du héros, puis file vers la montagne. */
import * as THREE from 'three';
import { lastMouth, ORIGIN } from '../../core/route';
import type { Foe } from '../../core/types';
import type { Shown } from '../../core/wary';
import type { FoeUnit } from '../../foes/unit';
import { lessonOf, WATCH, watchDue } from '../guetteur';
import type { RoadHost } from '.';
import { hold, muster } from '../muster';
import { GUET, type Guet } from './guet';

type At = readonly [x: number, z: number];
/** En local du chemin : où il se tient, en vue de ceux qui barrent la route, puis par où il s'en va. Du côté couchant, puis levant. */
export const STANDS: readonly [readonly At[], readonly At[]] = [[[-18, 7], [15.5, 1], [17.5, -8]], [[21, -4]]];
/** Il finit par la dernière galerie ouverte : les autres sont barrées. */
export const flight = (side: 0 | 1, won: number): readonly At[] => { const x = lastMouth(won); return [...STANDS[side], [x, -22], [x, -36]]; };
/** Mètres : on le remarque, on le fait fuir en plein combat : à qui ne fait que passer, il ne prête rien. Secondes où il range son ardoise avant de courir, allure en part de sa course de chaque côté (le couchant fait un long détour), secondes au plus. */
export const SPY = { seen: 26, shy: 7, pack: 1.4, pace: [1.4, 0.95], span: 40, hardness: 0.85 } as const;
const blank = (): Record<Shown, number> => ({ parade: 0, esquive: 0, bourrade: 0, lourd: 0 });

export class Guetteur {
  private mood: 'absent' | 'guette' | 'range' | 'court' = 'absent'; private side: 0 | 1 = 0; private won = 0; private u: FoeUnit | null = null; private n = blank(); private t = 0; private noted = false; private hurt = false;
  constructor(private readonly host: RoadHost, private readonly guet: Guet) {
    const { bus } = host.ctx, see = (g: Shown): void => { if (this.mood === 'guette' && this.noted && guet.awake) this.n[g]++; };
    bus.on('player:hurt', (e) => { if (e.result === 'parried') see('parade'); }); bus.on('player:perfect', () => see('esquive')); bus.on('player:shove', (e) => { if (e.hits > 0) see('bourrade'); });
    bus.on('foe:hit', (e) => { if (e.foe === this.u) this.hurt = true; else if (e.source === 'hero' && e.kind === 'heavy') see('lourd'); });
    bus.on('foe:death', ({ foe }) => { if (this.mine(foe)) this.end(true); }); bus.on('foe:escape', ({ foe }) => { if (this.mine(foe)) this.end(false); });
  }
  private mine(f: Foe): boolean { return this.mood !== 'absent' && f === this.u; }
  /** Ce départ est à lui. */ get here(): boolean { return this.mood !== 'absent'; }
  /** On court après lui : l'arme reste en main. */ get chased(): boolean { return this.mood === 'range' || this.mood === 'court'; }

  /** `out` : on quitte le village pour une nuit. `busy` : ce départ a déjà sa surprise. `side` : là où les Sourds barrent la route. */
  enter(out: boolean, won: number, busy: boolean, side: 0 | 1): void {
    const { village: v } = this.host.progress; this.leave(); this.side = side; this.won = won; if (out && !busy && this.guet.some && watchDue(v.tale.guetteur, v.lot, won)) this.mood = 'guette';
  }
  leave(): void { this.mood = 'absent'; this.u = null; this.n = blank(); this.t = 0; this.noted = this.hurt = false; }

  step(dt: number): void {
    if (this.mood === 'absent' || this.mood === 'court') return; const { ctx } = this.host, hero = ctx.player(), [ox, oz] = ORIGIN.chemin, [at] = STANDS[this.side];
    if (!this.u) {
      const band = this.host.band(), p = new THREE.Vector3(at![0] + ox, 0, at![1] + oz); if (!band) return;
      if (hero.position.distanceTo(p) < GUET.shy) { this.leave(); return; }
      this.u = muster(ctx, band, 'lanterne', p, SPY.hardness); this.u.heading = Math.atan2(hero.position.x - p.x, hero.position.z - p.z);
    }
    const { u } = this; if (!u.alive) { this.leave(); return; }
    hold(u); const p = u.position, far = Math.hypot(hero.position.x - p.x, hero.position.z - p.z);
    if (this.mood === 'guette') {
      u.turnTo(Math.atan2(hero.position.x - p.x, hero.position.z - p.z), 3, dt);
      if (!this.noted && far <= SPY.seen) { this.noted = true; this.note(WATCH.title, WATCH.far, 8); }
      if (this.noted && (!this.guet.some || (far <= SPY.shy && this.guet.awake) || this.hurt)) {
        const g = lessonOf(this.n); this.mood = 'range'; this.t = this.hurt ? SPY.pack : 0; ctx.bus.emit('foe:voice', { foe: u, what: 'alert' }); this.note(WATCH.off, g ? WATCH.off_line[g] : WATCH.none, 5);
      }
      return;
    }
    if ((this.t += dt) < SPY.pack && !this.hurt) return;
    this.mood = 'court'; u.bolt(flight(this.side, this.won).slice(1).map(([x, z]) => new THREE.Vector3(x + ox, 0, z + oz)), SPY.span, SPY.pace[this.side], false);
  }
  /** Rattrapé, ou parti : l'histoire est écrite. */
  private end(felled: boolean): void {
    const g = lessonOf(this.n); this.leave(); if (!this.host.progress.watched(felled ? null : g, felled)) return;
    if (felled) { this.host.ctx.bus.emit('road:take', { at: this.host.ctx.player().position.clone(), rare: true }); this.note(WATCH.felled, WATCH.felled_line, 5); } else if (g) this.note(WATCH.told, WATCH.told_line[g], 8); else this.note(WATCH.gone, WATCH.gone_line, 4);
  }
  private note(title: string, line: string, time: number): void { this.host.ctx.bus.emit('village:note', { title, line, time }); }
}
