/** Répliques de Val-Tison, choisies selon l'avancée. Texte pur. */
import type { NpcId } from '../core/types';
import { MARBLES, type News } from './errands';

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
  'Le sol a bougé sous le Poste muet. Quelque chose creuse, et ça ne voit rien. Ça sent chaque pas.',
  'Des pas lourds, cette fois. Ils traînent une enclume au bout d’une chaîne. Le cercle rouge, vous en sortez, vous ne le gardez pas.',
  'Elle sonne tout près, maintenant. Celui qui la porte monte avec eux. Il s’appelait Vorgar.',
  'La montagne est calme. Vous pouvez y remonter, si vous aimez vérifier.',
];
/** Ce que chacun dit de la nuit passée, une fois par retour. Accords neutres : le héros peut être une femme. */
export type Teller = NpcId | 'odile' | 'bremond' | 'rebouteuse' | 'banc';
export const NEWS_LINES: Readonly<Record<Teller, Readonly<Record<News, string>>>> = {
  maud: {
    tenue: 'Vous rentrez debout. Le reste, ça se redresse au marteau.',
    perdue: 'Posez l’arme. On regarde ce qui a cédé, et on recommence.',
    avis: 'L’avis est payé, à ce qu’on dit. Ici, une parole tenue vaut une bonne trempe.',
  },
  lise: {
    tenue: 'J’ai vu le jour se lever sur votre feu. Vous y étiez encore.',
    perdue: 'J’ai perdu votre lanterne de vue, cette nuit. Je suis contente de m’être trompée.',
    avis: 'Nuit tenue, promesse tenue. Je l’ai noté au registre.',
  },
  anselin: {
    tenue: 'Personne ne m’a rien apporté ce matin. C’est la meilleure des nouvelles.',
    perdue: 'J’avais préparé une place dans le coffre pour vos affaires. Reprenez-les.',
    avis: 'On vous a payé ce qu’on vous devait. Cela arrive, vous voyez.',
  },
  tobin: {
    tenue: 'Tu as tenu jusqu’au matin ! J’ai essayé aussi, mais je me suis endormi.',
    perdue: 'Tu boites un peu. Moi aussi, quand je tombe, je dis que ça ne fait pas mal.',
    avis: 'Tu as fait ce qui était écrit sur le papier ! D’habitude, les grands oublient.',
  },
  odile: {
    tenue: 'La nuit a tenu, le pain aussi. Il est encore chaud.',
    perdue: 'Vous voilà de retour, c’est tout ce que je demande au matin.',
    avis: 'C’est vous, l’avis ? J’avais mis deux pièces dans la caisse. Je ne les regrette pas.',
  },
  bremond: {
    tenue: 'Ils sont redescendus sans vous. Bien.',
    perdue: 'La mine aussi, on y retournait le lendemain.',
    avis: 'Un travail promis, un travail fait. Vous auriez plu au contremaître d’avant.',
  },
  rebouteuse: {
    tenue: 'Rien de cassé ? Alors dormez, c’est le seul remède que je donne pour rien.',
    perdue: 'Asseyez-vous. Non ? Alors respirez, au moins.',
    avis: 'Vous tenez parole et vous tenez debout. Je vois rarement les deux.',
  },
  banc: {
    tenue: 'Vos mains ont cessé de trembler. Vous ne savez pas depuis quand.',
    perdue: 'Vous comptez ce qui vous fait mal, puis vous arrêtez de compter.',
    avis: 'Au tableau, il reste un clou nu à la place de votre avis.',
  },
};
/** Portes qui ont un mot sur la nuit, par numéro de maison. */
export const DOOR_TELLERS: Readonly<Partial<Record<number, Teller>>> = { 0: 'odile', 2: 'bremond', 6: 'rebouteuse' };

const pick = (l: readonly string[], i: number): string => l[Math.min(l.length - 1, Math.max(0, i))] ?? '';

export const maudLine = (won: number, discount: boolean): string => (discount ? 'Le marchand m’a laissé de l’acier pour rien. Trente pour cent de moins, jusqu’à la prochaine nuit.' : pick(MAUD, won));
export const anselinLine = (free: number, visits: number): string => (free > 0 ? 'Celui-ci est déjà payé. Ne me remerciez pas, je n’ai fait que m’asseoir dessus.' : pick(ANSELIN, visits % ANSELIN.length));
export const liseLine = (won: number): string => pick(LISE, won);
export const tobinLine = (visits: number): string => pick(TOBIN, visits % TOBIN.length);
export const WELCOME = 'Vous arrivez à temps. La montagne a sonné cette nuit, et ce qui en descend n’a plus de visage. Faites le tour du village : Maud, Tobin et moi avons chacun quelque chose à vous demander, et la touche {journal} ouvre votre journal. Le moment venu, le portail mène à la Porte des Soufflets.';
/** Ce qui vient de s'ouvrir au registre, dit une seule fois par Lise. */
export const OPENED_LINES: Readonly<Record<'serments' | 'defi' | 'expedition' | 'veille', string>> = {
  serments: 'Vous avez tenu une nuit : le registre vous ouvre la page des serments. Chacun rend la nuit plus dure, et la Porte paie en conséquence. Rien ne vous y oblige.',
  defi: 'Trois nuits tenues ! J’épingle désormais un défi du jour au registre : une nuit et des serments choisis d’avance, les mêmes pour tous les veilleurs. Il change chaque jour, et la première réussite paie.',
  expedition: 'Quatre nuits tenues, et trois postes sans gardien. J’ai tracé une expédition au registre : trois feux dans la même nuit, sans rentrer. Vos blessures vous suivront, vos cartes aussi.',
  veille: 'Vous avez fait taire la cloche, et pourtant il en monte encore. J’ai ajouté une page au registre : la veille sans fin. On n’y attend pas le jour, on y compte les vagues.',
};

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

/* ---------- quêtes ---------- */
/** Ce qu'on dit pour aborder une quête : la proposer, la rappeler, la rendre. On vouvoie les adultes, on tutoie Tobin. */
export const questAsk = (npc: NpcId, title: string, state: 'offerte' | 'active' | 'prete'): string => (state === 'prete' ? `C’est fait : « ${title} »` : state === 'active' ? `Et « ${title} » ?` : npc === 'tobin' ? 'Tu voulais me demander quelque chose ?' : 'Vous vouliez me demander quelque chose ?');
/** Rouvre une question laissée en suspens. */
export const askAgain = (title: string): string => `J’ai réfléchi : « ${title} »`;
export const QUEST_YES: Readonly<Record<NpcId, string>> = { maud: 'Je m’en charge', anselin: 'J’y veillerai', lise: 'Comptez sur moi', tobin: 'Promis' };
