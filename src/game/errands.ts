/** Ce qu'on peut faire à Val-Tison entre deux nuits : petits préparatifs, avis du tableau, billes de Tobin, portes. Données et fonctions pures. */
import { stream } from '../core/math';
import type { ArmId, HeroStats, RunState, TrempeId } from '../core/types';
import { outLine } from './neighbours';
import type { NightLog } from './report';

/* ---------- préparatifs : une fois par retour, valables la nuit suivante ---------- */
export type BoonId = 'eau' | 'chaleur' | 'fil1' | 'fil2' | 'fil3' | TrempeId | ArmId;
interface Boon { name: string; text: string; apply(s: HeroStats): void }
const edge = (k: number) => (s: HeroStats): void => { s.damage *= 1 + k; };
export const BOONS: Readonly<Record<BoonId, Boon>> = {
  eau: { name: 'Eau du puits', text: 'endurance +8', apply: (s) => { s.maxStamina += 8; } },
  chaleur: { name: 'Chaleur du foyer', text: 'PV +6', apply: (s) => { s.maxHp += 6; } },
  fil1: { name: 'Fil redressé', text: 'dégâts +2 %', apply: edge(0.02) },
  fil2: { name: 'Fil repris', text: 'dégâts +3 %', apply: edge(0.03) },
  fil3: { name: 'Fil parfait', text: 'dégâts +5 %', apply: edge(0.05) },
  trempe_eau: { name: 'Trempe à l’eau', text: 'le premier coup porté à un Sourd intact le fait chanceler, la garde encaisse 5 % de moins', apply: (s) => { s.trempe = 'trempe_eau'; s.guardEfficiency *= 0.95; } },
  trempe_huile: { name: 'Trempe à l’huile', text: 'une parade rend du souffle, dégâts réduits de 4 %', apply: (s) => { s.trempe = 'trempe_huile'; s.damage *= 0.96; } },
  trempe_braise: { name: 'Trempe à la braise', text: 'une mise à mort met le feu aux Sourds proches, endurance réduite de 3', apply: (s) => { s.trempe = 'trempe_braise'; s.maxStamina -= 3; } },
  trempe_fonte: { name: 'Trempe à la fonte', text: 'une riposte laisse une flaque de fonte sous le Sourd, elle vous brûle aussi, le souffle revient 4 % moins vite', apply: (s) => { s.trempe = 'trempe_fonte'; s.staminaRegen *= 0.96; } },
  arme_lourde: { name: 'Arme trop lourde', text: 'dégâts +8 %, coups 7 % plus lents', apply: (s) => { s.arm = 'arme_lourde'; s.damage *= 1.08; s.swingTime *= 1.07; } },
  arme_limee: { name: 'Arme trop limée', text: 'coups 10 % plus vifs, dégâts réduits de 9 %', apply: (s) => { s.arm = 'arme_limee'; s.swingTime *= 0.9; s.damage *= 0.91; } },
  arme_longue: { name: 'Arme rallongée', text: 'allonge +10 %, la garde encaisse 20 % de moins', apply: (s) => { s.arm = 'arme_longue'; s.reach *= 1.1; s.guardEfficiency *= 0.8; } },
  arme_epaisse: { name: 'Arme épaisse', text: 'fenêtre de parade allongée de 0,03 s, dégâts réduits de 5 %', apply: (s) => { s.arm = 'arme_epaisse'; s.parryWindow += 0.03; s.damage *= 0.95; } },
};
export const BOON_IDS = Object.keys(BOONS) as BoonId[];
export const ARM_IDS: readonly ArmId[] = ['arme_lourde', 'arme_limee', 'arme_longue', 'arme_epaisse'];
export const isArm = (b: BoonId): b is ArmId => (ARM_IDS as readonly BoonId[]).includes(b);
/** Ce que l'on en devine en la prenant. */
export const ARM_LINES: Readonly<Record<ArmId, string>> = {
  arme_lourde: 'Le garde l’a lâchée avant la fin. À la soulever, on comprend.', arme_limee: 'On l’a affûtée chaque soir, jusqu’à n’en laisser presque rien.',
  arme_longue: 'Quelqu’un voulait tenir les Sourds plus loin de lui.', arme_epaisse: 'Faite pour arrêter les coups, moins pour en donner.',
};
/** Trempes proposées à l'enclume, dans l'ordre des boutons, et ce qu'en dit Maud. */
export const TREMPE_IDS: readonly TrempeId[] = ['trempe_eau', 'trempe_huile', 'trempe_braise', 'trempe_fonte'];
/** Celles que Maud sait donner : la dernière demande la poche d'Ysaure, laissée à la forge. */
export const tempersFor = (chosen: { maud_6?: 0 | 1 }): readonly TrempeId[] => (chosen.maud_6 === 0 ? TREMPE_IDS : TREMPE_IDS.filter((t) => t !== 'trempe_fonte'));
export const isEdge = (b: BoonId): boolean => b === 'fil1' || b === 'fil2' || b === 'fil3';
export const isTrempe = (b: BoonId): b is TrempeId => (TREMPE_IDS as readonly BoonId[]).includes(b);
export const TREMPE_LINES: Readonly<Record<TrempeId, string>> = {
  trempe_eau: 'Froid d’un coup : elle sera dure, et cassante. Frappez les premiers.', trempe_huile: 'Doucement, dans l’huile. Elle pliera avec vous. Laissez-les venir.',
  trempe_braise: 'Alors on ne l’éteint pas. Achevez-les au milieu des autres.',
  trempe_fonte: 'Pas un geste pendant que je verse. Voilà. Ripostez, puis écartez-vous.',
};
/** Où chauffe le fer, coup par coup : jamais deux retours pareils. */
export const hotSpots = (turn: number): number[] => { const r = stream(turn, 131); return [0, 1, 2].map(() => 0.24 + r() * 0.52); };
export const isBoon = (v: unknown): v is BoonId => BOON_IDS.includes(v as BoonId);
export const edgeBoon = (hits: number): BoonId | null => (hits >= 3 ? 'fil3' : hits === 2 ? 'fil2' : hits === 1 ? 'fil1' : null);

