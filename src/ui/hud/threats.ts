/** Attaques annoncées : registre partagé avec le viseur, et chevrons au bord de l'écran pour celles hors champ. */
import type { Ctx, Dir, Foe } from '../../core/types';
import { h, markup } from '../dom';
import type { Projector } from './project';

export const MAX_THREATS = 10;
const TRACKED = 28;
interface Threat { foe: Foe | null; dir: Dir; ranged: boolean; directional: boolean; time: number; age: number }

export class ThreatBook {
  readonly list: Threat[] = Array.from({ length: TRACKED }, () => ({ foe: null, dir: 'up' as Dir, ranged: false, directional: false, time: 0, age: 0 }));
  constructor(ctx: Ctx) {
    ctx.bus.on('foe:windup', (e) => {
      const t = this.list.find((x) => x.foe === e.foe) ?? this.list.find((x) => !x.foe);
      if (!t) return;
      t.foe = e.foe; t.dir = e.dir; t.time = e.time; t.age = 0;
      t.ranged = e.kind === 'arrow'; t.directional = e.kind === 'light' || e.kind === 'heavy' || e.kind === 'thrust';
    });
    const drop = (id: number) => { for (const t of this.list) if (t.foe?.id === id) t.foe = null; };
    ctx.bus.on('foe:death', (e) => drop(e.foe.id));
    ctx.bus.on('telegraph:cancel', (e) => drop(e.ownerId));
  }
  clear(): void { for (const t of this.list) t.foe = null; }
  update(dt: number): void {
    for (const t of this.list) if (t.foe) { t.age += dt; if (t.age > t.time + 0.12 || !t.foe.alive) t.foe = null; }
  }
}

/** Écrit la position d'un repère au bord d'une ellipse centrée. */
export function edgeTransform(pj: Projector, angle: number, rx: number, ry: number, extra = ''): string {
  const x = pj.w / 2 + Math.sin(angle) * pj.w * rx, y = pj.h / 2 - Math.cos(angle) * pj.h * ry;
  return `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-50%) rotate(${((angle * 180) / Math.PI).toFixed(1)}deg)${extra}`;
}

export class Chevrons {
  readonly el = h('div', { class: 'chevrons' });
  private pool: { el: HTMLElement; on: boolean; ranged: boolean }[] = [];
  constructor(private pj: Projector, private book: ThreatBook) {
    for (let i = 0; i < MAX_THREATS; i++) {
      // Mêlée : chevron plein. Tir : chevron et trait.
      const el = h('div', { class: 'chev' }, markup('<svg viewBox="0 0 48 48" aria-hidden="true"><path class="m" d="M4 32 24 10 44 32 38 38 24 23 10 38z"/><path class="r" d="M21 28h6v16h-6z"/></svg>'));
      this.pool.push({ el, on: false, ranged: false });
      this.el.append(el);
    }
  }
  update(): void {
    let n = 0;
    for (const t of this.book.list) {
      if (n >= MAX_THREATS) break;
      if (!t.foe || this.pj.at(t.foe.position, t.foe.height * 0.6).on) continue;
      const c = this.pool[n++]!, k = Math.min(1, t.age / Math.max(0.05, t.time));
      if (c.ranged !== t.ranged) { c.ranged = t.ranged; c.el.classList.toggle('ranged', t.ranged); }
      if (!c.on) { c.on = true; c.el.style.opacity = '1'; }
      c.el.style.transform = edgeTransform(this.pj, this.pj.angle, 0.3, 0.36, ` scale(${(0.7 + k * 0.55).toFixed(2)})`);
    }
    for (; n < MAX_THREATS; n++) { const c = this.pool[n]!; if (c.on) { c.on = false; c.el.style.opacity = '0'; } }
  }
}
