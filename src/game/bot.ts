/** Robot de développement : joue comme un humain moyen, par de vrais événements clavier et souris. */
import * as THREE from 'three';
import { isChief } from '../core/chief';
import type { AttackKind, Card, Dir, Foe } from '../core/types';
import type { Game } from './game';

interface Threat { foe: Foe; kind: AttackKind; dir: Dir; left: number; /** Reste à courir au moment d'esquiver ; 0 : il gardera. */ hop: number }
type Key = 'KeyW' | 'KeyS' | 'KeyA' | 'KeyD' | 'Space' | 'KeyE' | 'KeyF' | 'ShiftLeft';
const PUSH: Record<Dir, readonly [number, number]> = { up: [0, -40], down: [0, 40], left: [-40, 0], right: [40, 0] };
const DIRS: readonly Dir[] = ['left', 'right', 'up', 'down'];
const SIDED: ReadonlySet<AttackKind> = new Set(['light', 'heavy', 'thrust']);
/** Un coup de côté sur cinq est esquivé plutôt que gardé, d'une main inégale : trop tôt, juste, un peu tard. */
const HOPS = [0.27, 0.13, 0.21, 0.1] as const; const HOP_EVERY = 5;
/** Bourrade : pas avant ce délai, seulement s'ils sont deux de front ; garde levée un instant, puis clic. */
const SHOVE = { every: 6, crowd: 2, range: 2.1, raise: 0.22, end: 0.36 } as const;
/** Il lui faut ce temps pour voir qu'un Sourd vacille, et il n'en remarque que deux sur trois. */
const NOTICE = 0.3;
const way = new THREE.Vector3(), head = new THREE.Vector3();

export class Bot {
  on = false;
  private readonly down = new Set<Key>();
  private readonly mouse = new Set<number>();
  private threats: Threat[] = [];
  private clock = 0;
  private draw = 0;
  private side = 1;
  private seen = 0;
  private shoveAt: number = SHOVE.every;
  private shoving = -1;
  private prey = -1;
  private preyFor = 0;

  constructor(private readonly game: Game) {
    const bus = game.ctx.bus;
    bus.on('foe:windup', (e) => { if (this.on) this.threats.push({ foe: e.foe, kind: e.kind, dir: e.dir, left: e.time, hop: SIDED.has(e.kind) ? this.hop() : 0 }); });
    bus.on('telegraph', (e) => { if (this.on && e.ownerId < 0 && e.shape === 'circle') this.stones.push({ x: e.at.x, z: e.at.z, r: (e.radius ?? 2) + 0.7, left: e.time }); });
    bus.on('melt:pool', (e) => { if (this.on) this.stones.push({ x: e.at.x, z: e.at.z, r: e.radius * 0.82 + 0.5, left: e.time }); });
    bus.on('telegraph:cancel', (e) => { this.threats = this.threats.filter((t) => t.foe.id !== e.ownerId); });
  }
  /** Cercles où un bloc va tomber. */ private readonly stones: { x: number; z: number; r: number; left: number }[] = [];
  /** Sort du cercle par le plus court ; vrai tant qu'il y est. */
  private clearStones(dt: number): boolean {
    const p = this.game.ctx.player(); let out = false;
    for (let i = this.stones.length - 1; i >= 0; i--) {
      const s = this.stones[i]!; if ((s.left -= dt) <= 0) { this.stones.splice(i, 1); continue; }
      const x = p.position.x - s.x, z = p.position.z - s.z, d = Math.hypot(x, z); if (d > s.r || out) continue;
      const a = d < 0.1 ? p.yaw + 1.2 : Math.atan2(-x, -z), r = a - p.yaw, f = Math.cos(r), l = -Math.sin(r); this.walk(Math.abs(f) > 0.38 ? f : 0, Math.abs(l) > 0.38 ? l : 0, true); out = true;
    }
    return out;
  }
  enable(on: boolean): void { this.on = on; if (!on) this.releaseAll(); }

  releaseAll(): void {
    for (const k of [...this.down]) this.key(k, false);
    for (const b of [...this.mouse]) this.button(b, false);
    this.threats.length = this.stones.length = 0; this.draw = 0; this.shoving = -1;
  }
  private hop(): number { const n = ++this.seen; return n % HOP_EVERY ? 0 : HOPS[(n / HOP_EVERY) % HOPS.length] ?? 0; }
  /** Prend une unique si elle est là, sinon renforce ce qu'il possède. */
  choose(cards: readonly Card[]): Card | undefined {
    return cards.find((c) => c.kind === 'unique') ?? [...cards].sort((a, b) => b.level - a.level)[0];
  }

  /** Marche au clavier vers un point du monde, par le chemin que donne `steer` ; `null` : s'arrête. */
  private goal: THREE.Vector3 | null = null;
  /** Place à rejoindre et à tenir pendant le combat, le feu par exemple ; `null` : il va où sont les Sourds. */ post: THREE.Vector3 | null = null;
  head(to: THREE.Vector3 | null): void { this.goal = to; if (!to) this.walk(0, 0); }

