/** L'élève : une quête unique, en pleine vague. Un Sourd vient se tenir au bord de la place, sans se battre, et refait les gestes du héros. Ce qu'il a le plus refait, il l'apprend aux siens ; un coup le fait fuir. Règles et textes ; `miroir.ts` joue la scène. */
import { stream } from '../core/math';
import type { FolkId, NightMods, TaleLine } from '../core/types';

/** Un geste que l'on peut lui montrer. */
export type Shown = 'lame' | 'garde' | 'pas';
export type PupilEnd = Shown | 'chasse';
/** `said` : Tobin en a parlé. */
export interface Pupil { did: PupilEnd; turn: number; said?: true }
/** `from` : première vague où il peut venir, à partir de 0. `after` : secondes de vague avant. `sight` : mètres d'où il voit encore le héros. `lag` : secondes avant qu'il refasse le geste. `hint` : gestes refaits avant de dire lequel domine. `least` : en dessous, il n'a rien appris et revient. `most` : il en a assez. `slide` : élan de son pas de côté. */
export const PUPIL = { from: 1, after: 5, sight: 18, lag: 0.45, hint: 4, least: 3, most: 7, slide: 7 } as const;
const PRICE = { lame: { foeDamage: 1.05, foeHp: 0.94 }, garde: { foeDamage: 0.94, foeHp: 1.05 }, pas: { foeSpeed: 1.04, windup: 1.07 }, chasse: { count: 0.97, foeDamage: 1.03 } } as const satisfies Record<PupilEnd, Partial<NightMods>>;

/** Première nuit où il peut venir : la deuxième, la troisième ou la quatrième. */
export const pupilFrom = (lot: number): number => 2 + Math.floor(stream(lot, 863)() * 3);
export const pupilDue = (p: Pupil | undefined, lot: number, night: number): boolean => !p && night >= pupilFrom(lot) && night <= 5;
export function taught(m: NightMods, p: Pupil | undefined): NightMods {
  if (!p) return m; const out: NightMods = { ...m }; for (const [k, v] of Object.entries(PRICE[p.did]) as ['foeHp', number][]) out[k] = m[k] * v; return out;
}

export const PUPIL_SAID = {
  title: 'Celui qui regarde', seen: 'Un Sourd vient se tenir au bord de la place, et ne se bat pas. Il refait vos gestes : la lame, la garde, l’esquive. Ce qu’il refera le plus, il l’apprendra aux siens. Un coup, et il s’enfuira.',
  hint: { lame: 'Il refait surtout votre lame', garde: 'Il refait surtout votre garde', pas: 'Il refait surtout vos esquives' }, hintLine: 'Il regarde encore. Montrez-lui autre chose, si ce n’est pas cela que vous voulez leur laisser.',
  learnt: 'Il en sait assez', learntLine: {
    lame: 'Il emporte votre lame. Désormais, les Sourds frapperont un peu plus fort, et tomberont plus vite : il ne leur a pas appris à se couvrir.',
    garde: 'Il emporte votre garde. Désormais, les Sourds frapperont moins fort, et il faudra plus de coups pour les abattre.',
    pas: 'Il emporte vos esquives. Désormais, les Sourds iront un peu plus vite, et chercheront leur pas plus longtemps avant de frapper.',
  },
  bored: 'Il s’en va', boredLine: 'Il n’a presque rien vu. Il reviendra regarder.',
  struck: 'Il n’apprendra rien de vous', struckLine: 'Les autres l’ont vu prendre le coup. Désormais, il en montera un peu moins, et ceux qui montent frapperont plus fort.',
  told: {
    lame: 'Un Sourd est venu vous regarder combattre. Il a refait votre lame, et l’a apprise aux siens.', garde: 'Un Sourd est venu vous regarder combattre. Il a refait votre garde, et l’a apprise aux siens.',
    pas: 'Un Sourd est venu vous regarder combattre. Il a refait vos esquives, et les a apprises aux siens.', chasse: 'Un Sourd est venu vous regarder combattre. Vous l’avez frappé.',
  },
  tobin: {
    lame: 'Moi aussi je refais tes coups, avec un bâton. Lise dit que je vais éborgner quelqu’un. Lui, il avait une vraie lame ?',
    garde: 'Tu lui as montré comment on se protège ? À lui ? Alors montre-moi aussi. Je tiens déjà un couvercle.',
    pas: 'Regarde, je sais faire ton pas de côté ! Je suis tombé que deux fois. Et lui, il est tombé ?',
    chasse: 'Il faisait que regarder. Moi aussi, je fais que regarder.',
  },
} as const;
export const pupilLine = (p: Pupil | undefined): TaleLine | null => (p ? { title: PUPIL_SAID.title, text: PUPIL_SAID.told[p.did], state: 'unique' } : null);
/** Ce que Tobin en dit, une fois. */
export function pupilWord(p: Pupil | undefined, who: FolkId): string | null { if (!p || p.said || who !== 'tobin') return null; p.said = true; return PUPIL_SAID.tobin[p.did]; }
export function cleanPupil(v: unknown): Pupil | null {
  if (typeof v !== 'object' || v === null) return null; const { did, turn, said } = v as Record<string, unknown>;
  return typeof did === 'string' && Object.hasOwn(PRICE, did) && typeof turn === 'number' && Number.isInteger(turn) && turn >= 0 && turn <= 1e6 ? { did: did as PupilEnd, turn, ...(said === true ? { said: true as const } : {}) } : null;
}
