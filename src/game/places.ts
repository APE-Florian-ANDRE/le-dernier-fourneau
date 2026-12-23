/** Lieu courant : chargement, préparation des shaders, libération complète. */
import * as THREE from 'three';
import type { Ctx, FoeKind, Level, LevelId, ModelId } from '../core/types';
import { FoeBody } from '../foes/body';
import { createLevel } from '../world';
// Identifiants absents de src/core : convertis une seule fois, là où ils servent.
import { haloSample, LOAF_MODEL, SLAG_MODEL } from './pickups';

export const MODELS: readonly ModelId[] = [
  'fps_arms', 'w_epee', 'w_bouclier', 'w_marteau', 'w_arc', 'w_fleche', 'w_dague', 'w_javelot',
  'f_rodeur', 'f_piocheur', 'f_arbaletrier', 'f_fouisseur', 'f_enclume', 'f_sonneur',
  'e_plaque', 'e_fers', 'e_hotte', 'e_fanion',
  'n_maud', 'n_anselin', 'n_lise', 'n_tobin',
  'p_enclume', 'p_coffre', 'p_brasero', 'p_soufflet', 'p_tonneau', 'p_charrette', 'p_mannequin', SLAG_MODEL, LOAF_MODEL,
];
/** Corps des Sourds : leur matière brûle et a donc son propre programme. */
const BODIES: Record<LevelId, readonly FoeKind[]> = { forge: ['rodeur', 'piocheur', 'arbaletrier', 'fouisseur', 'enclume', 'sonneur'], village: [] };
const WARM: Record<LevelId, readonly ModelId[]> = {
  forge: ['e_plaque', 'e_fers', 'e_hotte', 'e_fanion', 'w_javelot', 'w_fleche', 'p_brasero'],
  village: [],
};

export class Places {
  private level: Level | null = null;
  constructor(private readonly ctx: Ctx, private readonly renderer: THREE.WebGLRenderer) {}

  get id(): LevelId | null { return this.level?.id ?? null; }
  current(): Level {
    if (!this.level) throw new Error('Aucun lieu chargé');
    return this.level;
  }

  async load(id: LevelId, onProgress: (k: number) => void): Promise<void> {
    if (this.level?.id === id) return;
    this.unload();
    onProgress(0.15);
    const level = await createLevel(id, this.ctx);
    this.level = level;
    if (!level.group.parent) this.ctx.scene.add(level.group);
    onProgress(0.7);
    await this.warm(id, level);
    onProgress(1);
  }

  /** Compile les shaders pendant le chargement plutôt qu'à la première apparition d'un Sourd. */
  private async warm(id: LevelId, level: Level): Promise<void> {
    const extras = new THREE.Group();
    for (const m of WARM[id]) extras.add(this.ctx.assets.spawn(m).root);
    // Ces matières ne sont jamais libérées : le programme partagé reste en mémoire pour le premier Sourd de la nuit.
    for (const k of BODIES[id]) extras.add(new FoeBody(k, this.ctx.assets).root);
    if (id === 'forge') extras.add(this.instanced(SLAG_MODEL), this.instanced(LOAF_MODEL), haloSample());
    extras.position.copy(level.spawn.position);
    this.ctx.scene.add(extras);
    try {
      // Le jeu dessine dans une image intermédiaire linéaire, pas à l'écran : un programme préparé pour l'écran ne resservirait jamais.
      const old = this.renderer.getRenderTarget(), linear = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType });
      this.renderer.setRenderTarget(linear);
      let ready: Promise<unknown>;
      try { ready = this.renderer.compileAsync(this.ctx.scene, this.ctx.camera); } finally { this.renderer.setRenderTarget(old); linear.dispose(); }
      // Un pilote qui ne répond pas ne doit pas bloquer le chargement.
      await Promise.race([ready, new Promise((r) => { setTimeout(r, 6000); })]);
    } catch (e) { console.warn('[jeu] compilation anticipée impossible', e); }
    extras.removeFromParent();
  }

  /** Une matière instanciée a son propre programme : on la prépare sous la forme où les prises la dessinent. */
  private instanced(id: ModelId): THREE.Object3D {
    const { root } = this.ctx.assets.spawn(id), g = new THREE.Group();
    root.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) g.add(new THREE.InstancedMesh(m.geometry, m.material, 1)); });
    return g;
  }

  unload(): void {
    if (!this.level) return;
    this.level.group.removeFromParent();
    this.level.dispose();
    this.level = null;
    this.renderer.renderLists.dispose();
  }
}
