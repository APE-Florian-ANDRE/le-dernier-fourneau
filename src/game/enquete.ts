/** La caisse des avis : une enquête unique au village. Le coupable vient du tirage de la partie ; deux indices sur trois écartent quelqu'un, et l'on n'accuse qu'une fois. Règles et textes, sans décor. */
import { stream } from '../core/math';
import type { FolkId, Matter, TaleLine } from '../core/types';

export type Suspect = 'odile' | 'bremond' | 'anselin';
export const SUSPECTS: readonly Suspect[] = ['odile', 'bremond', 'anselin'];
/** Nuits tenues avant le vol : les trois sont alors dehors. */
export const THEFT_FROM = 4;
/** Ce que coûte la caisse à qui la remplit seul, et retours pendant lesquels une personne accusée à tort se tait. */
export const REFILL = 40, SULK = 3;
/** `tu` : trouvé, gardé pour soi. `dit` : trouvé, annoncé à tous. `paye` : la somme remise sans chercher. `tort` : accusation fausse. */
export type Ending = 'tu' | 'dit' | 'paye' | 'tort';
/** `seen` : indices regardés. `who` : la personne accusée ; sans `end`, elle a avoué et l'on n'a pas encore tranché. */
export interface Inquiry { turn: number; seen: number[]; who?: Suspect; end?: Ending }

export const culprit = (lot: number): Suspect => SUSPECTS[Math.floor(stream(lot, 677)() * SUSPECTS.length)]!;
export const isSuspect = (w: FolkId): w is Suspect => (SUSPECTS as readonly FolkId[]).includes(w);
/** L'affaire est-elle ouverte ? */
export const openCase = (q: Inquiry | undefined, won: number): boolean => won >= THEFT_FROM && !q?.end;
/** Qui ne parle plus au héros à ce tour, et refuse ce qu'il lui montre. */
export const hushed = (q: Inquiry | undefined, turn: number, who: FolkId): boolean => q?.who === who && (q.end === 'dit' || (q.end === 'tort' && turn < q.turn + SULK));
/** Un avis paie un quart de plus quand tout le village remplit la caisse, un quart de moins quand elle reste maigre. */
export const payFor = (q: Inquiry | undefined, gold: number): number => Math.round(gold * (q?.end === 'dit' ? 1.25 : q?.end === 'tu' || q?.end === 'tort' ? 0.75 : 1));

export const CASE = {
  title: 'La caisse des avis', news: 'Elle a disparu du tableau cette nuit. Lise vous attend à côté.', about: 'Au sujet de la caisse',
  brief: ['C’était l’or du village, celui qui vous paie. On a retrouvé la caisse derrière la forge, vide. Il y a des pas entre le tableau et le coffre d’Anselin, et un linge dans la neige, passé le puits.', 'Hier, trois personnes l’ont eue entre les mains : Odile, Brémond et le père Anselin. Regardez, écoutez. Mais vous n’accuserez qu’une fois : ici, un soupçon ne se reprend pas.'],
  look: 'Je vais regarder', refill: 'La remplir de ma poche', refillAsk: `Il manque ${REFILL} or. Si vous les remettez, on ne cherchera plus personne, et les avis seront payés comme avant.`, refillYes: 'Remettre la somme', poor: 'Il manque plus que ce que vous avez sur vous.',
  refilled: 'Je ne vous demande pas d’où ils viennent. Je sais compter, et je sais me taire.', later: 'Pas maintenant',
  where: 'Où étiez-vous, cette nuit-là ?', accuse: 'C’était vous', sure: 'Vous n’accuserez qu’une fois. Si vous vous trompez, on ne saura jamais, et la caisse restera maigre.', yes: 'Je sais que c’est vous', no: 'Me taire',
  tell: 'Il faut le dire à tous', keep: 'Je n’en dirai rien', wrong: 'On n’en parlera plus. La caisse restera maigre.',
  tellRule: 'Le dire : chacun remettra au pot, et les avis paieront un quart de plus.', keepRule: 'Le taire : les avis paieront un quart de moins.',
  share: 'Vous aviez quelque chose pour moi ?', thanks: 'Merci', back: 'Revenir',
} as const;

