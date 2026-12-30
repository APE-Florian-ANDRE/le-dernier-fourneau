/** Javelots (et Pluie de pointes), carreaux des tireurs du rempart. */
import * as THREE from 'three';
import type { Foe, FoeKind } from '../../core/types';
import { at, distSq, type ArsenalKit, type ArsenalWeapon, type Steps } from './common';
import { ProjectilePool } from './projectiles';

const from = new THREE.Vector3();
const to = new THREE.Vector3();

const JAV: Record<'interval' | 'count' | 'damage' | 'pierce', Steps> = {
  interval: [3.2, 3.1, 3, 2.3, 2.1], count: [1, 1, 2, 2, 3], damage: [18, 20, 22, 28, 34], pierce: [1, 2, 2, 2, 3],
};
const JAV_RANGE = 20;
const RAIN = { count: 9, spread: 2.6, height: 11, damage: 0.85, delay: 0.45 } as const;

export class Javelins implements ArsenalWeapon {
  private wait = 1; private rain = 0; private readonly rainAt = new THREE.Vector3();
  private readonly picked: Foe[] = [];
  private readonly pool: ProjectilePool;
  constructor(private readonly kit: ArsenalKit) {
    this.pool = new ProjectilePool(kit, 'javelin', () => kit.ctx.assets.spawn('w_javelot').root, 28);
  }
  update(dt: number, _time: number, level: number, unique: boolean): number {
    const interval = at(JAV.interval, level) * this.kit.rest;
    this.wait -= dt;
    if (this.wait <= 0 && !this.kit.free) this.wait = 0;
    else if (this.wait <= 0 && !this.volley(level, unique)) this.wait = 0.25;
    else if (this.wait <= 0) this.wait += interval;
    if (this.rain > 0 && (this.rain -= dt) <= 0) this.fall(level);
    this.pool.update(dt);
    return Math.min(1, Math.max(0, this.wait / interval));
  }
  private volley(level: number, unique: boolean): boolean {
    const p = this.kit.ctx.player(); const range = JAV_RANGE * this.kit.area;
    this.picked.length = 0;
    for (let n = at(JAV.count, level); n > 0; n--) {
      const f = this.kit.nearest(p.position, range, this.picked, true);
      if (!f) break;
      this.picked.push(f);
      // Départ au-dessus de l'épaule, alternativement à droite et à gauche, pour ne pas masquer la visée.
      const side = this.picked.length % 2 ? 0.55 : -0.55;
      from.set(p.position.x + Math.cos(p.yaw) * side, p.position.y + 2.05, p.position.z - Math.sin(p.yaw) * side);
      to.set(f.position.x, f.position.y + f.height * 0.55, f.position.z);
      this.pool.launch(from, to, { damage: at(JAV.damage, level), pierce: at(JAV.pierce, level), speed: 26, force: 3 });
    }
    if (!this.picked.length) return false;
    this.kit.fire('javelots', p.position, 0.6, 0.3);
    if (unique) {
      const c = this.kit.densest(p.position, range, 3.5, []);
      if (c) { this.rainAt.copy(c.position); this.rain = RAIN.delay; this.kit.fire('javelots', c.position, RAIN.spread, 1); }
    }
    return true;
  }
  private fall(level: number): void {
    const rng = this.kit.ctx.rng;
    for (let i = 0; i < RAIN.count; i++) {
      // Répartition en tournesol : la zone est couverte sans trou ni paquet.
      const r = RAIN.spread * this.kit.area * Math.sqrt((i + 0.5) / RAIN.count); const a = i * 2.39996 + rng() * 0.4;
      to.set(this.rainAt.x + Math.cos(a) * r, this.rainAt.y, this.rainAt.z + Math.sin(a) * r);
      from.set(to.x + 1.6, to.y + RAIN.height + rng() * 4, to.z + 0.8);
      this.pool.launch(from, to, { damage: at(JAV.damage, level) * RAIN.damage, pierce: 2, speed: 24, force: 1.5, quiet: i > 1 });
    }
  }
  clear(): void { this.wait = 1; this.rain = 0; this.pool.clear(); }
  dispose(): void { this.pool.dispose(); }
}

const BOLT: Record<'interval' | 'count' | 'damage' | 'pierce', Steps> = {
  interval: [2.7, 2.6, 2.5, 1.9, 1.8], count: [1, 1, 2, 2, 3], damage: [22, 29, 31, 35, 42], pierce: [1, 1, 1, 1, 2],
};
/** Tir de barrage : salve serrée sur la cible du héros ; ce qu'elle a en trop va à ses voisins. */
const BARRAGE = { bolts: 5, damage: 1, memory: 4, aim: 24, spread: 4 } as const;
const THREAT: Record<FoeKind, number> = { sonneur: 5, enclume: 5, arbaletrier: 4.5, fouisseur: 3, piocheur: 2, rodeur: 1.5, bouclier: 1, lanterne: 4, fondeuse: 5 };

