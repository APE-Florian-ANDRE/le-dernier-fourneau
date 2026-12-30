/** Ce que disent les voisins sortis de chez eux. Brémond répond à une seule question par retour : à soi de choisir laquelle. Texte pur. */
import type { SkyPick, WeatherId } from '../core/weather';
import { FOG_SIGHT } from '../core/weather';
import type { NeighbourId } from '../core/types';
import { OUT } from '../world/village/revival';

export const NEIGHBOUR_NAME: Readonly<Record<NeighbourId, string>> = { odile: 'Odile', bremond: 'Le vieux Brémond' };
/** Leur maison, et ce qu'on y trouve quand ils sont dehors. */
const HOMES: Readonly<Partial<Record<number, { who: NeighbourId; line: string }>>> = {
  0: { who: 'odile', line: 'Personne. Une ardoise dit : « Je suis à l’étal, poussez la porte si vous avez froid. »' },
  2: { who: 'bremond', line: 'La porte n’est plus barrée. Brémond est dehors, pour la première fois depuis la cloche.' },
};
/** Le mot laissé à la porte de quelqu'un qui est sorti ; null s'il est chez lui. */
export const outLine = (house: number, won: number): string | null => { const h = HOMES[house]; return h && won >= OUT[h.who] ? h.line : null; };

const ODILE = ['Prenez, c’est chaud. Je ne fais pas payer ceux qui montent.', 'J’ai recommencé le pain au seigle. Avant, personne n’avait le cœur à choisir.', 'J’ai dormi. J’ai laissé brûler la fournée, et j’ai ri.'];
/** `visits` : fois où on lui a parlé depuis l'arrivée. */
export const odileLine = (won: number, visits: number): string => (won >= 5 && visits === 0 ? ODILE[2]! : ODILE[visits % 2]!);
const BREMOND = 'Trente ans de fond. Je pose ma canne au sol, et je sais qui marche dessous. Mais ça me vide. Une question, pas deux.';
export const bremondLine = (won: number): string => (won >= 5 ? 'Je frappe trois coups, et rien ne répond. Vous ne savez pas comme c’est bon, rien.' : BREMOND);
export const BREMOND_DONE = 'Je vous ai dit ce que j’entendais. Revenez après la nuit, le sol aura changé.';

/** Le temps ne lui coûte rien : il le dit à qui veut. Tout se vérifie dans `mountain.ts`. Null : la montagne garde son air d'origine. */
export const SKY_ASK = 'Et la montagne, cette nuit ?';
const SKY: Readonly<Record<SkyPick, string>> = {
  neige: 'La neige pèse sur les corniches. Quand un bloc part, le sol se marque d’abord. Sortez du cercle, et laissez-y ceux qui vous suivent.',
  vent: 'Ça va souffler fort. Quand vous l’entendez siffler, levez votre garde et plantez vos pieds. Eux ne savent pas faire.',
  brume: `Une brume à couper à la pelle. Leurs tireurs n’y verront pas à ${FOG_SIGHT} mètres. Ils viendront plus près. À vous d’en profiter.`,
  clair: 'Rien. Le gel tient tout. Cette nuit, il n’y aura que vous et eux.',
};
export const skyLine = (w: WeatherId): string | null => (w === 'calme' || w === 'tourmente' ? null : SKY[w]);
/** Les trois questions, dans l'ordre des réponses. */
export const MINE_ASK = ['Par où viendront-ils ?', 'Qui faut-il craindre ?', 'Que vaut le terrain ?'] as const;
/** Nuits 2 à 5. Tout se vérifie dans foes/nights.ts et docs/CHEMINS.md. */
const MINE: Readonly<Record<number, readonly [string, string, string]>> = {
  2: [
    'Par le col, seul, au début. À la deuxième vague, la corniche s’ouvre. La galerie attend la quatrième. Pour la dernière, ils prennent les trois.',
    'Les arbalétriers. Ils montent à la deuxième vague, et ils vont toujours par deux. Allez les chercher tôt, sinon tout le reste se fait sous leurs traits.',
    'Il y a des murs de neige. Chacun arrête quatre traits, puis il s’affaisse. Gardez-en un entier pour la dernière vague : elle a ses tireurs.',
  ],
  3: [
    'La galerie, du début à la fin. La corniche ne sert que deux fois : à la troisième vague et à la dernière.',
    'Les bêtes de sape. Il en sort à chaque vague, et la dernière en lâche sept. Ne restez pas où le sol tremble.',
    'Cinq trous, et des trappes à rabattre. Deux tiennent, la troisième rouvre la première. La bête sort toujours du trou ouvert le plus loin de vous.',
  ],
  4: [
    'Le col, seul, puis la galerie avec lui. La corniche s’ouvre à la troisième vague. Pour les deux dernières, tout est ouvert.',
    'Ceux qui portent une enclume. Un à la deuxième vague, deux à la quatrième, trois à la dernière. Frappez quand ils relèvent leur masse.',
    'Deux planchers de bois, au-dessus des fosses. Un coup lourd les fend, le suivant les rompt. Faites venir le porteur dessus, et n’y restez pas.',
  ],
  5: [
    'Jamais une porte seule. Deux à la fois pendant trois vagues, puis les trois jusqu’au bout. Ne vous adossez à rien.',
    'Lui. Il vient après la sixième vague, quand vous n’aurez plus de souffle. Gardez-en pour lui, même s’il faut laisser courir un Rôdeur.',
    'Trois petites cloches, une volée chacune. Elles attirent les Sourds proches, et lui aussi. Gardez-en une pour sa venue : le temps qu’il la brise, son dos est à vous.',
  ],
};
/** Réponse sur la nuit qui vient ; null quand il n'y a plus rien à demander. */
export const mineAnswer = (won: number, i: number): string | null => MINE[won + 1]?.[i] ?? null;