  step(dt: number): void {
    if (this.goal && (this.game.phase === 'village' || this.game.phase === 'route')) { this.follow(this.goal, dt, false); return; }
    if (!this.on || (this.game.phase !== 'night' && this.game.phase !== 'essai' && this.game.phase !== 'duel')) return;
    if (this.game.phase === 'duel' && !this.game.duel?.opponent?.open) { this.releaseAll(); return; }
    const p = this.game.ctx.player();
    if (!p.alive) { this.releaseAll(); return; }
    this.clock += dt;
    for (let i = this.threats.length - 1; i >= 0; i--) {
      const t = this.threats[i] as Threat;
      if ((t.left -= dt) < -0.1 || !t.foe.alive) this.threats.splice(i, 1);
    }
    const escape = this.clearStones(dt), foe = this.wounded(dt) ?? this.nearest();
    const st = this.game.ctx.stats(), hero = st.hero, lance = hero === 'ilse', haul = (st.skill ?? hero) === 'ilse', /* Il tient ses vœux. */ vow = st.voeu;
    this.tap('KeyE', !!foe && (haul ? this.dist(foe) > 2.6 && this.dist(foe) < 8 : this.dist(foe) < 3.5) && p.skill.cooldown <= 0 && vow !== 'competence');
    if (!foe && this.off()) { this.button(0, false); this.button(2, false); this.follow(this.post!, dt, true); return; }
    if (!foe) { this.walk(0, 0); this.button(0, false); this.button(2, false); return; }
    const d = this.dist(foe); const sifa = hero === 'sifa';
    const danger = this.danger();
    // En chemin, on regarde où l'on va : viser le Sourd en même temps annulerait chaque pas.
    const detour = !danger && (this.hidden(foe) || (!sifa && this.barred(foe, d)));
    if (!detour) this.face(danger && SIDED.has(danger.kind) ? danger.foe : foe, dt, danger ? 14 : 8, sifa);
    if (danger && danger.hop > 0 && p.stamina > 30 && vow !== 'esquive') {
      this.shoving = -1;
      this.button(0, false); this.button(2, false); this.walk(0, this.side); this.tap('Space', danger.left < danger.hop);
      return;
    }
    if (danger && SIDED.has(danger.kind) && !p.exhausted && vow !== 'garde') {
      this.shoving = -1;
      this.button(0, false);
      const [x, y] = PUSH[danger.dir];
      if (p.guard.dir !== danger.dir || !p.guard.up) this.nudge(x, y);
      this.button(2, true); this.walk(0, 0); this.tap('Space', false);
      return;
    }
    if (escape && !danger) { this.button(0, false); this.button(2, false); this.tap('Space', false); return; }
    if (!danger && this.shove(dt)) return;
    this.shoving = -1;
    this.button(2, false);
    if (danger && p.stamina > 25) {
      if (danger.left > 0.2) this.side = Math.floor(this.clock) % 2 ? 1 : -1;
      this.walk(danger.kind === 'arrow' ? 0 : -1, this.side);
      this.tap('Space', danger.left < 0.17 && vow !== 'esquive');
      return;
    }
    this.tap('Space', false);
    if (this.post && d > 2.8) {
      if (this.off()) { this.button(0, false); this.follow(this.post, dt, p.stamina > 30); return; }
      if (!sifa) { this.walk(0, 0); this.button(0, false); return; }
    }
    if (detour) { this.button(0, false); this.follow(foe.position, dt, d > 7 && p.stamina > 50); return; }
    if (sifa) {
      this.draw = this.draw > 0.85 ? 0 : this.draw + dt;
      this.button(0, this.draw > 0.08 && d < 22);
      this.walk(d < 7 ? -1 : d > 15 ? 1 : 0, Math.sin(this.clock * 0.7) > 0 ? 1 : -1);
      return;
    }
    const reach = this.game.ctx.stats().reach;
    this.walk(d > reach * 0.75 ? 1 : d < 1 ? -1 : 0, Math.sin(this.clock * 0.9) > 0.6 ? 1 : 0, d > 7 && p.stamina > 50);
    if (lance) {
      // Il tient sa distance : la pointe d'abord, un pas en arrière dès qu'on l'approche.
      this.walk(d > reach * 0.85 ? 1 : d < 2 ? -1 : 0, Math.sin(this.clock * 0.9) > 0.6 ? 1 : 0, d > 7 && p.stamina > 50);
      this.button(0, false); this.tap('KeyF', d < reach + foe.radius && p.stamina > 24 && Math.floor(this.clock * 10) % 2 === 0);
      return;
    }
    const hit = d < reach + foe.radius && p.stamina > (this.mouse.has(0) ? 14 : 34);
    if (hit && !this.mouse.has(0)) { const v = PUSH[DIRS[Math.floor(this.clock * 3) % 4] ?? 'left']; this.nudge(v[0], v[1]); }
    this.button(0, hit);
  }

