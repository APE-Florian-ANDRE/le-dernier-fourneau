/** Robot de développement : joue comme un humain moyen, par de vrais événements clavier et souris. */
import type { AttackKind, Card, Dir, Foe } from '../core/types';
import type { Game } from './game';

interface Threat { foe: Foe; kind: AttackKind; dir: Dir; left: number }
type Key = 'KeyW' | 'KeyS' | 'KeyA' | 'KeyD' | 'Space' | 'KeyE' | 'ShiftLeft';
const PUSH: Record<Dir, readonly [number, number]> = { up: [0, -40], down: [0, 40], left: [-40, 0], right: [40, 0] };
const DIRS: readonly Dir[] = ['left', 'right', 'up', 'down'];
const SIDED: ReadonlySet<AttackKind> = new Set(['light', 'heavy', 'thrust']);

export class Bot {
  on = false;
  private readonly down = new Set<Key>();
  private readonly mouse = new Set<number>();
  private threats: Threat[] = [];
  private clock = 0;
  private draw = 0;
  private side = 1;

  constructor(private readonly game: Game) {
    const bus = game.ctx.bus;
    bus.on('foe:windup', (e) => { if (this.on) this.threats.push({ foe: e.foe, kind: e.kind, dir: e.dir, left: e.time }); });
    bus.on('telegraph:cancel', (e) => { this.threats = this.threats.filter((t) => t.foe.id !== e.ownerId); });
  }
  enable(on: boolean): void { this.on = on; if (!on) this.releaseAll(); }

  releaseAll(): void {
    for (const k of [...this.down]) this.key(k, false);
    for (const b of [...this.mouse]) this.button(b, false);
    this.threats.length = 0; this.draw = 0;
  }
  /** Prend une unique si elle est là, sinon renforce ce qu'il possède. */
  choose(cards: readonly Card[]): Card | undefined {
    return cards.find((c) => c.kind === 'unique') ?? [...cards].sort((a, b) => b.level - a.level)[0];
  }

  step(dt: number): void {
    if (!this.on || this.game.phase !== 'night') return;
    const p = this.game.ctx.player();
    if (!p.alive) { this.releaseAll(); return; }
    this.clock += dt;
    for (let i = this.threats.length - 1; i >= 0; i--) {
      const t = this.threats[i] as Threat;
      if ((t.left -= dt) < -0.1 || !t.foe.alive) this.threats.splice(i, 1);
    }
    const foe = this.nearest();
    this.tap('KeyE', !!foe && this.dist(foe) < 3.5 && p.skill.cooldown <= 0);
    if (!foe) { this.walk(0, 0); this.button(0, false); this.button(2, false); return; }
    const d = this.dist(foe); const sifa = this.game.ctx.stats().hero === 'sifa';
    const danger = this.danger();
    this.face(danger && SIDED.has(danger.kind) ? danger.foe : foe, dt, danger ? 14 : 8, sifa);
    if (danger && SIDED.has(danger.kind) && !p.exhausted) {
      this.button(0, false);
      const [x, y] = PUSH[danger.dir];
      if (p.guard.dir !== danger.dir || !p.guard.up) this.nudge(x, y);
      this.button(2, true); this.walk(0, 0); this.tap('Space', false);
      return;
    }
    this.button(2, false);
    if (danger && p.stamina > 25) {
      if (danger.left > 0.2) this.side = Math.floor(this.clock) % 2 ? 1 : -1;
      this.walk(danger.kind === 'arrow' ? 0 : -1, this.side);
      this.tap('Space', danger.left < 0.17);
      return;
    }
    this.tap('Space', false);
    if (sifa) {
      this.draw = this.draw > 0.85 ? 0 : this.draw + dt;
      this.button(0, this.draw > 0.08 && d < 22);
      this.walk(d < 7 ? -1 : d > 15 ? 1 : 0, Math.sin(this.clock * 0.7) > 0 ? 1 : -1);
      return;
    }
    const reach = this.game.ctx.stats().reach;
    this.walk(d > reach * 0.75 ? 1 : d < 1 ? -1 : 0, Math.sin(this.clock * 0.9) > 0.6 ? 1 : 0, d > 7 && p.stamina > 50);
    const hit = d < reach + foe.radius && p.stamina > (this.mouse.has(0) ? 14 : 34);
    if (hit && !this.mouse.has(0)) { const v = PUSH[DIRS[Math.floor(this.clock * 3) % 4] ?? 'left']; this.nudge(v[0], v[1]); }
    this.button(0, hit);
  }

  private dist(f: Foe): number { const p = this.game.ctx.player().position; return Math.hypot(f.position.x - p.x, f.position.z - p.z); }
  private nearest(): Foe | null {
    let best: Foe | null = null; let d = Infinity;
    for (const f of this.game.ctx.foes().list) { const k = this.dist(f); if (f.alive && k < d) { d = k; best = f; } }
    return best;
  }
  /** Le coup le plus proche de tomber parmi ceux qui peuvent toucher. */
  private danger(): Threat | null {
    let best: Threat | null = null;
    for (const t of this.threats) {
      const r = t.kind === 'arrow' ? 30 : SIDED.has(t.kind) ? 3.6 : 5.5;
      if (t.left > (SIDED.has(t.kind) ? 0.16 : 0.6) || this.dist(t.foe) > r) continue;
      if (!best || t.left < best.left) best = t;
    }
    return best;
  }
  private face(f: Foe, dt: number, rate: number, arc: boolean): void {
    const p = this.game.ctx.player(); const d = this.dist(f);
    const yaw = Math.atan2(-(f.position.x - p.position.x), -(f.position.z - p.position.z));
    const k = Math.min(1, rate * dt); const turn = Math.atan2(Math.sin(yaw - p.yaw), Math.cos(yaw - p.yaw));
    p.yaw += turn * k;
    const aim = Math.atan2(f.position.y + f.height * 0.65 - p.eye.y + (arc ? d * d * 0.0018 : 0), Math.max(0.6, d));
    p.pitch += (aim - p.pitch) * k;
  }
  private walk(forward: number, strafe: number, run = false): void {
    this.key('KeyW', forward > 0); this.key('KeyS', forward < 0); this.key('KeyD', strafe > 0); this.key('KeyA', strafe < 0); this.key('ShiftLeft', run);
  }
  private tap(k: Key, on: boolean): void { this.key(k, on && !this.down.has(k)); }
  private key(code: Key, on: boolean): void {
    if (this.down.has(code) === on) return;
    if (on) this.down.add(code); else this.down.delete(code);
    window.dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { code, bubbles: true, cancelable: true }));
  }
  private button(button: number, on: boolean): void {
    if (this.mouse.has(button) === on) return;
    if (on) this.mouse.add(button); else this.mouse.delete(button);
    const b = this.game.ctx.settings.swapMouse ? 2 - button : button;
    window.dispatchEvent(new MouseEvent(on ? 'mousedown' : 'mouseup', { button: b, cancelable: true }));
  }
  private nudge(x: number, y: number): void { window.dispatchEvent(new MouseEvent('mousemove', { movementX: x, movementY: y })); }
}