export class RampartShooters implements ArsenalWeapon {
  private wait = 1.2; private turn = 0;
  /** Dernier Sourd frappé par le héros, et temps pendant lequel il reste la cible. */
  private marked: Foe | null = null; private hold = 0;
  private readonly off: () => void;
  private readonly picked: Foe[] = [];
  private readonly pool: ProjectilePool;
  constructor(private readonly kit: ArsenalKit) {
    this.pool = new ProjectilePool(kit, 'bolt', () => kit.ctx.assets.spawn('w_fleche').root, 18);
    this.off = kit.ctx.bus.on('foe:hit', (e) => { if (e.source === 'hero') { this.marked = e.foe; this.hold = BARRAGE.memory; } });
  }
  update(dt: number, _time: number, level: number, unique: boolean): number {
    const interval = at(BOLT.interval, level) * this.kit.rest;
    this.wait -= dt;
    if (this.hold > 0) this.hold -= dt; else this.marked = null;
    if (this.wait <= 0) this.wait = !this.kit.free ? 0 : (unique ? this.barrage(level) : this.shoot(level)) ? interval : 0.3;
    this.pool.update(dt);
    return Math.min(1, Math.max(0, this.wait / interval));
  }
  private target(): Foe | null {
    const list = this.kit.ctx.foes().list; const p = this.kit.ctx.player().position;
    let best: Foe | null = null; let score = 0;
    for (let i = 0; i < list.length; i++) {
      const f = list[i] as Foe;
      if (!f.alive || f.mild || f.polite || this.picked.includes(f)) continue;
      const s = THREAT[f.kind] / (1 + Math.sqrt(distSq(f.position, p)) / 14);
      if (s > score) { score = s; best = f; }
    }
    return best;
  }
  /** Celui que le héros frappe, sinon celui qu'il vise, sinon le plus dangereux. */
  private chosen(): Foe | null {
    if (this.marked?.alive && !this.marked.mild) return this.marked;
    const p = this.kit.ctx.player(), list = this.kit.ctx.foes().list, fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw);
    let best: Foe | null = null, score = 0.9;
    for (let i = 0; i < list.length; i++) {
      const f = list[i] as Foe, dx = f.position.x - p.position.x, dz = f.position.z - p.position.z, d = Math.hypot(dx, dz);
      if (!f.alive || f.mild || f.polite || d > BARRAGE.aim) continue;
      const k = (dx * fx + dz * fz) / (d || 1);
      if (k > score) { score = k; best = f; }
    }
    return best ?? this.target();
  }
  private barrage(level: number): boolean {
    this.picked.length = 0;
    let f = this.chosen(), left = f?.hp ?? 0;
    if (!f) return false;
    const damage = at(BOLT.damage, level) * BARRAGE.damage;
    for (let n = 0; n < BARRAGE.bolts; n++) {
      if (left <= 0) {
        this.picked.push(f);
        const next = this.kit.nearest(f.position, BARRAGE.spread, this.picked, false);
        if (next) { f = next; left = f.hp; } else left = Infinity;
      }
      left -= damage * this.kit.damage * this.kit.boost;
      this.loose(f, level, damage, n);
      if (!n) this.kit.fire('carreaux', from, 0.5, 0.2, 'forge');
    }
    return true;
  }
  private shoot(level: number): boolean {
    this.picked.length = 0;
    for (let n = at(BOLT.count, level); n > 0; n--) {
      const f = this.target();
      if (!f) break;
      this.picked.push(f);
      this.loose(f, level, at(BOLT.damage, level), 0);
      if (this.picked.length === 1) this.kit.fire('carreaux', from, 0.5, 0.2);
    }
    return this.picked.length > 0;
  }
  /** Le trait plonge depuis le rempart, derrière le point de départ du héros ; assez raide pour passer les murets. `rank` : place dans la salve, chacun part d'un peu plus loin. */
  private loose(f: Foe, level: number, damage: number, rank: number): void {
    const spawn = this.kit.ctx.level().spawn.position, far = 1 + rank * 0.12;
    const a = Math.atan2(spawn.x - f.position.x, spawn.z - f.position.z) + ((this.turn++ % 3) - 1) * 0.35;
    from.set(f.position.x + Math.sin(a) * 13 * far, f.position.y + 10 * far, f.position.z + Math.cos(a) * 13 * far);
    to.set(f.position.x, f.position.y + f.height * 0.6, f.position.z);
    this.pool.launch(from, to, { damage, pierce: at(BOLT.pierce, level), speed: 38, force: 2.5, quiet: rank > 1 });
  }
  clear(): void { this.wait = 1.2; this.marked = null; this.pool.clear(); }
  dispose(): void { this.off(); this.pool.dispose(); }
}
