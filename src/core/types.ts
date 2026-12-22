/** CONTRATS PARTAGÉS. Propriété de l'intégrateur : les agents ne modifient pas ce fichier.
 * Unités : mètres, secondes, radians. Y vers le haut. Yaw 0 regarde -Z ; avant = (-sin yaw, 0, -cos yaw). */
import type * as THREE from 'three';
import type { EventBus } from './events';

export type Dir = 'up' | 'down' | 'left' | 'right';
export type HeroId = 'brenna' | 'oric' | 'sifa';
export type FoeKind = 'rodeur' | 'piocheur' | 'arbaletrier' | 'fouisseur' | 'enclume' | 'sonneur';
export type GateId = 'col' | 'galerie' | 'corniche';
export type LevelId = 'forge' | 'village';
export type WeaponId = 'arme_heros' | 'javelots' | 'braseros' | 'cor_de_brume' | 'chaines' | 'carreaux';
export type GiftId = 'souffle' | 'cuir_bouilli' | 'coeur' | 'pas_leger' | 'poing' | 'allonge';
export type UniqueId = 'lame_mere_fonte' | 'coulee_vive' | 'pluie_de_pointes';
export type NpcId = 'maud' | 'anselin' | 'lise' | 'tobin';
export type VillageEventId = 'marchand_ambulant' | 'blesse_du_col' | 'fete_du_feu';
export type Surface = 'stone' | 'snow' | 'wood' | 'metal' | 'dirt';

/** public/models/<id>.glb. Repère GLB : personnages debout, pieds à l'origine, regard vers +Z.
 * Armes : poignée à l'origine, lame vers +Y, tranchant vers +X. Arc : corde vers +Z. Bouclier : face vers +Z, poignée à l'origine. */
export type ModelId =
  | 'fps_arms' | 'w_epee' | 'w_bouclier' | 'w_marteau' | 'w_arc' | 'w_fleche' | 'w_dague' | 'w_javelot'
  | 'f_rodeur' | 'f_piocheur' | 'f_arbaletrier' | 'f_fouisseur' | 'f_enclume' | 'f_sonneur'
  | 'n_maud' | 'n_anselin' | 'n_lise' | 'n_tobin'
  | 'p_enclume' | 'p_coffre' | 'p_brasero' | 'p_soufflet' | 'p_tonneau' | 'p_charrette';
/** Clips fps_arms (os d'attache : 'weapon_r', 'shield_l'). */
export type ArmsClip = 'Idle' | 'Run' | 'Swing_Left' | 'Swing_Right' | 'Swing_Up' | 'Swing_Down' | 'Thrust' | 'Block' | 'Parry' | 'Stagger' | 'Bow_Draw' | 'Bow_Release' | 'Skill';
/** Clips des Sourds. Attack_A = coup normal, Attack_B = coup spécial (slam, bond, tir, circulaire). */
export type FoeClip = 'Idle' | 'Walk' | 'Back' | 'Side_L' | 'Side_R' | 'Run' | 'Attack_A' | 'Attack_B' | 'Hit' | 'Stagger' | 'Death';
/** Gestes à mains nues, au village. `forge` : marteau prêt, jusqu'au geste suivant. */
export type HeroGesture = 'reach' | 'warm' | 'drink' | 'forge' | 'strike' | 'rest';
export type NpcClip = 'Idle' | 'Talk';

export interface ModelInstance {
  root: THREE.Object3D;
  /** true tant que le GLB n'existe pas : volume de remplacement. */
  placeholder: boolean;
  clips: THREE.AnimationClip[];
  mixer: THREE.AnimationMixer;
  /** Fondu vers un clip ; sans effet s'il manque. `duration` étire le clip à cette durée. */
  play(name: string, o?: { fade?: number; loop?: boolean; duration?: number; restart?: boolean }): void;
  bone(name: string): THREE.Object3D | null;
}
export interface Assets {
  preload(ids: ModelId[], onProgress?: (k: number) => void): Promise<void>;
  /** Clone indépendant (squelette compris). */
  spawn(id: ModelId): ModelInstance;
}

