/** Décors et rendu. Points d'entrée du contrat (docs/MODULES.md). */
import type * as THREE from 'three';
import type { Ctx, Level, LevelId, Settings } from '../core/types';
import { createForge } from './forge';
import { createVillage } from './village';
import { buildRenderer } from './render/renderer';

export function createLevel(id: LevelId, ctx: Ctx): Promise<Level> { return id === 'forge' ? createForge(ctx) : createVillage(ctx); }
export function createRenderer(dom: HTMLElement, settings: Settings): {
  renderer: THREE.WebGLRenderer; render(scene: THREE.Scene, camera: THREE.Camera, dt: number): void; resize(): void; applySettings(): void;
} { return buildRenderer(dom, settings); }
