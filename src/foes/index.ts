import type { Ctx, FoeSystem, NightDirector } from '../core/types';
import { Foes } from './system';
import { Director } from './director';

export { NIGHTS, VIGIL_SPEC } from './nights';
export const createFoes = (ctx: Ctx): FoeSystem => new Foes(ctx);
export const createDirector = (ctx: Ctx): NightDirector => new Director(ctx);
