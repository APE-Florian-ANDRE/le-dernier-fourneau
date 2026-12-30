/** Ce que devient un geste auquel le héros a renoncé : une garde d'un instant, un ancrage à la place de l'esquive, une onde à garder. */
import type { RenonceId } from '../core/types';
import { RENONCE } from './tuning';

export class Renonce {
  private anchor = 0; private wait = 0; /** Ondes gardées. */ waves: number = RENONCE.competence.first;
  constructor(private readonly own: () => RenonceId | undefined) {}
  is(id: RenonceId): boolean { return this.own() === id; }
  clear(): void { this.anchor = this.wait = 0; this.waves = RENONCE.competence.first; }
  tick(dt: number): void { this.anchor -= dt; this.wait -= dt; }
  /** Instant de parade, en part. */ get parry(): number { return this.is('garde') ? RENONCE.garde.window : 1; }
  /** Il est ancré, en ce moment. */ get planted(): boolean { return this.anchor > 0; }
  /** Prêt à s'ancrer de nouveau. */ get ready(): boolean { return this.wait <= 0; }
  plant(): void { this.anchor = RENONCE.esquive.time; this.wait = RENONCE.esquive.wait; }
  /** Une riposte ou un coup de grâce garde une onde ; une riposte qui achève n'en vaut qu'une. */ load(): boolean { if (!this.is('competence') || this.wait > 0 || this.waves >= RENONCE.competence.most) return false; this.wait = RENONCE.competence.wait; this.waves++; return true; }
  pour(): boolean { if (this.waves <= 0) return false; this.waves--; return true; }
  /** Il a tenu un coup : l'ancrage a servi. */ spent(): void { this.anchor = 0; }
}
