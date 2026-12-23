/** L'arène, à un contre un. Bouchon chargé à la demande : le chantier du duel remplit `actions`, `enter`, `step` et `leave`. */
import type { DuelMode as Kind } from '../core/duel';
import type { GameActions } from '../core/types';
import type { GameHost, GameMode, Mood } from './mode';

export interface DuelOrder { mode: Kind; /** Champion du tableau, ou null pour s'entraîner. */ rival: string | null }

export class DuelMode implements GameMode<DuelOrder> {
  readonly id = 'duel'; readonly place = 'arene';
  /** Un duel en ligne ne s'arrête pas : le chantier du duel ajoutera ici les écrans qui ne le suspendent pas. */
  readonly live: ReadonlySet<string> = new Set(['play']);
  /** Ce que l'interface demande à l'arène ; `fight` finira par `host.go('duel', ordre)`. */
  readonly actions: GameActions['arena'] = {
    rivals: () => [], state: () => ({ net: 'ferme', code: null, ping: 0, mode: null }), last: () => null,
    fight: () => undefined, online: () => undefined, cancel: () => undefined, rematch: () => undefined, leave: () => undefined,
  };
  constructor(private readonly host: GameHost) {}

  enter(_order: DuelOrder): void { this.host.place(true); this.host.phase = 'duel'; this.host.ui.show('play'); }
  leave(): void { /* à venir */ }
  step(_dt: number, _time: number): void { /* à venir */ }
  mood(): Mood { return this.host.phase === 'report' ? 'silence' : 'combat'; }
}
