/** Sortie de terre du Fouisseur : le sol se soulève en bourrelet, mottes et poussière jaillissent, puis le terrier s'affaisse. Pure image. */
import type * as THREE from 'three';
import { isNight } from '../core/route';
import type { Foe } from '../core/types';
import { clamp } from '../core/math';
import type { FxKit } from './kit';
import { M } from './recipes';

/** Secondes : levée du bourrelet, jaillissement, présence au sol, affaissement. */
export const BURROW = { rise: 0.28, spray: 0.9, stay: 11, sink: 2.4, max: 5 };
interface Hole { root: THREE.Object3D; age: number; foe: Foe | null; acc: number; size: number; floor: number }

export class Burrows {
  private readonly holes: Hole[] = [];
  constructor(private readonly kit: FxKit) {}

  /** Tout est prêt avant la première image : rien ne se compile en plein combat. */
  dress(): void { if (isNight(this.kit.ctx.level().id)) while (this.holes.length < BURROW.max && this.add()); }
  private add(): Hole | null {
    const m = this.kit.ctx.assets.spawn('p_terrier');
    if (m.placeholder) return null;
    m.root.traverse((o) => { o.receiveShadow = true; o.castShadow = false; });
    m.root.visible = false; m.root.name = 'fx_terrier'; this.kit.ctx.scene.add(m.root);
    const h: Hole = { root: m.root, age: Infinity, foe: null, acc: 0, size: 1, floor: 0 };
    this.holes.push(h); return h;
  }

  open(foe: Foe): void {
    const k = this.kit, { x, y, z } = foe.position, snow = k.surface(x, z) === 'snow';
    // Le plus ancien terrier cède sa place.
    const h = this.holes.find((c) => c.age === Infinity) ?? (this.holes.length < BURROW.max ? this.add() : null) ?? this.holes.reduce<Hole | null>((a, c) => (!a || c.age > a.age ? c : a), null);
    if (h) {
      h.age = h.acc = 0; h.foe = foe; h.size = k.r(0.92, 1.08); h.floor = y;
      h.root.position.set(x, y, z); h.root.rotation.y = k.r(0, 6.283); h.root.visible = true; this.shape(h);
    }
    for (let i = k.n(18), t = i; i > 0; i--) {
      const a = i / t * 6.283 + k.r(-0.2, 0.2), c = Math.cos(a), s = Math.sin(a), v = k.r(0.5, 1.5);
      k.matter.emit(M.earth, x + c * 0.5, y + 0.1, z + s * 0.5, c * v, k.r(0.7, 2.2), s * v, k.r(0.7, 1.3), k.r(0.8, 1.2));
      if (snow) k.matter.emit(M.snow, x + c * 0.7, y + 0.1, z + s * 0.7, c * v * 1.4, k.r(0.4, 1.3), s * v * 1.4, k.r(0.6, 1.1));
    }
    this.clods(x, y, z, 48, 1);
  }
  /** Mottes : gerbe vers le haut et l'extérieur, qui retombe à un mètre ou deux. */
  private clods(x: number, y: number, z: number, count: number, power: number): void {
    const k = this.kit;
    for (let i = k.n(count); i > 0; i--) {
      const a = k.r(0, 6.283), c = Math.cos(a), s = Math.sin(a), v = k.r(0.4, 1.9) * power;
      k.matter.emit(M.clod, x + c * 0.45, y + 0.08, z + s * 0.45, c * v, k.r(1.6, 4.4) * power, s * v, k.r(0.5, 1.7), k.r(0.8, 1.15));
    }
  }
  private shape(h: Hole): void {
    const up = clamp(h.age / BURROW.rise, 0, 1), down = clamp((h.age - BURROW.stay) / BURROW.sink, 0, 1);
    h.root.scale.set(h.size * (0.72 + 0.28 * up), Math.max(0.02, up * (2 - up)) * (1 - 0.6 * down), h.size * (0.72 + 0.28 * up));
    h.root.position.y = h.floor - 0.32 * down * down;
  }

  update(dt: number): void {
    for (const h of this.holes) {
      if (h.age === Infinity) continue;
      h.age += dt; this.shape(h);
      // Il s'extirpe : la terre continue de glisser de son dos, à l'endroit du trou.
      if (h.age < BURROW.spray && h.foe?.alive) {
        h.acc += dt * 34 * (1 - h.age / BURROW.spray);
        const n = Math.floor(h.acc); h.acc -= n;
        if (n > 0) this.clods(h.root.position.x, h.floor, h.root.position.z, n, 0.6);
      } else h.foe = null;
      if (h.age > BURROW.stay + BURROW.sink) { h.age = Infinity; h.root.visible = false; }
    }
  }
  /** Le modèle appartient au lieu : ses copies partent avec lui. */
  clear(): void { for (const h of this.holes) h.root.removeFromParent(); this.holes.length = 0; }
}
