/** Hughes emmené en pleine vague, puis la longe qu'il a tendue près du feu (`captif.ts` en tient les règles). Hughes n'est pas dans la liste des Sourds : personne d'autre ne le vise. */
import * as THREE from 'three';
import { isChief } from '../core/chief';
import { damp } from '../core/math';
import type { Ctx, ModelInstance, NpcClip } from '../core/types';
import type { Foes } from '../foes/system';
import type { FoeUnit } from '../foes/unit';
import { LONGE, RAPT, RAPT_SAID, type CaptiveEnd } from './captif';

/** Ce que la partie en sait. */
export interface RaptBook { abducts(night: number): boolean; settleRapt(did: CaptiveEnd): void; readonly tether: boolean }
const dir = new THREE.Vector3(), flat = (a: THREE.Vector3, b: THREE.Vector3): number => Math.hypot(a.x - b.x, a.z - b.z);
const turned = (from: number, to: number): number => Math.atan2(Math.sin(to - from), Math.cos(to - from));

export class Rapt {
  private mood: 'calme' | 'attend' | 'emmene' | 'libre' | 'aufeu' = 'calme'; private readonly off: (() => void)[] = []; private hardness = 1; private left = 0; private wave = false; private hurt = false;
  private captor: FoeUnit | null = null; private man: ModelInstance | null = null; private clip = ''; private yaw = 0; private flinch = 0; private fire: THREE.Vector3 | null = null; private readonly spot = new THREE.Vector3();
  /** La longe, son sens, et ceux qui s'y sont déjà pris. */
  private rope: THREE.Object3D | null = null; private readonly out = new THREE.Vector3(); private readonly caught = new Set<number>();
  constructor(private readonly ctx: Ctx, private readonly book: RaptBook) {}
  /** Où est Hughes, s'il est là. */ get at(): THREE.Vector3 | null { return this.man?.root.position ?? null; }

