/** La carte du monde à pied : où se pose chaque lieu, et par quelles galeries on passe de l'un à l'autre. Données pures.
 *
 * Tous les lieux partagent un même repère. Une galerie est construite à l'identique des deux côtés : à l'échange, rien ne bouge. */
import type { DoorId, LevelId, NightPlace } from './types';

export type PlaceKind = 'village' | 'chemin' | 'nuit' | 'fosse';
export const KIND: Readonly<Record<LevelId, PlaceKind>> = { village: 'village', chemin: 'chemin', arene: 'fosse', forge: 'nuit', neige: 'nuit', sape: 'nuit', fonte: 'nuit', cloche: 'nuit' };
export const NIGHT_PLACES: readonly NightPlace[] = ['forge', 'neige', 'sape', 'fonte', 'cloche'];
export const isNight = (id: LevelId | null | undefined): id is NightPlace => !!id && KIND[id] === 'nuit';

/** Centre de chaque lieu dans le monde. Les arènes se recouvrent : une seule est chargée à la fois. */
export const ORIGIN: Readonly<Record<LevelId, readonly [x: number, z: number]>> = {
  village: [0, 0], chemin: [0, -76], arene: [0, 0], forge: [-32.5, -160], neige: [-14.5, -160], sape: [3.5, -160], fonte: [21.5, -160], cloche: [39.5, -160],
};
/** `a` au sud, `b` au nord. `at` : centre du plan d'échange, dans le monde. `floor` : hauteur du sol de toute la galerie. */
export interface Passage { readonly id: DoorId; readonly a: LevelId; readonly b: LevelId; readonly at: readonly [x: number, z: number]; readonly floor: number }
const up = (id: NightPlace, x: number, floor: number): Passage => ({ id, a: 'chemin', b: id, at: [x, -116], floor });
export const PASSAGES: Readonly<Record<DoorId, Passage>> = {
  portail: { id: 'portail', a: 'village', b: 'chemin', at: [3.5, -36], floor: 1 },
  forge: up('forge', -36, 2.3), neige: up('neige', -18, 0), sape: up('sape', 0, 0), fonte: up('fonte', 18, 0), cloche: up('cloche', 36, 0),
};
/** Galerie en Z, centrée sur le plan d'échange. Jambe a à x = -offset au sud, traverse à z = 0, jambe b à x = +offset au nord.
 * `slack` : dépassement avant l'échange. `gate` : distance des herses au plan. */
export const GALLERY = { length: 16, width: 3, offset: 3.5, wall: 0.8, height: 3.2, slack: 0.6, gate: 1.5 } as const;

const OF = Object.fromEntries((Object.keys(KIND) as LevelId[]).map((id) => [id, Object.values(PASSAGES).filter((p) => p.a === id || p.b === id)])) as unknown as Readonly<Record<LevelId, readonly Passage[]>>;
export const passagesOf = (id: LevelId): readonly Passage[] => OF[id];
export const across = (p: Passage, from: LevelId): LevelId => (p.a === from ? p.b : p.a);
/** Distance signée au plan d'échange : négative côté a. N'a de sens que dans la galerie. */
export const sideOf = (p: Passage, x: number, _z: number): number => x - p.at[0];
/** Dans l'emprise de la galerie, murs compris. */
export const inGallery = (p: Passage, x: number, z: number): boolean => Math.abs(x - p.at[0]) <= GALLERY.offset + GALLERY.width / 2 + GALLERY.wall && Math.abs(z - p.at[1]) <= GALLERY.length / 2;
/** Bouche du passage vue du lieu `from`, dans le monde. */
export const mouthOf = (p: Passage, from: LevelId): readonly [x: number, z: number] => { const e = p.a === from ? -1 : 1; return [p.at[0] + e * GALLERY.offset, p.at[1] - e * GALLERY.length / 2]; };
/** En local du chemin, le milieu de la dernière bouche ouverte, la plus au levant : au-delà, une chaîne barre la galerie. */
export const lastMouth = (won: number): number => PASSAGES[NIGHT_PLACES[Math.max(0, Math.min(won, NIGHT_PLACES.length - 1))]!].at[0] - ORIGIN.chemin[0] - 3.5;
