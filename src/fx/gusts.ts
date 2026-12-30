/** Rafales : un front de neige soulevée qui passe au ras du sol, dans le sens des flocons. Jamais à hauteur d'yeux, jamais près d'un Sourd vivant : rien ne cache une annonce. */
import * as THREE from 'three';
import { WIND, type WeatherId } from '../core/weather';
import type { FxKit } from './kit';
import { M } from './recipes';
import type { Tracks } from './tracks';

/** Secondes entre deux rafales, selon le temps qu'il fait ; sans entrée, l'air ne lève rien. */
const EVERY: Readonly<Partial<Record<WeatherId, readonly [number, number]>>> = { tourmente: [3, 6], vent: [5, 9], neige: [14, 24], calme: [16, 30] };
/** Même sens que les flocons du ciel. */
const WX = WIND.x, WZ = WIND.z;
/** Mètres et secondes : départ en amont, vitesse et largeur du front, durée, demi-largeur gardée libre devant l'œil, distance à un Sourd. */
export const GUST = { from: 15, speed: 8.5, half: 9, time: 3.4, clear: 1.8, foe: 16, sweep: 3 } as const;

/** Une nappe a besoin de cette largeur libre ; elle se dissout avant le premier mur, qui la couperait net. Mètres sondés d'un pas, et trajet le plus long. */
const ROOM = 0.8, STEP = 2.5, REACH = 10, TRIES = 5;
const probe = new THREE.Vector3();

export class Gusts {
  /** Bourrasque de nuit : secondes restantes. Elle passe malgré les Sourds, sans rien couvrir de ce qui s'annonce au sol. */ private strong = 0;
  private wait = 6; private t = -1; private x = 0; private z = 0; private owed = 0;
  constructor(private readonly kit: FxKit, private readonly tracks: Tracks) {}
  get blowing(): boolean { return this.t >= 0; }
  force(time: number): void { const p = this.kit.ctx.player().position; this.strong = time; this.t = 0; this.owed = 0; this.x = p.x - WX * GUST.from * 0.6; this.z = p.z - WZ * GUST.from * 0.6; }
  update(dt: number): void {
    if (this.strong > 0) { this.storm(dt); return; }
    const { kit } = this, { ctx } = kit, level = ctx.level(), p = ctx.player().position, every = EVERY[ctx.weather?.() ?? 'calme'];
    if (this.t < 0) {
      // Dans la Fosse, la chaleur garde l'air immobile.
      if (!every || level.id === 'arene' || level.covered?.(p.x, p.z) || (this.wait -= dt) > 0) return;
      this.wait = kit.r(every[0], every[1]); if (this.threat(p.x, p.z)) return;
      this.t = 0; this.owed = 0; this.x = p.x - WX * GUST.from; this.z = p.z - WZ * GUST.from; ctx.bus.emit('air:gust', { time: GUST.time }); return;
    }
    if ((this.t += dt) >= GUST.time || !every || this.threat(p.x, p.z)) { this.t = -1; return; }
    this.x += WX * GUST.speed * dt; this.z += WZ * GUST.speed * dt; this.tracks.sweep(this.x, this.z, WX, WZ, GUST.half, GUST.sweep);
    // Le front monte, tient, puis retombe.
    const k = Math.min(1, this.t / 0.6, (GUST.time - this.t) / 0.8); this.owed += dt * 170 * k * kit.budget.density;
    for (; this.owed >= 1; this.owed--) this.lift(p.x, p.z);
  }
  private storm(dt: number): void {
    const { kit } = this, p = kit.ctx.player().position; this.strong -= dt; if (this.strong <= 0) { this.t = -1; return; }
    // Le front tourne autour du héros au lieu de le dépasser : on le lit tant qu'il pousse.
    this.x = p.x - WX * 5; this.z = p.z - WZ * 5; this.tracks.sweep(p.x, p.z, WX, WZ, GUST.half, GUST.sweep);
    this.owed += dt * 420 * Math.min(1, this.strong / 0.5) * kit.budget.density;
    for (; this.owed >= 1; this.owed--) {
      const s = kit.r(-GUST.half, GUST.half), back = kit.r(-9, 3), x = this.x - WX * back - WZ * s, z = this.z - WZ * back + WX * s, v = GUST.speed * kit.r(0.9, 1.4);
      if (kit.ctx.level().covered?.(x, z)) continue;
      const y = kit.ground(x, z), far = Math.hypot(x - p.x, z - p.z), pick = kit.r();
      // Une traînée au ras du sol, jamais sur le passage de l'œil ; des grains hauts au loin, qui se découpent sur la roche ; le reste sous les genoux.
      if (pick < 0.25 && far > 3.2) kit.matter.emit(M.gale, x, y + kit.r(0.2, 0.42), z, WX * v, kit.r(0, 0.12), WZ * v, kit.r(0.7, 1.15), kit.r(0.6, 0.95));
      else if (pick < 0.75 && far > 4.5) kit.matter.emit(M.grain, x, y + kit.r(0.4, 2.8), z, WX * v * 1.7, kit.r(-0.3, 0.3), WZ * v * 1.7, kit.r(1.8, 3), kit.r(0.6, 1));
      else kit.matter.emit(M.grain, x, y + kit.r(0.04, 0.45), z, WX * v * 1.3, kit.r(0, 0.25), WZ * v * 1.3, kit.r(0.9, 1.6), kit.r(0.5, 0.9));
    }
  }
  private threat(x: number, z: number): boolean { for (const f of this.kit.ctx.foes().list) if (f.alive && (f.position.x - x) ** 2 + (f.position.z - z) ** 2 < GUST.foe ** 2) return true; return false; }
  /** Une nappe basse et quelques grains, là où il y a de la neige à prendre. Dans un vallon étroit, un point bouché est retiré ailleurs sur le front. */
  private lift(px: number, pz: number): void {
    const k = this.kit, level = k.ctx.level();
    for (let n = 0; n < TRIES; n++) {
      const s = k.r(-GUST.half, GUST.half), back = k.r(0, 3), x = this.x - WX * back - WZ * s, z = this.z - WZ * back + WX * s;
      // Ce qui part face au héros lui passerait dans l'œil : ce couloir reste libre.
      const ahead = (px - x) * WX + (pz - z) * WZ, aside = Math.abs((z - pz) * WX - (x - px) * WZ);
      if (ahead > -GUST.clear && aside < GUST.clear || k.surface(x, z) !== 'snow' || level.covered?.(x, z)) continue;
      const y = k.ground(x, z), far = this.reach(x, y, z), v = GUST.speed * k.r(0.7, 1.1); if (far < STEP) continue;
      if (k.r() < 0.5) k.matter.emit(M.gale, x, y + k.r(0.38, 0.8), z, WX * v, k.r(0, 0.3), WZ * v, k.r(0.8, 1.5), Math.min(k.r(0.7, 1.2), far / v / M.gale.life));
      else k.matter.emit(M.grain, x, y + k.r(0.05, 1.1), z, WX * v * 1.3, k.r(0, 0.7), WZ * v * 1.3, k.r(0.8, 1.5), k.r(0.6, 1.2));
      return;
    }
  }
  /** Mètres libres devant ce point, dans le vent. */
  private reach(x: number, y: number, z: number): number {
    for (let d = 0; d <= REACH; d += STEP) { const a = x + WX * d, b = z + WZ * d; this.kit.ctx.level().resolve(probe.set(a, y, b), ROOM); if (Math.abs(probe.x - a) + Math.abs(probe.z - b) > 0.01) return d - STEP; }
    return REACH;
  }
  clear(): void { this.t = -1; this.strong = 0; }
}
