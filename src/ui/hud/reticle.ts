/** Viseur : direction du dernier coup, arc de garde, coup entrant, éclat de parade, provenance des blessures. */
import type { Ctx, Dir } from '../../core/types';
import { burst, FlagCell, h, markup, OpacityCell, ScaleCell, TextCell } from '../dom';
import { Projector } from './project';
import type { ThreatBook } from './threats';

const DIRS: Dir[] = ['up', 'right', 'down', 'left'];
const TURN: Record<Dir, number> = { up: 0, right: 90, down: 180, left: 270 };
/** Portée au-delà de laquelle le coup annoncé d'un Sourd n'est pas montré dans le viseur. */
const INCOMING_RANGE = 5;
const svg = (cls: string, body: string) => markup(`<svg class="${cls}" viewBox="-100 -100 200 200" aria-hidden="true">${body}</svg>`);
const rays = (n: number, a: number, b: number): string => {
  let d = '';
  for (let i = 0; i < n; i++) {
    const t = ((i + 0.5) / n) * Math.PI * 2, q = i % 2 ? b : b * 0.76;
    d += `M${(Math.cos(t) * a).toFixed(1)} ${(Math.sin(t) * a).toFixed(1)}L${(Math.cos(t) * q).toFixed(1)} ${(Math.sin(t) * q).toFixed(1)}`;
  }
  return d;
};

export class Reticle {
  readonly el: HTMLElement;
  private dot = h('i', { class: 'dot' });
  private slash = svg('ret slash', '<path d="M0-66V-24"/><path class="tip" d="M-9-34 0-22 9-34"/>');
  private guard = svg('ret guard', '<path d="M-38-38A54 54 0 0 1 38-38"/><path class="in" d="M-26-26A37 37 0 0 1 26-26"/>');
  private incoming = DIRS.map((d) => { const e = svg('ret incoming', '<path d="M-15-80H15L0-60z"/>'); e.style.transform = `rotate(${TURN[d]}deg)`; return e; });
  private inCells = this.incoming.map((e) => new OpacityCell(e));
  private parry = svg('ret parry', `<path d="${rays(16, 40, 96)}"/><circle r="38"/>`);
  private block = svg('ret block', '<path d="M-48-48A68 68 0 0 1 48-48"/>');
  private wounds = [0, 1, 2, 3].map(() => svg('ret wound', '<path d="M-34-86A92 92 0 0 1 34-86L22-74A76 76 0 0 0-22-74z"/>'));
  private woundAt = 0;
  /** Arc : quatre repères se resserrent sur le point de visée à mesure que la corde se tend. */
  private pull = svg('ret pull', '<path d="M0-34V-20M34 0H20M0 34V20M-34 0H-20"/>'); private pullAt = -1; private pullFull: FlagCell; private pullOn: OpacityCell;
  private riposte = h('div', { class: 'riposte' }); private word = new TextCell(this.riposte);
  private breath: ScaleCell; private tired: FlagCell; private guardOn: FlagCell; private sharp: FlagCell;
  private guardDir: Dir | '' = ''; private guardTime = 9; private near = [0, 0, 0, 0];

  private call(t: string): void {
    this.word.set(t);
    burst(this.riposte, [{ transform: 'translateY(6px)', opacity: 1 }, { transform: 'none', opacity: 1, offset: 0.2 }, { transform: 'none', opacity: 1, offset: 0.75 }, { transform: 'none', opacity: 0 }], 900);
  }