export interface Settings {
  volume: number; music: number; sensitivity: number; fov: number;
  /** Balancement de la vue à la marche et à la course ; coupé par défaut, il donne la nausée à certains. */
  sway: boolean;
  shake: 0 | 0.5 | 1; blood: 'full' | 'reduced' | 'off'; quality: 'low' | 'medium' | 'high';
  damageNumbers: boolean; safeColors: boolean; swapMouse: boolean;
}

export interface Ctx {
  scene: THREE.Scene; camera: THREE.PerspectiveCamera; bus: EventBus; assets: Assets; settings: Settings;
  level: () => Level; player: () => PlayerSystem; foes: () => FoeSystem; stats: () => HeroStats;
  /** Aléa à graine : jamais Math.random() dans la logique de jeu. */
  rng: () => number;
}

export interface Level {
  id: LevelId; group: THREE.Group;
  spawn: { position: THREE.Vector3; yaw: number };
  gates: Partial<Record<GateId, THREE.Vector3[]>>;
  interactables: Interactable[];
  heightAt(x: number, z: number): number;
  surfaceAt(x: number, z: number): Surface;
  /** Pousse pos hors des murs et le garde dans les limites (XZ). */
  resolve(pos: THREE.Vector3, radius: number): void;
  /** Direction XZ normalisée à suivre pour aller de `from` à `to` en contournant les murs. */
  steer(from: THREE.Vector3, to: THREE.Vector3, out: THREE.Vector3): THREE.Vector3;
  lineOfSight(a: THREE.Vector3, b: THREE.Vector3): boolean;
  /** 0 = nuit noire, 1 = aube. */
  setDawn(k: number): void;
  update(dt: number, time: number): void;
  dispose(): void;
}
/** Choses du village avec lesquelles on interagit ; les suffixes numérotent les maisons, bancs et billes du plan. */
export type VillageSpot = 'portail' | 'puits' | 'foyer' | 'tableau' | 'enclume' | `banc:${number}` | `porte:${number}` | `bille:${number}`;
/** `prop` : objet à cacher une fois ramassé. */
export interface Interactable { id: NpcId | VillageSpot; label: string; position: THREE.Vector3; radius: number; prop?: THREE.Object3D; /** Place assise : où se poser et vers où regarder. */ seat?: { at: THREE.Vector3; yaw: number } }

/** Valeurs finales du héros, recalculées par la progression ; lues par le joueur. */
export interface HeroStats {
  hero: HeroId; maxHp: number; maxStamina: number; staminaRegen: number; armor: number; speed: number;
  damage: number; reach: number; swingTime: number; parryWindow: number; guardEfficiency: number;
  runCost: number; flaming: boolean; skillCooldown: number;
}

export type AttackKind = 'light' | 'heavy' | 'thrust' | 'arrow' | 'slam' | 'spin' | 'leap' | 'area';
export interface IncomingHit { amount: number; dir: Dir; kind: AttackKind; from: THREE.Vector3; sourceId: number; unblockable?: boolean }
export type HitResult = 'hit' | 'blocked' | 'parried' | 'dodged' | 'ignored';
export interface OutgoingHit {
  amount: number; dir: Dir; kind: AttackKind; point: THREE.Vector3; push: THREE.Vector3;
  source: 'hero' | 'arsenal'; stagger?: number; fear?: number; burn?: number; crit?: boolean;
}

export interface PlayerSystem {
  position: THREE.Vector3; velocity: THREE.Vector3; yaw: number; pitch: number; readonly eye: THREE.Vector3;
  hp: number; stamina: number; alive: boolean;
  guard: { up: boolean; dir: Dir; since: number }; exhausted: boolean;
  skill: { cooldown: number; active: number };
  /** Tension de l'arc, de 0 à 1 ; 0 quand il n'est pas bandé. */
  readonly draw: number;
  receiveHit(hit: IncomingHit): HitResult;
  heal(n: number): void;
  /** false : menus, cartes, dialogue. */
  setControl(on: boolean): void;
  setCombat(on: boolean): void;
  setHero(id: HeroId): void;
  teleport(p: THREE.Vector3, yaw: number): void;
  /** Poursuit la seule marche pendant un arrêt sur image, pour que la vue ne saccade pas. */
  coast(dt: number): void;
  update(dt: number, time: number): void;
  dispose(): void;
}

