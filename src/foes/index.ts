import type { Ctx } from '../core/types';
import { Foes } from './system';
import { Director } from './director';

export { NIGHTS, VIGIL_SPEC } from './nights';
export const createFoes = (ctx: Ctx): Foes => new Foes(ctx);
export type { Director } from './director';
export type { Foes } from './system';
export { FoeBody } from './body';
export { Companion, type HoldNews } from './companion';
export { Ring } from './ring';
export { PACE } from './director';
export const createDirector = (ctx: Ctx): Director => new Director(ctx);
