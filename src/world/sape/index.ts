/** Le Poste muet. Encore en gris : le plan fait foi, le décor viendra ici. */
import type { Ctx, Level } from '../../core/types';
import { greyArena } from '../build/grey';
import type { BuildOptions } from '../stage';
import { PLAN } from './plan';

export const createSap = (ctx: Ctx, o?: BuildOptions): Promise<Level> => greyArena(ctx, PLAN, { ground: 'terre', snow: 0.12, seed: 14, step: 0.5 }, o);
