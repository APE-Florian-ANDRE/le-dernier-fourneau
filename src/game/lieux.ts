/** Imprévus propres à un lieu de nuit : on les tient avec ce que le lieu a de particulier, et ce qu'on y use ne revient pas avant l'aube. */
import { stream } from '../core/math';
import type { GameEvents } from '../core/events';
import type { LevelId } from '../core/types';
import { PLAIN, ruleFor, type Works } from '../core/works';
import type { Verdict } from './cibles';
import type { Surprise } from './surprises';

export type PlaceId = Extract<LevelId, 'forge' | 'neige' | 'sape' | 'fonte' | 'cloche'>;
interface PlaceChance extends Surprise { place: PlaceId; /** Vagues, à partir de 0, où elle a un sens. */ waves: readonly number[]; /** Combien de fois la nuit peut user ce dont elle se sert. */ stock: number }
export const PLACE_CHANCES: Readonly<Record<PlaceId, PlaceChance>> = {
  forge: { place: 'forge', waves: [2, 3, 4], stock: 1, title: 'Porte close', goalText: 'Frapper le taquet, et abattre 3 Sourds tant que la herse est baissée.', goal: { on: 'hold', n: 3 }, got: { fer: 3, cuir: 1 }, shards: 1 },
  neige: { place: 'neige', waves: [1, 2, 4, 5], stock: 6, title: 'À l’abri', goalText: 'Laisser leurs traits tasser un mur de neige avant la fin de la vague.', goal: { on: 'hold', n: 1 }, got: { cuir: 2, resine: 2 }, shards: 1 },
  sape: { place: 'sape', waves: [1, 2, 3, 4, 5], stock: Infinity, title: 'Le tour des trappes', goalText: 'Faire claquer 3 trappes avant la fin de la vague.', goal: { on: 'hold', n: 3 }, got: { fer: 2, cuir: 2 }, shards: 1 },
  fonte: { place: 'fonte', waves: [1, 2, 3, 4, 5], stock: 2, title: 'Du bois pourri', goalText: 'Faire céder un plancher sous les coups lourds avant la fin de la vague.', goal: { on: 'hold', n: 1 }, got: { fer: 4 }, shards: 1 },
  cloche: { place: 'cloche', waves: [1, 2, 3, 4, 5], stock: 3, title: 'Pour qui elle sonne', goalText: 'Frapper une cloche, et abattre 2 Sourds pendant qu’elle sonne.', goal: { on: 'hold', n: 2 }, got: { fer: 2, resine: 2 }, shards: 1 },
};
/** Part des imprévus que le lieu prend à son compte. */
const SHARE = 0.4;
/** Secondes d'une volée de cloche. */
export const PEAL = PLAIN.cloche.time;
/** Ce qui se dit quand c'est perdu avant la fin de la vague. */
export const PLACE_LOST: Readonly<Partial<Record<PlaceId, readonly [title: string, line: string]>>> = {
  forge: ['La herse est remontée', 'Elle ne retombera plus avant l’aube.'],
};
export const isPlace = (id: string): id is PlaceId => id in PLACE_CHANCES;

/** Ce que le lieu a déjà usé cette nuit, et où en est son imprévu. Muet : la progression en tire les annonces. */
export class Lieu {
  private spent = 0; private on: PlaceId | null = null; private shut = false; private peal = 0; private n = 0; /** Ce que le joueur a bâti. */ private works: Works | null = null;
  constructor(private readonly count: (n: number) => void) {}
  /** Une nuit neuve : tout est debout. */
  begin(works: Works | null = null): void { this.works = works; this.spent = 0; this.shut = false; this.peal = 0; this.drop(); }
  /** L'imprévu du lieu pour cette vague, s'il la prend et s'il lui reste de quoi. */
  offer(turn: number, place: string, wave: number): Surprise | null {
    if (!isPlace(place) || stream(turn, 719)() >= SHARE) return null;
    const c = PLACE_CHANCES[place], { works } = this, stock = place === 'forge' ? ruleFor(works, place).times : place === 'cloche' ? c.stock * ruleFor(works, place).peals : place === 'neige' && ruleFor(works, place).back ? Infinity : c.stock;
    return c.waves.includes(wave) && (place !== 'forge' || wave >= ruleFor(works, place).wave) && this.spent < stock ? c : null;
  }
  /** Ce qui se dit quand il est perdu : la herse, à deux crans, peut encore tomber. */
  lost(place: PlaceId): readonly [title: string, line: string] | undefined { return place === 'forge' && this.spent < ruleFor(this.works, 'forge').times ? ['La herse est remontée', 'Le taquet est remonté aussi. Elle peut retomber une fois.'] : PLACE_LOST[place]; }
  take(place: PlaceId): void { this.on = place; this.n = 0; }
  drop(): void { this.on = null; this.n = 0; }
  private add(): void { this.count(++this.n); }
  /** Une pièce du lieu a servi. `mine` : c'est bien elle, et non un son emprunté. */
  act({ what, k }: Pick<GameEvents['place:act'], 'what' | 'k'>, mine = true): Verdict {
    if (what === 'herse') {
      if (k) { this.shut = true; return null; }
      if (!this.shut) { this.spent++; return null; }
      this.shut = false; return this.on === 'forge' ? 'perdue' : null;
    }
    if (!k || !mine) return null;
    if (what === 'mur') { this.spent++; if (this.on === 'neige') this.add(); }
    else if (what === 'plancher') { this.spent++; if (this.on === 'fonte') this.add(); }
    else if (what === 'trappe') { if (this.on === 'sape') this.add(); }
    // Une volée neuve recompte depuis le début.
    else if (what === 'cloche') { this.spent++; this.peal = ruleFor(this.works, 'cloche').time; if (this.on === 'cloche' && this.n) { this.n = 0; this.count(0); } }
    return null;
  }
  death(): void { if ((this.on === 'forge' && this.shut) || (this.on === 'cloche' && this.peal > 0)) this.add(); }
  tick(dt: number): void { if (this.peal > 0 && (this.peal -= dt) <= 0 && this.on === 'cloche' && this.n) { this.n = 0; this.count(0); } }
}
