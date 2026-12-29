/** Ce que les réponses du héros ont laissé au village : un ouvrage par choix, posé là où on le croise. Décor seul. */
import type { Interactable } from '../../core/types';
import type { PropId } from '../build/props';
import { HEARTH, heightAt, local, SMITHY } from './plan';

export interface Work { prop: PropId; x: number; z: number; ry: number; /** Hauteur, sinon posé au sol. */ y?: number; scale?: number; /** Rayon de l'obstacle ; absent : hors de portée. */ solid?: number }
export interface Deed { works: readonly Work[]; /** Où l'on s'arrête pour le regarder. */ look?: { x: number; z: number; label: string; radius: number }; /** Feu de guet, haut sur la roche. */ beacon?: true }
/** Épaule rocheuse à gauche du portail. */
export const RIDGE = { x: -9.5, y: 8.85, z: -34.4 } as const;
const [ax, az] = local(SMITHY, -2.45, 2.1), [lx, lz] = local(SMITHY, 2.5, 2.3), face = (x: number, z: number): number => Math.atan2(HEARTH.x - x, HEARTH.z - z);
/** Lanternes de part et d'autre du chemin ; la potence se penche au-dessus. */
const POSTS: readonly (readonly [number, number])[] = [[-2.5, -8.4], [2.3, -15.6], [-2.5, -18.6], [2.5, -21.8]];
/** Mât de droite, sur la place. */
const MAST = { x: 6.6, z: 6.4 };
const one = (w: Work, label: string, radius: number): Deed => ({ works: [w], look: { x: w.x, z: w.z, label, radius } });
/** Même ordre que les réponses de game/choices.ts. */
export const DEEDS: Readonly<Record<string, readonly [Deed, Deed]>> = {
  maud_4: [
    one({ prop: 'p_aieule', x: ax, z: az, ry: SMITHY.ry + 0.25, solid: 0.42 }, 'Regarder l’enclume', 1.3),
    one({ prop: 'p_aieule', x: -4.3, z: 7.2, ry: face(-4.3, 7.2), solid: 0.45 }, 'Frapper l’enclume', 1.6),
  ],
  maud_6: [
    one({ prop: 'p_poche', x: lx, z: lz, ry: SMITHY.ry - 0.6, solid: 0.4 }, 'Regarder la poche', 1.4),
    one({ prop: 'p_poche', x: 4.6, z: 6.9, ry: face(4.6, 6.9) + 2.4, solid: 0.42 }, 'Regarder la poche', 1.6),
  ],
  anselin_4: [
    one({ prop: 'p_memorial', x: -4.3, z: -21.4, ry: 0.55, solid: 0.7 }, 'Regarder les masques', 1.9),
    one({ prop: 'p_cairn', x: 5.4, z: 21.8, ry: face(5.4, 21.8), solid: 0.65 }, 'Se recueillir', 1.9),
  ],
  lise_2: [
    { works: [{ prop: 'p_brasero', x: RIDGE.x, y: RIDGE.y, z: RIDGE.z, ry: 0.4, scale: 1.5 }], beacon: true },
    { works: POSTS.map(([x, z]) => ({ prop: 'p_lanterne', x, z, ry: x < 0 ? Math.PI / 2 : -Math.PI / 2, solid: 0.14 })), look: { x: POSTS[0]![0], z: POSTS[0]![1], label: 'Regarder la lanterne', radius: 1.4 } },
  ],
  glas: [
    one({ prop: 'p_glas', x: -7, z: 2.5, ry: face(-7, 2.5) - 0.65, solid: 1.2 }, 'Toucher la cloche', 2.1),
    one({ prop: 'p_traineau', x: -6.4, z: -24.6, ry: 0.5, solid: 0.95 }, 'Regarder le traîneau', 1.9),
  ],
  odile_1: [
    one({ prop: 'p_fournee', x: 3.6, z: -5.4, ry: face(3.6, -5.4), solid: 0.62 }, 'Regarder la fournée', 1.8),
    one({ prop: 'p_fournee', x: 4.9, z: -24, ry: -0.95, solid: 0.62 }, 'Regarder la fournée', 1.8),
  ],
  tobin_2: [
    { works: [{ prop: 'p_ruban', x: MAST.x, z: MAST.z, y: 3.1, ry: -0.72 }], look: { ...MAST, label: 'Regarder le ruban', radius: 1.4 } },
    one({ prop: 'p_wagonnet', x: 5.9, z: 2.9, ry: 0.9, solid: 0.72 }, 'Regarder le wagonnet', 1.8),
  ],
};
/** Les pierres des autres hivers : `hivers` est là dès qu'une aventure a été refermée. */
export const PAST: Deed = one({ prop: 'p_cairn', x: -5.6, z: 21.4, ry: face(-5.6, 21.4) + 0.8, scale: 0.85, solid: 0.55 }, 'Se souvenir', 1.9);
/** Ouvrages d'une partie, avec leur identifiant. Une réponse inconnue est ignorée. */
export const deedsOf = (chosen: Readonly<Record<string, number | undefined>>): { id: string; deed: Deed }[] =>
  [...Object.entries(DEEDS).flatMap(([id, two]) => { const deed = two[chosen[id] ?? -1]; return deed ? [{ id, deed }] : []; }), ...(chosen['hivers'] === undefined ? [] : [{ id: 'hivers', deed: PAST }])];
export const obstacles = (list: readonly { deed: Deed }[]): { x: number; z: number; r: number }[] =>
  list.flatMap(({ deed }) => deed.works.flatMap((w) => (w.solid ? [{ x: w.x, z: w.z, r: w.solid }] : [])));
export const groundOf = (w: Work): number => w.y ?? heightAt(w.x, w.z);
export type DeedSpot = Extract<Interactable['id'], `oeuvre:${string}`>;