  constructor(private ctx: Ctx, private pj: Projector, private threats: ThreatBook) {
    const b = h('i', { class: 'fill' });
    this.el = h('div', { class: 'reticle' }, this.slash, this.guard, this.block, this.pull, ...this.incoming, ...this.wounds, this.parry, this.dot,
      h('div', { class: 'breath' }, b), this.riposte);
    this.breath = new ScaleCell(b); this.pullFull = new FlagCell(this.pull, 'full'); this.pullOn = new OpacityCell(this.pull);
    this.tired = new FlagCell(this.el, 'is-tired'); this.guardOn = new FlagCell(this.guard, 'on'); this.sharp = new FlagCell(this.guard, 'sharp');
    ctx.bus.on('player:swing', (e) => {
      if (e.kind === 'arrow' || e.kind === 'thrust') { burst(this.dot, [{ transform: 'scale(3.2)', opacity: 0.4 }, { transform: 'scale(1)', opacity: 1 }], 200); return; }
      const r = `rotate(${TURN[e.dir]}deg)`;
      this.slash.style.transform = r;
      burst(this.slash, [{ transform: `${r} translateY(-14%)`, opacity: 1 }, { transform: `${r} translateY(6%)`, opacity: 1, offset: 0.45 }, { transform: `${r} translateY(14%)`, opacity: 0 }], 340);
    });
    ctx.bus.on('player:perfect', () => this.call('Esquive parfaite, ripostez'));
    ctx.bus.on('player:refused', () => burst(this.dot, [{ transform: 'translateX(-5px)', opacity: 0.4 }, { transform: 'translateX(5px)', opacity: 0.4 }, { transform: 'none', opacity: 1 }], 160));
    ctx.bus.on('foe:hit', (e) => {
      if (e.source === 'hero') burst(this.dot, [{ transform: `scale(${e.killed ? 3.4 : e.crit ? 2.8 : 2})`, opacity: 1 }, { transform: 'scale(1)', opacity: 1 }], e.killed ? 260 : 150);
    });
    ctx.bus.on('player:hurt', (e) => {
      if (e.result === 'parried') {
        burst(this.parry, [{ transform: 'scale(.35) rotate(-8deg)', opacity: 1 }, { transform: 'scale(1.05) rotate(0deg)', opacity: 1, offset: 0.35 }, { transform: 'scale(1.35) rotate(3deg)', opacity: 0 }], 420);
        this.call('Paré, ripostez');
      } else if (e.result === 'blocked') {
        const r = `rotate(${TURN[e.dir]}deg)`;
        this.block.style.transform = r;
        burst(this.block, [{ transform: `${r} scale(.82)`, opacity: 1 }, { transform: `${r} scale(1.04)`, opacity: 0 }], 260);
      }
      if (e.result === 'hit' || (e.result === 'blocked' && e.amount > 0)) {
        const w = this.wounds[this.woundAt++ % this.wounds.length]!;
        const r = `rotate(${Math.round((this.pj.at(e.from).angle * 180) / Math.PI)}deg)`;
        w.style.transform = r;
        burst(w, [{ transform: `${r} scale(.92)`, opacity: 1 }, { transform: `${r} scale(1)`, opacity: 0.9, offset: 0.4 }, { transform: `${r} scale(1)`, opacity: 0 }], 900);
      }
    });
  }

  update(dt: number): void {
    const p = this.ctx.player(), s = this.ctx.stats(), g = p.guard;
    if (g.up && g.dir !== this.guardDir) { this.guardDir = g.dir; this.guard.style.transform = `rotate(${TURN[g.dir]}deg)`; }
    this.guardTime = g.up ? this.guardTime + dt : 0;
    this.guardOn.set(g.up);
    this.sharp.set(g.up && this.guardTime <= s.parryWindow);
    this.tired.set(p.exhausted);
    if (p.draw !== this.pullAt) {
      this.pullAt = p.draw; this.pullOn.set(p.draw > 0 ? 0.45 + 0.55 * p.draw : 0); this.pullFull.set(p.draw > 0.97);
      this.pull.style.transform = `scale(${(2.1 - 1.2 * p.draw).toFixed(3)})`;
    }
    if (p.exhausted) this.breath.set(p.stamina / 25);
    const n = this.near;
    n[0] = n[1] = n[2] = n[3] = 0;
    for (const t of this.threats.list) {
      if (!t.foe || t.ranged || !t.directional || t.foe.position.distanceToSquared(p.position) > INCOMING_RANGE * INCOMING_RANGE) continue;
      const i = DIRS.indexOf(t.dir);
      n[i] = Math.max(n[i]!, 0.35 + 0.65 * Math.min(1, t.age / Math.max(0.05, t.time)));
    }
    for (let i = 0; i < 4; i++) this.inCells[i]!.set(n[i]!);
  }
}