  start(night: number, hardness: number): void {
    this.stop(); const { ctx } = this, { bus } = ctx; this.fire = ctx.level().interactables.find((i) => i.id === 'feu')?.position ?? null; if (!this.fire || night <= 0) return; this.hardness = hardness;
    if (this.book.tether) this.plant(this.fire); if (this.book.abducts(night)) this.mood = 'attend'; if (this.mood === 'calme' && !this.rope) return;
    this.off.push(
      bus.on('wave:start', (e) => { this.wave = true; this.left = this.mood === 'attend' && e.index >= RAPT.from && e.index < e.total - 1 ? RAPT.after : 0; }), bus.on('boss:start', () => { this.wave = true; }),
      bus.on('wave:end', () => { this.wave = false; this.left = 0; this.caught.clear(); if (this.mood === 'aufeu' && !this.hurt && !this.rope && this.fire) this.plant(this.fire); }),
      bus.on('night:dawn', () => { this.wave = false; if (this.mood === 'aufeu') this.play('Greet'); }),
      bus.on('foe:hit', (e) => { if (e.foe === this.captor && e.source === 'hero' && e.amount > 0 && e.kind !== 'area' && e.kind !== 'slam') this.struck(); }),
      bus.on('foe:death', (e) => { if (e.foe === this.captor) this.freed(); }), bus.on('foe:escape', (e) => { if (e.foe === this.captor) this.lost(); }));
  }
  stop(): void {
    for (const f of this.off) f(); this.off.length = 0; this.clear(); this.rope?.removeFromParent(); this.rope = null; this.caught.clear(); this.mood = 'calme'; this.captor = null; this.fire = null; this.wave = this.hurt = false; this.left = this.flinch = 0;
  }
  step(dt: number): void {
    if (dt <= 0) return; if (this.wave && this.left > 0 && (this.left -= dt) <= 0) this.enter(); if (this.rope) this.trip(); const { man } = this; if (!man) return;
    const p = man.root.position, level = this.ctx.level(); let speed = 0;
    if (this.mood === 'emmene' && this.captor) {
      // Poussé dans le dos : il reste devant, et tourne avec celui qui le tient.
      const c = this.captor, h = c.heading, x = p.x, z = p.z; this.yaw += turned(this.yaw, h) * (1 - Math.exp(-6 * dt)); p.x = damp(p.x, c.position.x + Math.sin(this.yaw) * RAPT.ahead, 9, dt); p.z = damp(p.z, c.position.z + Math.cos(this.yaw) * RAPT.ahead, 9, dt);
      level.resolve(p, 0.32); speed = Math.hypot(p.x - x, p.z - z) / dt;
    } else if (this.mood === 'libre') {
      if (flat(p, this.spot) < 0.25) { this.mood = 'aufeu'; if (!this.wave && !this.hurt && !this.rope && this.fire) this.plant(this.fire); }
      else { speed = this.hurt ? RAPT.limp : RAPT.run; level.steer(p, this.spot, dir); this.yaw += turned(this.yaw, Math.atan2(dir.x, dir.z)) * (1 - Math.exp(-7 * dt)); p.x += dir.x * speed * dt; p.z += dir.z * speed * dt; level.resolve(p, 0.32); }
    } else if (this.fire) this.yaw += turned(this.yaw, Math.atan2(this.fire.x - p.x, this.fire.z - p.z)) * (1 - Math.exp(-4 * dt));
    p.y = damp(p.y, level.heightAt(p.x, p.z), 16, dt); this.flinch = Math.max(0, this.flinch - dt); man.root.rotation.set(this.flinch * 0.5, this.yaw, 0);
    if (this.clip !== 'Greet') this.play(speed > 0.2 ? 'Walk' : 'Idle'); man.mixer.update(this.clip === 'Walk' ? dt * Math.min(2, speed / RAPT.stride) : dt);
  }
  /** Par la porte la plus éloignée, vers la plus éloignée de celle-là. */
  private enter(): void {
    const { ctx } = this, foes = ctx.foes() as Partial<Foes>, level = ctx.level(), hero = ctx.player().position, gates = Object.values(level.gates).flatMap((g) => g ?? []); if (gates.length < 2 || !foes.runner) return;
    const far = (from: THREE.Vector3, but?: THREE.Vector3): THREE.Vector3 => gates.filter((g) => g !== but).reduce((a, b) => (flat(b, from) > flat(a, from) ? b : a)), from = far(hero), way = [far(from, from)];
    // Trop court pour qu'on ait le temps de choisir : ils font un détour par une troisième porte.
    if (flat(from, way[0]!) < RAPT.reach && gates.length > 2) way.push(gates.filter((g) => g !== way[0] && g !== from).reduce((a, b) => (flat(b, way[0]!) > flat(a, way[0]!) ? b : a)));
    this.captor = foes.runner(from.clone(), way, this.hardness * RAPT.hp, RAPT.span, RAPT.pace, 'geolier'); this.mood = 'emmene'; this.yaw = this.captor.heading;
    this.man = ctx.assets.spawn('n_hughes'); this.clip = ''; const p = this.man.root.position; p.copy(this.captor.position); p.x += Math.sin(this.yaw) * RAPT.ahead; p.z += Math.cos(this.yaw) * RAPT.ahead; this.man.root.rotation.y = this.yaw; this.man.root.traverse((o) => { o.castShadow = true; o.frustumCulled = false; }); ctx.scene.add(this.man.root);
    ctx.bus.emit('foe:voice', { foe: this.captor, what: 'alert' }); this.say(RAPT_SAID.title, RAPT_SAID.seen, 8);
  }
  private struck(): void {
    const c = this.captor!, hero = this.ctx.player().position, d = flat(hero, c.position); if (this.hurt || d < 1e-3 || (Math.sin(c.heading) * (hero.x - c.position.x) + Math.cos(c.heading) * (hero.z - c.position.z)) / d < RAPT.front) return;
    this.hurt = true; this.flinch = 0.5; if (c.alive) this.say(RAPT_SAID.struck, RAPT_SAID.struckLine, 5);
  }
  private freed(): void {
    this.captor = null; this.mood = 'libre'; const f = this.fire!, p = this.at!, l = flat(p, f) || 1; this.spot.set(f.x + (p.x - f.x) / l * RAPT.near, 0, f.z + (p.z - f.z) / l * RAPT.near); this.ctx.level().resolve(this.spot, 0.35);
    this.book.settleRapt(this.hurt ? 'blesse' : 'sauve'); if (this.hurt) this.say(RAPT_SAID.hurt, RAPT_SAID.hurtLine); else this.say(RAPT_SAID.free, RAPT_SAID.freeLine);
  }
  private lost(): void { this.captor = null; this.mood = 'calme'; this.clear(); const n = (this.ctx.foes() as Partial<Foes>).trail?.(RAPT.trail) ?? 0; this.book.settleRapt('laisse'); this.say(RAPT_SAID.gone, n ? `${RAPT_SAID.followed} ${RAPT_SAID.goneLine}` : RAPT_SAID.goneLine); }
  /** En travers du chemin par où ils arrivent au feu, le plus souvent. */
  private plant(fire: THREE.Vector3): void {
    const { ctx, out } = this, level = ctx.level(), ways = Object.values(level.gates).flatMap((g) => g ?? []).map((g) => this.approach(g, fire)).filter((w): w is THREE.Vector3 => w !== null); let most = -1;
    out.set(level.spawn.position.x - fire.x, 0, level.spawn.position.z - fire.z); if (out.lengthSq() < 1e-4) out.set(0, 0, 1); out.normalize();
    for (const w of ways) { const n = ways.reduce((k, o) => k + Math.max(0, w.dot(o) - 0.7), 0); if (n > most) { most = n; out.copy(w); } }
    const { root } = ctx.assets.spawn('p_longe'); root.position.copy(fire).addScaledVector(out, LONGE.out); level.resolve(root.position, 0.3); root.position.y = level.heightAt(root.position.x, root.position.z); root.rotation.y = Math.atan2(out.x, out.z); ctx.scene.add(root); this.rope = root;
  }
  /** D'où l'on débouche près du feu en venant de cette porte ; null si l'on n'y arrive pas. */
  private approach(gate: THREE.Vector3, fire: THREE.Vector3): THREE.Vector3 | null {
    const level = this.ctx.level(), p = gate.clone(); for (let i = 0; i < 400; i++) { if (flat(p, fire) <= LONGE.out) return p.sub(fire).setY(0).normalize(); level.steer(p, fire, dir); p.x += dir.x * 0.3; p.z += dir.z * 0.3; level.resolve(p, 0.36); } return null;
  }
  /** Une fois chacun par vague. Les porte-enclume l'enjambent, les chefs aussi. */
  private trip(): void {
    const { rope, out, caught } = this, { list } = this.ctx.foes(), at = rope!.position;
    for (let i = 0; i < list.length; i++) {
      const f = list[i]!; if (!f.alive || f.mild || f.bearer || f.kind === 'enclume' || isChief(f.kind) || caught.has(f.id)) continue; const x = f.position.x - at.x, z = f.position.z - at.z;
      if (Math.abs(x * out.x + z * out.z) > LONGE.deep || Math.abs(x * out.z - z * out.x) > LONGE.half) continue; caught.add(f.id); f.stagger(LONGE.stagger); this.ctx.bus.emit('night:trip', { at: f.position.clone() });
    }
  }
  private play(clip: NpcClip): void { if (this.clip === clip || !this.man) return; this.clip = clip; this.man.play(clip, { fade: 0.3 }); }
  private clear(): void { this.man?.mixer.stopAllAction(); this.man?.root.removeFromParent(); this.man = null; this.clip = ''; }
  private say(title: string, line: string, time = 7): void { this.ctx.bus.emit('village:note', { title, line, time }); }
}
