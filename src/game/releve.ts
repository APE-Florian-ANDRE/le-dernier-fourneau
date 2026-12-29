/** La relève : les héros que l'on a déjà menés au feu vivent toujours dans la montagne. Un tour sur trois, l'un d'eux attend sur le chemin. Il montre son pli pour une nuit, ou prend la suite. */
import type { HeroId, PliId, Profile } from '../core/types';
import { PLI_IDS, wornPli } from './pli';

/** `waves` : vagues tenues avec un héros avant qu'on puisse le croiser. `every`, `at` : quels tours. */
export const RELAY = { waves: 10, every: 3, at: 1 } as const;
/** Mémoire de la dernière rencontre. `who` : celui qui se tient sur le chemin. `lent` : le pli prêté, à `to`, pour ce tour seulement. */
export interface Relay { turn: number; who: HeroId; lent?: PliId; to?: HeroId }
const ORDER: readonly HeroId[] = ['brenna', 'oric', 'sifa', 'ilse'];
type Book = Pick<Profile, 'held'>;
/** Qui attend sur le chemin ce tour-ci ; jamais le héros que l'on mène. `fate` : rang du tirage. */
export function relayOf(p: Book, r: Relay | undefined, turn: number, hero: HeroId, fate = turn): HeroId | null {
  if (r?.turn === turn) return r.who === hero ? null : r.who;
  if (fate % RELAY.every !== RELAY.at) return null;
  const known = ORDER.filter((h) => h !== hero && (p.held[h] ?? 0) >= RELAY.waves);
  return known.length ? known[Math.floor(fate / RELAY.every) % known.length]! : null;
}
/** Le pli prêté, s'il vaut encore pour ce héros. */
export const lentPli = (r: Relay | undefined, turn: number, hero: HeroId): PliId | null => (r?.turn === turn && r.to === hero ? r.lent ?? null : null);
/** Ce qu'il a à montrer : son pli, s'il en a un et que ce n'est pas déjà le vôtre. Une seule leçon par tour. */
export function lesson(p: Pick<Profile, 'plis'>, r: Relay | undefined, turn: number, who: HeroId, hero: HeroId): PliId | null {
  const id = wornPli(p, who); return id && id !== wornPli(p, hero) && !(r?.turn === turn && r.lent) ? id : null;
}
export function cleanRelay(v: unknown): Relay | undefined {
  if (typeof v !== 'object' || v === null) return undefined; const { turn, who, lent, to } = v as Record<string, unknown>, hero = (x: unknown): x is HeroId => ORDER.includes(x as HeroId);
  if (typeof turn !== 'number' || !Number.isInteger(turn) || turn < 0 || turn > 1e6 || !hero(who)) return undefined; const id = PLI_IDS.find((k) => k === lent);
  return { turn, who, ...(id && hero(to) ? { lent: id, to } : {}) };
}

export const RELAY_NAMES: Readonly<Record<HeroId, string>> = { brenna: 'Brenna', oric: 'Oric', sifa: 'Sifa', ilse: 'Ilse' };
interface Voice { /** En vous voyant. */ meet: string; /** En prenant votre place : c'est l'autre qui parle, resté sur le chemin. */ stay: string; /** Quand tout est dit. */ after: string }
export const VOICES: Readonly<Record<HeroId, Voice>> = {
  brenna: { meet: 'Vous montez ? Bien. Il faut quelqu’un devant, et mon bras de garde demande une pause.', stay: 'À vous le premier rang. Je ne serai pas loin.', after: 'Tenez votre place. Le reste suit.' },
  oric: { meet: 'Ah, c’est vous. J’écoutais l’enclume, en bas. Maud tape trop vite quand elle s’inquiète.', stay: 'Tapez juste. Moi, je reprends mon souffle.', after: 'Allez, le feu ne se garde pas en causant.' },
  sifa: { meet: 'Je vous guette depuis le virage. Vous marchez fort. Eux aussi, ils l’ont senti.', stay: 'Je vous suis des yeux jusqu’au tournant.', after: 'Regardez loin. Ceux de près, on les voit toujours.' },
  ilse: { meet: 'Restez là une minute. La montagne n’ira nulle part, elle est bien attachée.', stay: 'Allez-y. Je tiens l’autre bout.', after: 'Ne tirez que si ça tient. C’est vrai pour tout.' },
};
/** Comment chaque pli se montre, en une phrase. */
export const SHOWN: Readonly<Record<PliId, string>> = {
  parade: 'Ne regardez pas le fer, regardez l’épaule. La main suivra.',
  esquive: 'Attendez. Encore. Voilà. C’est ce dernier instant qui repose.',
  visage: 'Le masque a un bord. Visez juste au-dessus.',
  bourrade: 'Tout le poids dans la hanche. L’épaule n’est que la porte.',
  coup: 'Quand l’un plie, n’attendez pas. C’est là qu’on respire.',
};
