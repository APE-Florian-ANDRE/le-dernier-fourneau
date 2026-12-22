/** Direction de nuit : vagues, répits, chef, aube. */
import type * as THREE from 'three';
import type { Ctx, Foe, FoeKind, GateId, NightDirector, NightSpec } from '../core/types';
import { BOSS, SPECS } from './specs';

export const PACE = {
  /** Mise en place avant la première vague, puis répit entre deux vagues. */
  opening: 7, respite: 9, warn: 4,
  /** Écart entre deux apparitions à la même porte. */
  gateGap: 0.6,
  /** Plafond de vivants par nuit (12 à 28). */
  cap: [12, 16, 20, 24, 28] as const,
  /** Hausse de dureté par vague. */
  waveRamp: 0.02,
  /** Durée de l'aube, et instant de la victoire. */
  dawn: 8, won: 6,
};
const ALL: readonly GateId[] = ['col', 'galerie', 'corniche'];
interface Entry { kind: FoeKind; at: number }

export class Director implements NightDirector {
  state: NightDirector['state'] = 'idle';
  wave = 0;
  private night: NightSpec | null = null;
  private t = 0; private wait = 0; private warned = false;
  private queue: Entry[] = []; private head = 0;
  private gates: GateId[] = []; private turn = 0;
  private gateFree: Record<GateId, number> = { col: 0, galerie: 0, corniche: 0 };
  private boss: Foe | null = null; private won = false; private silence = -1;

  constructor(private ctx: Ctx) {}

  start(n: NightSpec): void {
    this.stop();
    this.ctx.foes().clear();
    this.night = n; this.wave = 0; this.won = false;
    this.ctx.level().setDawn(0);
    this.ctx.bus.emit('night:start', { name: n.name, intro: n.intro });
    this.rest(PACE.opening);
  }

  stop(): void {
    this.state = 'idle'; this.night = null; this.boss = null;
    this.queue.length = 0; this.head = 0; this.t = 0;
  }

  update(dt: number): void {
    const n = this.night;
    if (!n || this.state === 'idle' || this.state === 'done' || dt <= 0) return;
    this.t += dt;
    if (this.state === 'respite') this.respite(n);
    else if (this.state === 'wave') this.fight(n);
    else if (this.state === 'boss') this.duel(dt);
    else this.sunrise();
  }

  private rest(seconds: number): void { this.state = 'respite'; this.t = 0; this.wait = seconds; this.warned = false; }

  private respite(n: NightSpec): void {
    const last = this.wave >= n.waves.length;
    if (!this.warned && this.t >= this.wait - PACE.warn) {
      this.warned = true;
      const gates = this.usable(last ? ['col'] : n.waves[this.wave].gates), from: THREE.Vector3[] = [];
      for (const g of gates) { const p = this.ctx.level().gates[g]?.[0]; if (p) from.push(p.clone()); }
      this.ctx.bus.emit('wave:warn', { gates, from, time: PACE.warn });
    }
    if (this.t < this.wait) return;
    if (last && n.boss) this.callBoss(n, n.boss); else this.launch(n);
  }

  private launch(n: NightSpec): void {
    const w = n.waves[this.wave];
    this.state = 'wave'; this.t = 0; this.turn = 0; this.head = 0; this.queue.length = 0;
    this.gates = this.usable(w.gates);
    for (const g of ALL) this.gateFree[g] = 0;
    for (const g of w.groups) for (let i = 0; i < g.count; i++) this.queue.push({ kind: g.kind, at: g.delay + i * 0.35 });
    this.queue.sort((a, b) => a.at - b.at);
    this.ctx.bus.emit('wave:start', { index: this.wave, total: n.waves.length, title: w.title, line: w.line });
  }

  private fight(n: NightSpec): void {
    const foes = this.ctx.foes(), cap = PACE.cap[Math.min(PACE.cap.length, Math.max(1, n.index)) - 1];
    // Terrasse vide : la suite de la vague arrive sans attendre.
    if (this.head < this.queue.length && foes.aliveCount() === 0 && this.queue[this.head].at > this.t + 1) this.t = this.queue[this.head].at - 1;
    while (this.head < this.queue.length && this.queue[this.head].at <= this.t && foes.aliveCount() < cap) {
      const at = this.door();
      if (!at) break;
      foes.spawn(this.queue[this.head++].kind, at, n.hardness * (1 + this.wave * PACE.waveRamp));
    }
    if (this.head < this.queue.length || foes.aliveCount() > 0) return;
    this.ctx.bus.emit('wave:end', { index: this.wave });
    this.wave++;
    if (this.wave < n.waves.length || n.boss) this.rest(PACE.respite); else this.dawn();
  }

  private callBoss(n: NightSpec, kind: FoeKind): void {
    this.state = 'boss'; this.t = 0; this.silence = -1;
    const g = this.usable(['col'])[0], at = (g && this.ctx.level().gates[g]?.[0]) ?? this.ctx.level().spawn.position;
    this.boss = this.ctx.foes().spawn(kind, at, n.hardness);
    this.ctx.bus.emit('boss:start', { foe: this.boss, name: SPECS[kind].name });
  }

  /** Chef à terre : tous les Sourds se figent, le temps que le corps tombe et que la cloche se taise. */
  private duel(dt: number): void {
    if (!this.boss || this.boss.alive) return;
    if (this.silence < 0) { this.silence = BOSS.silence; for (const f of this.ctx.foes().list) if (f.alive) f.stagger(BOSS.silence * 2); }
    this.silence -= dt;
    if (this.silence <= 0) this.dawn();
  }

  private dawn(): void {
    this.state = 'dawn'; this.t = 0; this.boss = null;
    this.ctx.foes().rout();
    this.ctx.bus.emit('night:dawn', {});
  }

  private sunrise(): void {
    const k = Math.min(1, this.t / PACE.dawn);
    this.ctx.level().setDawn(k * k * (3 - 2 * k));
    if (!this.won && this.t >= PACE.won) { this.won = true; this.ctx.bus.emit('night:won', {}); }
    if (this.t >= PACE.dawn && this.state === 'dawn') this.state = 'done';
  }

  /** Portes de la vague réellement présentes dans le niveau. */
  private usable(want: readonly GateId[]): GateId[] {
    const g = this.ctx.level().gates, ok = want.filter((k) => g[k]?.length);
    return ok.length ? ok : ALL.filter((k) => g[k]?.length);
  }

  /** Porte libre suivante, à tour de rôle ; null si toutes viennent de servir. */
  private door(): THREE.Vector3 | null {
    for (let i = 0; i < this.gates.length; i++) {
      const g = this.gates[(this.turn + i) % this.gates.length];
      if (this.gateFree[g] > this.t) continue;
      const pts = this.ctx.level().gates[g];
      if (!pts?.length) continue;
      this.gateFree[g] = this.t + PACE.gateGap;
      this.turn += i + 1;
      return pts[Math.floor(this.ctx.rng() * pts.length)];
    }
    return null;
  }
}
