/** La montagne pendant la nuit. Le temps du village y devient une règle : par la neige des blocs se détachent, par grand vent des bourrasques poussent, par la brume les tireurs s'approchent (`foes/brain.ts`).
 * Tout s'annonce avant d'agir, et agit sur les Sourds autant que sur le héros. Par temps clair, elle se tait. */
import * as THREE from 'three';
import { isChief } from '../core/chief';
import { FOG_SIGHT, WIND, type WeatherId } from '../core/weather';
import type { Ctx, Foe } from '../core/types';

/** `from` : première vague concernée. Secondes : avant la première chute d'une vague, entre deux chutes, annonce, durée visible de la chute.
 * Un bloc marque le héros, les autres ses voisins à moins de `reach` mètres. */
export const FALL = { from: 1, first: [9, 15], every: [19, 28], blocks: 3, warn: 2, drop: 0.6, height: 13, radius: 1.8, apart: 2.6, reach: 12, hero: 12, foe: 32, stagger: 1.1, push: 4,
  /** Tombé, il reste enfoncé, assez bas pour qu'on l'enjambe, puis s'enfonce tout à fait. */ stay: 3, sunk: 0.5 } as const;
/** Allures en mètres par seconde, sous celle de la marche. */
export const BLOW = { from: 1, first: [8, 14], every: [15, 22], warn: 1.5, time: 1.8, hero: 2.3, foe: 2.9 } as const;
/** Propriétaire des cercles de chute : aucun Sourd ne porte de numéro négatif. */
export const STONE = -40;

interface Block { root: THREE.Object3D; at: THREE.Vector3; left: number; spin: number; /** Secondes à terre ; 0 : rangé. */ rest: number }
const point = new THREE.Vector3();
const heavy = (f: Foe): boolean => f.kind === 'enclume' || isChief(f.kind);

export class Mountain {
  private readonly blocks: Block[] = []; private readonly off: (() => void)[] = [];
  private kind: WeatherId = 'calme'; private live = false; private told = false;
  /** Secondes avant le prochain événement, et avancée de la bourrasque ; -1 : l'air est calme. */ private wait = 0; private blow = -1;
  constructor(private readonly ctx: Ctx) {}

  start(): void {
    this.stop(); const { ctx } = this, { bus } = ctx; this.kind = ctx.weather?.() ?? 'calme'; this.told = false;
    if (this.kind === 'neige') for (let i = 0; i < FALL.blocks; i++) { const { root } = ctx.assets.spawn('p_bloc'); root.visible = false; ctx.scene.add(root); this.blocks.push({ root, at: new THREE.Vector3(), left: -1, spin: 0, rest: 0 }); }
    const rule = this.kind === 'neige' ? FALL : this.kind === 'vent' ? BLOW : null;
    if (rule) this.off.push(
      bus.on('wave:start', (e) => { if (e.index < rule.from) return; this.live = true; this.wait = this.between(rule.first); }),
      // Vorgar a la nuit pour lui : rien ne brouille ses annonces.
      bus.on('wave:end', () => this.rest()), bus.on('boss:start', () => this.rest()), bus.on('player:death', () => this.rest()));
    if (this.kind === 'brume') this.off.push(bus.on('foe:spawn', (e) => { if (e.foe.kind === 'arbaletrier') this.tell('Dans la brume', `Leurs tireurs n’y voient pas à ${FOG_SIGHT} mètres. Ils vont s’approcher.`); }));
  }
  stop(): void {
    for (const f of this.off) f(); this.off.length = 0; this.rest();
    for (const b of this.blocks) b.root.removeFromParent(); this.blocks.length = 0;
  }
  /** Plus rien de neuf, et ce qui était annoncé n'aura pas lieu. */
  private rest(): void {
    this.live = false; this.blow = -1;
    for (let i = 0; i < this.blocks.length; i++) { const b = this.blocks[i]!; if (b.left < 0) continue; b.left = -1; b.root.visible = false; this.ctx.bus.emit('telegraph:cancel', { ownerId: STONE - i }); }
  }
  private between([a, b]: readonly [number, number]): number { return a + (b - a) * this.ctx.rng(); }
  private tell(title: string, line: string): void { if (this.told) return; this.told = true; this.ctx.bus.emit('village:note', { title, line, time: 5 }); }
  private open(p: THREE.Vector3): boolean { return !this.ctx.level().covered?.(p.x, p.z); }

  step(dt: number): void {
    for (let i = 0; i < this.blocks.length; i++) this.settle(this.blocks[i]!, dt);
    if (!this.live) return;
    if (this.kind === 'neige') { for (let i = 0; i < this.blocks.length; i++) this.fall(i, dt); if ((this.wait -= dt) <= 0) { this.wait = this.between(FALL.every); this.mark(); } }
    else if (this.blow >= 0) this.push(dt);
    else if ((this.wait -= dt) <= 0) { this.wait = this.between(BLOW.every); this.blow = 0; this.tell('La bourrasque', 'Levez votre garde pour tenir bon. Eux seront poussés.'); this.ctx.bus.emit('air:gust', { time: BLOW.warn + BLOW.time, strong: true }); }
  }

