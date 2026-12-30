/** Flèches ambre : d'où viendra la prochaine vague ; et la touche qui fait venir la suite. */
import * as THREE from 'three';
import type { Ctx } from '../../core/types';
import { FlagCell, h, live, markup, TextCell } from '../dom';
import { GATES } from '../names';
import type { Projector } from './project';
import { BACK_LABEL, callLabel, NEXT_LABEL } from './texts';

const MAX = 6;
/** Deux points d'arrivée plus proches que cela partagent une flèche. */
const JOIN = 7;
interface Arrow { el: HTMLElement; art: HTMLElement; label: TextCell; p: THREE.Vector3; live: boolean }

export class WaveArrows {
  readonly el = h('div', { class: 'warns' });
  private pool: Arrow[] = [];
  private left = 0;
  constructor(ctx: Ctx, private pj: Projector) {
    for (let i = 0; i < MAX; i++) {
      const art = markup('<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M32 4 58 34H42V60H22V34H6z"/></svg>'), label = h('span', null);
      const el = h('div', { class: 'warn' }, art, label);
      this.el.append(el);
      this.pool.push({ el, art, label: new TextCell(label), p: new THREE.Vector3(), live: false });
    }
    ctx.bus.on('wave:warn', (e) => {
      this.clear();
      this.left = e.time;
      let n = 0;
      e.from.forEach((from, i) => {
        if (n >= MAX || this.pool.some((a) => a.live && a.p.distanceTo(from) < JOIN)) return;
        const a = this.pool[n++]!, gate = e.from.length === e.gates.length ? e.gates[i] : e.gates.length === 1 ? e.gates[0] : undefined;
        a.p.copy(from); a.live = true;
        a.label.set(gate ? ctx.level().gateNames?.[gate] ?? GATES[gate] : '');
        a.el.style.opacity = '1';
      });
    });
  }
  clear(): void { this.left = 0; for (const a of this.pool) if (a.live) { a.live = false; a.el.style.opacity = '0'; } }
  update(dt: number): void {
    if (this.left <= 0) return;
    this.left -= dt;
    if (this.left <= 0) { this.clear(); return; }
    for (const a of this.pool) {
      if (!a.live) continue;
      const s = this.pj.at(a.p, 2.6, 0.8);
      if (s.on) {
        a.el.style.transform = `translate(${s.x.toFixed(1)}px,${s.y.toFixed(1)}px) translate(-50%,-100%)`;
        a.art.style.transform = 'rotate(180deg)';
      } else {
        const x = this.pj.w / 2 + Math.sin(s.angle) * this.pj.w * 0.38, y = this.pj.h / 2 - Math.cos(s.angle) * this.pj.h * 0.3;
        a.el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-50%)`;
        a.art.style.transform = `rotate(${((s.angle * 180) / Math.PI).toFixed(0)}deg)`;
      }
    }
  }
}

/** Un répit trop court annonce aussitôt la suite : sans ce délai, la ligne clignoterait. En vague, il faut un vrai calme. */
const CALL_AFTER = 0.3, NEXT_AFTER = 1;

/** « G : appeler la vague », du début du répit à l'annonce ; « G : faire venir la suite », quand la vague s'éclaircit. */
export class CallHint {
  readonly el = h('div', { class: 'wave-call' });
  private on = new FlagCell(this.el, 'on'); private inWave = new FlagCell(this.el, 'in-wave');
  private open: 'vague' | 'suite' | null = null; private age = 0;
  constructor(ctx: Ctx) {
    const b = ctx.bus, off = (): void => this.clear();
    b.on('wave:end', () => this.offer(ctx.stats().attente !== 'appel')); b.on('night:recall', (e) => { if (e.state === 'offre') this.show('vague', BACK_LABEL); });
    b.on('wave:warn', off); b.on('wave:start', off); b.on('boss:start', off); b.on('night:dawn', off); b.on('player:death', off);
  }
  /** `paid` : faux pendant la mise en place d'ouverture. Appelé par le HUD au départ de la nuit, après sa remise à zéro. */
  offer(paid: boolean): void { this.show('vague', callLabel(paid)); }
  /** Appelé par le jeu, au changement seulement. Se taire ne touche pas à la ligne du répit. */
  next(on: boolean): void { if (on) this.show('suite', NEXT_LABEL); else if (this.open === 'suite') this.clear(); }
  clear(): void { this.open = null; this.on.set(false); }
  update(dt: number): void { if (this.open && (this.age += dt) >= (this.open === 'suite' ? NEXT_AFTER : CALL_AFTER)) this.on.set(true); }
  private show(what: 'vague' | 'suite', text: string): void {
    this.open = what; this.age = 0;
    this.on.set(false); this.inWave.set(what === 'suite'); live(this.el, text);
  }
}
