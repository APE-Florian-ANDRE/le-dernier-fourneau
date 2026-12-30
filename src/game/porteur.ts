/** La cloche qui marche (`clarine.ts` en tient les règles) : le porteur, ce que chaque coup fait sonner, et la cloche posée là où il tombe. */
import * as THREE from 'three';
import { isChief } from '../core/chief';
import type { Ctx } from '../core/types';
import type { Foes } from '../foes/system';
import type { FoeUnit } from '../foes/unit';
import { BELL, BELL_SAID, type BellEnd } from './clarine';
import { crossing } from './traversee';

/** Ce que la partie en sait. */
export interface BellBook { bells(night: number): boolean; settleBell(did: BellEnd): void }

export class Porteur {
  private mood: 'calme' | 'attend' | 'passe' = 'calme'; private readonly off: (() => void)[] = []; private hardness = 1; private left = 0;
  private foe: FoeUnit | null = null; private bell: THREE.Object3D | null = null; private rung = 0; private hum = 0; /** Ce qu'il lui reste de balancement. */ private swing = 0; private beat = 0; private readonly rest = new THREE.Quaternion(); private readonly tilt = new THREE.Quaternion(); private readonly side = new THREE.Vector3(0, 0, 1);
  /** Elle attend le matin, là où il est tombé. */ private ground: THREE.Object3D | null = null;
  constructor(private readonly ctx: Ctx, private readonly book: BellBook) {}

  start(night: number, hardness: number): void {
    this.stop(); const { bus } = this.ctx; if (night <= 0 || !this.book.bells(night)) return; this.hardness = hardness; this.mood = 'attend';
    this.off.push(
      bus.on('wave:start', (e) => { this.left = this.mood === 'attend' && e.index >= BELL.from && e.index < e.total - 1 ? BELL.after : 0; }), bus.on('wave:end', () => { this.left = 0; }),
      bus.on('foe:hit', (e) => { if (e.foe === this.foe && e.source === 'hero' && e.amount > 0 && !e.killed) this.struck(); }),
      bus.on('foe:death', (e) => { if (e.foe === this.foe) this.fell(); }), bus.on('foe:escape', (e) => { if (e.foe === this.foe) this.gone(); }));
  }
  stop(): void { for (const f of this.off) f(); this.off.length = 0; this.ground?.removeFromParent(); this.ground = null; this.let(); this.mood = 'calme'; this.left = 0; }
  step(dt: number): void {
    if (dt <= 0) return; if (this.left > 0 && (this.left -= dt) <= 0) this.enter(); this.hum -= dt; const { bell } = this; if (!bell) return;
    // Elle bat contre son dos quand il marche, et davantage quand on vient de la frapper.
    this.swing *= Math.exp(-1.6 * dt); this.beat += dt * 7; bell.quaternion.copy(this.rest).multiply(this.tilt.setFromAxisAngle(this.side, Math.sin(this.beat) * (0.05 + this.swing)));
  }
  private enter(): void {
    const { ctx } = this, foes = ctx.foes() as Partial<Foes>, go = foes.runner ? crossing(ctx.level(), ctx.player().position, BELL.reach) : null; if (!go) return;
    this.foe = foes.runner!(go.from, go.way, this.hardness * BELL.hp, BELL.span, BELL.pace, 'cloche'); this.foe.most = this.foe.maxHp / BELL.blows; this.bell = this.foe.body.ringer(true); if (this.bell) this.rest.copy(this.bell.quaternion); this.mood = 'passe'; this.rung = this.hum = this.swing = 0;
    ctx.bus.emit('foe:voice', { foe: this.foe, what: 'alert' }); this.say(BELL_SAID.title, BELL_SAID.seen, 8);
  }
  private struck(): void {
    if (this.hum > 0 || !this.bell) return; this.hum = BELL.gap; this.swing = 0.35; this.rung++; const { ctx } = this, at = this.foe!.position.clone(), split = this.rung >= BELL.bears, { list } = ctx.foes(); ctx.bus.emit('night:peal', { at, radius: BELL.radius, split });
    for (let i = 0; i < list.length; i++) { const f = list[i]!; if (f !== this.foe && f.alive && !f.mild && !f.bearer && !f.tag && !isChief(f.kind) && Math.hypot(f.position.x - at.x, f.position.z - at.z) < BELL.radius) f.stagger(BELL.stagger); }
    if (split) { this.foe!.tag = undefined; this.foe!.bearer = false; this.foe!.most = Infinity; this.settle('fendue'); this.let(); } else if (this.rung === 1) this.say(BELL_SAID.rung, BELL_SAID.rungLine, 4); else if (this.rung === BELL.bears - 1) this.say(BELL_SAID.last, BELL_SAID.lastLine, 4);
  }
  private fell(): void {
    const { ctx } = this, { root } = ctx.assets.spawn('p_clarine'), level = ctx.level(), p = root.position.copy(this.foe!.position), hero = ctx.player().position, x = p.x - hero.x, z = p.z - hero.z, l = Math.hypot(x, z) || 1; /* Elle a roulé à côté du corps, sur le flanc du coup. */ p.x -= z / l * 1.15; p.z += x / l * 1.15; level.resolve(p, 0.3); p.y = level.heightAt(p.x, p.z); root.rotation.y = this.foe!.heading; root.traverse((o) => { o.castShadow = true; }); ctx.scene.add(root); this.ground = root; this.settle('entiere'); this.let();
  }
  private gone(): void { this.settle('partie'); this.let(); }
  private settle(did: BellEnd): void { this.mood = 'calme'; this.book.settleBell(did); this.say(BELL_SAID.end[did], BELL_SAID.endLine[did], 8); }
  /** Il n'a plus de cloche. Les corps resservent : elle y reprend sa place d'origine. */
  private let(): void { this.bell?.quaternion.copy(this.rest); this.foe?.body.ringer(false); this.foe = this.bell = null; }
  private say(title: string, line: string, time: number): void { this.ctx.bus.emit('village:note', { title, line, time }); }
}
