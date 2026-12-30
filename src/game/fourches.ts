/** La voie qui se partage : à force de la suivre, son geste peut se jouer de deux façons. Le héros en garde une, pour toujours ; le prix est dans le geste lui-même. Texte et données ; `player/hero.ts` les joue. */
import type { HeroId, Profile, VoieId } from '../core/types';
import { wornVoie } from './voies';

export interface Fork { name: string; text: string; cost: string }
/** Vagues tenues en suivant une voie avant qu'elle se partage. */
export const FORK_WAVES = 30;
export const FORKS: Readonly<Record<VoieId, readonly [Fork, Fork]>> = {
  rempart: [
    { name: 'Large muraille', text: 'La parade ébranle bien plus loin autour de vous.', cost: 'Ils chancellent moins longtemps.' },
    { name: 'Mur qui avance', text: 'La parade repousse aussi ceux qu’elle ébranle.', cost: 'Il faut qu’ils soient tout contre vous.' },
  ],
  fer_de_lance: [
    { name: 'Trouée', text: 'Tous ceux que touche le coup lancé chancellent, pas seulement le premier.', cost: 'Le bond est plus court.' },
    { name: 'Sans halte', text: 'Un coup lancé qui touche vous rend du souffle.', cost: 'Il ne fait plus chanceler personne.' },
  ],
  seisme: [
    { name: 'Longue secousse', text: 'Le sol tremble bien plus loin autour du corps.', cost: 'Ils chancellent moins longtemps.' },
    { name: 'Coup sourd', text: 'Ceux qui sont près du corps chancellent deux fois plus longtemps.', cost: 'Le sol tremble moins loin.' },
  ],
  enclume: [
    { name: 'Onde de choc', text: 'Celui qui recule ébranle ceux qui se tiennent près de lui.', cost: 'Il recule deux fois moins.' },
    { name: 'Contrepoids', text: 'Le coup encaissé ouvre une riposte : frappez aussitôt.', cost: 'Celui qui a frappé ne recule plus.' },
  ],
  tireuse: [
    { name: 'Enfilade', text: 'Un trait au visage hâte les deux suivants.', cost: 'L’arc se bande un peu moins vite chaque fois.' },
    { name: 'Souffle tenu', text: 'Un trait au visage vous rend du souffle.', cost: 'Le trait suivant est moins hâté.' },
  ],
  volante: [
    { name: 'Deux cordes', text: 'Un second trait part vers le Sourd le plus proche du premier.', cost: 'Chacun frappe moins fort.' },
    { name: 'Lourde plume', text: 'Le trait frappe deux fois plus fort.', cost: 'Il faut un moment avant de pouvoir en renvoyer un autre.' },
  ],
  faucheuse: [
    { name: 'Longue patience', text: 'Vous avez bien plus de temps pour porter le coup qui fauche.', cost: 'Il fauche un peu moins loin.' },
    { name: 'Aller et retour', text: 'Les deux prochains coups de côté fauchent, au lieu d’un.', cost: 'Il faut les porter plus vite.' },
  ],
  haleuse: [
    { name: 'Prise sûre', text: 'La riposte attend deux fois plus longtemps.', cost: 'La chaîne ne doit avoir pris qu’un seul Sourd.' },
    { name: 'Rabattre', text: 'La chaîne qui se tend ébranle ceux qui vous serrent de près.', cost: 'Elle n’ouvre plus de riposte.' },
  ],
};
export const FORK = {
  title: 'Votre voie se partage', news: 'Au village, la maîtrise offre deux façons de la suivre. Vous n’en garderez qu’une.',
  once: 'Vous n’en garderez qu’une, pour toujours.', sure: 'On n’y revient pas. Celle-ci ?', open: 'Maîtrise, votre voie se partage',
} as const;
type Book = Parameters<typeof wornVoie>[0];
/** Façon gardée pour cette voie ; null : pas encore. */
export const forkOn = (p: Book, h: HeroId, id: VoieId): 0 | 1 | null => p.voies[h]?.fork?.[id] ?? null;
/** Celle de la voie portée. */
export const wornFork = (p: Book, h: HeroId): 0 | 1 | null => { const id = wornVoie(p, h); return id && forkOn(p, h, id); };
export const walked = (p: Book, h: HeroId, id: VoieId): number => p.voies[h]?.n?.[id] ?? 0;
/** Voie portée qui attend un choix. */
export const forkDue = (p: Book, h: HeroId): VoieId | null => { const id = wornVoie(p, h); return id && forkOn(p, h, id) === null && walked(p, h, id) >= FORK_WAVES ? id : null; };
/** Une vague tenue en suivant sa voie ; vrai quand elle vient de se partager. */
export function step(p: Book, h: HeroId): boolean {
  const id = wornVoie(p, h); if (!id || forkOn(p, h, id) !== null) return false;
  const n = walked(p, h, id); if (n >= FORK_WAVES) return false; (p.voies[h]!.n ??= {})[id] = n + 1; return n + 1 === FORK_WAVES;
}
export function takeFork(p: Book, h: HeroId, side: 0 | 1): boolean { const id = forkDue(p, h); if (!id) return false; (p.voies[h]!.fork ??= {})[id] = side; return true; }
/** Relit les deux champs ; rien n'est ajouté s'ils manquent. */
export function cleanForks(v: Record<string, unknown>, mine: readonly VoieId[]): Pick<NonNullable<Profile['voies'][HeroId]>, 'n' | 'fork'> {
  const obj = (x: unknown): Record<string, unknown> => (typeof x === 'object' && x !== null ? x as Record<string, unknown> : {}), had = obj(v['n']), way = obj(v['fork']);
  const n: Partial<Record<VoieId, number>> = {}, fork: Partial<Record<VoieId, 0 | 1>> = {};
  for (const id of mine) { const c = had[id], w = way[id]; if (typeof c === 'number' && c >= 1) n[id] = Math.min(FORK_WAVES, Math.floor(c)); if ((w === 0 || w === 1) && n[id] === FORK_WAVES) fork[id] = w; }
  return { ...(Object.keys(n).length ? { n } : {}), ...(Object.keys(fork).length ? { fork } : {}) };
}
