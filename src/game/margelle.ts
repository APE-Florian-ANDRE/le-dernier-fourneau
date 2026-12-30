/** La scène du puits pris : tout se joue par gestes, à la margelle et au foyer. Le dernier geste dit comment la glace a cédé. */
import * as THREE from 'three';
import type { Ctx } from '../core/types';
import { ICE, ICE_SAID, type IceEnd } from './gel';
import type { GameProgress } from './progress';

/** Nuances d'éclat des braises : on ne redit que ce qui se voit. */
const SHADES = 8, DEEP = 2.4;
export class Margelle {
  /** Secondes depuis l'annonce ; négatif : rien en cours. */ private t = -1; private blows = 0; private melted = 0; private heard = false; /** Ce qui reste aux braises ; zéro : les mains vides. */ private heat = 0; private shade = 0; private wait = 0;
  constructor(private readonly ctx: Ctx, private readonly progress: GameProgress, private readonly note: (title: string, line: string, time?: number) => void) {}
  get on(): boolean { return this.t >= 0; }
  /** Part de glace encore prise. */ get left(): number { return Math.max(0, 1 - this.melted - this.blows / ICE.blows); }
  /** Faux si ce n'est pas l'heure, ou si le lieu a été bâti sans glace. */
  start(): boolean {
    if (this.on || !this.progress.iced || !this.ctx.level().ice) return false;
    this.t = this.blows = this.melted = this.heat = this.wait = 0; this.heard = false; this.paint(); this.note(ICE_SAID.title, ICE_SAID.news, 10); return true;
  }
  step(dt: number): void {
    if (!this.on) return; this.t += dt; this.wait -= dt;
    if (this.heat > 0) { this.heat = Math.max(0, this.heat - dt / ICE.cool); if (this.heat > 0) this.tint(); else { this.empty(); this.note(ICE_SAID.cold, ICE_SAID.coldLine, 3); } }
    if (!this.progress.iced || this.t >= ICE.time) this.end(this.heard ? 'tient' : 'midi');
  }
  /** Vrai si ce lieu d'interaction est à elle. */
  use(id: string): boolean {
    if (!id.startsWith('gel:')) return false; if (!this.on) return true;
    const { bus } = this.ctx, { at } = this.ctx.level().ice!, full = this.heat > 0;
    switch (Number(id.slice(4))) {
      case 0: if (full) break; bus.emit('hero:gesture', { what: 'reach' }); this.heat = 1; this.shade = 0; this.tint(); this.paint(); this.note(ICE_SAID.pot, ICE_SAID.potLine, 3); break;
      case 1: if (full || this.heard) break; this.heard = true; bus.emit('hero:gesture', { what: 'reach' }); bus.emit('village:knock', { at: new THREE.Vector3(at.x, at.y - DEEP, at.z), own: false }); this.paint(); this.note(ICE_SAID.ear, ICE_SAID.earLine, 9); break;
      case 2: if (full || this.wait > 0) break; this.wait = ICE.every; this.blows++; bus.emit('hero:gesture', { what: 'strike' }); this.give('casse'); break;
      case 3: if (!full) break; this.melted += ICE.melt * this.heat; this.empty(); bus.emit('hero:gesture', { what: 'reach' }); this.give('fonte'); break;
    }
    return true;
  }
  /** On quitte le village : elle cédera sans nous. */
  leave(): void { if (this.on) this.end(this.heard ? 'tient' : 'midi', true); }
  private give(did: 'casse' | 'fonte'): void {
    const { at } = this.ctx.level().ice!, open = this.left <= ICE.crumb; this.ctx.bus.emit('village:ice', { at, warm: did === 'fonte', open });
    if (open) { this.end(did); return; }
    this.paint(); if (did === 'casse') this.note(ICE_SAID.crack, ICE_SAID.crackLine, 1.5); else this.note(ICE_SAID.melt, ICE_SAID.meltLine, 3);
  }
  private end(did: IceEnd, quiet = false): void {
    this.t = -1; if (this.heat > 0) this.empty(); this.progress.settleIce(did); this.paint(); if (!quiet) this.note(ICE_SAID.end[did], ICE_SAID.endLine[did], did === 'midi' ? 5 : 9);
  }
  private tint(): void { const s = Math.ceil(this.heat * SHADES); if (s === this.shade) return; this.shade = s; this.ctx.bus.emit('hero:carry', { on: true, what: 'braises', heat: s / SHADES }); }
  private empty(): void { this.heat = 0; this.ctx.bus.emit('hero:carry', { on: false }); this.paint(); }
  /** Seuls les gestes possibles se proposent, et la glace montre ce qu'on lui a fait. */
  private paint(): void {
    const { on, heard } = this, full = this.heat > 0, show = [on && !full, on && !full && !heard, on && !full && heard, on && full], lv = this.ctx.level();
    for (const o of lv.interactables) if (o.id.startsWith('gel:')) o.hidden = !show[Number(o.id.slice(4))];
    lv.ice?.show(on ? this.melted : 1, this.blows);
  }
}
