/** Les Sourds en travers du chemin : au repos à leur place, ils ne se lèvent que si l'on vient trop près, et renoncent si l'on s'en va. */
import * as THREE from 'three';
import { inGallery, ORIGIN, passagesOf } from '../../core/route';
import { HUSH } from '../../core/hush';
import { modsOf } from '../../core/mods';
import type { Ctx, FoeKind } from '../../core/types';
import type { FoeUnit } from '../../foes/unit';
import type { Band } from '../band';

/** Mètres et secondes. `wake` : d'un Sourd au héros qui marche ; `deep` : s'il dort plus profond. `brush` : à pas légers, il faut le frôler. `felt` : un pas de trop se rattrape s'il est bref. `near` : distance où l'on prévient le joueur. `leash` : du héros à leur place. `shy` : jamais d'apparition sous ses yeux. */
export const GUET = { wake: 8, deep: 4.5, brush: 1.25, felt: 0.3, near: 14, leash: 25, shy: 22, stir: 1, hardness: 0.85, lost: 45 } as const;
/** Autour de leur place, vers l'intérieur puis en retrait. Le premier est celui qui veille. */
const RANKS: readonly (readonly [x: number, z: number, turn: number])[] = [[0, 0, 0], [0.9, 1.9, -0.7], [0.7, -1.8, 0.8]];
/** Hors de la portée du cerveau : tant qu'il reste du temps à attendre, un Sourd ne pense à rien. */
const NEVER = 1e3;
type Phase = 'repos' | 'eveil' | 'chasse' | 'retour';
interface Post { readonly kind: FoeKind; readonly at: THREE.Vector3; readonly yaw: number; u: FoeUnit | null; fell: boolean }

/** Il a senti : le héros marche, saute ou retombe. Immobile ou à pas légers, le sol ne dit rien. */
const loud = (v: THREE.Vector3): boolean => Math.abs(v.y) > 0.1 || Math.hypot(v.x, v.z) > HUSH;

export class Guet {
  /** Ils dorment plus profond. */ deep = false; /** Un chien gronde : le pas léger ne sert plus. */ bark = false; /** Mètres où l'on réveille même à pas légers ; null : l'ordinaire. */ brush: number | null = null;
  /** Secondes de pas sentis dans son sommeil. */ private felt = 0; private far = Infinity;
  private posts: Post[] = []; private readonly place = new THREE.Vector3(); private phase: Phase = 'repos'; private t = 0; private out = false; private readonly dir = new THREE.Vector3();
  constructor(private readonly ctx: Ctx, private readonly band: () => Band | null, private readonly fell: (rank: number, kind: FoeKind, at: THREE.Vector3) => void = () => undefined) {
    ctx.bus.on('foe:death', (e) => { this.posts.forEach((p, i) => { if (p.u && p.u === e.foe) { p.fell = true; p.u = null; this.fell(i, p.kind, e.foe.position); } }); });
  }
  get awake(): boolean { return this.phase === 'eveil' || this.phase === 'chasse'; }
  /** Quelqu'un dort assez près pour que l'on ait à choisir son pas. */ get dozing(): boolean { return this.phase === 'repos' && this.far < GUET.near; }
  /** Mètres du dormeur le plus proche ; infini s'ils ne dorment pas. */ get asleep(): number { return this.phase === 'repos' ? this.far : Infinity; }
  /** Il en reste au moins un, paru ou non. */ get some(): boolean { for (const p of this.posts) if (!p.fell) return true; return false; }
  /** Prend position autour de `x, z`, en local du chemin. Rien n'apparaît encore. */
  post(kinds: readonly FoeKind[], x: number, z: number): void {
    const [ox, oz] = ORIGIN.chemin, side = Math.sign(x); this.place.set(x + ox, 0, z + oz); this.rest(); this.out = kinds.length > 0;
    // Dos à la paroi, tournés vers la vallée.
    this.posts = kinds.map((kind, i) => { const [a, b, r] = RANKS[i % RANKS.length]!; return { kind, at: new THREE.Vector3(x + side * a + ox, 0, z + b + oz), yaw: -side * (Math.PI / 2) + r, u: null, fell: false }; });
  }
  /** On quitte le chemin : le mode range les corps, on n'en garde aucun. Ceux qui sont tombés le restent. */
  leave(): void { for (const p of this.posts) p.u = null; this.rest(); this.out = false; }
  /** Ils ont eu ce qu'ils voulaient : plus personne ici jusqu'au prochain retour. */
  sated(): void { for (const p of this.posts) { p.fell = true; p.u = null; } this.rest(); }
  back(): void { this.out = true; }
  /** Des braises sur ceux qui dorment : le feu les prend, aucun ne se relève. */
  scorch(): void {
    for (const { u } of this.posts) if (u) { this.ctx.bus.emit('village:fire', { at: u.position.clone(), heat: 0.45 }); u.burn = 4; u.takeHit({ amount: 1e6, dir: 'down', kind: 'light', source: 'arsenal', point: u.position.clone(), push: new THREE.Vector3() }); }
  }
  private rest(): void { this.phase = 'repos'; this.t = this.felt = 0; this.far = Infinity; }

