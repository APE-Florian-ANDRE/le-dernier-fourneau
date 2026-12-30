/** Le lien : à force de services rendus, une personne du village offre sa parole. Une seule par aventure, et chacune change une règle, avec son prix. Règles et textes, sans décor. */
import { stream } from '../core/math';
import type { FolkId, NpcId, OrderId, TaleLine, TrempeId } from '../core/types';
import type { WeatherId } from '../core/weather';
import { OUT } from '../world/village/revival';
import { CHOICES, CHOICE_IDS, type Chosen } from './choices';
import { TREMPE_IDS } from './errands';
import { ORDER_IDS } from './ordre';
import type { Mail } from './lettres';

export const FOLK: readonly FolkId[] = ['maud', 'anselin', 'lise', 'tobin', 'odile', 'bremond'];
export type SkyPick = Exclude<WeatherId, 'calme'>;
export const SKIES: readonly SkyPick[] = ['clair', 'neige', 'brume', 'vent'];
export interface Bond {
  /** Trouvailles données sans rien demander, à la bonne personne. */ dons?: Partial<Record<FolkId, number>>;
  /** Paroles refusées, et le retour de la dernière : personne d'autre ne parle ce jour-là. */ non?: FolkId[]; vu?: number;
  /** De qui l'on a la parole, et depuis quel retour. */ who?: FolkId; turn?: number;
  /** Maud : la trempe de la nuit passée. */ trempe?: TrempeId; /** Tobin : l'arme qu'il a ramassée. */ arme?: OrderId; /** Brémond : le temps choisi pour la nuit qui vient. */ ciel?: SkyPick;
}
/** `from` : nuits tenues avant qu'on en parle. `need` : services qu'il faut avoir rendus. */
export const LIEN = { from: 2, need: 4, gift: 2, letter: 2, dear: 0.2, avis: 0.25, bread: 0.1, xp: 0.67 } as const;

type Quests = Partial<Record<NpcId, { step: number }>>;
export interface Service { quests: Quests; chosen: Chosen; lettres?: Mail; lien?: Bond }
/** Ce que l'on a fait pour quelqu'un : quêtes rendues, réponse donnée, lettre remise intacte, trouvailles données. */
export const closeness = (s: Service, who: FolkId): number =>
  ((s.quests as Partial<Record<FolkId, { step: number }>>)[who]?.step ?? 0) + CHOICE_IDS.filter((id) => CHOICES[id].npc === who && s.chosen[id] !== undefined).length
  + (s.lettres?.[who] === 'remise' ? LIEN.letter : 0) + (s.lien?.dons?.[who] ?? 0) * LIEN.gift;
/** Qui veut donner sa parole à ce retour : la personne la plus proche, le tirage de la partie tranche les égalités. */
export function suitor(s: Service, won: number, turn: number, lot: number, skies: boolean): FolkId | null {
  const { lien } = s; if (won < LIEN.from || lien?.who || lien?.vu === turn) return null;
  const rng = stream(lot, 773); let best: FolkId | null = null, top = 0;
  for (const who of FOLK) {
    const score = closeness(s, who) + rng() * 0.5;
    if (lien?.non?.includes(who) || score < LIEN.need || (who === 'bremond' && !skies) || ((who === 'odile' || who === 'bremond') && won < OUT[who])) continue;
    if (score > top) { top = score; best = who; }
  }
  return best;
}

