import type { Ctx, Progress } from '../core/types';
import { createGameProgress } from './progress';

export { createGameProgress, type GameProgress } from './progress';
export { Game } from './game';
/** Point d'entrée du contrat ; la boucle utilise la version étendue `createGameProgress`. */
export const createProgress = (ctx: Ctx): Progress => createGameProgress(ctx);
