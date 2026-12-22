import type { Ctx, FoeSystem } from '../core/types';
import { Foes } from './system';
import { Director } from './director';

export { NIGHTS, VIGIL_SPEC } from './nights';
export const createFoes = (ctx: Ctx): FoeSystem => new Foes(ctx);
export type { Director } from './director';
export { PACE } from './director';
export const createDirector = (ctx: Ctx): Director => new Director(ctx);
