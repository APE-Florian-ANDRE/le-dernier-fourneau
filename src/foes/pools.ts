/** Flaques de fonte de la Fondeuse : elles brûlent quiconque y marche, héros ou Sourd, puis figent. Réserve fixe : la plus vieille cède sa place. */
import * as THREE from 'three';
import type { Ctx } from '../core/types';
import type { FoeUnit } from './unit';
import { SMELTER } from './specs';

interface Pool { root: THREE.Object3D; mats: { mat: THREE.MeshStandardMaterial; hot: number }[]; at: THREE.Vector3; r: number; t: number; hot: number; live: boolean; owner: FoeUnit | null; tick: number; hero: number; foes: number }
/** Secondes : s'étaler, puis s'enfoncer une fois froide. */
const SPREAD = 0.4, SINK = 1.2;
const up = new THREE.Vector3(0, 1, 0), slope = new THREE.Vector3(), tilt = new THREE.Quaternion();

/** Bord de la poche, tendue devant elle. */
const lip = (u: FoeUnit | null): THREE.Vector3 | null => (u?.alive ? new THREE.Vector3(Math.sin(u.heading), 0, Math.cos(u.heading)).multiplyScalar(1.4).add(u.position).setY(u.position.y + 1.5) : null);

export class Pools {
  private readonly all: Pool[] = [];
  constructor(private readonly ctx: Ctx, private readonly units: readonly FoeUnit[]) {}

  /** Flaques encore brûlantes. */
  hot(): { at: THREE.Vector3; r: number }[] { return this.all.filter((p) => p.live && p.t < p.hot); }

  /** La lame trempée à la fonte : une petite flaque, qui brûle aussi celui qui l'a versée. */
  spill(x: number, z: number): void {
    const { r, hot, hero, foes, wait } = SMELTER.mine; if (this.rest > 0) return;
    this.rest = wait; const p = this.pour(x, z, null); p.r = r; p.hot = hot; p.hero = hero; p.foes = foes;
  }
  private rest = 0;
  pour(x: number, z: number, owner: FoeUnit | null, delay = 0): Pool {
    const { r, hot } = SMELTER.pool; let p = this.all.find((k) => !k.live);
    if (!p) p = this.all.length < SMELTER.pool.most ? this.build() : this.all.reduce((a, b) => (b.t > a.t ? b : a));
    const level = this.ctx.level(), e = 0.7, h = (a: number, b: number): number => level.heightAt(x + a, z + b);
    p.at.set(x, h(0, 0), z); p.r = r; p.t = -delay; p.hot = hot; p.live = true; p.owner = owner; p.tick = 0; p.hero = SMELTER.bite.hero; p.foes = SMELTER.bite.foes;
    // Couchée sur la pente ; un rebord n'est pas une pente.
    slope.set(h(-e, 0) - h(e, 0), 2 * e, h(0, -e) - h(0, e)); if (Math.hypot(slope.x, slope.z) > 0.7) slope.set(0, 1, 0);
    tilt.setFromUnitVectors(up, slope.normalize()); p.root.quaternion.setFromAxisAngle(up, (x * 3.7 + z * 5.3) % 6.283).premultiply(tilt);
    p.root.position.copy(p.at); p.root.visible = false; this.ctx.scene.add(p.root); return p;
  }

  /** Le combat est fini : tout fige sans plus blesser. */
  quench(): void { for (const p of this.all) if (p.live) p.t = Math.max(p.t, p.hot); }
  clear(): void { this.rest = 0; for (const p of this.all) { p.live = false; p.root.removeFromParent(); } }
  /** Avant que le modèle soit rendu : ses matières propres partent avec lui. */
  dispose(): void { this.clear(); for (const p of this.all) for (const m of p.mats) m.mat.dispose(); this.all.length = 0; }

  update(dt: number): void {
    this.rest -= dt;
    for (const p of this.all) {
      if (!p.live) continue;
      const before = p.t; p.t += dt; if (p.t < 0) continue;
      if (before <= 0) { p.root.visible = true; this.ctx.bus.emit('melt:pool', { at: p.at.clone(), radius: p.r, time: p.hot, from: lip(p.owner) }); }
      const grow = Math.min(1, p.t / SPREAD), cool = Math.min(1, Math.max(0, (p.t - p.hot) / SMELTER.pool.cool)), gone = Math.max(0, p.t - p.hot - SMELTER.pool.cool - SMELTER.pool.crust);
      p.root.scale.setScalar(p.r * (0.35 + 0.65 * grow * (2 - grow)));
      for (const m of p.mats) m.mat.emissiveIntensity = m.hot * (1 - cool) * (1 - 0.35 * Math.min(1, p.t / p.hot));
      p.root.position.y = p.at.y - 0.09 * p.r * Math.min(1, gone / SINK);
      if (gone > SINK) { p.live = false; p.root.removeFromParent(); continue; }
      if (p.t < p.hot && (p.tick -= dt) <= 0) this.bite(p);
    }
  }
  private bite(p: Pool): void {
    const { ctx } = this, hero = ctx.player(), r = p.r * SMELTER.pool.edge, near = (q: THREE.Vector3): boolean => Math.hypot(q.x - p.at.x, q.z - p.at.z) < r && Math.abs(q.y - p.at.y) < 1.2;
    let bit = false;
    if (hero.alive && near(hero.position)) {
      bit = true; hero.receiveHit({ amount: p.hero * (p.owner?.damageK ?? 1), dir: 'down', kind: 'area', from: p.at.clone(), sourceId: p.owner?.id ?? -1, unblockable: true });
    }
    for (let i = 0; i < this.units.length; i++) {
      const u = this.units[i]!; if (!u.alive || u === p.owner || !near(u.position)) continue;
      bit = true; const point = u.position.clone(); point.y += u.height * 0.3;
      u.takeHit({ amount: p.foes, dir: 'down', kind: 'area', point, push: new THREE.Vector3(), source: 'arsenal' });
    }
    // Rien dessus : elle guette à chaque image.
    p.tick = bit ? SMELTER.bite.every : 0;
  }

  private build(): Pool {
    const { root } = this.ctx.assets.spawn('p_coulee'), mats: Pool['mats'] = [];
    root.traverse((o) => { const m = o as THREE.Mesh; if (!m.isMesh) return; const mat = (Array.isArray(m.material) ? m.material[0]! : m.material).clone() as THREE.MeshStandardMaterial; m.material = mat; m.castShadow = false; m.receiveShadow = true; if (mat.isMeshStandardMaterial) mats.push({ mat, hot: Math.max(1, mat.emissiveIntensity) }); });
    const p: Pool = { root, mats, at: new THREE.Vector3(), r: 1, t: 0, hot: 1, live: false, owner: null, tick: 0, hero: 0, foes: 0 }; this.all.push(p); return p;
  }
}
