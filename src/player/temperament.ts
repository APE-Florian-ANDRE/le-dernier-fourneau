/** Le tempérament au combat : ce que le héros vient de faire, et ce que sa manière d'être en tire. Six règles, une seule à la fois. */
import type { TemperRule } from '../core/types';
import { TEMPER } from './tuning';

export class Temperament {
  private calm = 0; private still = 0; private stepped = 9; private kept = 9; private poised = false; /** Le coup en cours est parti sans avoir bougé. */ private planted = false;
  /** Vie à reprendre, et part rendue par coup. */ private owed = 0; private each = 0; private left = 0;
  constructor(private readonly own: () => TemperRule | undefined) {}
  clear(): void { this.calm = this.still = this.owed = this.each = this.left = 0; this.stepped = this.kept = 9; this.poised = this.planted = false; }
  private is(r: TemperRule): boolean { return this.own() === r; }
  /** Vrai à l'instant où le bras retenu est prêt. */
  tick(dt: number, speed: number): boolean {
    const was = this.loaded; this.calm += dt; this.stepped += dt; this.kept += dt; this.still = speed < TEMPER.slow ? this.still + dt : 0;
    if (this.left > 0 && (this.left -= dt) <= 0) this.owed = 0; return !was && this.loaded;
  }
  /** Le prochain coup part comme une riposte. */ get loaded(): boolean { return this.calm >= TEMPER.retenu.calm && this.is('retenu'); }
  /** Un coup part : part de souffle qu'il prend. */
  swing(): number { const k = this.is('retenu') && this.calm < TEMPER.retenu.rush ? TEMPER.retenu.cost : 1; this.calm = 0; this.planted = this.still > TEMPER.ailleurs.still; return k; }
  /** Poids des coups. */
  get power(): number { return !this.is('ailleurs') ? 1 : this.stepped < TEMPER.ailleurs.time ? TEMPER.ailleurs.more : this.planted ? TEMPER.ailleurs.less : 1; }
  /** Un coup a blessé le héros. */
  wound(hp: number): void { if (hp <= 0 || !this.is('rendu')) return; this.owed = hp * TEMPER.rendu.share; this.each = this.owed / TEMPER.rendu.blows; this.left = TEMPER.rendu.time; }
  /** Vie rendue par un coup qui touche. */
  drink(): number { if (this.owed <= 0) return 0; const k = Math.min(this.each, this.owed); this.owed -= k; if (this.owed < 0.01) this.owed = 0; return k; }
  /** Pris dans la pierre, en ce moment. */ get rooted(): boolean { return this.still >= TEMPER.racine.still && this.is('racine'); }
  /** Un coup vient d'être gardé. */ held(): void { this.kept = 0; }
  /** Une esquive offerte. */ get rolls(): boolean { return this.kept < TEMPER.delie.time && this.is('delie'); }
  /** Une esquive part : part de souffle qu'elle prend. */
  get toll(): number { return this.is('racine') ? TEMPER.racine.dodge : this.is('pose') && this.stepped < TEMPER.pose.again ? TEMPER.pose.cost : 1; }
  step(): void { this.stepped = 0; this.kept = 9; }
  /** La garde se lève. */ raise(): boolean { this.poised = this.is('pose') && this.stepped < TEMPER.pose.time; return this.poised; }
  /** Instant de parade, en part. */ get parry(): number { return this.poised && this.is('pose') ? TEMPER.pose.parry : 1; }
  /** Ce que la garde encaisse, en part. */ get guard(): number { return this.is('rendu') ? TEMPER.rendu.guard : 1; }
  /** Ce que tenir la garde coûte, en part. */ get upkeep(): number { return this.is('delie') ? TEMPER.delie.upkeep : 1; }
}
