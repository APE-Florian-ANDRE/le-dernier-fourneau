/** Les chefs : ils ne plient ni ne se laissent tirer, et ne s'achèvent pas. */
import type { FoeKind } from './types';

export const isChief = (kind: FoeKind): boolean => kind === 'sonneur' || kind === 'fondeuse';