/* ---------- avis du tableau : une promesse pour la nuit suivante ---------- */
export type ContractId = 'parades' | 'sans_faiblir' | 'souffle' | 'talent' | 'esquives';
interface Contract { title: string; text: string; gold: number; done(l: NightLog, r: RunState): boolean; /** Se compte geste par geste : la parole de Lise le paie même la nuit perdue. */ tallied?: true;
  /** Où en est la promesse, pendant la nuit. */ at(l: NightLog): string }
const tally = (n: number, goal: number): string => `${Math.min(n, goal)} sur ${goal}`;
const kept = (ok: boolean): string => (ok ? 'tenu jusqu’ici' : 'manqué');
export const CONTRACTS: Readonly<Record<ContractId, Contract>> = {
  parades: { title: 'Rendre les coups', text: 'parer 5 attaques', gold: 30, tallied: true, done: (l) => l.parried >= 5, at: (l) => tally(l.parried, 5) },
  sans_faiblir: { title: 'Rester debout', text: 'ne jamais passer sous le tiers de ses PV', gold: 40, done: (l) => l.low >= 1 / 3, at: (l) => kept(l.low >= 1 / 3) },
  souffle: { title: 'Garder son souffle', text: 'ne pas tomber à bout de souffle plus d’une fois', gold: 25, done: (l) => l.exhausted <= 1, at: (l) => kept(l.exhausted <= 1) },
  talent: { title: 'Ne rien garder pour soi', text: 'employer sa compétence 4 fois', gold: 20, tallied: true, done: (l) => l.skills >= 4, at: (l) => tally(l.skills, 4) },
  esquives: { title: 'Pieds légers', text: 'esquiver 8 fois', gold: 20, tallied: true, done: (l) => l.dodged >= 8, at: (l) => tally(l.dodged, 8) },
};
export const CONTRACT_IDS = Object.keys(CONTRACTS) as ContractId[];
export const CONTRACTS_SHOWN = 3;
/** Trois avis affichés, qui tournent à chaque retour. */
export const posted = (turn: number): ContractId[] => Array.from({ length: CONTRACTS_SHOWN }, (_, i) => CONTRACT_IDS[(turn * 2 + i) % CONTRACT_IDS.length]!);

/* ---------- nouvelles : ce que le village sait de la dernière nuit qui a compté ---------- */
export type News = 'tenue' | 'perdue' | 'avis';
export const NEWS_IDS: readonly News[] = ['tenue', 'perdue', 'avis'];

/* ---------- les billes de Tobin ---------- */
export const MARBLES = 5;

