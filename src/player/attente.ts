/** L'attente au combat : où la vague trouve le héros, et ce que son habitude lui donne pendant les premières secondes. */
import type * as THREE from 'three';
import type { WaitWay } from '../core/types';
import { ATTENTE } from './tuning';

type Spot = Pick<THREE.Vector3, 'x' | 'z'>;
const close = (a: Spot, b: Spot, d: number): boolean => Math.hypot(a.x - b.x, a.z - b.z) <= d;

export class Attente {
  private called = false; private readonly gates: Spot[] = [];
  private left = 0; private way: WaitWay | null = null; private readonly met = new Set<number>();
  clear(): void { this.called = false; this.gates.length = 0; this.left = 0; this.way = null; this.met.clear(); }
  tick(dt: number): void { if (this.left > 0 && (this.left -= dt) <= 0) this.way = null; }
  /** Celle-ci joue en ce moment. */ on(way: WaitWay): boolean { return this.way === way; }
  /** Les portes d'où la prochaine vague va sortir. */
  warn(from: readonly Spot[]): void { this.gates.length = 0; this.gates.push(...from); }
  /** Le joueur l'appelle. */ call(): void { this.called = true; }
  /** La vague commence. Rend ce que le héros faisait, et l'attente apprise qui part, si elle part. */
  start(at: Spot, fire: Spot | null, own: WaitWay | undefined): { did: WaitWay | null; way: 'feu' | 'porte' | null } {
    const porte = this.gates.some((g) => close(at, g, ATTENTE.porte.near)), feu = !!fire && close(at, fire, ATTENTE.feu.near), did = this.called ? 'appel' : porte ? 'porte' : feu ? 'feu' : null;
    const way = own === 'porte' && porte ? 'porte' : own === 'feu' && feu ? 'feu' : null;
    this.clear(); if (way) { this.way = way; this.left = ATTENTE[way].time; } return { did, way };
  }
  /** Premier coup sur celui-là, sur le seuil. */
  first(id: number): boolean { if (this.way !== 'porte' || this.met.has(id)) return false; this.met.add(id); return true; }
}
