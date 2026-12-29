/** Sur le chemin : deux lampes qui faiblissent, une seule à ranimer. */
import { ORIGIN } from '../../core/route';
import { LAMPS, LAMPS_FROM, OIL, SHARE, shareDue, type Lamps } from '../lampes';
import type { RoadHost } from '.';
import type { Around } from './recits';

type At = readonly [x: number, z: number];
/** En local du chemin : couchant, levant. On voit les deux de la galerie du village, et l'on tourne le dos à l'une en allant vers l'autre. */
export const POSTS: readonly [At, At] = [[-30, 19.5], [36, 27.5]];
/** Au pied de la lampe du mineur, du côté du sentier. */
export const FOOT: At = [-29, 20.5];
/** Mètres : on y est ; l'autre s'éteint, et celle-ci tient tant qu'on reste. */
const CLOSE = 4;
/** Bouche de la galerie du village : avant elle, on ne voit que la roche. */
const MOUTH = 30.5;
/** Mètres en un pas de calcul : au-delà, on ne marchait pas. */
const LEAP = 1;
const SIDES = [0, 1] as const;

export class Lampes {
  /** Mètres d'huile ; 0 : rien ne se joue. */ private oil = 0; /** Celle que l'on a rejointe. */ private near: 0 | 1 | null = null; /** On est sorti de la galerie, on les a vues. */ private seen = false; private x = 0; private z = 0;
  constructor(private readonly host: RoadHost, private readonly around: Around) {}
  private get lamps(): Lamps | undefined { return this.host.progress.village.tale.lampes; }
  private note(title: string, line: string, time: number): void { this.host.ctx.bus.emit('village:note', { title, line, time }); }

  /** `out` : on quitte le village pour une nuit. */
  enter(out: boolean, won: number): void {
    this.near = null; this.seen = false; ({ x: this.x, z: this.z } = this.host.ctx.player().position); this.oil = !this.lamps && out && won >= LAMPS_FROM ? OIL : 0;
    this.paint();
  }
  step(): void {
    if (!this.oil) return; const { x, z } = this.host.ctx.player().position, d = Math.hypot(x - this.x, z - this.z); this.x = x; this.z = z;
    if (!this.seen) { if (z - ORIGIN.chemin[1] > MOUTH) return; this.seen = true; this.note(LAMPS.title, LAMPS.far, 7); }
    for (const i of SIDES) {
      if (this.near === 1 - i || Math.hypot(x - ORIGIN.chemin[0] - POSTS[i][0], z - ORIGIN.chemin[1] - POSTS[i][1]) > CLOSE) continue;
      if (this.near === null) { this.near = i; this.paint(); this.note(LAMPS.other, LAMPS.otherLine, 4.5); } return;
    }
    if (d < LEAP) this.oil = Math.max(0, this.oil - d); if (!this.oil) { this.settle(2); this.note(LAMPS.late, LAMPS.lateLine, 6); }
  }
  /** Quitter le chemin, c'est les laisser s'éteindre. */
  leave(): void { if (this.oil && this.seen) this.settle(2); }
  /** Vrai si l'objet est à lui. */
  take(loot: string): boolean {
    const { host, around, lamps } = this;
    if (loot === 'part') { if (!around.awake() && shareDue(lamps, host.progress.village.road.turn) && host.progress.takeMatter('part', SHARE)) { around.took('butin:part', true); this.note(LAMPS.share, LAMPS.shareLine, 4.5); } return true; }
    const i = SIDES.find((k) => loot === `lampe:${k}`); if (i === undefined) return false; if (around.awake()) return true; const d = LAMPS.each[i];
    if (lamps) { around.say(d.name, lamps.did === i ? d.lit : d.out); return true; }
    if (this.near === 1 - i) { around.say(d.name, d.out); return true; }
    if (this.oil) host.open({ speaker: d.name, text: [d.ask, d.rule].join('\n'), choices: [d.say, LAMPS.later], onChoice: (k) => {
      if (k !== 0 || !this.oil) return; this.settle(i); host.ctx.bus.emit('hero:gesture', { what: 'reach' }); around.say(d.name, d.reply); this.note(d.name, d.rule, 6);
    } });
    return true;
  }
  private settle(did: Lamps['did']): void { this.oil = 0; const { progress } = this.host; progress.retell((t) => { t.lampes ??= { did, turn: progress.village.road.turn }; }); this.paint(); }
  private paint(): void {
    const { around, lamps } = this, live = this.oil > 0;
    for (const i of SIDES) { around.show(`butin:lampe:${i}`, live || lamps ? POSTS[i] : null); around.show(`butin:veilleuse:${i}`, live && this.near !== 1 - i ? POSTS[i] : null); around.show(`butin:flamme:${i}`, lamps?.did === i ? POSTS[i] : null); }
    around.show('butin:part', shareDue(lamps, this.host.progress.village.road.turn) && !this.host.progress.looted('part') ? FOOT : null);
  }
}