interface Word { ask: string; rule: string; price: string; yes: string; no: string; /** Dans le journal. */ told: string; /** En recevant une trouvaille sans rien demander. */ gift: string; /** Après une nuit tenue, puis perdue. */ back: readonly [string, string] }
export const WORDS: Readonly<Record<FolkId, Word>> = {
  maud: {
    ask: 'Je n’ai donné ma parole qu’une fois, et c’était à ma mère. Vous en avez fait assez ici pour que je recommence.',
    rule: 'La trempe de la nuit passée tiendra encore sous la nouvelle, si elles sont différentes.', price: 'Une arme qui en porte deux ne prend plus le fil.',
    yes: 'Alors c’est dit. Je tremperai plus profond. Changez de bain d’un soir à l’autre, sinon cela ne sert à rien.', no: 'Bon. Je garde mon feu pour l’enclume. On n’en parle plus.',
    told: 'Deux trempes de suite tiennent ensemble si elles diffèrent, mais l’arme ne prend alors plus le fil.',
    gift: 'Vous n’en voulez rien ? Personne ne me donne rien, d’habitude. Je m’en souviendrai.',
    back: ['Montrez l’arme. Elle a tenu, et vous aussi. Je n’en demandais pas tant.', 'L’arme est tordue, pas cassée. Vous non plus. Donnez, je m’en occupe.'],
  },
  anselin: {
    ask: 'Un aveu, entre amis : je sais très bien ce qu’il y a dans mes coffres. À vous, je pourrais ne plus mentir.',
    rule: 'Chaque coffre montrera deux pièces, et vous garderez celle que vous voudrez.', price: 'Un coffre coûtera un cinquième de plus.',
    yes: 'Marché conclu. Pardon : parole donnée. C’est la première fois que je dis cela sans vendre quelque chose.', no: 'Vous avez raison, le mystère a son charme. Il a aussi mes préférences.',
    told: 'Chaque coffre montre deux pièces, une seule à garder. Il coûte un cinquième de plus.',
    gift: 'Donnée ? Sans contrepartie ? Laissez-moi m’asseoir. Je ne connais pas l’usage, mais je m’en souviendrai.',
    back: ['Je l’avais dit à tout le monde. Pour une fois, je n’avais rien parié.', 'J’ai rangé la caisse et j’ai attendu à la porte. Ne me refaites pas cela.'],
  },
  lise: {
    ask: 'J’ai payé des gens pour être revenus, jamais pour avoir essayé. Pour vous, je peux changer cette ligne-là.',
    rule: 'Un avis où l’on compte des parades, des esquives ou une compétence sera payé même si la nuit est perdue.', price: 'Chaque avis paiera un quart de moins.',
    yes: 'C’est écrit, daté, signé. Le quart restant ira à ceux qui n’ont personne pour essayer à leur place.', no: 'Bien. Je laisse la ligne comme elle est.',
    told: 'Les avis où l’on compte des gestes sont payés même la nuit perdue. Tous paient un quart de moins.',
    gift: 'Rien en échange ? Je n’ai pas de colonne pour cela. J’en ouvre une, à votre nom.',
    back: ['Rentrée notée. J’avais déjà écrit l’heure, je n’ai eu qu’à la corriger.', 'Je n’ai rien écrit cette nuit. J’attendais de vous entendre sur le chemin.'],
  },
  tobin: {
    ask: 'J’ai une idée, mais c’est un secret à deux. Le matin, je monte jusqu’au portail et je ramasse ce que tu as laissé tomber en rentrant.',
    rule: 'La meilleure arme de ton arsenal t’attendra au début de la nuit suivante.', price: 'Mais les cartes, elles, viendront un tiers moins vite.',
    yes: 'Croix de bois ! Je choisirai la plus belle. Et si elle est trop lourde, je la traînerai.', no: 'Bon. Tant pis. Je ramasserai des billes, alors.',
    told: 'La meilleure arme de l’arsenal attend au début de la nuit suivante, mais les cartes viennent un tiers moins vite.',
    gift: 'Pour moi ? Pour rien ? C’est toi que je préfère. Enfin, avec Suie.',
    back: ['Je t’ai vu redescendre le premier ! J’étais sur le muret, j’ai gagné.', 'Tu as mis longtemps. J’ai compté jusqu’à mille, et après je ne sais plus compter.'],
  },
  odile: {
    ask: 'On me dit que là-haut, vous mangez ce qui traîne par terre. Cela me fait de la peine, et j’ai un four.',
    rule: 'J’emplirai votre sac : une tranche à chaque répit, qui rend un dixième de vos PV.', price: 'Avec un sac plein, vous ne ramasserez plus de provisions.',
    yes: 'Alors j’en pétris une de plus chaque soir. Mangez-la tant que vous êtes debout, pas après.', no: 'Comme vous voudrez. Il y aura toujours une croûte pour vous à l’étal.',
    told: 'Une tranche de pain à chaque répit rend un dixième des PV. Plus aucune provision à ramasser.',
    gift: 'Gardez vos mercis, c’est à moi d’en dire. Je le mets près du four, là où je le verrai.',
    back: ['Il ne reste que des miettes dans le sac. C’est tout ce que je voulais savoir.', 'Vous n’avez pas tout mangé. Asseyez-vous, on finit ce pain avant de parler.'],
  },
  bremond: {
    ask: 'Toute une vie à écouter cette montagne. Je sais quand elle va souffler, et quand elle va se taire. Cela pourrait vous servir.',
    rule: 'Avant chaque nuit, vous me direz par quel temps vous voulez monter.', price: 'Le bon moment n’attend pas : ce jour-là, pas de foyer.',
    yes: 'Bien. Venez me voir avant de monter. On écoutera ensemble, et vous partirez quand je le dirai.', no: 'Vous prendrez le temps comme il vient. On a tous fait cela, au début.',
    told: 'Avant chaque nuit, on choisit le temps qu’il fera. Ce jour-là, pas de foyer.',
    gift: 'Vous me la laissez, comme ça ? Alors asseyez-vous une minute. Les gens qui donnent s’en vont toujours trop vite.',
    back: ['Je vous ai entendu descendre. Le pas était bon.', 'Vous traîniez la jambe, sur le chemin. J’ai entendu. Rien de honteux, cela s’entend, c’est tout.'],
  },
};
export const BOND = {
  title: 'La parole donnée', offers: 'Quelqu’un veut vous dire un mot', ask: 'Vous avez l’air d’hésiter', askTobin: 'Tu as l’air d’hésiter', once: 'Une seule parole par aventure.',
  yes: 'J’accepte votre parole', yesTobin: 'Tope là', no: 'Gardez-la pour quelqu’un d’autre', noTobin: 'Garde-la pour quelqu’un d’autre', later: 'Laissez-moi y penser', laterTobin: 'Je vais y penser', thanks: 'Merci',
  give: 'La donner, sans rien demander', sky: 'Choisir le temps de cette nuit', skyAsk: 'Dites. Je vous préviendrai quand ce sera le moment.', skyBack: 'Le temps comme il vient', noFire: 'Vous montez au moment choisi par Brémond. Pas de foyer ce jour-là.',
  bread: 'Le pain d’Odile', breadLine: 'Une tranche, le dos au mur, avant qu’ils reviennent.',
} as const;
export const SKY_NAMES: Readonly<Record<SkyPick, string>> = { clair: 'Par temps clair', neige: 'Sous la neige', brume: 'Dans la brume', vent: 'Par grand vent' };