interface Person { /** Ce que la personne dit de sa nuit : de quoi lire les indices. */ alibi: string; motive: string; /** Ce que coûte de le dire. */ price: string; /** Ce que rapporte de le taire. */ gain: string; told: string; kept: string; hurt: string; /** Quand elle ne parle plus. */ mute: string; got: Matter; share: string }
export const PEOPLE: Readonly<Record<Suspect, Person>> = {
  odile: {
    alibi: 'À mon four, jusqu’au jour. J’ai de la farine jusque dans les cils. Je ne touche rien sans qu’on le voie après.',
    motive: 'Oui. J’ai lavé mes mains avant, figurez-vous. Il y en a en bas qui remontent sans masque et sans rien. J’ai acheté de la farine pour eux. Personne ici n’aurait dit oui.',
    price: 'Mais Odile ne vous parlera plus, et ne regardera plus vos trouvailles.', gain: 'Mais à chaque retour, Odile vous gardera une mesure de cuir.',
    told: 'Alors dites-le. Je l’aurais refait. Mais ne me demandez plus de vous sourire.', kept: 'Vous n’avez rien vu, alors. Moi non plus. Passez à l’étal, j’ai des sacs de cuir qui ne me servent plus.',
    hurt: 'Moi ? J’ai nourri tout ce village quand il n’y avait plus de bois. Allez-vous-en.', mute: 'Odile range ses miches et ne lève pas les yeux.', got: 'cuir', share: 'Tenez. Un sac de farine vide, c’est encore du bon cuir au fond.',
  },
  bremond: {
    alibi: 'Chez moi. Sans ma canne, je ne fais pas trois pas, et avec, elle laisse un trou dans la neige à chacun.',
    motive: 'Oui. J’ai attendu qu’il neige, pour ma canne. Il y a là-haut des camarades sans une pierre à leur nom. J’ai payé le tailleur. Je comptais le dire une fois les pierres posées.',
    price: 'Mais Brémond ne vous dira plus ce qu’il entend sous la neige, ni le temps qu’il fera.', gain: 'Mais à chaque retour, Brémond vous gardera une mesure de fer.',
    told: 'C’est votre droit. J’irai m’asseoir ailleurs quand vous passerez. Façon de parler.', kept: 'Alors nous sommes deux à le savoir. J’ai gardé mes vieux fers de mine. Ils seront pour vous, un peu à la fois.',
    hurt: 'Trente ans de fond, et on me prend pour un voleur. Laissez-moi écouter la neige. Elle, au moins, ne dit pas de bêtises.', mute: 'Brémond plante sa canne entre vous et lui, et regarde la montagne.', got: 'fer', share: 'Un fer de plus. Celui-là a connu la grande veine.',
  },
  anselin: {
    alibi: 'Près du coffre. La clé de la caisse, c’est moi qui l’ai, au cou. Si j’avais voulu l’ouvrir, je n’aurais rien eu à forcer.',
    motive: 'Oui. Je l’ai ouverte avec ma clé, et j’ai cassé le couvercle après. Je garde les affaires des morts. Leurs enfants, dans la vallée, n’ont rien. J’ai fait porter l’or. J’aurais dû demander.',
    price: 'Mais le père Anselin s’en tiendra à son coffre et à ce qu’il vous a demandé. Il ne regardera plus vos trouvailles.', gain: 'Mais à chaque retour, le père Anselin vous gardera une mesure de résine.',
    told: 'Bien. Je l’ai mérité. Le coffre vous reste ouvert, c’est la moindre des choses. Le reste, non.', kept: 'Vous portez déjà bien assez, et vous prenez ça en plus. J’ai de la résine pour mes lampes. J’en brûlerai moins.',
    hurt: 'J’ai fermé les yeux de la moitié de ce village. Réfléchissez à ce que vous venez de dire.', mute: 'Le père Anselin vous tend la clé du coffre, sans un mot.', got: 'resine', share: 'Une lampe éteinte plus tôt, une mesure pour vous. Dieu y voit très bien dans le noir.',
  },
};
/** Un lieu innocente toujours la même personne ; si c'est elle, il ne dit rien de sûr. */
interface Clue { clears: Suspect; name: string; says: string; blurred: string }
export const CLUES: readonly Clue[] = [
  { clears: 'anselin', name: 'La caisse, derrière la forge', says: 'Le moraillon est tordu, le bois arraché autour de la serrure. On l’a forcée. Qui l’a ouverte n’avait pas la clé.', blurred: 'Le couvercle est arraché, la serrure pend. Impossible de dire si l’on a forcé, ou cassé le bois après coup.' },
  { clears: 'bremond', name: 'Les pas dans la neige', says: 'Des pas profonds, réguliers. Vous cherchez à côté, des deux côtés : pas un trou de canne.', blurred: 'La neige est retombée tout autour. On a marché ici. Avec ou sans canne, on ne peut plus le dire.' },
  { clears: 'odile', name: 'Le linge', says: 'Il a servi à emporter les pièces, deux y sont restées. De la suie, de la boue. Pas une trace de farine.', blurred: 'Il a servi à emporter les pièces, deux y sont restées. Il sort de l’eau : ce qu’il y avait dessus est parti.' },
];
export const readClue = (i: number, lot: number): string => (CLUES[i]!.clears === culprit(lot) ? CLUES[i]!.blurred : CLUES[i]!.says);

const TOLD: Readonly<Record<Ending, string>> = {
  tu: 'Vous savez qui, et vous le gardez pour vous. Les avis paient moins.', dit: 'Vous avez dit qui. Chacun a remis au pot, et quelqu’un ne vous parle plus.',
  paye: 'Vous l’avez remplie de votre poche. Personne n’a cherché plus loin.', tort: 'Vous avez accusé à tort. La caisse est restée maigre.',
};
/** Pour le journal : ce que l'on a vu se relit mot pour mot, le nom jamais. */
export function caseLine(q: Inquiry | undefined, lot: number): TaleLine | null {
  if (!q) return null; if (q.end) return { title: CASE.title, text: TOLD[q.end], state: 'unique' };
  return { title: CASE.title, text: q.who ? 'On vous a avoué. Il reste à décider qui le saura.' : q.seen.length ? q.seen.map((i) => readClue(i, lot)).join(' ') : 'Une caisse derrière la forge, des pas, un linge. Et trois personnes à écouter.', state: 'encours' };
}
export function cleanCase(v: unknown): Inquiry | null {
  if (typeof v !== 'object' || v === null) return null; const { turn, seen, who, end } = v as Record<string, unknown>;
  if (typeof turn !== 'number' || !Number.isInteger(turn) || turn < 0 || turn > 1e6) return null;
  const w = SUSPECTS.find((k) => k === who), e = (['tu', 'dit', 'paye', 'tort'] as const).find((k) => k === end);
  // Une fin qui vise quelqu'un sans dire qui n'a pas eu lieu.
  return { turn, seen: Array.isArray(seen) ? CLUES.map((_c, i) => i).filter((i) => seen.includes(i)) : [], ...(w && e !== 'paye' ? { who: w } : {}), ...(e && (w || e === 'paye') ? { end: e } : {}) };
}
