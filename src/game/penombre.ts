/** Le feu de veille qui tombe, pendant une nuit (`eteint.ts` en tient les règles), puis ce qu'il en reste : un feu qui mord, ou des yeux faits au noir. */
import * as THREE from 'three';
import type { Ctx, Foe } from '../core/types';
import { isChief } from '../core/chief';
import { GLOOM, GLOOM_SAID, NOIR, VIF, type GloomEnd } from './eteint';

/** Ce que la partie en sait. */
export interface GloomBook { fades(night: number): boolean; settleFire(did: GloomEnd): void; readonly watchfire: GloomEnd | null }

export class Penombre {
  private mood: 'calme' | 'attend' | 'tombe' | 'eteint' = 'calme'; private own: GloomEnd | null = null; private at: THREE.Vector3 | null = null; private readonly off: (() => void)[] = [];
  private wave = false; private left = 0; private heat = 1; private shown = 1; private clock = 0;
  /** Ceux qui ont déjà reçu un coup, ceux qui viennent de brûler, et les coups à doubler au prochain pas. */
  private readonly met = new Set<number>(); private readonly burnt = new Map<number, number>(); private readonly due: { foe: Foe; amount: number }[] = [];
  constructor(private readonly ctx: Ctx, private readonly book: GloomBook) {}
  /** Il n'éclaire plus. */ get dark(): boolean { return this.mood === 'eteint' && this.heat <= 0; }

  start(night: number): void {
    this.stop(); const { ctx } = this, { bus } = ctx; this.at = ctx.level().interactables.find((i) => i.id === 'feu')?.position ?? null; if (!this.at || night <= 0) return;
    this.own = this.book.watchfire; if (this.own) this.glow(this.own === 'noir' ? NOIR.flame : VIF.flame); if (this.book.fades(night)) this.mood = 'attend'; if (!this.own && this.mood === 'calme') return;
    this.off.push(
      bus.on('wave:start', (e) => { this.wave = true; this.left = this.mood === 'attend' && e.index >= GLOOM.from && e.index < e.total - 2 ? GLOOM.after : 0; }),
      bus.on('boss:start', () => { this.wave = true; }),
      bus.on('wave:end', () => { this.wave = false; this.left = 0; if (this.mood === 'tombe' || this.mood === 'eteint') this.settle('noir'); }),
      bus.on('night:dawn', () => { this.wave = false; this.mood = 'calme'; }),
      bus.on('player:hurt', (e) => { if (e.result === 'hit' && this.mood === 'eteint' && this.heat > 0) this.warm(-GLOOM.lost); }),
      bus.on('foe:hit', (e) => { if (this.own === 'noir' && e.source === 'hero' && e.amount > 0) this.first(e.foe, e.amount, e.killed); }));
  }
  stop(): void {
    for (const f of this.off) f(); this.off.length = 0; if (this.shown !== 1) this.glow(1); this.mood = 'calme'; this.own = null; this.at = null; this.wave = false; this.left = this.clock = 0; this.heat = this.shown = 1; this.met.clear(); this.burnt.clear(); this.due.length = 0;
  }
  step(dt: number): void {
    const { at } = this; if (!at) return; this.clock += dt;
    for (const { foe, amount } of this.due) if (foe.alive) this.touch(foe, amount * NOIR.more, { stagger: NOIR.stagger }); this.due.length = 0;
    if (!this.wave) return;
    if (this.own === 'refait') this.bite(at);
    if (this.left > 0 && (this.left -= dt) <= 0) { this.mood = 'tombe'; this.say(GLOOM_SAID.title, GLOOM_SAID.seen); this.ctx.bus.emit('fire:heat', { k: this.heat, turn: 'mort' }); }
    if (this.mood === 'tombe') { this.warm(-dt / GLOOM.fall); if (this.heat <= 0) this.mood = 'eteint'; return; }
    if (this.mood !== 'eteint') return; const h = this.ctx.player(); if (!h.alive || Math.hypot(h.position.x - at.x, h.position.z - at.z) > GLOOM.near) return;
    this.warm(dt / GLOOM.time); if (this.heat >= 1) this.settle('refait');
  }
  private settle(did: GloomEnd): void {
    this.mood = 'calme'; this.own = did; this.book.settleFire(did); this.met.clear(); const lit = did === 'refait'; this.glow(lit ? VIF.flame : 0);
    this.ctx.bus.emit('fire:heat', { k: lit ? 1 : 0, ...(lit && { turn: 'repris' as const }) }); this.say(lit ? GLOOM_SAID.lit : GLOOM_SAID.dark, lit ? GLOOM_SAID.litLine : GLOOM_SAID.darkLine);
  }
  private warm(k: number): void { this.heat = Math.min(1, Math.max(0, this.heat + k)); if (Math.abs(this.heat - this.shown) >= 0.02 || this.heat === 0 || this.heat === 1) { this.glow(this.heat); this.ctx.bus.emit('fire:heat', { k: this.heat }); } }
  private glow(k: number): void { this.shown = k; this.ctx.level().hearth?.(k); }
  /** Il mord ceux qui le frôlent. */
  private bite(at: THREE.Vector3): void {
    const { list } = this.ctx.foes();
    for (let i = 0; i < list.length; i++) {
      const f = list[i]!; if (!f.alive || isChief(f.kind) || Math.hypot(f.position.x - at.x, f.position.z - at.z) - f.radius > VIF.near || this.clock < (this.burnt.get(f.id) ?? 0)) continue;
      this.burnt.set(f.id, this.clock + VIF.again); this.touch(f, 1, { burn: VIF.burn });
    }
  }
  private first(foe: Foe, amount: number, killed: boolean): void {
    if (this.met.has(foe.id)) return; this.met.add(foe.id); const { at } = this; if (killed || !at || Math.hypot(foe.position.x - at.x, foe.position.z - at.z) < NOIR.far) return; this.due.push({ foe, amount });
  }
  private touch(foe: Foe, amount: number, more: { burn?: number; stagger?: number }): void { foe.takeHit({ amount, dir: 'up', kind: 'area', source: 'arsenal', point: foe.position.clone().setY(foe.position.y + foe.height * 0.6), push: new THREE.Vector3(), ...more }); }
  private say(title: string, line: string): void { this.ctx.bus.emit('village:note', { title, line, time: 7 }); }
}
