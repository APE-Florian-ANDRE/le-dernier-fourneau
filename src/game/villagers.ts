/** Répliques de Val-Tison, choisies selon l'avancée. Texte pur. */
import type { NpcId } from '../core/types';
import { MARBLES } from './errands';

export const NPC_NAME: Record<NpcId, string> = { maud: 'Maud', anselin: 'Père Anselin', lise: 'Lise', tobin: 'Tobin' };

const MAUD = [
  'Posez ça là. Ce que je trempe, la nuit ne le reprend pas.',
  'Votre acier a parlé, je l’entends d’ici. On resserre deux ou trois choses ?',
  'La neige rouge, ça ronge les rivets. Montrez-moi vos bretelles.',
  'J’ai connu les galeries avant la cloche. On n’y creusait pas si profond.',
  'S’ils portent la fonte sur le dos, il vous en faut autant dans le bras.',
  'La cloche s’est tue. Je continue de chauffer, au cas où.',
];
const ANSELIN = [
  'Les gens laissent, les gens prennent. Moi, je tiens la clé.',
  'Ce coffre vient d’un homme qui n’en a plus besoin. Il serait content.',
];
const TOBIN = [
  'Maman dit que les Sourds étaient des mineurs. Tu crois qu’ils ont froid, dessous ?',
  'J’ai compté les coups de cloche. Il y en avait un de trop.',
  'Quand je serai grand, je soufflerai les soufflets. Pas longtemps, juste toute la vie.',
];
const LISE = [
  'Ils sortent par le col et par la galerie. Des Rôdeurs, des Piocheurs. Regardez leur bras : il dit où le coup va tomber.',
  'J’ai vu des arbalètes sur la crête. Quand un trait rouge court sur la neige, n’y restez pas.',
  'Le sol a bougé sous la halle. Quelque chose creuse, et ça ne voit rien. Ça bondit au bruit.',
  'Des pas lourds, cette fois. Ils traînent une enclume au bout d’une chaîne. Le cercle rouge, vous en sortez, vous ne le gardez pas.',
  'Elle sonne tout près, maintenant. Celui qui la porte monte avec eux. Il s’appelait Vorgar.',
  'La montagne est calme. Vous pouvez y remonter, si vous aimez vérifier.',
];
const pick = (l: readonly string[], i: number): string => l[Math.min(l.length - 1, Math.max(0, i))] ?? '';

export const maudLine = (won: number, discount: boolean): string => (discount ? 'Le marchand m’a laissé de l’acier pour rien. Trente pour cent de moins, jusqu’à la prochaine nuit.' : pick(MAUD, won));
export const anselinLine = (free: number, visits: number): string => (free > 0 ? 'Celui-ci est déjà payé. Ne me remerciez pas, je n’ai fait que m’asseoir dessus.' : pick(ANSELIN, visits % ANSELIN.length));
export const liseLine = (won: number): string => pick(LISE, won);
export const tobinLine = (visits: number): string => pick(TOBIN, visits % TOBIN.length);
export const WELCOME = 'Vous arrivez à temps. La montagne a sonné cette nuit, et ce qui en descend n’a plus de visage. Faites le tour du village si vous voulez ; quand vous serez prêt, le portail mène à la Porte des Soufflets.';

/** Un indice par bille, dans l'ordre de MARBLES_AT (plan du village). */
const MARBLE_HINTS = [
  'Regarde du côté du puits.',
  'Il y en a une qui a filé vers la charrette.',
  'Va voir vers la forge, près du tonneau.',
  'J’en ai entendu une rouler au pied du tableau.',
  'Cherche près du petit sapin, derrière l’endroit où tu arrives.',
];
/** Tobin désigne toujours une bille qui manque encore. */
export const marblesLost = (found: readonly number[]): string => {
  const left = MARBLES - found.length, hint = MARBLE_HINTS.find((_h, i) => !found.includes(i)) ?? '';
  return `${left >= MARBLES ? 'J’en avais cinq, en verre de Murgne. Elles ont roulé partout quand la cloche a sonné. Si tu les trouves, je te montre ce que papa cachait.' : `Encore ${left > 1 ? `${left} billes` : 'une bille'} !`} ${hint}`;
};
export const MARBLES_DONE = 'Toutes ! Tu les as toutes ! Alors voilà : papa gardait un coffre, chez le père Anselin. Il est à toi. Il aurait dit pareil.';

export interface Topic { ask: string; answer: string }
/** Sujets de Lise ; ils s'ouvrent avec l'avancée. */
export const liseTopics = (won: number): Topic[] => {
  const t: Topic[] = [{ ask: 'Qui sont les Sourds ?', answer: 'Des mineurs. Trente ans à frapper la roche, puis la cloche les a pris. Ils n’entendent plus qu’elle. Criez si vous voulez, ça soulage, mais c’est tout.' }];
  t.push(won >= 3 ? { ask: 'Parlez-moi de Vorgar', answer: 'Contremaître. Il sonnait la relève. Un soir il a sonné sans s’arrêter. Quand il lève la cloche, frappez-le : c’est elle qui le tient debout.' }
    : { ask: 'Comment survivre là-haut ?', answer: 'Buvez, réchauffez-vous, passez à l’enclume de Maud. Ça ne fait pas une armée, mais ça fait une nuit. Et lisez le tableau : le village paie ses promesses.' });
  return t;
};