  private off(): boolean { const p = this.game.ctx.player().position; return !!this.post && Math.hypot(this.post.x - p.x, this.post.z - p.z) > 3; }
  /** Lève la garde, puis pousse d'un clic ; vrai tant que le geste dure. */
  private shove(dt: number): boolean {
    if (this.shoving < 0) {
      if (this.clock < this.shoveAt || this.game.ctx.player().stamina < 45 || this.crowd() < SHOVE.crowd) return false;
      this.shoving = 0; this.shoveAt = this.clock + SHOVE.every;
    }
    this.shoving += dt;
    this.walk(0, 0); this.tap('Space', false);
    this.button(0, this.shoving > SHOVE.raise && this.shoving < SHOVE.end); this.button(2, true);
    if (this.shoving >= SHOVE.end) { this.shoving = -1; this.button(0, false); this.button(2, false); }
    return true;
  }
  /** Sourds légers à portée de bourrade, devant lui ; une porte fermée la réclame à elle seule. */
  private crowd(): number {
    const p = this.game.ctx.player(); let n = 0;
    for (const f of this.game.ctx.foes().list) {
      if (!f.alive || f.mild || f.kind === 'enclume' || isChief(f.kind)) continue;
      const x = f.position.x - p.position.x, z = f.position.z - p.position.z, d = Math.hypot(x, z);
      if (d < SHOVE.range && -(x * Math.sin(p.yaw) + z * Math.cos(p.yaw)) > d * 0.5) n += f.closed ? SHOVE.crowd : 1;
    }
    return n;
  }
  /** Sourd à achever, tout proche, une fois qu'il l'a remarqué. */
  private wounded(dt: number): Foe | null {
    let best: Foe | null = null; let d = 3.2;
    for (const f of this.game.ctx.foes().list) { if (!f.alive || !f.finishable || f.id % 3 === 0) continue; const k = this.dist(f); if (k < d) { d = k; best = f; } }
    if (!best) { this.prey = -1; return null; }
    if (best.id !== this.prey) { this.prey = best.id; this.preyFor = 0; }
    return (this.preyFor += dt) > NOTICE ? best : null;
  }

  private dist(f: Foe): number { const p = this.game.ctx.player().position; return Math.hypot(f.position.x - p.x, f.position.z - p.z); }
  private nearest(): Foe | null {
    let best: Foe | null = null; let d = Infinity;
    for (const f of this.game.ctx.foes().list) { const k = this.dist(f); if (f.alive && !f.mild && k < d) { d = k; best = f; } }
    return best;
  }
  /** Le coup le plus proche de tomber parmi ceux qui peuvent toucher. */
  private danger(): Threat | null {
    let best: Threat | null = null;
    for (const t of this.threats) {
      const r = t.kind === 'arrow' ? 30 : SIDED.has(t.kind) ? 3.6 : 5.5;
      if (t.left > (t.hop > 0 ? t.hop + 0.05 : SIDED.has(t.kind) ? 0.16 : 0.6) || this.dist(t.foe) > r) continue;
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
  /** Derrière un mur : inutile de frapper, il faut le contourner. */
  private hidden(f: Foe): boolean { return !this.game.ctx.level().lineOfSight(this.game.ctx.player().eye, head.set(f.position.x, f.position.y + f.height * 0.8, f.position.z)); }
  /** Vu, hors de portée, et la ligne droite bute sur un muret ou un rebord : on prend la rampe, comme quelqu'un qui la voit. */
  private barred(f: Foe, d: number): boolean {
    const { ctx } = this.game; if (d < ctx.stats().reach + f.radius) return false;
    const p = ctx.player().position; ctx.level().steer(p, f.position, way);
    return way.lengthSq() > 1e-6 && way.x * (f.position.x - p.x) + way.z * (f.position.z - p.z) < 0.8 * d;
  }
  /** Marche vers un point par le chemin que donne le lieu, le regard devant soi. */
  follow(to: THREE.Vector3, dt: number, run = false): void {
    const p = this.game.ctx.player(); this.game.ctx.level().steer(p.position, to, way);
    if (way.lengthSq() < 1e-6) { this.walk(0, 0); return; }
    const yaw = Math.atan2(-way.x, -way.z), turn = Math.atan2(Math.sin(yaw - p.yaw), Math.cos(yaw - p.yaw));
    p.yaw += turn * Math.min(1, 8 * dt); p.pitch += -p.pitch * Math.min(1, 4 * dt);
    this.walk(Math.abs(turn) < 1.2 ? 1 : 0, 0, run && Math.abs(turn) < 0.5);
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
