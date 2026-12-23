/** Décors et rendu. Points d'entrée du contrat (docs/MODULES.md). */
import type * as THREE from 'three';
import type { Ctx, Level, LevelId, Settings } from '../core/types';
import { createVillage } from './village';
import { buildRenderer } from './render/renderer';

/** Le village part avec le lancement ; les autres lieux se chargent quand on s'y rend. */
const LEVELS: Record<LevelId, (ctx: Ctx) => Promise<Level>> = {
  village: createVillage,
  forge: async (ctx) => (await import('./forge')).createForge(ctx),
  arene: async (ctx) => (await import('./arena')).createArena(ctx),
};
export const createLevel = (id: LevelId, ctx: Ctx): Promise<Level> => LEVELS[id](ctx);
export function createRenderer(dom: HTMLElement, settings: Settings): {
  renderer: THREE.WebGLRenderer; render(scene: THREE.Scene, camera: THREE.Camera, dt: number): void; resize(): void; applySettings(): void;
} { return buildRenderer(dom, settings); }
