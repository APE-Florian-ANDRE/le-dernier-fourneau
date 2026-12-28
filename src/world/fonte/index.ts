/** La Cour des Moules. Encore en gris : le plan fait foi, le décor viendra ici. */
import type { Ctx, Level } from '../../core/types';
import { greyArena } from '../build/grey';
import type { BuildOptions } from '../stage';
import { PLAN } from './plan';

export const createFoundry = (ctx: Ctx, o?: BuildOptions): Promise<Level> => greyArena(ctx, PLAN, { ground: 'paves', snow: 0.05, seed: 27 }, o);
