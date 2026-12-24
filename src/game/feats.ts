/** Faits d'armes : des façons de tenir la nuit, notées une fois pour toutes. Ils ne donnent rien d'autre que leur nom. */
import type { HeroId, Profile, RunState } from '../core/types';
import type { NightLog } from './report';

export interface Feat {
  id: string; name: string; text: string;
  /** Vrai dès que le geste est fait (`nuit` absent), ou si la nuit tenue l'a respecté. */ done(l: NightLog, r: RunState, hero: HeroId): boolean;
  /** Se juge à l'aube : tant que `done` est vrai, il tient encore. */ nuit?: true;
}
/** Les faits d'une nuit entière ne se jugent qu'à partir de la troisième : avant, on y arrive sans le chercher (mesuré au robot). */
export const FEAT_NIGHT = 3;
export const FEATS: readonly Feat[] = [
  { id: 'pied_ferme', name: 'Pied ferme', text: 'Tenir une nuit sans une esquive.', nuit: true, done: (l) => l.dodged === 0 },
  { id: 'sans_rempart', name: 'Sans rempart', text: 'Tenir une nuit avec Brenna, Oric ou Ilse sans arrêter un seul coup à la garde.', nuit: true, done: (l, _, hero) => hero !== 'sifa' && l.parried + l.blocked + l.wrongSide === 0 },
  { id: 'voix_basse', name: 'À voix basse', text: 'Tenir une nuit sans employer sa compétence.', nuit: true, done: (l) => l.skills === 0 },
  { id: 'long_souffle', name: 'Long souffle', text: 'Tenir une nuit sans tomber à bout de souffle.', nuit: true, done: (l) => l.exhausted === 0 },
  { id: 'seul_outil', name: 'Un seul outil', text: 'Tenir une nuit avec une seule arme automatique au plus.', nuit: true, done: (_, r) => r.weapons.length <= 2 },
  { id: 'dix_parades', name: 'Mur de fonte', text: 'Parer dix coups de suite sans être blessé.', done: (l) => l.bestParries >= 10 },
  { id: 'cinq_parfaites', name: 'Entre deux gouttes', text: 'Réussir cinq esquives parfaites en une nuit.', done: (l) => l.perfect >= 5 },
  { id: 'dix_achevees', name: 'Sans les laisser souffrir', text: 'Porter dix mises à mort en une nuit.', done: (l) => l.executions >= 10 },
];
export const featOf = (id: string | null): Feat | undefined => FEATS.find((f) => f.id === id);

type Book = Pick<Profile, 'feats' | 'aim'>;
/** Suit une nuit : inscrit ce qui vient d'être fait, et dit une seule fois que le fait visé est rompu. */
export class FeatWatch {
  readonly earned: string[] = [];
  private broken = false;
  constructor(private readonly book: Book, private readonly say: (e: { name: string; done: boolean }) => void) {}
  reset(): void { this.earned.length = 0; this.broken = false; }
  /** Pendant la nuit. Vrai si la page a changé. */
  check(l: NightLog, r: RunState, hero: HeroId): boolean {
    let news = false;
    for (const f of FEATS) if (!f.nuit && !this.book.feats[f.id] && f.done(l, r, hero)) { this.write(f, hero); this.say({ name: f.name, done: true }); news = true; }
    const aim = featOf(this.book.aim);
    if (aim?.nuit && !this.broken && !aim.done(l, r, hero)) { this.broken = true; this.say({ name: aim.name, done: false }); }
    return news;
  }
  /** À l'aube. Rend les noms de tout ce que la nuit a inscrit. */
  end(won: boolean, night: number, l: NightLog, r: RunState, hero: HeroId): string[] {
    this.check(l, r, hero);
    if (won && night >= FEAT_NIGHT) for (const f of FEATS) if (f.nuit && !this.book.feats[f.id] && f.done(l, r, hero)) this.write(f, hero);
    return [...this.earned];
  }
  private write(f: Feat, hero: HeroId): void {
    this.book.feats[f.id] = hero; this.earned.push(f.name);
    if (this.book.aim === f.id) this.book.aim = null;
  }
}