export interface Foe {
  readonly id: number; readonly kind: FoeKind; readonly position: THREE.Vector3;
  readonly radius: number; readonly height: number; readonly maxHp: number; hp: number; alive: boolean;
  /** Dégâts réellement infligés. */
  takeHit(h: OutgoingHit): number;
  /** Appelé après une parade réussie. */
  stagger(seconds: number): void;
}
export interface FoeSystem {
  readonly list: readonly Foe[]; aliveCount(): number;
  spawn(kind: FoeKind, at: THREE.Vector3, hardness?: number): Foe;
  near(p: THREE.Vector3, r: number): Foe[];
  /** Met les survivants en déroute (aube). */
  rout(): void; clear(): void;
  update(dt: number, time: number): void;
}
export interface WaveSpec { title: string; line: string; gates: GateId[]; groups: { kind: FoeKind; count: number; delay: number }[] }
export interface NightSpec { index: number; name: string; intro: string; hardness: number; waves: WaveSpec[]; boss?: FoeKind }
export interface NightDirector {
  start(n: NightSpec): void; stop(): void; update(dt: number, time: number): void;
  readonly state: 'idle' | 'respite' | 'wave' | 'boss' | 'dawn' | 'done'; readonly wave: number;
}

export interface Card { kind: 'weapon' | 'gift' | 'unique'; id: WeaponId | GiftId | UniqueId; name: string; text: string; level: number; lastSlot: boolean }
export interface RunState {
  level: number; xp: number; xpNext: number; gold: number; kills: number; time: number;
  weapons: { id: WeaponId; level: number; unique?: UniqueId; cooldown01: number }[];
  gifts: { id: GiftId; level: number }[]; rerolls: number; banishes: number;
}
export interface Progress {
  readonly run: RunState; readonly profile: Profile;
  startRun(hero: HeroId): void; endRun(won: boolean, night: number): NightReport;
  stats(): HeroStats; draw(): Card[]; pick(c: Card): void; reroll(): Card[] | null; banish(c: Card): Card[] | null;
  /** Armes automatiques de l'arsenal. */
  update(dt: number, time: number): void;
  shop(): ShopItem[]; buy(id: string): boolean; openChest(): ChestLoot | null; chestPrice(): number;
  villageEvent(): VillageEvent | null; resolveEvent(choice: number): string; save(): void;
  /** Avancement de l'avis accepté ; null hors nuit ou sans avis. */
  pledge?(): string | null;
}
export interface Profile { version: 1; gold: number; hero: HeroId; nightsWon: number; best: Record<number, number>; upgrades: Record<string, number>; gear: string[]; seenGuide: boolean; settings: Settings }
export interface ShopItem { id: string; name: string; text: string; price: number; level: number; max: number }
export interface ChestLoot { id: string; name: string; text: string; rarity: 'commun' | 'rare' | 'précieux' }
export interface VillageEvent { id: VillageEventId; speaker: string; text: string; choices: string[] }
export interface NightReport { won: boolean; night: number; time: number; kills: number; level: number; gold: number; record: boolean; hint?: string;
  /** Avis du tableau accepté avant la nuit. */ contract?: { text: string; done: boolean; gold: number } }

export type Screen = 'title' | 'hero' | 'nights' | 'play' | 'pause' | 'cards' | 'report' | 'settings' | 'dialog' | 'shop' | 'chest' | 'anvil';
/** Tout ce que l'interface peut demander au jeu. */
export interface GameActions {
  newGame(): void; chooseHero(h: HeroId): void; startNight(n: number): void; toVillage(): void; toTitle(): void;
  resume(): void; pause(): void; pick(c: Card): void; reroll(): void; banish(c: Card): void; closePanel(): void;
  applySettings(s: Partial<Settings>): void;
}
export interface Ui {
  show(s: Screen, data?: unknown): void; readonly screen: Screen;
  setLoading(k: number | null): void;
  update(dt: number): void;
}
export interface Fx { update(dt: number, time: number): void; clear(): void }
export interface Audio { unlock(): void; setMood(m: 'silence' | 'village' | 'calm' | 'combat' | 'boss' | 'dawn'): void; update(dt: number): void; applySettings(): void }
