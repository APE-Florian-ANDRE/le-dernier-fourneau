/** Le rendez-vous : un billet sans nom, une heure, un lieu. Qui l'a écrit vient du tirage de la partie. On y va ce soir-là ou jamais. Règles et textes, sans décor. */
import { stream } from '../core/math';
import type { Matters, TaleLine, TraitId } from '../core/types';

export type Host = 'lise' | 'maud' | 'tobin';
export const HOSTS: readonly Host[] = ['lise', 'maud', 'tobin'];
/** Heures où l'on attend au puits. Les autres sont au feu depuis longtemps. */
export const MEET = { from: 21.5, to: 3 } as const;
/** Dernière nuit tenue après laquelle le billet peut encore arriver : ensuite, le village veille tout entier. */
const LAST = 4;
/** `did` : ce que l'on a répondu. `missed` : la nuit suivante est passée sans que l'on vienne. */
export interface Meeting { turn: number; did?: 0 | 1; missed?: true }

export const hostOf = (lot: number): Host => HOSTS[Math.floor(stream(lot, 691)() * HOSTS.length)]!;
/** Nuits tenues avant le billet : deux ou trois, selon la partie. */
export const billFrom = (lot: number): number => 2 + Math.floor(stream(lot, 692)() * 2);
export const billDue = (m: Meeting | undefined, won: number, lot: number): boolean => !m && won >= billFrom(lot) && won <= LAST;
export const pending = (m: Meeting | undefined): boolean => !!m && m.did === undefined && !m.missed;
export const meetHour = (h: number): boolean => h >= MEET.from || h < MEET.to;

interface Answer { say: string; rule: string; reply: string; told: string }
interface Story { ask: readonly string[]; answers: readonly [Answer, Answer]; /** Ce que laisse la première réponse. */ trait: TraitId; missed: string }
export const STORIES: Readonly<Record<Host, Story>> = {
  lise: {
    ask: ['Merci d’être là. Parlons bas.', 'C’est moi qui écris les avis. Quand quelqu’un ne revient pas, je recopie son nom dans un carnet. Il est presque plein. Je n’arrive plus à l’ouvrir, et je n’arrive pas à le brûler.'], trait: 'carnet_porte',
    answers: [
      { say: 'Donnez-moi ce carnet', rule: 'Le porter : il vous laissera un trait.', reply: 'Prenez-le avant que je change d’avis. Et ne me dites jamais combien il y en a.', told: 'Lise vous a confié son carnet. Elle dort un peu mieux.' },
      { say: 'Lisez-le au feu, devant tous', rule: 'Le lire à tous : chaque avis tenu rapportera aussi un éclat.', reply: 'Devant leurs familles ? Oui. Ce sont elles qui auraient dû les entendre les premières. Je mettrai de côté ce qu’elles me donneront pour vous.', told: 'Lise a lu son carnet au feu, nom après nom. Les avis rapportent un éclat de plus.' },
    ],
    missed: 'Lise a attendu près du puits, un carnet sous son manteau. Elle ne vous en a jamais reparlé.',
  },
  maud: {
    ask: ['Vous n’en avez parlé à personne ? Bien.', 'Je n’entends plus de l’oreille gauche, et la droite suivra. Une forgeronne qui n’entend plus chanter le fer tape sur des cailloux. Ici, personne ne le sait.'], trait: 'oreille_pretee',
    answers: [
      { say: 'J’écouterai pour vous', rule: 'Écouter le fer à sa place : il vous en restera un trait.', reply: 'Alors mettez-vous là, près de l’enclume, et levez la main quand la note monte. Vous finirez par l’entendre dans vos propres coups.', told: 'Vous avez prêté votre oreille à Maud. Elle n’a rien dit aux autres.' },
      { say: 'Dites-le à Tobin, il entend tout', rule: 'Le dire à Tobin : il l’aidera, et la forge vous demandera 5 % de moins.', reply: 'Le petit ? C’est vrai qu’il siffle juste. Il commencera par balayer, comme moi. Et vous paierez un peu moins : à deux, on va plus vite.', told: 'Tobin écoute le fer pour Maud. La forge vous demande un peu moins.' },
    ],
    missed: 'Maud a attendu près du puits, la main sur l’oreille. Elle ne vous en a jamais reparlé.',
  },
  tobin: {
    ask: ['Chut. Parle tout bas.', 'Mon sac est prêt, et j’ai la lampe de papa. Je monte cette nuit. Lui, il est encore là-haut, et moi je suis assez grand. Tu sais par où passer. Dis-le-moi.'], trait: 'lecon_donnee',
    answers: [
      { say: 'On apprend d’abord à tomber', rule: 'Lui montrer : en l’apprenant à un autre, vous y gagnerez un trait.', reply: 'À tomber ? Montre. Aïe. Encore. Bon, d’accord, je ne monte pas ce soir. Mais demain, tu me montres la suite.', told: 'Vous avez appris à Tobin à tomber. Il a défait son sac.' },
      { say: 'J’ai du travail pour toi, ici', rule: 'Le garder en bas : il ramassera de la résine pour vous, une mesure après chaque nuit.', reply: 'Un travail ? Un vrai ? Bon. Mais si un soir tu ne redescends pas, je monte te chercher. Et j’aurai ma lampe.', told: 'Tobin ramasse de la résine pour vous. Son sac est resté sous le banc.' },
    ],
    missed: 'Tobin a attendu près du puits, son sac sur le dos. Quelqu’un l’a ramené chez lui avant le jour.',
  },
};
export const BILL = {
  title: 'Un billet dans votre poche', news: '« Ce soir, quand les autres seront au feu. Venez au puits. N’en parlez pas. »', where: 'Quelqu’un vous attend au puits ce soir, tard, quand les autres sont au feu. Pas de nom sur le billet.',
  well: 'Il n’y a personne au puits, pas encore. Le billet parlait de ce soir, quand les autres seront au feu.', wait: 'Attendre l’heure', drink: 'Boire', later: 'Plus tard', here: 'Quelqu’un a quitté le feu et marche vers le puits.', done: 'Le rendez-vous au puits', think: 'Laissez-moi réfléchir',
} as const;
/** Part de prix en moins, éclat par avis tenu, matière par retour : ce que valent les secondes réponses. */
const said = (m: Meeting | undefined, lot: number, who: Host): boolean => m?.did === 1 && hostOf(lot) === who;
export const forgeFavour = (m: Meeting | undefined, lot: number): number => (said(m, lot, 'maud') ? 0.05 : 0);
export const avisShard = (m: Meeting | undefined, lot: number): number => (said(m, lot, 'lise') ? 1 : 0);
export const gathered = (m: Meeting | undefined, lot: number): Partial<Matters> => (said(m, lot, 'tobin') ? { resine: 1 } : {});

export function meetLine(m: Meeting | undefined, lot: number): TaleLine | null {
  if (!m) return null; if (pending(m)) return { title: BILL.title, text: BILL.where, state: 'encours' };
  const s = STORIES[hostOf(lot)]; return { title: BILL.done, text: m.did === undefined ? s.missed : s.answers[m.did].told, state: 'unique' };
}
export function cleanMeeting(v: unknown): Meeting | null {
  if (typeof v !== 'object' || v === null) return null; const { turn, did, missed } = v as Record<string, unknown>;
  if (typeof turn !== 'number' || !Number.isInteger(turn) || turn < 0 || turn > 1e6) return null;
  return { turn, ...(did === 0 || did === 1 ? { did } : missed === true ? { missed: true as const } : {}) };
}
