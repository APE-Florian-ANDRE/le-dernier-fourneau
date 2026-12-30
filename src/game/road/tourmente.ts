/** Au départ pour une nuit : la neige se referme, et l'on se guide sur les coups que frappe Thècle (`game/tourmente.ts` en tient les règles). */
import * as THREE from 'three';
import { ORIGIN } from '../../core/route';
import { STORM, stormDue, type Storm, type StormEnd } from '../tourmente';
import type { RoadHost, Side } from '.';
import type { Around } from './recits';

type At = readonly [x: number, z: number];
export type Bearing = keyof typeof STORM.from;
/** Où elle se tient, en local du chemin : à l'opposé des Sourds qui barrent la route, loin des lanternes et des troncs. */
export const LOST: readonly [At, At] = [[30, 20], [-23, 1]];
/** Mètres et secondes. `falls` : passé ce point, elle tombe. `every` : entre deux séries de coups. `near`, `wait` : rester près d'elle. `up` : au-delà, on monte vraiment. `tell` : séries entre deux rappels écrits. */
export const TAP = { falls: 21, first: 3.5, every: 5.5, near: 5, wait: 12, up: -18, tell: 3 } as const;
/** D'où viennent les coups, pour qui regarde vers `yaw`. */
export function bearing(yaw: number, dx: number, dz: number): Bearing {
  const ahead = -Math.sin(yaw) * dx - Math.cos(yaw) * dz, right = Math.cos(yaw) * dx - Math.sin(yaw) * dz; return Math.abs(ahead) >= Math.abs(right) ? (ahead >= 0 ? 'devant' : 'dos') : right > 0 ? 'droite' : 'gauche';
}

export class Tourmente {
  /** `attend` : elle va tomber. `frappe` : elle est là, on cherche. `reste` : on attend près d'elle. `apprend` : on monte, ses coups dans le dos. */
  private mood: 'absent' | 'attend' | 'frappe' | 'reste' | 'apprend' = 'absent'; private at: At = LOST[0]; private t = 0; private near = 0; private told: Bearing | null = null; private quiet = 0; private z = 0;
  constructor(private readonly host: RoadHost, private readonly around: Around) {}
  private get tale(): Storm | undefined { return this.host.progress.village.tale.tourmente; }
  /** Thècle est perdue : lui parler, c'est l'avoir trouvée. */ get lost(): boolean { return this.mood !== 'absent'; }

  /** `out` : on quitte le village pour une nuit ordinaire. `busy` : ce départ a déjà sa surprise. */
  enter(out: boolean, won: number, busy: boolean, side: Side): void {
    this.reset(); const { village: v } = this.host.progress; if (!out || busy || !stormDue(this.tale, v.lot, won)) return;
    this.mood = 'attend'; this.at = LOST[side]; this.around.show('passant:thecle', this.at);
  }
  /** On quitte le chemin. Là-haut, l'histoire est écrite ; au village, elle attendra. */
  leave(): void {
    const { mood } = this, up = this.z < TAP.up; this.reset(); if (!up || mood === 'absent' || mood === 'attend') return;
    if (mood === 'apprend') this.end('marche', STORM.through, STORM.throughLine); else this.end('passe', STORM.past, STORM.pastLine);
  }
  /** Tombé en route : rien n'est joué. */ reset(): void { if (this.mood !== 'absent' && this.mood !== 'attend') this.blow(false); this.mood = 'absent'; this.t = this.near = this.quiet = this.z = 0; this.told = null; }

  step(dt: number): void {
    if (this.mood === 'absent') return; const { ctx } = this.host, hero = ctx.player(), [ox, oz] = ORIGIN.chemin; this.z = hero.position.z - oz;
    if (this.mood === 'attend') { if (this.z < TAP.falls && !this.around.awake()) { this.mood = 'frappe'; this.t = TAP.first; this.blow(true); this.note(STORM.title, STORM.falls, 9); } return; }
    if (this.around.awake() || !hero.alive) return; const dx = this.at[0] + ox - hero.position.x, dz = this.at[1] + oz - hero.position.z;
    if (this.mood === 'reste') { if (Math.hypot(dx, dz) <= TAP.near && (this.near += dt) >= TAP.wait) { this.reset(); this.end('abri', STORM.clear, STORM.clearLine); } return; }
    if ((this.t -= dt) > 0) return; this.t = TAP.every; ctx.bus.emit('road:tap', { at: new THREE.Vector3(this.at[0] + ox, hero.position.y + 1.2, this.at[1] + oz) });
    // Aussi à l'écrit : quand la direction change, et de temps en temps.
    const from = bearing(hero.yaw, dx, dz); if (from !== this.told || ++this.quiet >= TAP.tell) { this.told = from; this.quiet = 0; this.note(STORM.taps, STORM.from[from], 3.5); }
  }
  talk(): void {
    if (this.mood === 'reste') { this.note(STORM.near, STORM.nearLine, 5); return; } if (this.mood === 'apprend') { this.around.say(STORM.who, STORM.learning); return; }
    this.host.open({ speaker: STORM.who, text: `${STORM.plea}\n${STORM.rules}`, choices: [STORM.stay, STORM.learn], onChoice: (i) => {
      if (this.mood !== 'frappe') return; this.mood = i === 0 ? 'reste' : 'apprend'; this.t = TAP.every; this.around.say(STORM.who, i === 0 ? STORM.staying : STORM.learning);
    } });
  }
  private end(did: StormEnd, title: string, line: string): void { this.host.progress.weathered(did); this.note(title, line, 8); }
  private blow(on: boolean): void { this.host.ctx.bus.emit('road:storm', { on }); }
  private note(title: string, line: string, time: number): void { this.host.ctx.bus.emit('village:note', { title, line, time }); }
}
