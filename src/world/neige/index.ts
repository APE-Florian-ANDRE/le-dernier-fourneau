/** Le Deuxième Poste. Encore en gris : le plan fait foi, le décor viendra ici. */
import type { Ctx, Level } from '../../core/types';
import { greyArena } from '../build/grey';
import type { BuildOptions } from '../stage';
import { PLAN } from './plan';

export const createPost = (ctx: Ctx, o?: BuildOptions): Promise<Level> => greyArena(ctx, PLAN, { ground: 'neige', snow: 0.9, seed: 9 }, o);
