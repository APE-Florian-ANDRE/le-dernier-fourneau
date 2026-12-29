/** La cicatrice : tomber laisse une blessure, celle du Sourd qui a eu le dernier coup. La rebouteuse la ferme d'une façon ou de l'autre, une fois pour toutes ; le héros garde alors un rapport à part avec cette sorte de Sourds. Texte et données ; `foes/unit.ts` compte les coups. */
import type { FoeKind, HeroId, HeroStats, Profile, TaleLine } from '../core/types';

export type Way = 0 | 1;
/** Sans `way` : la blessure est ouverte, et la prochaine chute la remplace. */
export interface Scar { kind: FoeKind; way?: Way }
/** Les chefs n'en laissent pas : leurs combats gardent leur mesure. */
export const MARKS_LEFT: Readonly<Partial<Record<FoeKind, string>>> = {
  rodeur: 'Un Rôdeur vous a ouvert l’avant-bras.', piocheur: 'Un Piocheur vous a touché sous l’épaule.', arbaletrier: 'Un carreau d’Arbalétrier est resté dans la cuisse.', fouisseur: 'Un Fouisseur vous a labouré le dos.',
  bouclier: 'Un Bouclier de fonte vous a enfoncé deux côtes.', enclume: 'Un Porte-enclume vous a écrasé deux doigts.', lanterne: 'Un Porte-lanterne vous a marqué à la tempe.',
};
export const REBOUTEUSE = 6;
interface Mend { name: string; say: string; /** Dit par le dialogue, avant de choisir. */ rule: string; text: string; cost: string; reply: string; hurts: number; deals: number }
export const MENDS: readonly [Mend, Mend] = [
  { name: 'Cicatrice serrée', say: 'La recoudre serré', rule: 'Serrée : les Sourds de cette sorte vous blesseront 20 % de moins, et vos coups leur feront 10 % de moins.', text: 'Les Sourds de cette sorte vous blessent 20 % de moins.', cost: 'Vos coups leur font 10 % de moins.', reply: 'Mordez là-dedans. Voilà. Elle tirera chaque fois que vous en verrez un, et vous reculerez avant d’y penser.', hurts: 0.8, deals: 0.9 },
  { name: 'Cicatrice ouverte', say: 'La laisser à l’air', rule: 'À l’air : vos coups leur feront 15 % de plus, et ils vous blesseront 15 % de plus.', text: 'Vos coups font 15 % de plus aux Sourds de cette sorte.', cost: 'Ils vous blessent 15 % de plus.', reply: 'Comme vous voudrez. Elle se fermera mal, et vous saurez toujours à qui vous la devez.', hurts: 1.15, deals: 1.15 },
];
export const MEND = {
  who: 'La rebouteuse', ask: 'Asseyez-vous, et montrez. Je peux la serrer, ou la laisser à l’air. Votre corps s’en souviendra, d’une façon ou de l’autre. Après, je n’y touche plus.',
  wait: 'Si vous retombez avant, ce sera l’autre blessure qui comptera.', later: 'Revenir plus tard', done: 'Merci',
  title: 'Une blessure ouverte', where: 'La rebouteuse peut la fermer, à droite du portail. Une fois pour toutes.',
} as const;
type Book = Pick<Profile, 'scars'>;
export const woundOf = (p: Book, h: HeroId): FoeKind | null => { const s = p.scars[h]; return s && s.way === undefined ? s.kind : null; };
export const scarOf = (p: Book, h: HeroId): (Mend & { kind: FoeKind }) | null => { const s = p.scars[h]; return s?.way === undefined ? null : { ...MENDS[s.way], kind: s.kind }; };
/** Ce que les Sourds en savent, à mettre dans la fiche du héros. */
export const scarStat = (p: Book, h: HeroId): HeroStats['scar'] => { const s = scarOf(p, h); return s ? { kind: s.kind, hurts: s.hurts, deals: s.deals } : undefined; };
/** Une chute : la dernière blessure prend la place de l'autre, tant qu'aucune n'est fermée. Rend la sorte de Sourd si elle compte. */
export function wound(p: Book, h: HeroId, by: FoeKind | null): FoeKind | null {
  if (!by || !MARKS_LEFT[by] || p.scars[h]?.way !== undefined) return null; p.scars[h] = { kind: by }; return by;
}
export function mend(p: Book, h: HeroId, way: Way): boolean { const kind = woundOf(p, h); if (!kind) return false; p.scars[h] = { kind, way }; return true; }
export const woundLine = (p: Book, h: HeroId): TaleLine | null => { const k = woundOf(p, h); return k ? { title: MEND.title, text: `${MARKS_LEFT[k]!} ${MEND.where}`, state: 'encours' } : null; };
export function cleanScars(v: unknown, heroes: readonly HeroId[]): Profile['scars'] {
  const out: Profile['scars'] = {}; if (typeof v !== 'object' || v === null) return out;
  for (const h of heroes) {
    const s = (v as Record<string, unknown>)[h]; if (typeof s !== 'object' || s === null) continue; const { kind, way } = s as { kind?: unknown; way?: unknown };
    if (typeof kind === 'string' && Object.hasOwn(MARKS_LEFT, kind)) out[h] = { kind: kind as FoeKind, ...(way === 0 || way === 1 ? { way } : {}) };
  }
  return out;
}
