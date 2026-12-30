/** Élan : coups enchaînés, paliers et bonus. Pur : ni DOM ni WebGL. */
import type { FlowWay, Foe } from '../core/types';
import { COMBO, EXECUTE, FLOW } from './tuning';

export class Momentum {
  count = 0; tier = 0;
  /** Part du temps restant avant de le perdre, de 1 à 0. */
  left = 0;
  /** Usure suspendue : Infinity pendant le répit, puis secondes restantes une fois les Sourds arrivés. */
  private paused = 0;
  /** `changed` est appelé à chaque changement de palier ; `lost` : le palier baisse ; `why` : ce qui l'entame, ou le sommet atteint. `way` : l'élan que ce héros s'est fait. */
  constructor(private readonly changed: (lost: boolean, why?: FlowWay) => void, private readonly way: () => FlowWay | undefined = () => undefined) {}

  get damage(): number { return COMBO.damage[this.tier]; }
  get regen(): number { return COMBO.regen[this.tier]; }

  gain(n: number): void { this.paused = 0; this.left = 1; this.set(this.count + n); }
  /** Au dernier palier. */
  get full(): boolean { return this.tier === COMBO.steps.length - 1; }
  /** Blessé : retour au seuil du palier inférieur. Vrai si l'élan a tenu bon. */
  wound(): boolean {
    const way = this.way(); if (way === 'sang') return this.tier > 0;
    this.set(this.tier > 0 && way !== 'attente' ? COMBO.steps[this.tier - 1] : 0, 'sang'); return false;
  }
  /** Versé d'un coup : il repart de rien. */
  pour(): void { this.set(0); }
  /** La vague est finie : personne à frapper, l'élan attend. */
  rest(): void { this.paused = Infinity; }
  /** Les Sourds arrivent : l'attente devient comptée. Sans effet si l'usure court déjà. */
  arrive(): void { if (this.paused === Infinity) this.paused = COMBO.grace; }
  update(dt: number): void {
    if (this.paused > 0) { this.paused -= dt; return; }
    if (this.count <= 0) return;
    this.left = Math.max(0, this.left - dt / (COMBO.hold * FLOW.hold[this.way() ?? 'sommet']));
    if (this.left <= 0) this.set(0, 'attente');
  }
  reset(): void { this.paused = 0; this.set(0); }
  private set(count: number, why?: FlowWay): void {
    const before = this.tier;
    this.count = count;
    if (count <= 0) this.left = 0;
    let t = COMBO.steps.length - 1;
    while (t > 0 && count < COMBO.steps[t]) t--;
    this.tier = t;
    if (t !== before) this.changed(t < before, t < before ? why : this.full ? 'sommet' : undefined);
  }
}

/** Un ennemi à achever ne résiste plus, quelle que soit son armure. */
export const blow = (foe: Foe, amount: number, finish = foe.finishable === true): number => finish ? Math.max(amount, foe.maxHp * EXECUTE.overkill) : amount;