/* ---------- portes ---------- */
export const DOOR_GIFT = 8;
interface Door { name: string; lines: readonly [string, string, string] }
/** Dans l'ordre des maisons du plan. Répliques : au début, à mi-chemin, une fois la cloche tue. */
export const DOORS: readonly Door[] = [
  { name: 'Odile, la boulangère', lines: ['Je pétris la nuit, ça couvre la cloche. Repassez au matin.', 'Mon four n’a pas refroidi depuis que vous êtes là-haut.', 'J’ai dormi. J’ai laissé brûler la fournée, et j’ai ri.'] },
  { name: 'Une voix d’homme', lines: ['On n’ouvre pas. Rien contre vous.', 'C’est encore vous ? Bon. Bonne nuit, alors.', 'Entrez, entrez ! Ah, non, attendez, je range.'] },
  { name: 'Le vieux Brémond', lines: ['J’étais mineur. J’ai posé la pioche le jour où la pierre a répondu.', 'Celui qui porte l’enclume, je connais sa démarche. Faites vite, pour lui.', 'Ils sont remontés se coucher, alors. C’est bien.'] },
  { name: 'Jeanne et les petits', lines: ['Chut. Ils viennent juste de s’endormir.', 'Le petit vous dessine. Vous avez trois bras, c’est un compliment.', 'Ils jouent dehors. Vous entendez ? Moi, je n’y croyais plus.'] },
  { name: 'Hughes, le charretier', lines: ['La route est rouverte. Demain, je repars.', 'J’ai ferré la mule à l’envers, pour qu’on ne me suive pas. Elle non plus n’a pas suivi.', 'Demain je passe le col. Je dirai votre nom en bas.'] },
  { name: 'Personne ne répond', lines: ['La neige n’a pas été balayée devant ce seuil.', 'Quelqu’un a déposé une bougie sur le seuil.', 'La porte est ouverte. On a remis du bois dans l’âtre.'] },
  { name: 'La rebouteuse', lines: ['Montrez vos mains. Bon, elles tiennent. Revenez quand elles ne tiendront plus.', 'Vous dormez mal. Moi aussi. Buvez au puits, elle est bonne.', 'Je n’ai plus personne à recoudre. Je vais apprendre à broder.'] },
];
export const doorLine = (i: number, won: number): { name: string; line: string } => {
  const d = DOORS[i % DOORS.length]!;
  return { name: d.name, line: outLine(i % DOORS.length, won) ?? d.lines[won >= 5 ? 2 : won >= 2 ? 1 : 0] };
};
/** La maison qui glisse quelques pièces à ce retour ; celle où personne ne répond n'en donne jamais. */
export const giftDoor = (turn: number): number => { const i = (turn * 3 + 2) % DOORS.length; return i === 5 ? 0 : i; };

/** Ce que la nuit tenue a rendu au village, dans l'ordre des nuits. */
export const RISEN_LINES: readonly string[] = [
  'Deux cheminées fument de plus, et leurs volets sont ouverts.', 'Les toits crevés sont refaits. Une bougie veille sur le seuil vide.',
  'Un étal est monté près du chemin du portail. On y vend du pain.', 'Les fanions sont de nouveau tendus au-dessus de la place.',
  'Des lanternes pendent sur la place, et la maison vide a retrouvé du feu.',
];
/** Suie, le chien du village, quand on le caresse. */
export const DOG_LINES: readonly string[] = [
  'Le chien de tout le monde, et surtout de Tobin. Son poil sent la fumée.',
  'Il pose la tête contre votre main et ferme les yeux.',
  'Il renifle vos gants, éternue, puis vous pardonne.',
  'Son grelot tinte. Au bout du chemin, Tobin a levé la tête.',
];
export const STALL_LINES: readonly string[] = [
  'Du pain d’Odile, trois fromages, un sac de seigle. La veille encore, on les cachait.', 'Une ardoise dit : « Servez-vous, payez quand la cloche se taira. »', 'Le pain est tiède. Quelqu’un vient de passer, et repassera.',
];
export const BENCH_LINES: readonly string[] = [
  'Le bois craque. Quelqu’un, derrière un volet, fredonne sans connaître la fin.',
  'De la forge vient un coup, puis un silence, puis un coup. Maud ne compte pas.',
  'La montagne n’a pas de bruit, d’ici. C’est ce qui rend la cloche si longue.',
  'La neige fond en rond autour du foyer. Le rond s’élargit un peu chaque jour.',
];
