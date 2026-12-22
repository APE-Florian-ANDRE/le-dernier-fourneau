/** Héros à la première personne. Réglages : tuning.ts. Logique pure : direction, stamina, guard, swing, bow. */
import type { Ctx, PlayerSystem } from '../core/types';
import { Hero } from './hero';

export function createPlayer(ctx: Ctx, dom: HTMLElement): PlayerSystem { return new Hero(ctx, dom); }
