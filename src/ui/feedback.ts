/** Avis du joueur. Rien ne part tout seul : le jeu prépare un texte, que le joueur copie ou publie lui-même.
 * On n'y met ni nom, ni adresse, ni identifiant : ses réponses, sa dernière nuit, et comment il joue. */
import { controls } from '../core/controls';
import type { HeroId, Settings } from '../core/types';
import type { ReportData } from './data';
import { clock } from './dom';
import { KINDS } from './hud/texts';
import { heroOf, nightName } from './names';

export interface Answers { again: string; sick: string; hard: string; annoyed: string; liked: string }
export const LONGEST = 600;
/** Gardées tant que le jeu est ouvert : fermer l'écran n'efface pas ce qui est écrit. */
export const answers: Answers = { again: '', sick: '', hard: '', annoyed: '', liked: '' };
let night: string | null = null;
export function forgetAnswers(): void { for (const k of Object.keys(answers) as (keyof Answers)[]) answers[k] = ''; night = null; }

/** Retient la dernière nuit, telle que le bilan l'a montrée. */
export function rememberNight(r: ReportData, hero: HeroId): void {
  const n = r.notes, hurt = n?.wounds.slice(0, 3).map((w) => `${w.kind ? KINDS[w.kind] : 'Autre'} ${Math.round(w.lost)}`).join(', ');
  night = [
    `${r.vigil !== undefined ? `Veille, ${r.vigil} vagues` : r.trip ? `Expédition, ${r.trip.held} feux sur ${r.trip.of}` : `Nuit ${r.night} (${nightName(r.night)}), ${r.won ? 'tenue' : 'perdue'}`} en ${clock(r.time)}, ${heroOf(hero).name}`,
    `Sourds abattus : ${r.kills} ; niveau ${r.level}`,
    n ? `Blessures : ${hurt || 'aucune'} ; parades ${n.parried}, blocages ${n.blocked} (${n.wrongSide} du mauvais côté), esquives ${n.dodged} (${n.perfect} parfaites)` : '',
  ].filter(Boolean).join('\n');
}

export const anything = (a: Answers): boolean => Object.values(a).some((v) => v.trim() !== '');
export function compose(a: Answers, s: Pick<Settings, 'quality' | 'language'>): string {
  const say = (q: string, v: string): string => `${q}\n${v.trim() || '(sans réponse)'}`;
  return [
    say('Relancer une nuit demain ?', a.again), say('Mal au cœur ?', a.sick), say('Difficulté ?', a.hard),
    say('Le plus agaçant', a.annoyed), say('Un bon moment', a.liked),
    `Dernière nuit\n${night ?? '(aucune depuis l’ouverture du jeu)'}`,
    `Façon de jouer\n${window.bureau ? 'application' : 'navigateur'}, ${controls.device}, qualité ${s.quality}, langue ${s.language}, fenêtre ${window.innerWidth} × ${window.innerHeight}`,
  ].join('\n\n');
}
/** Page GitHub déjà remplie : le joueur relit, puis publie ou renonce. */
export const issueUrl = (text: string): string => `https://github.com/APE-Florian-ANDRE/le-dernier-fourneau/issues/new?${new URLSearchParams({ title: 'Avis de joueur', body: text }).toString()}`;
