/** Le vœu au combat (`game/voeu.ts` en tient les règles) : ce qu'il vaut tant qu'il tient, ce qu'il coûte rompu, et le fruit d'un vœu accompli. */
import type { VowId } from '../core/types';
import { VOEU } from './tuning';

export class Voeu {
  private waves = 0; private broken = false; private edge = 0; private readonly since: Record<VowId, number> = { garde: 0, esquive: 0, competence: 0 };
  constructor(private readonly own: () => VowId | undefined, private readonly fruit: () => VowId | undefined) {}
  /** Une nuit commence. */ dawn(): void { this.waves = 0; this.broken = false; this.edge = 0; this.since.garde = this.since.esquive = this.since.competence = 0; }
  tick(dt: number): void { this.edge -= dt; this.since.garde += dt; this.since.esquive += dt; this.since.competence += dt; }
  /** Une vague de plus sans y toucher. Rend la part de vie qui revient. */ wave(): number { const own = this.own(); if (!own || this.broken) return 0; this.waves++; return VOEU.heal[own]; }
  /** Il fait ce geste devant des Sourds : le vœu se rompt, ou le fruit tombe. */
  did(what: VowId): 'rompu' | 'fruit' | null {
    const long = this.since[what] >= VOEU.long; this.since[what] = 0; if (this.own() === what && !this.broken) { this.broken = true; return 'rompu'; }
    if (this.fruit() !== what || !long) return null; if (what === 'competence') this.edge = VOEU.edge.keep; return 'fruit';
  }
  /** Ce que valent ses coups. */ get power(): number { const own = this.own(); return !own ? 1 : this.broken ? VOEU.broken : 1 + Math.min(VOEU.most[own], VOEU.first[own] + this.waves * VOEU.each[own]); }
  /** Ce que vaut ce coup-ci. */ bite(): number { if (this.edge <= 0) return 1; this.edge = 0; return VOEU.edge.more; }
}
