/** Ils écoutent : une quête unique, en pleine vague. Tous les Sourds s'arrêtent d'un coup, tournés vers la montagne. Les frapper, ne plus bouger et écouter aussi, ou reprendre son souffle. Règles et textes ; `oreille.ts` joue la scène. */
import { stream } from '../core/math';
import type { FolkId, NightMods, TaleLine } from '../core/types';

export type HarkEnd = 'frappe' | 'ecoute' | 'repos';
/** `said` : Brémond en a parlé. */
export interface Hark { did: HarkEnd; turn: number; said?: true }
/** `from` : première vague possible, à partir de 0. `after` : secondes de vague avant. `least`, `near` : Sourds à cette distance du héros pour que cela commence. `grace` : le temps de lire, avant que l'immobilité compte. `time` : ce que cela dure. `still`, `pace` : ne pas bouger, combien de temps, et sous quelle allure. `toll` : secondes entre deux coups, au fond. `last` : ce qu'il en reste quand on a entendu. */
export const HARK = { from: 1, after: 9, least: 3, near: 15, grace: 3, time: 14, still: 5, pace: 0.35, toll: 3.6, last: 1.5 } as const;
const PRICE = { frappe: { foeHp: 0.95, foeSpeed: 1.03 }, ecoute: { respite: 1.08, eliteChance: 1.06 }, repos: { stamina: 1.05, foeDamage: 1.01 } } as const satisfies Record<HarkEnd, Partial<NightMods>>;

/** Première nuit où cela peut arriver : la troisième, la quatrième ou la cinquième. */
export const harkFrom = (lot: number): number => 3 + Math.floor(stream(lot, 881)() * 3);
export const harkDue = (h: Hark | undefined, lot: number, night: number): boolean => !h && night >= harkFrom(lot) && night <= 5;
export function harked(m: NightMods, h: Hark | undefined): NightMods {
  if (!h) return m; const out: NightMods = { ...m }; for (const [k, v] of Object.entries(PRICE[h.did]) as ['foeHp', number][]) out[k] = m[k] * v; return out;
}

export const HARK_SAID = {
  title: 'Ils se sont arrêtés', seen: 'Tous, d’un coup, tournés vers la montagne. Ils écoutent. Vous pouvez frapper. Vous pouvez reprendre votre souffle. Ou ne plus bouger du tout, et écouter aussi.',
  end: { frappe: 'Le silence est rompu', ecoute: 'Vous l’avez entendu', repos: 'Ils se remettent en marche' },
  endLine: {
    frappe: 'Ils se retournent tous vers vous. Désormais, ils tomberont un peu plus vite : vous savez où ils ne se gardent pas. Ils marcheront plus vite aussi.',
    ecoute: 'Un coup, très loin dessous, puis un autre. Vous saurez quand il se tait : les Sourds mettront plus de temps à revenir entre deux vagues. Mais il a entendu que vous écoutiez, et il enverra plus souvent les siens les plus durs.',
    repos: 'Vous avez soufflé pendant qu’ils écoutaient. Désormais, vous aurez un peu plus de souffle, et leurs coups porteront un peu plus.',
  },
  told: {
    frappe: 'En pleine vague, les Sourds se sont arrêtés pour écouter la montagne. Vous avez frappé.', ecoute: 'En pleine vague, les Sourds se sont arrêtés pour écouter la montagne. Vous n’avez plus bougé non plus, et vous avez entendu.', repos: 'En pleine vague, les Sourds se sont arrêtés pour écouter la montagne. Vous avez repris votre souffle.',
  },
  bremond: {
    frappe: 'Au fond, quand la roche parlait, on posait les outils. Tous. Même les brutes. Je ne vous reproche rien. Je dis comment c’était.',
    ecoute: 'Alors vous l’avez entendu. Deux coups, et un blanc. Moi, je l’entends par les pieds depuis que je suis petit. On me disait que c’était le sang.',
    repos: 'Vous avez soufflé. C’est bien. Nous aussi, on soufflait, quand le fond parlait. On appelait ça la pause du patron.',
  },
} as const;
export const harkLine = (h: Hark | undefined): TaleLine | null => (h ? { title: HARK_SAID.title, text: HARK_SAID.told[h.did], state: 'unique' } : null);
/** Ce que Brémond en dit, une fois. */
export function harkWord(h: Hark | undefined, who: FolkId): string | null { if (!h || h.said || who !== 'bremond') return null; h.said = true; return HARK_SAID.bremond[h.did]; }
export function cleanHark(v: unknown): Hark | null {
  if (typeof v !== 'object' || v === null) return null; const { did, turn, said } = v as Record<string, unknown>;
  return typeof did === 'string' && Object.hasOwn(PRICE, did) && typeof turn === 'number' && Number.isInteger(turn) && turn >= 0 && turn <= 1e6 ? { did: did as HarkEnd, turn, ...(said === true ? { said: true as const } : {}) } : null;
}