/** La meilleure arme de l'arsenal, la première prise en cas d'égalité. */
export function pickedUp(weapons: readonly { id: string; level: number }[]): OrderId | null {
  let best: OrderId | null = null, top = 0; for (const w of weapons) { const id = ORDER_IDS.find((o) => o === w.id); if (id && w.level > top) { top = w.level; best = id; } } return best;
}
export function bondLine(b: Bond | undefined, offer: FolkId | null): TaleLine | null {
  if (b?.who) { const w = WORDS[b.who]; return { title: `${BOND.title} : ${WHO[b.who]}`, text: w.told, state: 'unique' }; }
  return offer && { title: BOND.offers, text: `${WHO[offer]} a quelque chose à vous proposer.`, state: 'encours' };
}
export const WHO: Readonly<Record<FolkId, string>> = { maud: 'Maud', anselin: 'Le père Anselin', lise: 'Lise', tobin: 'Tobin', odile: 'Odile', bremond: 'Le vieux Brémond' };

const isFolk = (v: unknown): v is FolkId => FOLK.includes(v as FolkId);
const nat = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 1e6;
export function cleanBond(v: unknown): Bond | null {
  if (typeof v !== 'object' || v === null) return null; const { dons, non, vu, who, turn, trempe, arme, ciel } = v as Record<string, unknown>, out: Bond = {};
  if (typeof dons === 'object' && dons !== null) for (const id of FOLK) { const n = (dons as Record<string, unknown>)[id]; if (nat(n) && n > 0) (out.dons ??= {})[id] = Math.min(99, n); }
  if (Array.isArray(non)) { const l = FOLK.filter((id) => non.includes(id)); if (l.length) out.non = l; }
  if (nat(vu)) out.vu = vu;
  if (isFolk(who)) {
    out.who = who; out.turn = nat(turn) ? turn : 0;
    if (who === 'maud' && TREMPE_IDS.includes(trempe as TrempeId)) out.trempe = trempe as TrempeId;
    if (who === 'tobin' && ORDER_IDS.includes(arme as OrderId)) out.arme = arme as OrderId;
    if (who === 'bremond' && SKIES.includes(ciel as SkyPick)) out.ciel = ciel as SkyPick;
  }
  return Object.keys(out).length ? out : null;
}
