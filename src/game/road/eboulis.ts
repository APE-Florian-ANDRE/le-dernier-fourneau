/** Sur le chemin : deux tas de pierres d'où l'on frappe. On toque, on écoute, on en ouvre un. */
import { Vector3 } from 'three';
import { ORIGIN } from '../../core/route';
import { aliveUnder, HOARD, KNOCK, SLIDE, slideDue, type Slide } from '../eboulis';
import type { RoadHost } from '.';
import type { Guet } from './guet';
import type { Around } from './recits';

type At = readonly [x: number, z: number];
/** En local du chemin : au pied du talus, de part et d'autre du sentier de la clairière. */
export const HEAPS: readonly [At, At] = [[-11.9, 19.4], [4.2, 19.6]];
/** Bouche de la galerie du village : avant elle, on ne voit que la roche. */
const MOUTH = 30.5;
/** Mètres au-dessus du sol d'où sort la poussière. */
const TOP = 1.1;
const SIDES = [0, 1] as const;

export class Eboulis {
  private mood: 'absent' | 'frappe' = 'absent'; private seen = false; /** On a toqué, ou regardé de près : ce soir est écrit. */ private begun = false; private alive: 0 | 1 = 0; private said = 0;
  /** Pour chaque tas : secondes avant sa prochaine série, coups qu'il lui reste, secondes avant le prochain. */ private readonly wait: [number, number] = [0, 0]; private readonly left: [number, number] = [0, 0]; private readonly beat: [number, number] = [0, 0];
  /** Ses propres coups, sur ce tas-là. */ private ours = 0; private on: 0 | 1 = 0; private tap = 0; private reply = 0; private readonly at = new Vector3();
  constructor(private readonly host: RoadHost, private readonly around: Around, private readonly under: Guet) {}
  private get tale(): Slide | undefined { return this.host.progress.village.tale.eboulis; }
  /** Ce départ est à lui. */ get here(): boolean { return this.mood !== 'absent'; }
  private note(title: string, line: string, time: number): void { this.host.ctx.bus.emit('village:note', { title, line, time }); }

  /** `out` : on quitte le village pour une nuit. `busy` : ce départ a déjà sa surprise. */
  enter(out: boolean, won: number, busy: boolean): void {
    const { lot, tale } = this.host.progress.village; this.mood = out && slideDue(tale.eboulis, lot, won, busy) ? 'frappe' : 'absent'; this.alive = aliveUnder(lot);
    this.seen = this.begun = false; this.said = this.ours = this.reply = 0; for (const i of SIDES) { this.wait[i] = 1 + i * 1.7; this.left[i] = this.beat[i] = 0; } this.paint();
  }
  step(dt: number): void {
    if (this.mood === 'absent') return; const p = this.host.ctx.player().position;
    if (!this.seen) { if (p.z - ORIGIN.chemin[1] > MOUTH) return; this.seen = true; this.note(SLIDE.title, SLIDE.far, 7); }
    if (this.ours > 0 && (this.tap -= dt) <= 0) { this.tap = KNOCK.beat; this.ours--; this.knock(this.on, true); if (!this.ours && this.on === this.alive) { this.reply = KNOCK.reply; this.wait[this.on] = KNOCK.every[this.on] + KNOCK.reply; this.left[this.on] = 0; } }
    if (this.reply > 0 && (this.reply -= dt) <= 0) { this.left[this.alive] = KNOCK.ours; this.beat[this.alive] = 0; }
    for (const i of SIDES) {
      if (this.left[i] > 0) { if ((this.beat[i] -= dt) <= 0) { this.beat[i] = KNOCK.beat; this.left[i]--; this.knock(i, false); } }
      // Un vivant se tait pendant qu'on lui toque ; l'autre n'en sait rien.
      else if (!(i === this.alive && this.on === i && (this.ours > 0 || this.reply > 0)) && (this.wait[i] -= dt) <= 0) { this.wait[i] = KNOCK.every[i]; this.left[i] = KNOCK.plain; this.beat[i] = 0; }
    }
  }
  private knock(i: 0 | 1, own: boolean): void {
    const { ctx } = this.host, x = HEAPS[i][0] + ORIGIN.chemin[0], z = HEAPS[i][1] + ORIGIN.chemin[1], p = ctx.player().position; if (Math.hypot(p.x - x, p.z - z) > KNOCK.hear) return;
    ctx.bus.emit('road:knock', { at: this.at.set(x, ctx.level().heightAt(x, z) + TOP, z), own });
  }
  /** Partir sans rien ouvrir, après s'être penché dessus : on ne frappera plus. */
  leave(): void { if (this.begun && this.mood !== 'absent') this.settle(2); this.mood = 'absent'; }
  /** Vrai si l'objet est à lui. */
  take(loot: string): boolean {
    const i = SIDES.find((k) => loot === `tas:${k}`); if (i === undefined) return false; const { host, around } = this; if (this.mood === 'absent' || around.awake() || this.ours > 0) return true;
    host.open({ speaker: SLIDE.heap, text: [SLIDE.ask, SLIDE.rule].join('\n'), choices: [...SLIDE.choices], onChoice: (k) => {
      if (this.mood === 'absent' || around.awake()) return;
      if (k === 0) { this.begun = true; this.on = i; this.ours = KNOCK.ours; this.tap = 0.25; this.reply = 0; host.ctx.bus.emit('hero:gesture', { what: 'reach' }); } else if (k === 1) this.dig(i);
    } });
    return true;
  }
  private dig(i: 0 | 1): void {
    const { ctx } = this.host, [x, z] = HEAPS[i], good = i === this.alive; ctx.bus.emit('hero:gesture', { what: 'reach' }); this.settle(good ? 0 : 1, i);
    for (const [k, last] of [[i, 0], [i === 0 ? 1 : 0, 1]] as const) { const [a, b] = [HEAPS[k][0] + ORIGIN.chemin[0], HEAPS[k][1] + ORIGIN.chemin[1]]; ctx.bus.emit('place:act', { what: 'bloc', at: new Vector3(a, ctx.level().heightAt(a, b) + TOP, b), k: last }); }
    if (good) this.note(SLIDE.other, SLIDE.saved, 6); else { this.under.rise('piocheur', x, z); this.note(SLIDE.wrong, SLIDE.wrongLine, 5); }
  }
  /** Celui du tas est tombé : ce qu'il gardait est à prendre. */
  fell(): void { if (this.host.progress.takeMatter('eboulis', HOARD)) this.note(SLIDE.hoard, SLIDE.hoardLine, 5); }
  talk(): void { if (this.tale?.did !== 0) return; const l = this.tale.turn === this.host.progress.village.road.turn ? SLIDE.thanks : SLIDE.after; this.around.say(SLIDE.name, l[Math.min(this.said++, l.length - 1)]!); }
  private settle(did: Slide['did'], at?: 0 | 1): void {
    const { progress } = this.host; this.mood = 'absent'; this.ours = this.reply = 0; progress.retell((t) => { t.eboulis ??= { did, turn: progress.village.road.turn, ...(at === undefined ? {} : { at }) }; }); this.paint();
  }
  private paint(): void {
    const { around, tale } = this; for (const i of SIDES) { around.show(`butin:tas:${i}`, this.mood === 'frappe' ? HEAPS[i] : null); around.show(`butin:trou:${i}`, tale ? HEAPS[i] : null); }
    around.show('passant:blaise', tale?.did === 0 ? HEAPS[tale.at ?? 0] : null);
  }
}
