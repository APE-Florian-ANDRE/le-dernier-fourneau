/** L'alarme : une quête surprise du village. Une seule fois, les Sourds passent le portail, en deux groupes, et l'on ne peut pas être partout. Texte et données ; `assaut.ts` les fait marcher. */
import { stream } from '../core/math';
import type { AlarmWay, FoeKind, FolkId, Matters, TaleLine, TraitId } from '../core/types';

/** `forge`, `coffres` : 0, sauvés ; absents : perdus. `raw` : on n'a pas encore réparé. `said` : qui en a parlé. */
export interface Alarm { turn: number; way: AlarmWay; forge?: 0; coffres?: 0; raw?: true; said?: FolkId[] }
export type Prize = 'forge' | 'coffres';
export const PRIZES: readonly [Prize, Prize] = ['forge', 'coffres'];
/** Nuits tenues avant ce retour-là : deux ou trois, selon la partie. */
export const alarmFrom = (lot: number): number => 2 + Math.floor(stream(lot, 769)() * 2);
/** Jamais le jour du feu, ni avant lui. */
export const alarmDue = (a: Alarm | undefined, fire: { turn: number } | undefined, lot: number, won: number, turn: number): boolean => !a && !!fire && fire.turn !== turn && won >= alarmFrom(lot);
/** Les deux groupes : celui de la forge, celui des coffres. */
export const SQUADS: readonly [readonly FoeKind[], readonly FoeKind[]] = [['rodeur', 'piocheur', 'rodeur'], ['piocheur', 'rodeur', 'piocheur']];
/** Mètres et secondes. `wake` : le héros est assez près pour qu'ils laissent leur ouvrage. `spoil` : ce que trois Sourds mettent à tout casser. `held` : autant de fois plus long si Maud reste. `clear` : jamais tant que le héros est si près de la galerie. */
export const ALARM = { wake: 5, spoil: 26, held: 2, hardness: 0.85, clear: 16, hurry: 1.25 } as const;
/** Ce que coûte la casse, sur les prix, jusqu'après la prochaine nuit ; et ce que rapporte ce qui tient. */
export const ALARM_PAY: { dear: number; hurt: number; chests: number; matter: Partial<Matters> } = { dear: 0.25, hurt: 0.4, chests: 1, matter: { fer: 3, cuir: 2 } };
/** Les deux saufs : ce que l'on en garde dépend de la façon. */
export const ALARM_TRAIT: Readonly<Record<AlarmWay, TraitId>> = { appel: 'tout_a_moi', maud: 'main_confiee', seul: 'deux_fronts' };
export const WAYS: readonly AlarmWay[] = ['appel', 'maud', 'seul'];
export const RAID_IN = {
  title: 'Ils passent le portail', who: 'Le vieux Brémond',
  ask: 'J’ai l’oreille au sol. Ils sont dans la galerie, en deux groupes. Les uns vont à la forge, les autres aux coffres. C’est le fer qu’ils veulent, pas nous. Tout le monde se met près du feu. Et vous ?',
  rule: 'Un groupe qui vous voit de près laisse ce qu’il casse, et vient sur vous.',
  ways: {
    appel: { say: 'Que Maud frappe l’enclume : qu’ils viennent tous à moi', line: 'Trois coups sur l’enclume. Ils ont entendu, et ils viennent sur vous.' },
    maud: { say: 'Que Maud tienne la forge, je vais aux coffres', line: 'Maud reste à la forge. Elle tiendra deux fois plus longtemps, mais pas sans fin.' },
    seul: { say: 'Que personne ne bouge, je m’occupe des deux', line: 'La forge et les coffres. À vous de choisir par où commencer.' },
  } satisfies Record<AlarmWay, { say: string; line: string }>,
  half: { forge: 'La forge cède', coffres: 'Les coffres cèdent' }, halfLine: 'Ils en ont déjà cassé la moitié.',
  prize: {
    forge: { saved: 'La forge est sauve', savedLine: 'Maud a mis du fer et du cuir de côté pour vous.', lost: 'La forge est touchée', lostLine: 'Le soufflet est à terre. Tout y coûtera plus cher, jusqu’après la prochaine nuit.', told: 'La forge n’a rien.', toldLost: 'Ils ont renversé le soufflet de la forge.' },
    coffres: { saved: 'Les coffres sont saufs', savedLine: 'Le père Anselin vous en doit un.', lost: 'Le grand coffre est renversé', lostLine: 'Ce qu’il gardait est en morceaux. Les coffres coûteront plus cher, jusqu’après la prochaine nuit.', told: 'Les coffres n’ont rien.', toldLost: 'Ils ont renversé le grand coffre du père Anselin.' },
  },
  hurt: 'Maud est blessée', hurtLine: 'Elle a tenu tant qu’elle a pu. Tout coûtera bien plus cher à la forge, jusqu’après la prochaine nuit.',
  over: 'Le village respire', overLine: 'Plus un seul debout. Chacun retourne à son ouvrage.', fell: 'Ils sont repartis', fellLine: 'On vous a mis de la neige sur le front. Ce que personne ne gardait plus n’a pas tenu.',
  told: { appel: 'Vous les avez tous fait venir à vous.', maud: 'Vous avez confié la forge à Maud.', seul: 'Vous n’avez laissé personne d’autre s’en mêler.' } satisfies Record<AlarmWay, string>,
} as const;
/** Quelqu'un a payé la confiance qu'on lui a faite. */
export const maimed = (a: Pick<Alarm, 'way' | 'forge'>): boolean => a.way === 'maud' && a.forge === undefined;
/** Hausse des prix de la forge, puis des coffres. */
export const alarmDear = (a: Alarm | undefined): readonly [number, number] => (!a?.raw ? [0, 0] : [a.forge === 0 ? 0 : maimed(a) ? ALARM_PAY.hurt : ALARM_PAY.dear, a.coffres === 0 ? 0 : ALARM_PAY.dear]);
/** Ce qui est encore à terre, pour le décor. */
export const broken = (a: Alarm | undefined): readonly [boolean, boolean] => [!!a?.raw && a.forge !== 0, !!a?.raw && a.coffres !== 0];
export const alarmLine = (a: Alarm | undefined): TaleLine | null => (a ? { title: RAID_IN.title, text: [RAID_IN.told[a.way], ...PRIZES.map((p) => (a[p] === 0 ? RAID_IN.prize[p].told : RAID_IN.prize[p].toldLost))].join(' '), state: 'unique' } : null);

