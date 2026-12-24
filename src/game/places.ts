/** Lieu courant : modèles, décor, préparation des shaders, libération complète. */
import { Ahead } from './ahead';
import * as THREE from 'three';
import { armsOf } from '../core/looks';
import { dropSkeletons, type AssetLibrary } from '../core/assets';
import type { Ctx, HeroId, Level, LevelId, Look, ModelId } from '../core/types';
import type { GameMode } from '../modes/mode';
import { createLevel } from '../world';
import { LOAF_MODEL, SLAG_MODEL } from './balance';

/** Le héros et ses armes, gardés d'un lieu à l'autre. */
const HERO: readonly ModelId[] = ['fps_arms', 'w_epee', 'w_bouclier', 'w_marteau', 'w_arc', 'w_fleche', 'w_dague', 'w_lance', 'w_grappin', 'w_maillon'];
/** Ce que chaque lieu montre, en plus : chargé en y allant, libéré en le quittant. Un modèle oublié ici s'affiche en volume de remplacement. */
export const MODELS: Readonly<Record<LevelId, readonly ModelId[]>> = {
  village: ['n_maud', 'n_anselin', 'n_lise', 'n_tobin', 'a_chien', 'a_corbeau', 'a_corbeau_vol', 'p_enclume', 'p_coffre', 'p_soufflet', 'p_tonneau', 'p_charrette', 'p_mannequin', 'p_ratelier', 'p_banniere', 'p_etal', 'p_brasero',
    'p_aieule', 'p_memorial', 'p_cairn', 'p_lanterne', 'p_ruban', 'p_wagonnet'],
  forge: [
    'f_rodeur', 'f_piocheur', 'f_arbaletrier', 'f_fouisseur', 'f_enclume', 'f_sonneur', 'f_bouclier', 'f_lanterne', 'e_plaque', 'e_fers', 'e_hotte', 'e_fanion',
    'w_javelot', 'p_enclume', 'p_brasero', 'p_soufflet', 'p_tonneau', 'p_charrette', SLAG_MODEL, LOAF_MODEL, 'p_terrier',
  ],
  arene: ['d_brenna', 'd_oric', 'd_sifa', 'd_ilse', 'p_gradin', 'p_banniere', 'p_gong', 'p_brasero', 'n_maud', 'n_anselin', 'n_lise', 'n_tobin'],
};

/** Ce que la première image doit déjà montrer. `dress` : le héros et son arme ; `draw` : une image complète, ombres et effets compris. */
export interface FirstLook { dress(): void; draw(): void }

/** Montre tout, même hors champ ou caché, et rend de quoi tout remettre. Les lampes gardent leur état : en changer le nombre
 * demanderait d'autres programmes que ceux du jeu. */
export function reveal(scene: THREE.Object3D): () => void {
  const was: [THREE.Object3D, boolean, boolean][] = [], empty: THREE.InstancedMesh[] = [];
  const walk = (o: THREE.Object3D, shown: boolean): void => {
    was.push([o, o.visible, o.frustumCulled]); shown &&= o.visible;
    o.visible = (o as THREE.Light).isLight ? shown : true; o.frustumCulled = false;
    // Une série vide ne se dessine pas du tout : un exemplaire suffit à la préparer.
    const lot = o as THREE.InstancedMesh;
    if (lot.isInstancedMesh && lot.count === 0) { lot.count = 1; empty.push(lot); }
    for (const c of o.children) walk(c, shown);
  };
  walk(scene, true);
  return () => { for (const [o, v, f] of was) { o.visible = v; o.frustumCulled = f; } for (const lot of empty) lot.count = 0; };
}

export class Places {
  private level: Level | null = null;
  private mode: GameMode<never> | null = null;
  private readonly ahead = new Ahead();
  constructor(private readonly ctx: Ctx, private readonly library: AssetLibrary, private readonly renderer: THREE.WebGLRenderer, private readonly first: FirstLook, private readonly worn: () => { hero: HeroId; look: Look | null }) {}

  get id(): LevelId | null { return this.level?.id ?? null; }
  current(): Level {
    if (!this.level) throw new Error('Aucun lieu chargé');
    return this.level;
  }

  /** Le lieu est là, et ressemble encore à la partie en cours. */
  holds(id: LevelId): boolean { return this.level?.id === id && !this.level.stale?.(); }

  /** Télécharge les modèles d'un lieu ; sans effet s'ils sont déjà là. */
  async fetch(id: LevelId, onProgress?: (k: number) => void): Promise<void> {
    await this.library.preload([...HERO, ...MODELS[id]], onProgress);
    const { hero, look } = this.worn(); if (look) await this.library.wear(armsOf(hero), look);
  }

  /** Le lieu quitté reste entier tant que les fichiers du suivant ne sont pas arrivés. */
  async load(mode: GameMode<never>, onProgress: (k: number) => void): Promise<void> {
    const id = mode.place;
    if (this.holds(id)) return;
    this.ahead.stop();
    await this.fetch(id, (k) => onProgress(0.05 + k * 0.45));
    this.unload(id);
    onProgress(0.55);
    const level = await createLevel(id, this.ctx);
    this.level = level; this.mode = mode;
    if (!level.group.parent) this.ctx.scene.add(level.group);
    onProgress(0.8);
    // Un essai manqué ne laisse pas un lieu à moitié prêt : le suivant repart de zéro.
    try { await this.warm(level, mode.prepare?.() ?? null); } catch (e) { this.unload(id); throw e; }
    onProgress(1);
    // Du village, on part surtout tenir la nuit.
    if (id === 'village') this.ahead.start(MODELS.forge.filter((m) => !MODELS.village.includes(m)));
  }

  /** Compile les shaders pendant le chargement plutôt qu'à la première apparition d'un Sourd. */
  private async warm(level: Level, extras: THREE.Object3D | null): Promise<void> {
    const { scene, camera } = this.ctx, loose = !camera.parent;
    if (loose) scene.add(camera);
    if (extras) { extras.position.copy(level.spawn.position); scene.add(extras); }
    try {
      this.first.dress();
      // Le jeu dessine dans une image intermédiaire linéaire, pas à l'écran : un programme préparé pour l'écran ne resservirait jamais.
      const old = this.renderer.getRenderTarget(), linear = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType });
      this.renderer.setRenderTarget(linear);
      let ready: Promise<unknown>;
      try { ready = this.renderer.compileAsync(scene, camera); } finally { this.renderer.setRenderTarget(old); linear.dispose(); }
      // Un pilote qui ne répond pas ne doit pas bloquer le chargement.
      await Promise.race([ready, new Promise((r) => { setTimeout(r, 6000); })]);
      // Compiler n'envoie ni textures, ni formes, ni ombres : sans cette image derrière l'écran de chargement, la première de la nuit gèle.
      const restore = reveal(scene);
      try { this.first.draw(); } finally { restore(); }
    } catch (e) { console.warn('[jeu] compilation anticipée impossible', e); }
    extras?.removeFromParent();
    if (loose) camera.removeFromParent();
  }

  private unload(next: LevelId): void {
    if (!this.level) return;
    const keep = new Set([...HERO, ...MODELS[next]]), { id } = this.level;
    this.mode?.release?.(); this.mode = null;
    this.level.group.removeFromParent();
    dropSkeletons(this.level.group);
    this.level.dispose();
    this.level = null;
    this.library.release(MODELS[id].filter((m) => !keep.has(m)));
    const { hero, look } = this.worn(); this.library.strip(armsOf(hero), look);
    this.renderer.renderLists.dispose();
  }
}
