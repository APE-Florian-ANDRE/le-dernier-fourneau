/** Le contre au combat : à qui le héros répond et comment, et ce que son contre en fait. */
import type { CounterId, CounterKind, CounterWay, FoeKind, SturdyKind } from '../core/types';
import { CONTRE } from './tuning';

/** Les chefs n'en ont pas : on ne les croise pas assez pour les apprendre. */
const KNOWN: ReadonlySet<FoeKind> = new Set<CounterKind>(['rodeur', 'piocheur', 'arbaletrier', 'fouisseur', 'enclume', 'bouclier', 'lanterne']);
/** Les autres plient déjà au moindre coup : les arrêter ne s'apprend pas. */
const STURDY: ReadonlySet<FoeKind> = new Set<SturdyKind>(['piocheur', 'fouisseur', 'enclume', 'bouclier']);
export class Contre {
  private wait = 0; private split: CounterId | null = null; private kind: string | null = null; private way: string | null = null;
  constructor(private readonly own: () => CounterId | undefined) {}
  clear(): void { this.wait = 0; }
  tick(dt: number): void { this.wait -= dt; }
  /** On ne découpe le nom que lorsqu'il change. */
  private read(): boolean { const id = this.own(); if (!id) return false; if (id !== this.split) { this.split = id; const i = id.indexOf(':'); this.kind = id.slice(0, i); this.way = id.slice(i + 1); } return true; }
  /** Ce qu'il faut retenir de cette réponse ; null si l'espèce ne s'apprend pas. */
  note(kind: FoeKind | undefined, way: CounterWay): CounterId | null { return !kind ? null : way === 'arret' ? (STURDY.has(kind) ? `${kind as SturdyKind}:arret` : null) : KNOWN.has(kind) ? `${kind as CounterKind}:${way}` : null; }
  /** Son contre joue. */
  plays(kind: FoeKind | undefined, way: CounterWay): boolean {
    if (!kind || !this.read() || kind !== this.kind || way !== this.way) return false;
    if (way !== 'arret') return true; if (this.wait > 0) return false; this.wait = CONTRE.arret.wait; return true;
  }
  /** Ce que valent les coups de cette espèce contre lui. */
  hurt(kind: FoeKind | undefined): number { return this.read() && kind !== this.kind ? CONTRE.others : 1; }
}
