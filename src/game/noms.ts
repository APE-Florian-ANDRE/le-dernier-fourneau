/** Noms que le village donne à la veillée. Chacun se gagne par ce que l'on a fait ; le dernier de chaque héros lui vient de son métier. Texte et données. */
import type { HeroId, Renown } from '../core/types';

export interface Named { name: string; /** Tobin le propose : il tutoie. */ why: string; /** Pour le journal. */ told: string }
export const NAMES = {
  ouverte: { name: 'Main-Ouverte', why: 'parce que tu donnes ce que tu pourrais garder', told: 'Vous avez donné ce que vous pouviez garder.' },
  fonte: { name: 'Cœur-de-Fonte', why: 'parce que tu ne te retournes pas', told: 'Vous regardez rarement derrière vous.' },
  veille: { name: 'Veille-Tard', why: 'parce qu’avec toi il reste toujours une lumière', told: 'Partout où vous passez, il reste une lumière.' },
  noms: { name: 'Porte-Noms', why: 'parce que tu n’oublies personne', told: 'Ceux que l’on oubliait, vous les portez.' },
  cire: { name: 'Cire-Rompue', why: 'parce que tu ouvres tout, même les lettres', told: 'Rien de fermé ne le reste longtemps près de vous.' },
  chante: { name: 'Fer-qui-Chante', why: 'parce qu’avec toi le vieux fer ressert', told: 'Entre vos mains, le vieux fer reprend du service.' },
  neige: { name: 'Pas-de-Neige', why: 'parce que tu passes, et que derrière toi le chemin est libre', told: 'Derrière vous, le chemin est plus sûr.' },
  rang: { name: 'Premier-Rang', why: 'parce que tu te mets toujours devant', told: 'Votre place est devant, et tout le monde le sait.' },
  forge: { name: 'Main-de-Forge', why: 'parce que tu tapes comme Maud, mais plus fort', told: 'Vous frappez comme on forge : au bon endroit.' },
  col: { name: 'Œil-du-Col', why: 'parce que tu vois tout le monde avant tout le monde', told: 'Rien ne descend du col sans que vous l’ayez vu.' },
  corde: { name: 'Tient-la-Corde', why: 'parce que tu ne lâches pas', told: 'Ce que vous tenez ne tombe pas.' },
} as const satisfies Record<string, Named>;
export type NameId = keyof typeof NAMES;
export const NAME_IDS = Object.keys(NAMES) as NameId[];
/** Celui que l'on aurait de toute façon. */
export const TRADE: Readonly<Record<HeroId, NameId>> = { brenna: 'rang', oric: 'forge', sifa: 'col', ilse: 'corde' };
export const isName = (v: unknown): v is NameId => typeof v === 'string' && Object.hasOwn(NAMES, v);
/** Ce que les Sourds en ont compris : comment se conduit le dernier d'une vague quand on le laisse partir. */
export const RENOWN: Readonly<Record<NameId, Renown>> = { ouverte: 'clemence', veille: 'clemence', noms: 'clemence', fonte: 'crainte', cire: 'crainte', rang: 'crainte', col: 'crainte', chante: 'partage', neige: 'partage', forge: 'partage', corde: 'partage' };
export const KNOWN: Readonly<Record<Renown, { title: string; line: string; told: string }>> = {
  clemence: { title: 'Il redescend parler aux siens', line: 'La prochaine vague sera moins nombreuse.', told: 'Quand il n’en reste qu’un, il arrive qu’il s’arrête. Laissé en vie, il en retient d’autres.' },
  crainte: { title: 'Il redescend dire qui vous êtes', line: 'La prochaine vague ne prendra qu’une seule porte.', told: 'Quand il n’en reste qu’un, il arrive qu’il s’arrête. Laissé en vie, il fait peur aux siens : ils ne prennent plus qu’une porte.' },
  partage: { title: 'Il a laissé ce qu’il portait', line: 'De quoi forger, pour vous.', told: 'Quand il n’en reste qu’un, il arrive qu’il s’arrête. Laissé en vie, il vous laisse ce qu’il portait.' },
};
