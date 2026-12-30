/** Où attend le bois d'un ouvrage : place et obstacle, sans une image. */
import type { NightPlace } from '../../core/types';
import type { Solids } from './collide';

/** Où attend le bois, contre un mur près de l'entrée ; `ry` : sa longueur suit le mur. Hors des chemins des Sourds. */
export interface Yard { readonly x: number; readonly z: number; readonly ry: number }
export const YARD: Yard = { x: 2.2, z: 33.4, ry: Math.PI / 2 };
export const YARDS: Readonly<Record<NightPlace, Yard>> = { forge: { x: 11, z: 25.72, ry: 0 }, neige: YARD, sape: YARD, fonte: YARD, cloche: { x: 9.6, z: 26.5, ry: 0.35 } };
/** L'obstacle du tas : la navigation ne le voit pas, il s'en va avec lui. */
export const HEAP = 'chantier';
export function yardSolid(s: Solids, id: NightPlace): void { const y = YARDS[id]; s.box(y.x, y.z, 1.7, 0.8, y.ry, 6, -5, { name: HEAP, ghost: true }); s.toggle(HEAP, false); }
