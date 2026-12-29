/** Imprévus qui désignent des Sourds : l'ordre dans lequel ils tombent compte, pas la façon. Suivi d'une vague, sans affichage. */
import { isChief } from '../core/chief';
import type { Foe } from '../core/types';

export type Aim = 'jumeaux' | 'temoin';
export type Verdict = 'tenue' | 'perdue' | null;
/** Secondes entre la chute de l'un et celle de l'autre. */
export const TWINS = 8;
/** Ce qui se dit quand c'est perdu : la raison, pour que l'on sache quoi changer. */
export const LOST: Readonly<Record<Aim, readonly [title: string, line: string]>> = {
  jumeaux: ['Un jumeau est resté seul', 'Il fallait les faire tomber presque ensemble.'],
  temoin: ['Le témoin est tombé trop tôt', 'Il fallait garder celui-là pour la fin.'],
};
const fights = (f: Foe): boolean => !f.mild && !f.bearer && !f.claims;

export class Cibles {
  private readonly marked: Foe[] = []; private left = Infinity; private fell = 0;
  constructor(readonly aim: Aim) {}
  private get want(): number { return this.aim === 'jumeaux' ? 2 : 1; }
  /** Les premiers entrés sont désignés : on vit avec eux toute la vague. */
  spawn(f: Foe): Verdict {
    if (!fights(f)) return null;
    if (this.aim === 'temoin' && this.fell) return 'perdue';
    if (this.marked.length < this.want && !f.elite && !isChief(f.kind)) { f.tag = this.aim === 'jumeaux' ? 'jumeau' : 'temoin'; this.marked.push(f); }
    return null;
  }
  death(f: Foe, list: readonly Foe[]): Verdict {
    if (!fights(f)) return null; const mine = this.marked.includes(f);
    if (this.aim === 'temoin') { if (this.fell) return 'perdue'; if (!mine) return null; this.fell++; return list.some((o) => o.alive && o !== f && fights(o)) ? 'perdue' : null; }
    if (!mine) return null; if (++this.fell >= 2) return 'tenue';
    this.left = TWINS; const other = this.marked.find((o) => o !== f); if (other) other.tag = 'presse'; return null;
  }
  tick(dt: number): Verdict { return this.fell > 0 && this.aim === 'jumeaux' && (this.left -= dt) <= 0 ? 'perdue' : null; }
  /** Fin de la vague : le témoin est tombé le dernier, ou s'est rendu. */
  end(): Verdict { return this.aim === 'temoin' && this.marked.length > 0 ? 'tenue' : 'perdue'; }
  clear(): void { for (const f of this.marked) f.tag = undefined; this.marked.length = 0; }
}
