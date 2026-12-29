/** Ce qu'une façon de jouer doit au jeu, et ce que le jeu lui prête. */
import type { Audio, Ctx, Foe, FoeSystem, GameActions, HeroStats, LevelId, NightSpec, Progress, Ui } from '../core/types';
import type { Overlay } from '../game/overlay';
import type { PointerLock } from '../game/pointer';
import type { GameProgress } from '../game/progress';
import type { Band } from '../game/band';
import type { Timers } from '../game/timers';
import type { PhotoCam } from '../game/photo';
import type { TimeWarp } from '../game/timewarp';
import type { Trek } from '../game/trek';

/** `essai` : l'exercice contre un Sourd. `route` : à pied, sur le chemin ou dans une arène au calme. */
export type ModeId = 'village' | 'route' | 'night' | 'duel' | 'essai';
export type Phase = 'loading' | 'title' | 'report' | ModeId;
export type Mood = Parameters<Audio['setMood']>[0];

/** Le contrat Ui, plus ce que seule la boucle de jeu sait. */
export interface GameUi extends Ui {
  /** En pleine vague, la touche G ferait venir le groupe suivant. À appeler au changement seulement. */
  callNext?(on: boolean): void;
  /** À pied, hors du village et hors d'une nuit : ni vagues, ni flèches. */
  road?(on: boolean): void;
  /** Prépare l'affichage de combat derrière l'écran de chargement. Sans effet après la première fois. */
  rehearse?(): Promise<void>;
}
export type UiFactory = (root: HTMLElement, ctx: Ctx, progress: Progress, actions: GameActions) => GameUi;

/** `onFoot` : on y est déjà, sans fondu ni nouvelle place. */
export interface NightOrder { spec: NightSpec; onFoot: boolean }
/** `back` : on rentre d'une nuit. */
export interface VillageOrder { back: boolean; onFoot: boolean; /** On remonte de la Fosse : au pied de son escalier, tourné vers le jour. */ pit?: boolean }
/** `from` : le lieu quitté ; null, on n'a pas bougé. `lost` : la nuit vient d'être perdue ou abandonnée ici, le feu peut se rallumer. */
export interface RoadOrder { from: LevelId | null; lost?: boolean; /** Expédition : le feu d'ici tient, celui-là vient ensuite. */ halt?: NightSpec; /** On sort d'un exercice : rien n'est perdu. */ drill?: boolean }

/** `O` : ce qu'on demande en entrant (la nuit choisie, l'adversaire…). Un mode vit jusqu'à la fermeture du jeu ; ses écouteurs vérifient `host.phase`. */
export interface GameMode<O = void> {
  readonly id: ModeId;
  /** Lieu où cette demande se joue. */
  placeOf(order: O): LevelId;
  /** Écrans derrière lesquels le lieu continue de vivre. */
  readonly live: ReadonlySet<string>;
  /** Quelqu'un d'autre partage ce temps : aucun ralenti ne s'y applique. L'arrêt sur image reste. */
  readonly shared?: boolean;
  /** Adversaires que voient héros, HUD et sons ; personne par défaut. */
  readonly foes?: FoeSystem;
  /** Fiche du héros propre à ce mode ; sinon celle de la progression. */
  stats?(): HeroStats;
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
  readonly lock: PointerLock; readonly overlay: Overlay; readonly timers: Timers; readonly warp: TimeWarp; /** Caméra libre : mode photo, film d'un duel. */ readonly photo: PhotoCam;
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
  /** Change de mode sur place, dans l'image : ni écran, ni fondu, ni pose. Le code du mode est déjà là. */
  slip(id: ModeId, order?: unknown): void;
  /** Charge le code d'un mode sans y entrer. */ need(id: ModeId): Promise<unknown>;
  /** But, lieu voisin et passages. */ readonly trek: Trek;
  /** Sourds, prises et arsenal ; null tant qu'aucune nuit n'a été préparée. */ readonly band: Band | null;
  /** Tenu une fois le voyage en cours achevé. */
  idle(): Promise<void>;
  openArena(): void;
}

/** Personne en face. */
export const NOBODY: FoeSystem = {
  list: [], aliveCount: () => 0, near: () => [], rout: () => undefined, clear: () => undefined, update: () => undefined,
  spawn: (): Foe => { throw new Error('Aucun adversaire ici'); },
};
