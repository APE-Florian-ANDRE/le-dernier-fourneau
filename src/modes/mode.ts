/** Ce qu'une façon de jouer doit au jeu, et ce que le jeu lui prête. */
import type * as THREE from 'three';
import type { Audio, Ctx, Foe, FoeSystem, GameActions, HeroStats, LevelId, Progress, Ui } from '../core/types';
import type { Overlay } from '../game/overlay';
import type { PointerLock } from '../game/pointer';
import type { GameProgress } from '../game/progress';
import type { Timers } from '../game/timers';
import type { TimeWarp } from '../game/timewarp';

/** `essai` : l'exercice contre un Sourd. */
export type ModeId = 'village' | 'night' | 'duel' | 'essai';
export type Phase = 'loading' | 'title' | 'report' | ModeId;
export type Mood = Parameters<Audio['setMood']>[0];

/** Le contrat Ui, plus ce que seule la boucle de jeu sait. */
export interface GameUi extends Ui {
  /** En pleine vague, la touche G ferait venir le groupe suivant. À appeler au changement seulement. */
  callNext?(on: boolean): void;
  /** Prépare l'affichage de combat derrière l'écran de chargement. Sans effet après la première fois. */
  rehearse?(): Promise<void>;
}
export type UiFactory = (root: HTMLElement, ctx: Ctx, progress: Progress, actions: GameActions) => GameUi;

/** `O` : ce qu'on demande en entrant (la nuit choisie, l'adversaire…). Un mode vit jusqu'à la fermeture du jeu ; ses écouteurs vérifient `host.phase`. */
export interface GameMode<O = void> {
  readonly id: ModeId;
  readonly place: LevelId;
  /** Écrans derrière lesquels le lieu continue de vivre. */
  readonly live: ReadonlySet<string>;
  /** Quelqu'un d'autre partage ce temps : aucun ralenti ne s'y applique. L'arrêt sur image reste. */
  readonly shared?: boolean;
  /** Adversaires que voient héros, HUD et sons ; personne par défaut. */
  readonly foes?: FoeSystem;
  /** Fiche du héros propre à ce mode ; sinon celle de la progression. */
  stats?(): HeroStats;
  /** Modèles du lieu chargés : construit ce qui en dépend. Rend de quoi préparer les programmes de rendu avant la première apparition. */
  prepare?(): THREE.Object3D | null;
  /** On change de lieu : rend tout ce qui tient à ses modèles, qui vont être libérés. */
  release?(): void;
  enter(order: O): void;
  leave(): void;
  /** Un pas de simulation, entre le héros et le décor. */
  step(dt: number, time: number): void;
  /** Une fois par image vivante, après les pas ; `real` en secondes réelles. */
  late?(real: number): void;
  /** Une fois par image, quel que soit l'écran. */
  pulse?(): void;
  /** Pendant la phase `report` : le décor continue derrière le bilan. */
  after?(real: number, time: number): void;
  key?(code: string): void;
  /** Partir maintenant passerait par un bilan : l'affiche et rend true. `closing` : la page se ferme. */
  settle?(closing: boolean): boolean;
  mood(): Mood;
}

export interface GameHost {
  readonly ctx: Ctx; readonly progress: GameProgress; readonly ui: GameUi;
  readonly lock: PointerLock; readonly overlay: Overlay; readonly timers: Timers; readonly warp: TimeWarp;
  phase: Phase;
  /** Un changement de lieu est en cours. */
  readonly busy: boolean;
  /** Pose le héros, soigné, au point de départ du lieu. */
  place(combat: boolean): void;
  setControl(on: boolean): void;
  resume(): void;
  closePanel(): void;
  /** Change de mode, donc de lieu, puis y entre. false : un autre voyage est en cours, rien n'a bougé. */
  go(id: ModeId, order?: unknown): Promise<boolean>;
  /** Tenu une fois le voyage en cours achevé. */
  idle(): Promise<void>;
  openArena(): void;
}

/** Personne en face. */
export const NOBODY: FoeSystem = {
  list: [], aliveCount: () => 0, near: () => [], rout: () => undefined, clear: () => undefined, update: () => undefined,
  spawn: (): Foe => { throw new Error('Aucun adversaire ici'); },
};
