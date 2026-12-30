/** Le second souffle au combat : ce que fait le héros entre le moment où il est à bout et celui où il ne l'est plus, et ce que l'habitude apprise en fait. */
import type * as THREE from 'three';
import type { BreathWay } from '../core/types';
import { SOUFFLE } from './tuning';

type Spot = Pick<THREE.Vector3, 'x' | 'z'>;
export class Souffle {
  private out = false; private counts = false; private x = 0; private z = 0; private gap = 0; private far = 0; private tried = 0; private wait = 0; private aided = false;
  constructor(private readonly own: () => BreathWay | undefined) {}
  clear(): void { this.out = this.counts = this.aided = false; this.far = this.tried = this.wait = 0; }
  /** Il a voulu agir, et n'avait plus de quoi. */ refused(): void { if (this.out) this.tried++; }
  /** `gap` : mètres jusqu'au Sourd le plus proche. Rend ce qu'il a fait, et si l'habitude l'a servi, au moment où le souffle revient. */
  tick(dt: number, exhausted: boolean, at: Spot, gap: number): { did: BreathWay | null; aided: boolean } | null {
    this.wait -= dt; if (exhausted && !this.out) { this.out = true; this.counts = gap < SOUFFLE.watch; this.x = at.x; this.z = at.z; this.gap = gap; this.far = this.tried = 0; this.aided = false; }
    if (!this.out) return null; const d = Math.hypot(at.x - this.x, at.z - this.z); this.far = Math.max(this.far, d); if (exhausted) return null;
    this.out = false; const did = !this.counts ? null : this.tried >= SOUFFLE.force.tries ? 'force' : d >= SOUFFLE.champ.moved && gap - this.gap >= SOUFFLE.champ.gained ? 'champ' : this.far <= SOUFFLE.pose.moved ? 'pose' : null; return { did, aided: this.aided };
  }
  /** À quelle vitesse le souffle revient. */
  rate(speed: number, gap: number): number {
    if (!this.out) return 1; const way = this.own(); if (way === 'force') return SOUFFLE.force.less; if (way !== 'pose' && way !== 'champ') return 1;
    const good = way === 'pose' ? speed < SOUFFLE.pose.still : gap > SOUFFLE.champ.near; if (good) this.aided = true; return good ? SOUFFLE[way].more : SOUFFLE[way].less;
  }
  /** Allure à bout ; null : l'ordinaire. */ get pace(): number | null { return this.out && this.own() === 'champ' ? SOUFFLE.champ.pace : null; }
  /** Un coup peut partir quand même. */ can(hp: number, max: number): boolean { return this.own() === 'force' && this.wait <= 0 && hp > max * SOUFFLE.force.floor; }
  /** Il part. Rend la vie qu'il laisse. */ push(hp: number, max: number): number { this.wait = SOUFFLE.force.wait; this.tried++; return Math.max(max * SOUFFLE.force.floor, hp - max * SOUFFLE.force.toll); }
}
