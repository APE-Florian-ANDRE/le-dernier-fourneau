/** Sur le chemin : un pot de braises à porter jusqu'au feu des veilleurs, ou à verser sur ceux qui dorment. Les mains prises, on ne se bat pas : si un Sourd se lève, le pot va dans la neige. */
import { Vector3 } from 'three';
import { ORIGIN } from '../../core/route';
import { EMBER, emberDue, EMBERS, POUR, type Embers } from '../braises';
import type { RoadHost } from '.';
import type { Around } from './recits';

type At = readonly [x: number, z: number];
/** En local du chemin : au pied de la lanterne du village, et au bord du sentier haut, au-dessus des sapins. */
export const POT: At = [8.8, 25], HEARTH: At = [4, -9];
/** Bouche de la galerie du village : avant elle, on ne voit que la roche. */
const MOUTH = 30.5;
/** Mètres en un pas de calcul : au-delà, on ne marchait pas. */
const LEAP = 1;
/** Secondes entre deux souffles du feu, et sa force. */
const BREATH = 0.4, GLOW = 0.3;
/** Le pot change de teinte par paliers. */
const SHADES = 10;

export class Braises {
  private mood: 'absent' | 'pose' | 'porte' = 'absent'; private heat = 1; /** On l'a pris au moins une fois : ce soir est écrit. */ private begun = false; private seen = false; private warned = false;
  private at: At = POT; private x = 0; private z = 0; private shade = 0; private pouring = false; private breath = 0; private readonly fire = new Vector3();
  constructor(private readonly host: RoadHost, private readonly around: Around) {}
  private get tale(): Embers | undefined { return this.host.progress.village.tale.braises; }
  /** Ce départ est à lui. */ get here(): boolean { return this.mood !== 'absent'; }
  private note(title: string, line: string, time: number): void { this.host.ctx.bus.emit('village:note', { title, line, time }); }

  /** `out` : on quitte le village pour une nuit. `busy` : ce départ a déjà sa surprise. */
  enter(out: boolean, won: number, busy: boolean): void {
    const { ctx, progress } = this.host, [x, z] = [HEARTH[0] + ORIGIN.chemin[0], HEARTH[1] + ORIGIN.chemin[1]]; this.fire.set(x, ctx.level().heightAt(x, z), z); ({ x: this.x, z: this.z } = ctx.player().position);
    this.mood = out && this.around.foes() && emberDue(this.tale, progress.village.lot, won, busy) ? 'pose' : 'absent';
    this.heat = 1; this.begun = this.seen = this.warned = this.pouring = false; this.at = POT; this.breath = 0; this.paint();
  }
  step(dt: number): void {
    if (this.tale?.did === 0 && (this.breath -= dt) <= 0) { this.breath = BREATH; this.host.ctx.bus.emit('village:fire', { at: this.fire, heat: GLOW, small: true }); }
    if (this.mood === 'absent') return; const { x, z } = this.host.ctx.player().position, d = Math.hypot(x - this.x, z - this.z); this.x = x; this.z = z;
    if (!this.seen) { if (z - ORIGIN.chemin[1] > MOUTH) return; this.seen = true; this.note(EMBERS.title, EMBERS.far, 8); }
    if (!this.begun) return; const awake = this.around.awake();
    if (this.mood === 'porte') {
      if (awake) { this.drop(); return; }
      if (d < LEAP && dt > 0) this.heat -= d * (d / dt > this.host.progress.stats().speed * EMBER.fast ? EMBER.run : EMBER.walk);
    } else if (awake) this.heat -= dt * EMBER.idle;
    if (this.heat <= 0) { this.settle(2); this.note(EMBERS.late, EMBERS.lateLine, 6); return; }
    if (!this.warned && this.heat < EMBER.low) { this.warned = true; if (!awake) this.note(EMBERS.low, EMBERS.lowLine, 4); }
    this.tint(); const near = this.mood === 'porte' && this.around.asleep() < POUR + 1.5; if (near !== this.pouring) { this.pouring = near; this.around.show('butin:verser', near ? this.around.beds() : null); }
  }
  /** Quitter le chemin avec, c'est les laisser mourir. */
  leave(): void { if (this.tale?.did === 0) this.host.ctx.bus.emit('village:fire', { at: this.fire, heat: 0 }); if (this.begun && this.mood !== 'absent') this.settle(2); this.mood = 'absent'; }
  /** Les mains doivent être libres. */
  drop(): void {
    if (this.mood !== 'porte') return; const { ctx } = this.host, p = ctx.player().position.clone(); ctx.level().resolve(p, 0.4); this.at = [p.x - ORIGIN.chemin[0], p.z - ORIGIN.chemin[1]];
    this.mood = 'pose'; this.pouring = false; this.hold(false); this.paint(); this.note(EMBERS.down, EMBERS.downLine, 4.5);
  }
  /** Vrai si l'objet est à lui. */
  take(loot: string): boolean {
    if (loot !== 'pot' && loot !== 'guet' && loot !== 'verser') return false; const { host, around, tale } = this; if (around.awake()) return true;
    if (loot === 'pot') {
      if (this.mood !== 'pose') return true; if (this.begun) { this.lift(); return true; }
      host.open({ speaker: EMBERS.pot, text: [EMBERS.ask, EMBERS.rule].join('\n'), choices: [...EMBERS.choices], onChoice: (i) => { if (i === 0 && this.mood === 'pose') { this.begun = true; this.lift(); } } });
    } else if (loot === 'verser') {
      if (!this.pouring) return true; host.ctx.bus.emit('hero:gesture', { what: 'reach' }); this.settle(1); around.scorch(); this.note(EMBERS.poured, EMBERS.pouredLine, 6);
    } else if (this.mood === 'porte') { host.ctx.bus.emit('hero:gesture', { what: 'reach' }); this.settle(0); this.note(EMBERS.lit, EMBERS.litLine, 7); }
    else if (tale?.did === 0) { if (host.progress.warmHands()) { host.ctx.bus.emit('hero:gesture', { what: 'warm' }); this.note(EMBERS.warm, EMBERS.warmLine, 5); } else around.say(EMBERS.fire, EMBERS.again); }
    else around.say(EMBERS.fire, tale ? EMBERS.dead : EMBERS.cold);
    return true;
  }
  private lift(): void { this.mood = 'porte'; const { x, z } = this.host.ctx.player().position; this.x = x; this.z = z; this.shade = -1; this.hold(true); this.paint(); }
  private hold(on: boolean): void { this.host.ctx.bus.emit('hero:carry', { on, what: 'braises' }); if (on) this.tint(); }
  private tint(): void { const s = Math.ceil(this.heat * SHADES); if (s === this.shade || this.mood !== 'porte') return; this.shade = s; this.host.ctx.bus.emit('hero:carry', { on: true, what: 'braises', heat: s / SHADES }); }
  private settle(did: Embers['did']): void {
    const { progress } = this.host; if (this.mood === 'porte') this.hold(false); this.mood = 'absent'; this.pouring = false; this.breath = 0;
    progress.retell((t) => { t.braises ??= { did, turn: progress.village.road.turn }; }, did === 1 ? 'feu_verse' : undefined); this.paint();
  }
  private paint(): void {
    const { around } = this; around.show('butin:pot', this.mood === 'pose' ? this.at : null); around.show('butin:guet', this.mood !== 'absent' || this.tale ? HEARTH : null); around.show('butin:verser', null);
  }
}
