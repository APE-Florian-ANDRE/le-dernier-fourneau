/** Les Sourds et ce qui va avec : prises, arsenal, échantillons de rendu. Une bande par partie, prête dès que le chemin ou une arène de nuit l'est. */
import * as THREE from 'three';
import type { Ctx, FoeKind, ModelId } from '../core/types';
import { createFoes, FoeBody, type Foes } from '../foes';
import { Arsenal } from './arsenal';
import { haloSample, LOAF_MODEL, Pickups, SLAG_MODEL } from './pickups';
import type { GameProgress } from './progress';

/** Corps des Sourds : leur matière brûle et a donc son propre programme. */
export const BODIES: readonly FoeKind[] = ['rodeur', 'piocheur', 'arbaletrier', 'fouisseur', 'enclume', 'sonneur', 'bouclier', 'lanterne'];
const WARM: readonly ModelId[] = ['e_plaque', 'e_fers', 'e_hotte', 'e_fanion', 'w_javelot', 'w_fleche', 'p_brasero', 'p_terrier', 'p_bloc'];

export class Band {
  readonly foes: Foes;
  pickups: Pickups | null = null;
  /** Gardés jusqu'au départ : le programme partagé reste en mémoire pour le premier Sourd de la nuit. */
  private samples: FoeBody[] = [];
  private extras: THREE.Group | null = null;
  /** Ceux du chemin, qui vit plus longtemps que l'arène voisine. */ private scouts: FoeBody[] | null = null;
  private silent = false;
  constructor(private readonly ctx: Ctx, private readonly progress: GameProgress) { this.foes = createFoes(ctx); }
  /** Ses modèles sont là : on peut faire paraître un Sourd. */
  get ready(): boolean { return this.pickups !== null || this.scouts !== null; }

  /** Le chemin est chargé : ses Sourds peuvent paraître, sans attendre l'arène vers laquelle on marche. */
  scout(kinds: readonly FoeKind[]): THREE.Object3D {
    const group = new THREE.Group(); this.scouts = kinds.map((k) => new FoeBody(k, this.ctx.assets)); for (const b of this.scouts) group.add(b.root); return group;
  }
  /** Le chemin s'en va, ses modèles avec lui : aucun corps en réserve ne doit s'en servir encore. */
  recall(): void { for (const b of this.scouts ?? []) b.dispose(); this.scouts = null; if (this.pickups) this.foes.drain(); else this.foes.release(); }

  /** Modèles chargés : construit ce qui en dépend, et rend de quoi préparer le rendu avant la première apparition. */
  prepare(kinds: readonly FoeKind[] = BODIES): THREE.Object3D {
    const { ctx, progress } = this, { assets } = ctx, extras = this.extras = new THREE.Group();
    this.pickups = new Pickups(ctx, (xp) => progress.addXp(xp)); this.pickups.mute = this.silent;
    progress.arm(new Arsenal(ctx, progress.run));
    for (const m of WARM) { const { root } = assets.spawn(m); if (m === 'p_terrier') root.traverse((o) => { o.receiveShadow = true; o.castShadow = false; }); extras.add(root); }
    if (kinds.includes('fondeuse') || this.ctx.chosen?.()['maud_6'] === 0) extras.add(assets.spawn('p_coulee').root);
    this.samples = kinds.map((k) => new FoeBody(k, assets)); if (this.ctx.guest?.()) this.samples.push(new FoeBody('piocheur', assets, 'n_mathurin'));
    for (const b of this.samples) extras.add(b.root);
    // Une matière instanciée a son propre programme : on la prépare sous la forme où les prises la dessinent.
    for (const id of [SLAG_MODEL, LOAF_MODEL] as const) assets.spawn(id).root.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) extras.add(new THREE.InstancedMesh(m.geometry, m.material, 1)); });
    // Les prises elles-mêmes aussi : posées tout de suite dans la scène du jeu, elles y compileraient leurs programmes sous les yeux du joueur. Elles la rejoignent d'elles-mêmes au premier pas de la nuit.
    extras.add(haloSample(), this.pickups.group);
    return extras;
  }
  /** L'arène s'en va : rend tout ce qui tient à ses modèles. Ceux de la route gardent les leurs, et restent debout. */
  release(): void {
    if (this.scouts) this.foes.drain(); else this.foes.release();
    this.progress.arm(null);
    this.pickups?.dispose(); this.pickups = null;
    // Les échantillons ont pu être dessinés pendant le chargement : leurs tampons partent avec eux.
    this.extras?.traverse((o) => { if (o instanceof THREE.InstancedMesh) { o.dispose(); o.geometry.dispose(); (o.material as THREE.Material).dispose(); } });
    for (const b of this.samples) b.dispose();
    this.samples = []; this.extras = null;
  }
  /** Sourds de la route : ils tombent sans rien laisser. Hors d'une nuit, la progression ne compte déjà ni or, ni quête, ni carnet. */
  quiet(on: boolean): void { this.silent = on; if (this.pickups) this.pickups.mute = on; }
  /** Plus personne debout, plus rien au sol. */
  tidy(): void { this.quiet(false); this.foes.clear(); this.pickups?.clear(); }
}