const WORDS = {
  maud: { saved: 'Pas une rayure sur l’enclume. J’ai mis du fer de côté pour vous, et du cuir. Ne dites rien, prenez.', lost: 'Le soufflet, ça se recoud. Le temps que je perds à le recoudre, je suis obligée de le compter.', hurt: 'Trois côtes, et l’épaule. Je vous avais dit que je tiendrais, je n’avais pas dit combien de temps. Je travaille d’une main, alors ce sera plus cher.', held: 'J’ai tenu, et vous n’avez pas traîné. Je ne sais pas remercier. Il y a du fer de côté.' },
  anselin: { saved: 'Ils ont posé la main sur le grand coffre, et ils n’ont pas eu le temps de la refermer. Je vous en dois un.', lost: 'Tout ce qui pouvait casser est cassé. Le reste, je le vends au prix du reste.' },
  bremond: { appel: 'L’enclume, je l’ai entendue par les pieds. Eux aussi. C’était courageux, ou c’était bête. À mon âge on ne trie plus.', maud: 'Vous avez laissé la forge à Maud. Je l’aurais fait aussi. J’aurais mal dormi aussi.', seul: 'Vous courez bien. J’ai compté vos pas dans le sol, d’un bout à l’autre de la place.' },
} as const;
const TELLERS: readonly FolkId[] = ['maud', 'anselin', 'bremond'];
/** Ce que chacun en dit, une fois. */
export function alarmWord(a: Alarm | undefined, who: FolkId): string | null {
  if (!a || !TELLERS.includes(who) || a.said?.includes(who)) return null; (a.said ??= []).push(who);
  if (who === 'maud') return maimed(a) ? WORDS.maud.hurt : a.forge === undefined ? WORDS.maud.lost : a.way === 'maud' ? WORDS.maud.held : WORDS.maud.saved;
  return who === 'anselin' ? (a.coffres === 0 ? WORDS.anselin.saved : WORDS.anselin.lost) : WORDS.bremond[a.way];
}
export function cleanAlarm(v: unknown): Alarm | null {
  if (typeof v !== 'object' || v === null) return null; const { turn, way, forge, coffres, raw, said } = v as Record<string, unknown>, w = WAYS.find((k) => k === way);
  if (!w || typeof turn !== 'number' || !Number.isInteger(turn) || turn < 0 || turn > 1e6) return null;
  const who = Array.isArray(said) ? TELLERS.filter((t) => said.includes(t)) : [];
  return { turn, way: w, ...(forge === 0 ? { forge: 0 as const } : {}), ...(coffres === 0 ? { coffres: 0 as const } : {}), ...(raw === true && !(forge === 0 && coffres === 0) ? { raw: true as const } : {}), ...(who.length ? { said: who } : {}) };
}
