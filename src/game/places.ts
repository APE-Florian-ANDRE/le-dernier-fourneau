/** Lieu courant : chargement, préparation des shaders, libération complète. */
import * as THREE from 'three';
import type { Ctx, Level, LevelId, ModelId } from '../core/types';
import { createLevel } from '../world';

export const MODELS: readonly ModelId[] = [
  'fps_arms', 'w_epee', 'w_bouclier', 'w_marteau', 'w_arc', 'w_fleche', 'w_dague', 'w_javelot',
  'f_rodeur', 'f_piocheur', 'f_arbaletrier', 'f_fouisseur', 'f_enclume', 'f_sonneur',
  'e_plaque', 'e_fers', 'e_hotte', 'e_fanion',
  'n_maud', 'n_anselin', 'n_lise', 'n_tobin',
  'p_enclume', 'p_coffre', 'p_brasero', 'p_soufflet', 'p_tonneau', 'p_charrette', 'p_mannequin',
];
const WARM: Record<LevelId, readonly ModelId[]> = {
  forge: ['f_rodeur', 'f_piocheur', 'f_arbaletrier', 'f_fouisseur', 'f_enclume', 'f_sonneur', 'e_plaque', 'e_fers', 'e_hotte', 'e_fanion', 'w_javelot', 'w_fleche', 'p_brasero'],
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
    extras.position.copy(level.spawn.position);
    this.ctx.scene.add(extras);
    try {
      // Un pilote qui ne répond pas ne doit pas bloquer le chargement.
      await Promise.race([this.renderer.compileAsync(this.ctx.scene, this.ctx.camera), new Promise((r) => { setTimeout(r, 6000); })]);
    } catch (e) { console.warn('[jeu] compilation anticipée impossible', e); }
    extras.removeFromParent();
  }

  unload(): void {
    if (!this.level) return;
    this.level.group.removeFromParent();
    this.level.dispose();
    this.level = null;
    this.renderer.renderLists.dispose();
  }
}