  /* --- les blocs --- */
  /** Le premier cercle est pour le héros : à lui d'en sortir, et d'y laisser ceux qui le suivent. */
  private mark(): void {
    const { ctx } = this, hero = ctx.player().position, { list } = ctx.foes(); let n = 0;
    if (this.place(0, hero)) n++;
    for (let i = 0; i < list.length && n < FALL.blocks; i++) { const f = list[i]!; if (f.alive && Math.hypot(f.position.x - hero.x, f.position.z - hero.z) < FALL.reach && this.place(n, f.position)) n++; }
    if (n) this.tell('La corniche lâche', 'Sortez du cercle, et laissez-y les Sourds.');
  }
  private place(i: number, from: THREE.Vector3): boolean {
    const b = this.blocks[i], level = this.ctx.level(); if (!b || b.left >= 0 || !this.open(from)) return false;
    for (const o of this.blocks) if (o.left >= 0 && Math.hypot(o.at.x - from.x, o.at.z - from.z) < FALL.apart) return false;
    b.at.set(from.x, level.heightAt(from.x, from.z), from.z); b.left = FALL.warn; b.rest = 0; b.root.visible = false; b.spin = this.ctx.rng() * 6.283;
    this.ctx.bus.emit('telegraph', { shape: 'circle', at: b.at.clone(), radius: FALL.radius, time: FALL.warn, ownerId: STONE - i });
    if (i === 0) this.ctx.bus.emit('place:act', { what: 'bloc', at: b.at.clone().setY(b.at.y + FALL.height * 0.6), k: 0 });
    return true;
  }
  private fall(i: number, dt: number): void {
    const b = this.blocks[i]!; if (b.left < 0) return;
    b.left -= dt; if (b.left <= 0) { b.left = -1; b.rest = FALL.stay; b.root.position.set(b.at.x, b.at.y - FALL.sunk, b.at.z); this.land(b.at); return; }
    if (b.left > FALL.drop) return;
    // Chute libre : il part lentement, arrive vite.
    const u = 1 - b.left / FALL.drop; b.root.visible = true; b.root.position.set(b.at.x, b.at.y + FALL.height * (1 - u * u), b.at.z); b.root.rotation.set(u * 0.7, b.spin, u * 0.4);
  }
  private settle(b: Block, dt: number): void {
    if (b.rest <= 0) return;
    b.rest -= dt; if (b.rest <= 0) b.root.visible = false; else if (b.rest < 1) b.root.position.y = b.at.y - FALL.sunk * (2 - b.rest);
  }
  private land(at: THREE.Vector3): void {
    const { ctx } = this, hero = ctx.player(), { list } = ctx.foes(), near = (p: THREE.Vector3, r: number): boolean => Math.abs(p.y - at.y) < 1.4 && Math.hypot(p.x - at.x, p.z - at.z) - r <= FALL.radius;
    ctx.bus.emit('place:act', { what: 'bloc', at: at.clone(), k: 1 });
    // Même bruit qu'un coup lourd : un mur de neige ou un plancher l'entend.
    ctx.bus.emit('world:clang', { point: at.clone(), surface: 'stone' });
    const d = Math.hypot(hero.position.x - at.x, hero.position.z - at.z); ctx.bus.emit('shake', { power: 0.4 * Math.max(0, 1 - d / 12) });
    for (let n = list.length - 1; n >= 0; n--) {
      const f = list[n]!; if (!f.alive || !near(f.position, f.radius)) continue;
      const x = f.position.x - at.x, z = f.position.z - at.z, l = Math.max(0.2, Math.hypot(x, z));
      f.takeHit({ amount: FALL.foe, dir: 'down', kind: 'slam', source: 'arsenal', stagger: FALL.stagger, point: f.position.clone().setY(f.position.y + f.height * 0.8), push: new THREE.Vector3(x / l * FALL.push, 0, z / l * FALL.push) });
    }
    if (near(hero.position, 0.3)) hero.receiveHit({ amount: FALL.hero, dir: 'up', kind: 'slam', from: at.clone(), sourceId: STONE, unblockable: true });
  }

  /* --- le vent --- */
  /** Une dérive douce, qui monte et retombe. La garde plante le héros ; les lourds et la bête, au ras du sol, ne bougent pas. */
  private push(dt: number): void {
    const t = (this.blow += dt) - BLOW.warn; if (t < 0) return; if (t >= BLOW.time) { this.blow = -1; return; }
    const { ctx } = this, hero = ctx.player(), { list } = ctx.foes(), k = Math.sin(t / BLOW.time * Math.PI) * dt;
    if (hero.alive && !hero.guard.up && this.open(hero.position)) this.slide(hero.position, BLOW.hero * k, 0.36);
    for (let n = 0; n < list.length; n++) { const f = list[n]!; if (f.alive && !heavy(f) && f.kind !== 'fouisseur' && this.open(f.position)) this.slide(f.position, BLOW.foe * k, f.radius); }
  }
  /** Jamais au bord d'un vide : le vent bouscule, il ne jette personne. */
  private slide(p: THREE.Vector3, d: number, radius: number): void {
    const level = this.ctx.level(), y = level.heightAt(p.x, p.z); point.set(p.x + WIND.x * d, p.y, p.z + WIND.z * d); level.resolve(point, radius);
    if (y - level.heightAt(point.x + WIND.x * 0.3, point.z + WIND.z * 0.3) < 0.5) { p.x = point.x; p.z = point.z; }
  }
}
