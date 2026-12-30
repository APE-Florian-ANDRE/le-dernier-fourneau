/** Le puits pris : une quête unique du village. Un matin, la glace a fermé le puits, et l'on cogne en dessous. La rompre à la masse, la fondre aux braises du foyer, ou écouter et la laisser tenir. Règles et textes ; `margelle.ts` joue la scène. */
import { stream } from '../core/math';
import type { FolkId, NightMods, TaleLine } from '../core/types';

export type IceEnd = 'casse' | 'fonte' | 'tient' | 'midi';
/** `midi` : personne n'y a touché ni n'a écouté. `said` : Odile en a parlé. */
export interface Ice { did: IceEnd; turn: number; said?: true }
/** `from`, `to` : heures où le puits est pris. `time` : secondes avant qu'il cède seul. `blows` : coups de masse pour toute la glace. `every` : secondes entre deux coups. `cool` : secondes avant que les braises soient mortes. `melt` : part fondue par un pot encore vif. `crumb` : ce qu'il en reste ne compte plus. */
export const ICE = { from: 6, to: 12, time: 170, blows: 3, every: 0.7, cool: 14, melt: 0.62, crumb: 0.04 } as const;
const PRICE = { casse: { stamina: 1.05, healing: 0.95 }, fonte: { healing: 1.08, respite: 0.95 }, tient: { foeSpeed: 0.97, food: 0.8 }, midi: {} } as const satisfies Record<IceEnd, Partial<NightMods>>;

/** Nuits tenues avant ce matin-là : une, deux ou trois, selon la partie. */
export const iceFrom = (lot: number): number => 1 + Math.floor(stream(lot, 883)() * 3);
export const iceDue = (i: Ice | undefined, lot: number, won: number): boolean => !i && won >= iceFrom(lot);
export const iceHour = (h: number): boolean => h >= ICE.from && h < ICE.to;
export function thirsted(m: NightMods, i: Ice | undefined): NightMods {
  if (!i) return m; const out: NightMods = { ...m }; for (const [k, v] of Object.entries(PRICE[i.did]) as ['foeHp', number][]) out[k] = m[k] * v; return out;
}

export const ICE_SAID = {
  title: 'Le puits est pris', news: 'La glace l’a fermé cette nuit. La masse la romprait. Les braises du foyer la fondraient, en plusieurs voyages. Mais approchez l’oreille : on dirait que cela cogne, dessous.',
  ear: 'On cogne, tout au fond', earLine: 'Des coups lents, contre la glace, par en dessous. Tant qu’elle tient, ils s’y usent. Vous pouvez encore l’ouvrir. Ou n’y pas toucher jusqu’à midi.',
  crack: 'La glace se fend', crackLine: 'Elle tient encore.', pot: 'Les braises sont vives', potLine: 'Elles ne le resteront pas. Le puits est de l’autre côté de la place.', cold: 'Les braises sont mortes', coldLine: 'Il en reste au foyer.', melt: 'La glace recule', meltLine: 'Il en faudra encore.',
  end: { casse: 'Le puits est ouvert', fonte: 'L’eau est revenue, tiède', tient: 'Les coups ont cessé', midi: 'Midi a rouvert le puits' },
  endLine: {
    casse: 'La glace est partie au fond, en éclats. Une eau dure et froide : vous aurez un peu plus de souffle dans les nuits. Pour laver une plaie, elle vaut moins, et les soins vous rendront un peu moins.',
    fonte: 'Odile en a rempli ses jattes pour laver les plaies : dans les nuits, les soins vous rendront davantage. Mais le foyer a donné ses braises, et les répits seront un peu plus courts.',
    tient: 'Ils se sont usés contre la glace, et elle a cédé seule, après eux. Dans les nuits, les Sourds marcheront un peu moins vite. Le pain a manqué d’eau : il y aura moins à manger.',
    midi: 'La glace s’est rompue toute seule. Quoi que ce fût, dessous, personne ne l’a écouté.',
  },
  told: {
    casse: 'Un matin, la glace avait fermé le puits. Vous l’avez rompue à la masse.', fonte: 'Un matin, la glace avait fermé le puits. Vous l’avez fondue avec les braises du foyer.',
    tient: 'Un matin, la glace avait fermé le puits, et l’on cognait dessous. Vous l’avez laissée tenir.', midi: 'Un matin, la glace avait fermé le puits. Midi l’a rouvert sans vous.',
  },
  odile: {
    casse: 'Trois coups, et mon pétrin était plein. Il y avait encore des glaçons dedans. J’ai pétri avec, tant pis pour mes doigts.',
    fonte: 'Porter du feu à l’eau, il fallait y penser. Tiède comme elle était, la pâte a levé toute seule. J’en ai gardé une jatte pour vos bandages.',
    tient: 'J’ai fait fondre de la neige, ce matin-là. Trois seaux pour un pain. Brémond m’a dit pourquoi vous attendiez. Alors je n’ai rien dit.',
  },
} as const;
export const iceLine = (i: Ice | undefined): TaleLine | null => (i ? { title: ICE_SAID.title, text: ICE_SAID.told[i.did], state: 'unique' } : null);
/** Ce qu'Odile en dit, une fois. */
export function iceWord(i: Ice | undefined, who: FolkId): string | null { if (!i || i.said || who !== 'odile' || i.did === 'midi') return null; i.said = true; return ICE_SAID.odile[i.did]; }
export function cleanIce(v: unknown): Ice | null {
  if (typeof v !== 'object' || v === null) return null; const { did, turn, said } = v as Record<string, unknown>;
  return typeof did === 'string' && Object.hasOwn(PRICE, did) && typeof turn === 'number' && Number.isInteger(turn) && turn >= 0 && turn <= 1e6 ? { did: did as IceEnd, turn, ...(said === true ? { said: true as const } : {}) } : null;
}
