/** Décors et rendu. Points d'entrée du contrat (docs/MODULES.md). */
import type * as THREE from 'three';
import type { Ctx, Level, LevelId, Settings } from '../core/types';
import { createVillage } from './village';
import { buildRenderer } from './render/renderer';
import type { BuildOptions } from './stage';

export type { BuildOptions };
export type LevelFactory = (ctx: Ctx, o?: BuildOptions) => Promise<Level>;

/** Le village part avec le lancement ; les autres lieux se chargent quand on s'y rend. */
const LEVELS: Readonly<Record<LevelId, LevelFactory>> = {
  village: createVillage,
  chemin: async (ctx, o) => (await import('./chemin')).createRoad(ctx, o),
  forge: async (ctx, o) => (await import('./forge')).createForge(ctx, o),
  neige: async (ctx, o) => (await import('./neige')).createPost(ctx, o),
  sape: async (ctx, o) => (await import('./sape')).createSap(ctx, o),
  fonte: async (ctx, o) => (await import('./fonte')).createFoundry(ctx, o),
  cloche: async (ctx, o) => (await import('./cloche')).createShaft(ctx, o),
  arene: async (ctx, o) => (await import('./arena')).createArena(ctx, o),
};
export const createLevel = (id: LevelId, ctx: Ctx, o?: BuildOptions): Promise<Level> => LEVELS[id](ctx, o);
export function createRenderer(dom: HTMLElement, settings: Settings): {
  renderer: THREE.WebGLRenderer; render(scene: THREE.Scene, camera: THREE.Camera, dt: number): void; resize(): void; applySettings(): void;
} { return buildRenderer(dom, settings); }