  step(dt: number): void {
    if (!this.out || !this.some) { if (this.phase !== 'repos') this.rest(); return; }
    const band = this.band(), hero = this.ctx.player(), h = hero.position, far = Math.hypot(h.x - this.place.x, h.z - this.place.z);
    // Les corps ont été rangés sans que personne ne soit tombé.
    for (const p of this.posts) if (p.u && (!band || !p.u.alive)) { p.u = null; this.rest(); }
    if (!band) return;
    if (this.phase === 'repos') { if (far >= GUET.shy) this.muster(band); }
    let near = Infinity; for (const p of this.posts) if (p.u) near = Math.min(near, Math.hypot(p.u.position.x - h.x, p.u.position.z - h.z));
    this.far = near; if (near === Infinity) return;
    const away = far >= GUET.leash || this.sheltered(h.x, h.z);
    switch (this.phase) {
      case 'repos':
        // Il dort. Un pas ordinaire lui parvient ; sa braise s'avive, et l'on a le temps de s'arrêter.
        if (!away && hero.alive && near <= (this.brush ?? GUET.brush)) { this.stir(); break; }
        this.felt = !away && hero.alive && near <= (this.deep ? GUET.deep : GUET.wake) && (this.bark || loud(hero.velocity)) ? this.felt + dt : Math.max(0, this.felt - dt * 0.5);
        if (this.felt >= GUET.felt) { this.stir(); break; }
        for (const p of this.posts) if (p.u) { hold(p.u); p.u.body.heat = this.felt / GUET.felt * 0.3; }
        break;
      case 'retour':
        if (near <= GUET.wake && !away && hero.alive) this.stir(); else this.home(dt, far);
        break;
      case 'eveil':
        this.t += dt; for (const p of this.posts) if (p.u) { hold(p.u); p.u.turnTo(Math.atan2(h.x - p.u.position.x, h.z - p.u.position.z), 3.4, dt); p.u.body.heat = Math.min(1, this.t / GUET.stir) * 0.55; }
        if (this.t >= GUET.stir) { this.phase = 'chasse'; for (const p of this.posts) if (p.u) { p.u.body.heat = 0; p.u.thinkIn = 0; } }
        break;
      case 'chasse':
        if (away && hero.alive) { this.phase = 'retour'; this.t = 0; for (const { u } of this.posts) if (u) { u.drop(); if (u.state === 'windup' || u.state === 'recover' || u.state === 'fear') u.enter('move', 0); } }
    }
  }
  private stir(): void {
    this.phase = 'eveil'; this.t = this.felt = 0;
    for (const p of this.posts) if (p.u) { this.ctx.bus.emit('foe:voice', { foe: p.u, what: 'alert' }); break; }
  }
  private sheltered(x: number, z: number): boolean { for (const p of passagesOf('chemin')) if (inGallery(p, x, z)) return true; return false; }
  /** Fait paraître ceux qui manquent. Les serments valent pour les nuits : ici, jamais de trait d'élite. */
  private muster(band: Band): void {
    for (const p of this.posts) {
      if (p.u || p.fell) continue; const { ctx } = this;
      p.u = muster(ctx, band, p.kind, p.at, GUET.hardness);
      p.u.heading = p.yaw; hold(p.u);
    }
  }
  /** Chacun regagne sa place au pas, puis se remet dos à la paroi. */
  private home(dt: number, far: number): void {
    let all = true; this.t += dt; const level = this.ctx.level();
    for (const { u, at, yaw } of this.posts) {
      if (!u) continue; hold(u); const p = u.position, dx = at.x - p.x, dz = at.z - p.z, d = Math.hypot(dx, dz);
      if (d < 0.4) { u.turnTo(yaw, 2.4, dt); if (Math.abs(Math.sin((yaw - u.heading) / 2)) > 0.05) all = false; continue; }
      all = false; if (this.t > GUET.lost && far > GUET.leash) { u.place(at); continue; }
      if (d < 2) this.dir.set(dx / d, 0, dz / d); else level.steer(p, at, this.dir);
      u.wish.copy(this.dir); u.wishSpeed = u.spec.walk * Math.min(1, 0.4 + d);
    }
    if (all) this.rest();
  }
}
/** Immobile, sans regarder personne. Il attend, il n’est pas coincé : personne ne le renvoie à une porte. */
/** Fait paraître un Sourd de la route, sans trait d'élite. */
export function muster(ctx: Ctx, band: Band, kind: FoeKind, at: THREE.Vector3, hardness: number): FoeUnit {
  const { mods } = ctx, plain = { ...modsOf(ctx), eliteChance: 0 }; ctx.level().resolve(at, 0.5); ctx.mods = () => plain;
  try { return band.foes.spawn(kind, at, hardness) as FoeUnit; } finally { if (mods) ctx.mods = mods; else delete ctx.mods; }
}
/** Sans pensée, sans pas. */
export function hold(u: FoeUnit): void { u.thinkIn = NEVER; u.wish.set(0, 0, 0); u.wishSpeed = 0; u.faceHero = false; u.stuck = 0; }
