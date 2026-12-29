/** La maison de l'entrée, celle où personne ne répond : à partir de la troisième nuit tenue, le héros dit à qui en donner la clé.
 * Qui la demande dépend de ce que l'on a fait sur le chemin. Une seule clé, un seul choix : la personne quitte la route, et ce qu'elle y faisait avec elle. Règles et textes, sans décor. */
import type { ArmId, Matter, TenantId } from '../core/types';

export const HOUSE = 5, LOGIS_FROM = 3, SHARE = 2;
/** `turn` : tour où la clé a été donnée ; on habite là dès le suivant. `mark` : où Thècle a planté sa flamme, et pour quel tour. */
export interface Logis { who: TenantId; turn: number; mark?: { at: MarkId; turn: number } }
export type MarkId = 'curio' | 'arme' | 'cache';
export const MARKS: readonly MarkId[] = ['curio', 'arme', 'cache'];
export const TENANTS: readonly TenantId[] = ['aubin', 'mathurin', 'thecle'];
/** Ce que l'on regarde du passé : Aubin aidé et remercié, Mathurin resté en haut. */
interface Past { logis?: Logis; aubin?: { did: number; thanked?: true }; doux?: { step: string; did?: number; chutes?: number } }

export function askers(t: Past, won: number): TenantId[] {
  if (t.logis || won < LOGIS_FROM) return [];
  return TENANTS.filter((w) => (w === 'aubin' ? !!t.aubin?.thanked && t.aubin.did < 2 : w === 'mathurin' ? t.doux?.step === 'dit' && (t.doux.did ?? 0) < 2 && t.doux.chutes !== 2 : true));
}
export const livingIn = (l: Logis | undefined, turn: number): TenantId | null => (l && turn > l.turn ? l.who : null);
export const markFor = (l: Logis | undefined, turn: number): MarkId | null => (l?.mark && l.mark.turn === turn ? l.mark.at : null);
export function cleanLogis(v: unknown): Logis | undefined {
  if (typeof v !== 'object' || v === null) return undefined; const { who, turn, mark } = v as Record<string, unknown>, rank = (n: unknown): n is number => typeof n === 'number' && Number.isInteger(n) && n >= 0 && n <= 1e6;
  const id = TENANTS.find((k) => k === who); if (!id || !rank(turn)) return undefined; const m = (typeof mark === 'object' && mark !== null ? mark : {}) as Record<string, unknown>, at = MARKS.find((k) => k === m.at);
  return { who: id, turn, ...(at && rank(m.turn) ? { mark: { at, turn: m.turn } } : {}) };
}

export const HOUSE_NAME = 'La maison de l’entrée';
export const HOUSE_NEWS = 'La maison vide a une clé. Quelqu’un l’a laissée sur la porte, à votre intention.';
export const HOUSE_ASK = 'La clé est dans la serrure, du côté de la rue. Au-dessus, une feuille clouée, de la main de Lise : « À qui l’ouvrir ? Dites-le, vous qui montez. »';
export const HOUSE_ONCE = 'La maison n’a qu’une clé. On ne la reprend pas.';
export const HOUSE_WAIT = 'On frotte, on balaie, on rentre du bois. Tout sera prêt à votre prochain retour.', HOUSE_OPEN = 'La porte n’est plus fermée. Il y a quelqu’un sur le seuil, si vous cherchez.';
/** Les cinq nuits tenues, quand la maison a déjà retrouvé quelqu'un. */
export const RISEN_LAST = 'Des lanternes pendent sur la place, et plus aucune maison n’est vide.';
interface Tenant { name: string; /** Son nom au bas de la feuille. */ sign: string; plea: string; gain: string; price: string; reply: string; told: string; line: string; done: string }
export const TENANT: Readonly<Record<TenantId, Tenant>> = {
  aubin: {
    name: 'Aubin', sign: 'Aubin, qui garde la descente', plea: 'Sa jambe supporte mal le froid du talus. Un seuil au sec lui suffirait, dit-il, et de quoi ranger ses armes.',
    gain: 'À chaque retour, il vous prêtera une arme pour une nuit.', price: 'Plus personne ne vous proposera de ronde sur le chemin.',
    reply: 'Les voisins ont porté son râtelier avant même qu’il arrive. Il sera là à votre prochain retour.', told: 'Vous en avez donné la clé à Aubin. Il prête ses armes, et ne garde plus le chemin.',
    line: 'Un seuil, un mur dans le dos. Je dors, figurez-vous. J’en ai deux de trop au râtelier. Prenez celle que vous voulez, vous me la rendrez en morceaux, comme tout le monde.', done: 'Une par nuit. Il faut bien que j’en garde une pour la porte.',
  },
  mathurin: {
    name: 'Mathurin', sign: 'Mathurin, l’homme sans masque', plea: 'Il n’a jamais passé les portes du village. Celle-ci, il la regarde comme on regarde un feu.',
    gain: 'À chaque retour, il vous donnera deux mesures de la matière que vous voudrez.', price: 'Plus aucune maison ne vous tendra de pièces, et il ne sera plus sur le chemin.',
    reply: 'Deux volets se sont fermés. Quelqu’un d’autre a balayé le seuil. Il sera là à votre prochain retour.', told: 'Vous en avez donné la clé à Mathurin. Il partage ce qu’il a remonté, et les autres portes restent fermées.',
    line: 'Il a trié devant la porte tout ce qu’il a remonté, en trois tas bien droits. Il ouvre la main : prenez.', done: 'Il a refermé les mains. Il montre la montagne, puis le sol. Il y en aura d’autres.',
  },
  thecle: {
    name: 'Thècle', sign: 'Thècle, qui dort sous ses lanternes', plea: 'Elle passe ses nuits assise contre un poteau. Elle dit que c’est pour mieux compter.',
    gain: 'À chaque retour, elle ira planter une flamme près de ce que vous cherchez.', price: 'Plus personne ne vous dira, sur le chemin, où dorment les Sourds.',
    reply: 'Elle a demandé combien de pas jusqu’au portail. Elle sera là à votre prochain retour.', told: 'Vous en avez donné la clé à Thècle. Elle plante ses flammes où vous le dites, et ne guette plus les Sourds.',
    line: 'J’ai compté les pas jusqu’au portail. Il y en a moins qu’avant, ou je marche mieux. Je monte ce soir. Je la plante où, ma flamme ?', done: 'Elle brûle déjà. Allez-y avant que la neige s’en mêle.',
  },
};
export const HAND = 'Lui donner la clé', BACK = 'Revenir à la feuille', LEAVE = 'Laisser la clé sur la porte', NO_THANKS = 'Rien, merci';
/** Ce qu'Aubin a au mur, et ce que chacun tend. */
export const WALL: readonly ArmId[] = ['arme_longue', 'arme_epaisse'];
export const PILES: readonly (readonly [Matter, string])[] = [['fer', 'Montrer la ferraille'], ['cuir', 'Montrer le cuir'], ['resine', 'Montrer la résine']];
export const FLAMES: Readonly<Record<MarkId, string>> = { curio: 'Près d’une trouvaille', arme: 'Près d’une arme plantée', cache: 'Au bout d’une piste' };
export const GIVEN: Readonly<Record<TenantId, string>> = {
  aubin: 'Tenez-la plus haut que ça. Voilà. Et ne la rapportez pas propre.', mathurin: 'Il en verse deux mesures dans votre sac, puis lisse le tas qui reste.', thecle: 'C’est dit. Vous la verrez de loin.',
};
