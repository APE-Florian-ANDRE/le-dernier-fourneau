/** Le nœud au combat : le premier geste le tend, le second le défait et en sort plus fort. */
import type { ArtId, KnotId } from '../core/types';
import { NOEUD } from './tuning';

export type KnotBlow = 'estoc' | 'haut' | 'cote' | 'trait';
/** Le coup qui défait le nœud, pour chaque second geste. */
const BLOW: Partial<Record<ArtId, KnotBlow>> = { ronde: 'cote', fente: 'estoc', fracas: 'haut', crochet: 'estoc', cloue: 'trait', ricochet: 'trait', repli: 'estoc', talon: 'estoc' };
export class Noeud {
  private left = 0; private wait = 0;
  constructor(private readonly own: () => KnotId | undefined) {}
  clear(): void { this.left = this.wait = 0; }
  tick(dt: number): void { this.left -= dt; this.wait -= dt; }
  /** Tendu, en ce moment. */ get taut(): boolean { return this.left > 0; }
  /** Ce geste vient de réussir ; vrai si le nœud se tend. */
  tie(id: string): boolean {
    const k = this.own(); if (!k || this.wait > 0 || !k.startsWith(id) || k[id.length] !== '+') return false;
    const fresh = this.left <= 0; this.left = NOEUD.time; return fresh;
  }
  /** Le second geste part ; vrai s'il défait le nœud. */
  pull(id: ArtId): boolean { if (this.left <= 0 || !this.own()?.endsWith(`+${id}`)) return false; this.left = 0; this.wait = NOEUD.wait; return true; }
  /** Part de souffle d'un coup : plus cher quand il pourrait défaire le nœud et que rien n'est tendu. */
  toll(blow: KnotBlow): number { const k = this.own(); return !k || this.left > 0 || BLOW[k.slice(k.indexOf('+') + 1) as ArtId] !== blow ? 1 : NOEUD.toll; }
}
