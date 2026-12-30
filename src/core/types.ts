/** CONTRATS PARTAGÉS. Propriété de l'intégrateur : les agents ne modifient pas ce fichier.
 * Unités : mètres, secondes, radians. Y vers le haut. Yaw 0 regarde -Z ; avant = (-sin yaw, 0, -cos yaw). */
import type { Shown } from './wary';
import type { Works } from './works';
import type { WeatherId } from './weather';
import type { Keys } from './controls';
import type * as THREE from 'three';
import type { DuelReport, DuelMode, NetState, RivalView, CupDoor, ReplayActions } from './duel';
import type { EventBus } from './events';
import type { SkyState } from './sky';

export type Dir = 'up' | 'down' | 'left' | 'right';
export type HeroId = 'brenna' | 'oric' | 'sifa' | 'ilse';
/** Parure d'arène : les mêmes armes dans une autre matière. public/models/parures/<arme>_<parure>_{color,orm,emit}.webp */
export type Look = 'bleui' | 'airain' | 'braise';
/** Ce que fait une arme gravée au nom d'une espèce (`game/gravure.ts`). */
export type GraveHow = 'effroi' | 'moisson' | 'deroute';
export interface Grave { kind: FoeKind; how: GraveHow }
export type FoeKind = 'rodeur' | 'piocheur' | 'arbaletrier' | 'fouisseur' | 'enclume' | 'sonneur' | 'bouclier' | 'lanterne' | 'fondeuse';
export type GateId = 'col' | 'galerie' | 'corniche';
/** Arènes de nuit : une par nuit, toutes au bout du chemin de la montagne. */
export type NightPlace = 'forge' | 'neige' | 'sape' | 'fonte' | 'cloche';
export type LevelId = 'village' | 'chemin' | 'arene' | NightPlace;
/** Passages d'un lieu à l'autre, à pied (core/route.ts). */
export type DoorId = 'portail' | NightPlace;
/** Ceux que l'on croise sur la route ; Lise et Tobin gardent leurs modèles du village. */
/** Qui peut recevoir la clé de la maison de l'entrée. */
export type TenantId = 'aubin' | 'mathurin' | 'thecle';
export type WayfarerId = 'hughes' | 'thecle' | 'lise' | 'tobin' | 'aubin' | 'mathurin' | 'blaise' | 'releve';
export type WeaponId = 'arme_heros' | 'javelots' | 'braseros' | 'cor_de_brume' | 'chaines' | 'carreaux';
/** Arme de l'arsenal que l'on peut commander, et le geste qui la fait partir. */
export type OrderId = Exclude<WeaponId, 'arme_heros'>; export type Signal = 'parade' | 'esquive' | 'mort';
export type GiftId = 'souffle' | 'cuir_bouilli' | 'coeur' | 'pas_leger' | 'poing' | 'allonge';
export type UniqueId = 'lame_mere_fonte' | 'coulee_vive' | 'pluie_de_pointes' | 'cor_des_profondeurs' | 'ronde_de_fer' | 'tir_de_barrage';
export type NpcId = 'maud' | 'anselin' | 'lise' | 'tobin';
/** Voisins sortis de chez eux à mesure que le village se relève : on leur parle, ils n'ont ni quête ni boutique. */
export type NeighbourId = 'bremond' | 'odile';
export type FolkId = NpcId | NeighbourId;
export type VillageEventId = 'marchand_ambulant' | 'blesse_du_col' | 'fete_du_feu';
export type Surface = 'stone' | 'snow' | 'wood' | 'metal' | 'dirt';

/** public/models/<id>.glb. Repère GLB : personnages debout, pieds à l'origine, regard vers +Z.
 * Armes : poignée à l'origine, lame vers +Y, tranchant vers +X. Arc : corde vers +Z. Bouclier : face vers +Z, poignée à l'origine. */
export type ModelId =
  | 'fps_arms' | 'w_epee' | 'w_bouclier' | 'w_marteau' | 'w_arc' | 'w_fleche' | 'w_dague' | 'w_javelot' | 'w_lance' | 'w_grappin' | 'w_maillon'
  | 'f_rodeur' | 'f_piocheur' | 'f_arbaletrier' | 'f_fouisseur' | 'f_enclume' | 'f_sonneur' | 'f_bouclier' | 'f_lanterne' | 'f_fondeuse' | 'p_coulee'
  /** Héros vus de l'extérieur, pour l'arène : mêmes armes w_*, tenues par les os 'weapon_r' et 'shield_l'. */
  | 'd_brenna' | 'd_oric' | 'd_sifa' | 'd_ilse'
  | 'p_gradin' | 'p_banniere' | 'p_gong'
  | 'n_maud' | 'n_anselin' | 'n_lise' | 'n_tobin'
  /** Croisés sur la route, et la bourse perdue. */
  | 'n_hughes' | 'n_thecle' | 'p_bourse' | 'p_ferraille' | 'p_cuir' | 'p_resine' | 'p_sac' | `p_${CurioId}` | 'n_odile' | 'n_bremond' | 'n_aubin' | 'n_mathurin' | 'n_blaise' | 'p_masque' | 'p_role' | 'p_fer' | 'p_fleche' | 'p_croc' | 'p_pioche' | 'p_visage' | 'p_lettre' | 'p_lampe_mine' | 'p_lampe_guet' | 'p_besace' | 'p_longe' | 'p_clarine' | 'p_tronc' | 'p_pas' | 'p_chiffon' | 'p_conseil' | 'p_caillou' | 'p_fournee'
  /** Pièces que l'on frappe : trappe de la nuit 3, cloche de la nuit 5. */
  | 'p_trappe' | 'p_cloche'
  /** Bêtes du village ; le corbeau a un corps posé et un corps en vol. */
  | 'a_chien' | 'a_corbeau' | 'a_corbeau_vol'
  /** Attributs d'élite, attachés à l'os « chest » (repère de l'os, mètres). */
  | 'e_plaque' | 'e_fers' | 'e_hotte' | 'e_fanion'
  /** Marques des choix du héros, nouées à ses bras ou serrées sur son arme. */
  | 'm_bande' | 'm_ruban' | 'm_bracelet' | 'm_braise' | 'm_virole'
  | 'p_mannequin' | 'p_enclume' | 'p_coffre' | 'p_brasero' | 'p_soufflet' | 'p_tonneau' | 'p_charrette' | 'p_ratelier' | 'p_etal'
  /** Ouvrages laissés au village par les réponses du héros. */
  | 'p_aieule' | 'p_poche' | 'p_memorial' | 'p_cairn' | 'p_lanterne' | 'p_ruban' | 'p_wagonnet' | 'p_glas' | 'p_traineau' | 'p_seau' | 'p_seau_plein' | 'p_pot_braises' | 'p_feu_guet' | 'p_chantier' | 'p_moule' | 'p_tambour' | 'p_jalon' | 'p_nid'
  /** Terrier que le Fouisseur ouvre en sortant du sol. */
  | 'p_terrier'
  /** Prises au sol : éclat de scorie et miche. */
  | 'p_scorie' | 'p_miche'
  /** Bloc de corniche, par les nuits de neige. */
  | 'p_bloc';
/** Clips fps_arms (os d'attache : 'weapon_r', 'shield_l'). */
export type ArmsClip = 'Idle' | 'Run' | 'Swing_Left' | 'Swing_Right' | 'Swing_Up' | 'Swing_Down' | 'Thrust' | 'Block' | 'Parry' | 'Stagger' | 'Bow_Draw' | 'Bow_Release' | 'Skill';
/** Clips des duellistes d_*. Mêmes noms que les Sourds pour la marche. Shove, Dodge : gestes courts. */
export type DuelistClip = 'Idle' | 'Walk' | 'Back' | 'Side_L' | 'Side_R' | 'Run' | 'Swing_Left' | 'Swing_Right' | 'Swing_Up' | 'Swing_Down' | 'Thrust' | 'Guard_Left' | 'Guard_Right' | 'Guard_Up' | 'Guard_Down' | 'Parry' | 'Shove' | 'Stagger' | 'Dodge' | 'Bow_Draw' | 'Bow_Release' | 'Skill' | 'Salute' | 'Victory' | 'Defeat' | 'Death';
/** Clips des Sourds. Attack_A = coup normal, Attack_B = coup spécial (slam, bond, tir, circulaire). */
export type FoeClip = 'Idle' | 'Walk' | 'Back' | 'Side_L' | 'Side_R' | 'Run' | 'Attack_A' | 'Attack_B' | 'Draw' | 'Hit' | 'Stagger' | 'Death'
  /** Facultatifs : le jeu se rabat sur les précédents. Entrance : arrivée du chef ou d'un élite. Executed : achevé. */
  | 'Death_B' | 'Death_C' | 'Entrance' | 'Executed' | /** Mathurin, au feu ; et quand il salue. */ 'Warm' | 'Greet' | /** Il en retient un. */ 'Hold' | /** Il ne se bat plus : l'arme au sol, la tête basse. */ 'Yield' | /** Assis dans la neige, la lame à côté. */ 'Sit' | /** Il refait une garde. */ 'Parry';
/** Gestes à mains nues, au village. `forge` : marteau prêt, jusqu'au geste suivant. */
export type HeroGesture = 'reach' | 'warm' | 'drink' | 'forge' | 'strike' | 'rest';
/** Gestes arme en main, sans effet sur les règles ; tout ordre du joueur les coupe aussitôt. */
export type HeroEmote = 'unsheathe' | 'inspect' | 'salute' | 'victory' | 'defeat';
/** Work : métier. Greet : salue au retour. Give : remet une récompense. Cheer : public de l'arène. Walk : en chemin. */
export type NpcClip = 'Idle' | 'Walk' | 'Talk' | 'Work' | 'Greet' | 'Give' | 'Cheer';

export interface ModelInstance {
  root: THREE.Object3D;
  /** true tant que le GLB n'existe pas : volume de remplacement. */
  placeholder: boolean;
  clips: THREE.AnimationClip[];
  mixer: THREE.AnimationMixer;
  /** Fondu vers un clip ; sans effet s'il manque. `duration` étire le clip à cette durée. */
  play(name: string, o?: { fade?: number; loop?: boolean; duration?: number; restart?: boolean; /** Part du geste déjà faite. */ from?: number }): void;
  bone(name: string): THREE.Object3D | null;
}
export interface Assets {
  preload(ids: ModelId[], onProgress?: (k: number) => void): Promise<void>;
  /** Clone indépendant (squelette compris). */
  spawn(id: ModelId): ModelInstance;
  /** Télécharge une parure pour ces armes. N'échoue jamais : à défaut, l'arme garde sa matière. */
  wear(ids: readonly ModelId[], look: Look): Promise<void>;
  /** Pose une parure déjà là sur un exemplaire ; false si elle n'y est pas encore. */
  coat(root: THREE.Object3D, id: ModelId, look: Look): boolean;
}

export interface Settings {
  volume: number; music: number; /** Vent, feux et bruits du lieu. */ ambience: number; sensitivity: number;
  /** Le temps passe au village et pendant la nuit ; coupé : toujours la même lumière. */ hours: boolean; /** Le temps change d'une nuit à l'autre ; coupé : toujours l'air d'origine. */ weather: boolean; fov: number;
  /** Balancement de la vue à la marche et à la course ; coupé par défaut, il donne la nausée à certains. */
  sway: boolean;
  shake: 0 | 0.5 | 1; blood: 'full' | 'reduced' | 'off'; quality: 'low' | 'medium' | 'high';
  damageNumbers: boolean; safeColors: boolean; swapMouse: boolean;
  /** Touches changées par le joueur ; vide : celles d'origine (core/controls.ts). */ keys: Keys;
  /** Manette : vitesse du regard, haut et bas inversés, vibrations. */ padLook: number; padInvert: boolean; rumble: boolean;
  /** Arène en ligne : adresse du serveur (ws:// ou wss://, vide : hors ligne) et nom affiché. */
  server: string; name: string;
  /** Langue des textes affichés (src/langue). */ language: 'fr' | 'en';
}

export interface Ctx {
  scene: THREE.Scene; camera: THREE.PerspectiveCamera; bus: EventBus; assets: Assets; settings: Settings;
  level: () => Level; player: () => PlayerSystem; foes: () => FoeSystem; stats: () => HeroStats;
  /** Aléa à graine : jamais Math.random() dans la logique de jeu. */
  rng: () => number;
  /** Règles de la nuit en cours, serments compris. À lire par `modsOf(ctx)` (core/mods.ts), neutre par défaut. */
  mods?: () => NightMods;
  /** Nuits tenues : le village s'en ressent. Absent, il est entièrement relevé. */
  won?: () => number;
  /** Heure du village, de 0 à 24. */ hour?: () => number;
  /** Temps qu'il fait ; absent : calme. */ weather?: () => WeatherId;
  /** Réponses données aux personnages (game/choices.ts) : le village en garde la trace. */
  chosen?: () => Readonly<Record<string, number | undefined>>;
  /** Ouvrages bâtis dans les arènes ; null au défi du jour, où tous les lieux se valent. */ works?: () => Works | null;
  /** Qui habite la maison de l'entrée. */ tenant?: () => TenantId | null; /** Sa clé attend sur la porte. */ keyed?: () => boolean; /** La caisse des avis a disparu, et l'on cherche encore. */ inquiry?: () => boolean; /** La table du conseil : cailloux de la jatte noire, puis de la claire ; null : rangée. */ council?: () => readonly [number, number] | null; /** Ce que le feu a laissé de la charrette et des tonneaux ; null : il n'a pas pris. */ ashes?: () => readonly [0 | 1 | null, 0 | 1 | null] | null;
  /** Les Sourds sont dans le village : chacun se met près du feu, sauf Maud si on lui a confié la forge. */ alarm?: () => AlarmWay | null; /** Le soufflet et le grand coffre sont encore à terre. */ broken?: () => readonly [boolean, boolean];
  /** Qui attend le héros au puits, en ce moment. */ meeting?: () => FolkId | null;
  /** Tirage donné à une partie qui n'en a pas. Absent : toutes se ressemblent, comme aux essais. */ lot?: () => number;
  /** Celui qui attend sur le chemin et celui que l'on mène : leurs corps doivent être là. Vide s'il n'y a personne. */ relay?: () => readonly { hero: HeroId; look: Look | null }[];
  /** Un guetteur peut se tenir sur le chemin : son modèle doit être là. */ spied?: () => boolean; /** Une besace peut être posée dans une arène, et sa lampe la nuit d'après, ou la lampe seule. Une arène se prépare d'avance : on voit une nuit plus loin. */ watchman?: () => 'besace' | 'lampe' | null; /** Hughes peut y être emmené, ou sa longe y est tendue. */ tether?: () => 'rapt' | 'longe' | null; /** Une cloche peut y passer, sur un dos. */ belled?: () => boolean;
  /** Un homme sans masque peut entrer cette nuit : son modèle doit être là. */ guest?: () => boolean;
  /** Ce que les Sourds savent du héros, une fois son nom donné au village ; null avant, et au défi du jour. */ renown?: () => Renown | null;
  /** Il sait quand crier : les Fouisseurs sortent de terre en chancelant. */ heard?: () => boolean;
  /** Abattre celui qui s'est arrêté n'empêche plus les autres de s'arrêter. */ forgiven?: () => boolean;
  /** Le premier entré de chaque vague attend le coup du héros. */ saluted?: () => boolean;
  /** Vorgar peut plier le genou cette nuit. */ kneels?: () => boolean; /** Ce qu'il est devenu, et donc comment les siens montent. */ bell?: () => BellRule | null;
  /** La glace a fermé le puits, ce matin. */ iced?: () => boolean;
  /** Tobin s'est caché au bout d'une piste : de quel côté. */ strayed?: () => 0 | 1 | null; /** Qui marche en dormant vers le portail, en ce moment. */ dreamer?: () => FolkId | null; /** Ce que les Sourds ont entendu au portail. */ knock?: () => KnockRule | null;
  /** Vague que l'on peut rappeler au bout de cette nuit ; null presque toujours. */ recall?: (night: number) => { wave: WaveSpec; title: string; line: string } | null;
}

/** Derrière le portail : on les a laissés recevoir une réponse, ou l'on a ramené qui frappait. */
export type KnockRule = 'repondu' | 'ramene';
/** Vorgar à genoux : frappé, laissé libre, ou prié de sonner la relève. */
export type BellRule = 'abattu' | 'parti' | 'sonne';

/* ---------- défi ---------- */
/** Serments : malus choisis au registre avant la nuit. Chaque rang vaut des points de ferveur, donc des récompenses. */
export type OathId = 'fonte' | 'tranchant' | 'hate' | 'meute' | 'elites' | 'disette' | 'fragile' | 'relache';
export type Oaths = Partial<Record<OathId, number>>;
export interface OathView { id: OathId; name: string; /** Effet au rang courant, ou au premier rang s'il vaut 0. */ text: string; rank: number; max: number; heat: number }
/** Multiplicateurs, 1 = neutre, sauf mention contraire. */
export interface NightMods {
  /** Points de ferveur, 0 = nuit ordinaire. */ heat: number;
  foeHp: number; foeDamage: number; foeSpeed: number; /** Durée des annonces. */ windup: number; /** Nombre d'ennemis par groupe. */ count: number;
  /** Ajout au nombre d'attaquants simultanés. */ attackers: number;
  /** Probabilité d'élite, 0 à 1. */ eliteChance: number;
  respite: number; food: number; healing: number; heroHp: number; stamina: number;
  gold: number; xp: number;
  /** Défi du jour : graine des tirages (cartes, élites, entrées). Absente, tout se tire au hasard. */ seed?: number;
}
/** Exercice : comment le héros a répondu à un coup. */
export type Answer = 'parade' | 'garde' | 'esquive' | 'ecart' | 'travers' | 'touche';
/** Page du carnet : Sourds abattus de nuit, exercice réussi. */
export interface FoeNote { slain: number; learned: boolean }
/** Défi du jour, tiré de la date. */
export interface DailyPlan { day: number; night: number; oaths: Oaths; seed: number }
/** Essais du jour `day` : meilleur temps (0 : pas encore tenu), vagues tenues. `paid` : dernier jour payé ; `held` : défis tenus en tout. */
export interface DailyRecord { day: number; tries: number; time: number; waves: number; paid: number; held: number }
export interface DailyView { night: number; oaths: OathView[]; heat: number; /** Heures avant le suivant. */ hours: number; gold: number; shards: number; tries: number; time: number; waves: number; paid: boolean }
export interface NightOutcomeDaily { tries: number; waves: number; /** Gain du défi, à la première réussite du jour. */ gold: number; shards: number }
/** Traits des élites : cuirassé (encaisse), enragé (rapide), ardent (éclate à la mort), meneur (renforce ses voisins). */
export type EliteId = 'cuirasse' | 'enrage' | 'ardent' | 'meneur';

/* ---------- équipement ---------- */
export type GearSlot = 'arme' | 'torse' | 'mains' | 'ceinture' | 'pieds' | 'talisman';
export type GearSetId = 'fondeur' | 'guetteur' | 'sourd';
/** Trouvailles sans usage : elles se vendent, au bon prix à une seule personne. */
export type CurioId = 'boussole' | 'cle' | 'cheval' | 'medaille' | 'poincon' | 'rouleau';
/** Ce que l'on ramasse sur le chemin, et dont Maud fait des pièces. */
export type Matter = 'fer' | 'cuir' | 'resine';
export type Matters = Record<Matter, number>;
export interface RecipeView { id: string; name: string; text: string; slot: GearSlot; rarity: ChestLoot['rarity']; need: Matters; gold: number; /** De quoi la forger, or compris. */ ready: boolean }
export interface GearView {
  id: string; slot: GearSlot; name: string; text: string; rarity: ChestLoot['rarity']; set?: GearSetId;
  owned: boolean; equipped: boolean; level: number; max: number;
  /** Prix du niveau suivant ; null au maximum ou si la pièce n'est pas possédée. */
  cost: { gold: number; shards: number } | null;
}
export interface GearSetView { id: GearSetId; name: string; have: number; /** Paliers : pièces portées nécessaires, effet, atteint ou non. */ tiers: { need: number; text: string; on: boolean }[] }
export interface GearState { shards: number; items: GearView[]; sets: GearSetView[]; /** Fiche du héros, équipement compris. */ stats: HeroStats }

/* ---------- quêtes ---------- */
export type QuestState = 'scellee' | 'offerte' | 'active' | 'prete' | 'faite';
export interface QuestView {
  id: string; npc: NpcId; title: string; /** Ce que dit le personnage. */ text: string; /** Objectif en clair. */ goalText: string;
  count: number; goal: number; reward: string; state: QuestState;
  /** Rang dans la suite de ce personnage, à partir de 1. */ step: number; steps: number;
  /** Ce que le héros a répondu quand la quête laissait un choix. */ chosen?: string;
}

/** Lumière d'un lieu au moment de le quitter : une copie, jamais une référence vivante. */
export interface AirState { sky: SkyState; fires: number }
/** Porte vers un autre lieu. `out` : vers l'extérieur, unitaire, XZ. */
export interface LevelDoor { id: DoorId; to: LevelId; at: THREE.Vector3; out: THREE.Vector3 }
/** Chose du décor que l'on peut frapper, à l'arme ou d'une flèche ; l'arsenal ne la touche jamais. `radius` déborde l'obstacle qui la porte. Une règle à l'arrêt la laisse `enabled` à faux. */
export interface Strikeable { readonly id: string; readonly at: THREE.Vector3; readonly radius: number; enabled: boolean; struck(): void }
/** Règle propre à une arène. Coordonnées du monde partout. */
export interface PlaceRule {
  start(): void; step(dt: number, time: number): void;
  /** Rend le lieu à son état de départ, à n'importe quel moment et autant de fois qu'on veut. Nuit perdue ou quittée : tout de suite. Nuit tenue : quand le héros a passé la galerie, hors de vue. */ stop(): void;
  /** Début de la vague `index`, à partir de 0. */ wave?(index: number): void;
  /** Où ce Sourd sort, à la place de `at` ; null : `at`. */ entry?(kind: FoeKind, at: THREE.Vector3, hero: THREE.Vector3): THREE.Vector3 | null;
  /** Faux : personne ne sort de cette porte ; ceux qui le devaient font le tour et se hâtent. */ open?(gate: GateId): boolean;
  /** Lampes restées allumées depuis le début de la vague : chacune paie. */ kept?(): number;
  /** Point qui attire ce Sourd en ce moment ; null : le héros. */ lure?(kind: FoeKind, from: THREE.Vector3): THREE.Vector3 | null;
}

export interface Level {
  id: LevelId; group: THREE.Group;
  spawn: { position: THREE.Vector3; yaw: number };
  gates: Partial<Record<GateId, THREE.Vector3[]>>;
  interactables: Interactable[];
  heightAt(x: number, z: number): number;
  surfaceAt(x: number, z: number): Surface;
  /** Sous une voûte : ni neige ni ciel. */
  covered?(x: number, z: number): boolean;
  /** Pousse pos hors des murs et le garde dans les limites (XZ). */
  resolve(pos: THREE.Vector3, radius: number): void;
  /** Direction XZ normalisée à suivre pour aller de `from` à `to` en contournant les murs. */
  steer(from: THREE.Vector3, to: THREE.Vector3, out: THREE.Vector3): THREE.Vector3;
  lineOfSight(a: THREE.Vector3, b: THREE.Vector3): boolean;
  /** 0 = nuit noire, 1 = aube. */
  setDawn(k: number): void;
  /** Avancée de la nuit avant l'aube, de 0 à 1 : la lune baisse et le ciel pâlit. */
  setWatch?(k: number): void;
  /** Village : la glace du puits. `melted` : part fondue ; `blows` : coups reçus. */ ice?: { readonly at: THREE.Vector3; show(melted: number, blows: number): void };
  /** Village : la charrette et les tonneaux, où le feu peut prendre. 0 noyé, 1 étouffé à mains nues, null perdu. */ blaze?: { readonly at: readonly [THREE.Vector3, THREE.Vector3]; done(i: 0 | 1, how: 0 | 1 | null): void };
  /** Village : par où entrent les Sourds, ce qu'ils viennent casser (0 la forge, 1 les coffres) et d'où ils frappent. `fell` : c'est à terre. */ siege?: { readonly from: readonly THREE.Vector3[]; readonly goals: readonly [THREE.Vector3, THREE.Vector3]; readonly stands: readonly [readonly THREE.Vector3[], readonly THREE.Vector3[]]; readonly anvil: THREE.Vector3; fell(i: 0 | 1): void };
  /** Force du feu de veille, de 0 (des braises) à 1. */
  hearth?(k: number): void;
  update(dt: number, time: number): void;
  /** Le lieu ne ressemble plus à la partie en cours : à reconstruire au prochain chargement. */
  stale?(): boolean;
  /* à pied : absents d'un lieu que l'on ne rejoint pas en marchant */
  readonly doors?: readonly LevelDoor[];
  readonly rule?: PlaceRule;
  /** Celle de la veille sans fin, qui se joue sans la première. */ readonly vigil?: PlaceRule;
  readonly targets?: readonly Strikeable[];
  /** Nom des portes des Sourds, quand le lieu a les siens. */ readonly gateNames?: Partial<Record<GateId, string>>;
  /** Baisse ou lève une herse. 'seuil' : grille d'entrée de l'arène. Sans effet si le lieu ne la connaît pas. */ seal?(id: DoorId | 'seuil', shut: boolean): void;
  /** Prend la scène : brouillard, reflet, lampes déjà allumées. `from` : la lumière du lieu quitté. */ wake?(from?: AirState): void;
  /** Rend la scène, garde tout en mémoire. */ sleep?(): void;
  air?(): AirState;
  /** Chemin seulement : montre ou cache un passant, un objet. Coordonnées locales. */ road?: { show(id: RoadSpot, at: readonly [x: number, z: number] | null, /** Pour l'arme plantée : sa sorte. Pour la relève : le héros. */ which?: ArmId | HeroId): void; /** La corneille va là, ou s'en va. `fly` : en volant, sinon elle y est déjà. Rend la durée du vol. */ crow?(to: readonly [x: number, z: number] | null, fly: boolean): number; /** Suie, le chien. */ dog?: RoadDog };
  dispose(): void;
}
/** Le chien qui accompagne sur le chemin. Les places sont en local du chemin ; `at` est au repère du monde. */
export interface RoadDog {
  readonly at: THREE.Vector3; /** Arrivé là où on l'envoie. */ readonly there: boolean;
  /** Il est déjà là, assis ; null : il n'est pas du voyage. */ put(at: readonly [x: number, z: number] | null): void;
  /** Il suit le héros, s'assied, creuse ou tient quelqu'un ; il y va à pied. */ go(what: 'suit' | 'assis' | 'creuse' | 'tient', at?: readonly [x: number, z: number]): void;
}
/** Choses de la route et des arènes avec lesquelles on interagit. */
export type RoadSpot = 'feu' | 'ouvrage' | 'veilleur:cachet' | `passant:${WayfarerId}` | `butin:${string}`;
/** Choses du village avec lesquelles on interagit ; les suffixes numérotent les maisons, bancs et billes du plan. */
export type VillageSpot = 'portail' | 'puits' | 'foyer' | 'tableau' | 'enclume' | 'mannequin' | 'arene' | 'etal' | 'chien' | 'logis' | 'conseil' | 'lampe' | `banc:${number}` | `porte:${number}` | `bille:${number}` | `oeuvre:${string}` | `indice:${number}` | `brasier:${number}` | `gel:${number}`;
/** `prop` : objet à cacher une fois ramassé. */
/** Un pas marqué d'avance dans la neige : où, vers où, quel pied, et s'il traîne. */
export interface TrailStep { readonly x: number; readonly z: number; readonly dx: number; readonly dz: number; readonly left: boolean; readonly drag: boolean; /** Taille du pied, 1 : une botte. */ readonly size?: number; /** Secondes avant que la neige le couvre ; absent, il tient. */ readonly life?: number }
export interface Interactable { id: FolkId | VillageSpot | RoadSpot; label: string; position: THREE.Vector3; radius: number; /** Absent pour l'instant : ni invite ni touche. */ hidden?: boolean; /** Passe avant ses voisins. */ urgent?: boolean; /** Se prend aussi pendant une nuit, quand aucun Sourd n'est debout. */ repos?: boolean; prop?: THREE.Object3D; /** Place assise, ou pied de l'escalier d'où l'on ressort : où se poser et vers où regarder. */ seat?: { at: THREE.Vector3; yaw: number } }

/** Valeurs finales du héros, recalculées par la progression ; lues par le joueur. */
/** `clemence` : on le sait patient. `crainte` : on le redoute. `partage` : on lui doit quelque chose. */
export type Renown = 'clemence' | 'crainte' | 'partage';
export interface HeroStats {
  hero: HeroId; maxHp: number; maxStamina: number; staminaRegen: number; armor: number; speed: number;
  damage: number; reach: number; swingTime: number; parryWindow: number; guardEfficiency: number;
  runCost: number; flaming: boolean; skillCooldown: number;
  /** Gestes de maîtrise portés, de nuit et à l'exercice. Absent en arène : les duels restent à armes égales. */ arts?: readonly ArtId[];
  /** Voie portée, avec le geste qu'elle ajoute. Absente en arène. */ voie?: VoieId; /** Façon gardée de la suivre, une fois partagée. */ fork?: 0 | 1;
  /** Arme trouvée en route, maniée cette nuit : elle change la silhouette de l'arme en main. */ arm?: ArmId;
  /** Pli pris à force de se battre d'une même façon. Absent en arène. */ pli?: PliId; /** Appui : l'esquive apprise dans un sens. Absent en arène. */ appui?: StepWay; /** Accent de la compétence, selon le moment où on la lance. Absent en arène. */ accent?: SkillUse; /** Élan changé, selon ce qui l'arrêtait. Absent en arène. */ elan?: FlowWay; /** Frappe apprise. Absente en arène. */ frappe?: StrikeWay; /** Coup de grâce appris. Absent en arène. */ fin?: EndWay; /** Enchaînement appris. Absent en arène. */ serie?: SerieWay; /** Sursaut appris. Absent en arène. */ sursaut?: BrinkWay; /** Attente apprise. Absente en arène. */ attente?: WaitWay; /** Regard appris. Absent en arène. */ regard?: GazeWay; /** Deux habitudes alliées. Absent en arène. */ alliage?: Alloy; /** Geste juré, et fruit d'un vœu accompli. Absents en arène. */ voeu?: VowId; fruit?: VowId; /** Contre porté. Absent en arène. */ contre?: CounterId; /** Second souffle appris. Absent en arène. */ souffle?: BreathWay; /** Façon de manger apprise. Absente en arène. */ repas?: MealWay; /** Ce que son aventure a fait de lui. Absent en arène. */ conviction?: ConvictionId; /** Tempérament éveillé. Absent en arène. */ temper?: TemperRule; /** Geste abandonné. Absent en arène. */ renonce?: RenonceId; /** Deux gestes noués. Absent en arène. */ noeud?: KnotId;
  /** Aptitudes ouvertes par les attributs renforcés deux fois. Absentes en arène. */ apts?: readonly AttrId[];
  /** Cicatrice : ce que cette sorte de Sourds inflige et encaisse, en multiplicateurs. Absente en arène. */ scar?: { readonly kind: FoeKind; readonly hurts: number; readonly deals: number };
  /** Geste que les Sourds ont appris d'un guetteur. Absent en arène. */ wary?: Shown;
  /** Tour de main composé par le joueur. Absent en arène. */ tour?: Tour; /** Botte apprise d'un champion. Absente en arène. */ botte?: Thrust;
  /** Compétence apprise d'un autre héros, à la place de la sienne. Absente en arène. */ skill?: HeroId;
  /** Arme gravée. Absente en arène. */ grave?: Grave;
  /** Trempe choisie à l'enclume, avec le geste qu'elle donne à l'arme cette nuit. Absente en arène. */ trempe?: TrempeId; /** Celle de la veille, que la parole de Maud garde sous la nouvelle. */ trempe2?: TrempeId;
  /** Pièce d'équipement portée aux mains : elle se voit sur les bras. Absente en arène. */ hands?: string;
  /** Trait gardé pour toujours, et braise noire de la nuit ou gardée : ils se voient aux poignets. Absents en arène. */ kept?: TraitId; noire?: NoireId;
}
/** Trempes de l'enclume : un geste, un prix, une nuit. */
export type TrempeId = 'trempe_eau' | 'trempe_huile' | 'trempe_braise' | 'trempe_fonte';
/** Armes trouvées en route : un avantage, un défaut, une nuit. */
export type ArmId = 'arme_lourde' | 'arme_limee' | 'arme_longue' | 'arme_epaisse';
/** Traits laissés par les rencontres du chemin ; un seul porté par héros. */
export type TraitId = 'feu_verse' | 'mains_brulees' | 'pas_de_guet' | 'sang_froid' | 'dos_tourne' | 'fer_brise' | 'face_vallee' | 'masque_garde' | 'main_lourde' | 'arme_reprise' | 'arme_laissee'
  /* laissés par la quête propre à chaque héros */ | 'trois_lattes' | 'garde_relevee' | 'marque_tenue' | 'fer_refondu' | 'signe_tenu' | 'fleche_reprise' | 'croc_laisse' | 'corde_renouee'
  /* la lettre d'un autre hiver */ | 'memes_pas' | 'chemin_neuf'
  /* le rendez-vous au puits */ | 'carnet_porte' | 'oreille_pretee' | 'lecon_donnee'
  /* l'alarme au village */ | 'tout_a_moi' | 'main_confiee' | 'deux_fronts';
/** L'alarme : les appeler tous à soi, confier la forge à Maud, ou tenir les deux sans personne. */
export type AlarmWay = 'appel' | 'maud' | 'seul';
/** Voies : l'évolution d'une classe, deux par héros. */
export type VoieId = 'rempart' | 'fer_de_lance' | 'seisme' | 'enclume' | 'tireuse' | 'volante' | 'faucheuse' | 'haleuse';
/** Plis : ce que le corps prend du geste que l'on fait le plus. */
/** Sens d'une esquive : en avant, de côté, en arrière. */
export type StepWay = 'avant' | 'cote' | 'arriere';
/** Moment où l'on lance sa compétence : entouré, blessé, ou avant d'être en peine. */
export type SkillUse = 'foule' | 'peine' | 'entree';
/** Ce qui arrête l'élan : un coup reçu, l'attente, ou son dernier palier. */
export type FlowWay = 'sang' | 'attente' | 'sommet';
/** Façon de porter un coup : de côté, de haut ou de bas, d'estoc ; à l'arc, corde pleine ou lâchée tôt. */
export type StrikeWay = 'cote' | 'haut' | 'estoc' | 'plein' | 'vif';
/** Situation où l'on achève : entouré, à l'écart, blessé, ou juste après un autre. */
export type EndWay = 'foule' | 'ecart' | 'peine' | 'suite';
/** Deux coups l'un après l'autre : de côté deux fois, de côté puis vertical, tranchant puis estoc, estoc puis tranchant ; à l'arc, plein arc puis trait rapide, trait puis dague. */
export type SerieWay = 'va' | 'croix' | 'pointe' | 'retrait' | 'relais' | 'dague';
/** Presque à terre : frapper, se protéger, ou s'écarter. */
export type BrinkWay = 'tete' | 'mur' | 'large';
/** Ce que disent les gestes pris, et ce que le héros en fait. */
export type TemperId = 'ardent' | 'tenace' | 'vif';
/** Le geste auquel un héros a renoncé. */
export type RenonceId = 'garde' | 'esquive' | 'competence';
export type TemperRule = 'rendu' | 'retenu' | 'racine' | 'delie' | 'ailleurs' | 'pose';
/** Quand la vague arrive : près du feu, devant sa porte, ou appelée. */
/** Geste d'un premier palier, puis d'un second. */
export type KnotId = `${ArtId}+${ArtId}`;
export type WaitWay = 'feu' | 'porte' | 'appel';
/** Habitudes qui s'allient, de quoi elles sont faites, et l'alliage choisi : `a` puis `b`. */
export type AlloyPart = 'appui' | 'souffle' | 'frappe' | 'serie' | 'regard' | 'fin' | 'conviction';
export type Metal = 'souffle' | 'fil' | 'poids';
export interface Alloy { a: AlloyPart; b: AlloyPart }
/** Une réponse à une espèce de Sourds : garder, esquiver, ou frapper pendant qu'elle lève son arme. */
export type CounterKind = Exclude<FoeKind, 'sonneur' | 'fondeuse'>;
/** Ceux qu'un coup ordinaire n'arrête pas : eux seuls valent un coup d'arrêt. */
export type SturdyKind = 'piocheur' | 'fouisseur' | 'enclume' | 'bouclier';
export type CounterWay = 'garde' | 'esquive' | 'arret';
export type CounterId = `${CounterKind}:${Exclude<CounterWay, 'arret'>}` | `${SturdyKind}:arret`;
export interface Counter { kind: CounterKind; way: CounterWay }
/** Geste dont un héros jure de se passer ; où en est son vœu : `n` nuits tenues, `done` vœux accomplis, `fruit` porté ; et ce qu'une nuit en a fait. */
export type VowId = 'garde' | 'esquive' | 'competence';
export interface Vow { on?: VowId; n?: number; done?: VowId[]; fruit?: VowId }
export type VowNews = 'rompu' | 'tenu' | 'accompli';
/** À bout de souffle : s'arrêter, prendre du champ, ou frapper quand même. */
export type BreathWay = 'pose' | 'champ' | 'force';
/** Manger presque à terre, au milieu des Sourds, ou loin d'eux. */
export type MealWay = 'faim' | 'pouce' | 'table';
/** Le côté où penche l'aventure : donner, épargner, prendre. */
export type ConvictionId = 'don' | 'merci' | 'prise';
/** Qui l'on frappe : le même jusqu'au bout, l'un puis l'autre, ou celui qui est déjà touché. */
export type GazeWay = 'seul' | 'tour' | 'blesse';
/** Attributs d'un héros, que l'on renforce ou que l'on cède. */
export type AttrId = 'coffre' | 'souffle' | 'bras' | 'pied' | 'garde';
export type PliId = 'parade' | 'esquive' | 'visage' | 'bourrade' | 'coup';
/** Tour de main : le moment, et ce qu'il déclenche. `turn` : le retour au village où il a été montré. */
export type TourWhen = 'parade' | 'esquive' | 'bourrade' | 'coup' | 'blessure';
export type TourWhat = 'ecart' | 'braises' | 'elan' | 'ecorce' | 'reprise';
export interface Tour { on: TourWhen; what: TourWhat; turn: number }
/** Botte d'un champion : un moment, un effet, comme un tour de main que l'on n'a pas choisi. */
export interface Thrust { on: TourWhen; what: TourWhat }
/** Ce que l'on peut miser dans la Fosse : un geste né d'une habitude. */
export type StakeId = 'pli' | 'appui' | 'accent' | 'elan' | 'ordre';
export interface StakeView { id: StakeId; title: string; name: string; text: string }
/** La revanche d'un champion, une fois jouée ou refusée. */
export interface Grudge { turn: number; who: string; end: 'gagnee' | 'perdue' | 'refusee'; said?: true }
/** Ce que la mise est devenue, pour le bilan. */
export interface GrudgeEnd { won: boolean; name: string; text: string; cost?: string }
/** Ce que le salon montre d'une revanche demandée. */
export interface GrudgeView { who: string; stakes: StakeView[]; botte: { name: string; text: string; cost: string }; /** Le héros porte déjà une botte. */ replaces: boolean }
/** Une ligne de l'aventure, pour le journal. */
export interface TaleLine { title: string; text: string; state: 'encours' | 'tenue' | 'manquee' | 'unique' }
/** Maîtrises : deux gestes par palier et par héros, un seul des deux à la fois. */
export type ArtId = 'renvoi' | 'percee' | 'ronde' | 'fente' | 'defi' | 'serment'
  | 'contrecoup' | 'belier' | 'fracas' | 'crochet' | 'faille' | 'appel'
  | 'bond' | 'encoche' | 'cloue' | 'ricochet' | 'faisceau' | 'couronne'
  | 'moulinet' | 'herisson' | 'repli' | 'talon' | 'rafle' | 'treuil';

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
  /** `waves` : sans compétence, les ondes gardées ; la touche en libère une. */ skill: { cooldown: number; active: number; waves?: number };
  /** Tension de l'arc, de 0 à 1 ; 0 quand il n'est pas bandé. */
  readonly draw: number;
  /** Élan : coups enchaînés sans être touché. `tier` 0 à 3, `left` 0 à 1 = temps restant avant de le perdre. */
  readonly combo?: { count: number; tier: number; left: number };
  /** Geste du moment, tel que l'adversaire du duel doit le voir. Objet réutilisé. */
  readonly posture?: { anim: import('./duel').DuelAnim; dir: Dir; guard: boolean; draw: number };
  receiveHit(hit: IncomingHit): HitResult;
  /** Duel : vrai étourdissement, ni coup, ni garde, ni compétence pendant ce temps. Jamais appelé la nuit. */
  daze?(seconds: number): void;
  heal(n: number): void;
  /** false : menus, cartes, dialogue. */
  setControl(on: boolean): void;
  /** `keepMoving` : l'arme sort sans couper la marche ni le regard. */ setCombat(on: boolean, keepMoving?: boolean): void;
  /** Vie, endurance et compétence pleines, élan à zéro. Ne touche ni position, ni regard, ni vitesse. `wounded` : les blessures restent. */ renew(wounded?: boolean): void;
  setHero(id: HeroId, look?: Look | null): void;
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
  /** Une porte de fonte arrête tout ce qui vient de face. */ readonly closed?: boolean;
  takeHit(h: OutgoingHit): number;
  /** Appelé après une parade réussie. */
  stagger(seconds: number): void;
  /** Pris par une chaîne : traîné jusqu'à ce point du sol en tant de secondes, moins loin s'il est lourd. Faux si rien ne le bouge. */
  haul?(x: number, z: number, seconds: number): boolean;
  readonly elite?: EliteId | null; /** Il lève son arme. */ readonly arming?: boolean;
  /** Il a reconnu le héros et ne se bat plus ; `mild` aussi. */ readonly yielded?: boolean;
  /** Il porte l'arme du héros, et n'attaque que défié. */ readonly claims?: boolean;
  /** Désigné par un imprévu : l'arsenal ne le blesse pas, c'est au héros de choisir quand il tombe. `presse` : son jumeau vient de tomber. */ tag?: 'jumeau' | 'presse' | 'temoin' | 'duel' | 'geolier' | 'eleve' | 'cloche';
  /** Il attend que le héros frappe le premier : rien d'autre ne le blesse. */ readonly polite?: boolean;
  /** Pillard : il s'enfuit avec un sac. */ readonly bearer?: boolean; /** Il ne se bat pas : la vague ne l'attend pas, et seul un coup du héros le blesse. */ readonly mild?: boolean;
  /** Chancelant et assez affaibli : une attaque du héros l'achève (mise à mort). Jamais vrai pour le chef. */
  readonly finishable?: boolean;
  /** Cuirassé : faux dès que la plaque a sauté. */
  readonly plated?: boolean;
  /** Duelliste humain : le héros qu'il joue. */
  readonly duelist?: HeroId;
}
export interface FoeSystem {
  readonly list: readonly Foe[]; aliveCount(): number;
  spawn(kind: FoeKind, at: THREE.Vector3, hardness?: number): Foe;
  near(p: THREE.Vector3, r: number): Foe[];
  /** Met les survivants en déroute (aube). */
  rout(): void; clear(): void; /** Celui-là s'en va par la porte la plus proche, sans plus se battre. Faux s'il ne peut pas. */ dismiss?(f: Foe): boolean;
  update(dt: number, time: number): void;
}
export interface WaveSpec { title: string; line: string; gates: GateId[]; groups: { kind: FoeKind; count: number; delay: number }[] }
export interface NightSpec { index: number; /** Arène où elle se joue. */ place: NightPlace; name: string; intro: string; hardness: number; waves: WaveSpec[]; boss?: FoeKind;
  /** Veille sans fin : vague suivante à volonté, `waves` ne sert plus. */ next?: (wave: number) => WaveSpec;
  /** Défi du jour : ses règles remplacent les serments du joueur. */ daily?: DailyPlan;
  /** Étape d'une expédition, `n` partant de 0 ; `next` : le feu suivant, null au dernier. */ leg?: { readonly n: number; readonly of: number; readonly next: NightSpec | null } }
export interface NightDirector {
  start(n: NightSpec): void; stop(): void; update(dt: number, time: number): void;
  readonly state: 'idle' | 'respite' | 'wave' | 'boss' | 'dawn' | 'done'; readonly wave: number;
}

/** Braises noires : beaucoup, et un prix, le temps d'une nuit. Les quatre dernières n'appartiennent qu'à un héros. */
export type NoireId = 'faim' | 'hate' | 'croute' | 'fievre' | 'cendre' | 'plomb' | 'corde' | 'hampe';
export interface Card { kind: 'weapon' | 'gift' | 'unique' | 'noire'; id: WeaponId | GiftId | UniqueId | NoireId; name: string; text: string; /** Ce qu'elle prend : les braises noires seulement. */ cost?: string; /** Signal qu'elle attendra, si le héros la commande. */ signal?: Signal; level: number; lastSlot: boolean }
export interface RunState {
  level: number; xp: number; xpNext: number; gold: number; kills: number; time: number;
  weapons: { id: WeaponId; level: number; unique?: UniqueId; cooldown01: number }[];
  gifts: { id: GiftId; level: number }[]; rerolls: number; banishes: number; /** Braise noire prise cette nuit. */ noire?: NoireId; /** Arme qui attend un geste, cette nuit. */ ordre?: { id: OrderId; by: Signal };
}
export interface Progress {
  readonly run: RunState; readonly profile: Profile;
  /** Change de héros entre deux combats. */ setHero?(h: HeroId): void;
  /** Porte une parure gagnée ; null : les armes de la forge. */ wear?(h: HeroId, look: Look | null): void;
  startRun(hero: HeroId): void; endRun(won: boolean, night: number): NightReport;
  stats(): HeroStats; draw(): Card[]; pick(c: Card): void; reroll(): Card[] | null; banish(c: Card): Card[] | null;
  /** Armes automatiques de l'arsenal. */
  update(dt: number, time: number): void;
  shop(): ShopItem[]; buy(id: string): boolean; openChest(): ChestLoot | null; /** Rend la pièce que l'on vient de tirer et prend l'autre ; null s'il n'y en a pas. */ swapChest?(): ChestLoot | null; chestPrice(): number;
  villageEvent(): VillageEvent | null; resolveEvent(choice: number): string; save(): void;
  /** Avancement de l'avis accepté ; null hors nuit ou sans avis. */
  pledge?(): string | null;
  /* défi */
  oaths(): OathView[]; /** Rang d'un serment, borné ; sauvegardé. Refusé pendant une nuit. */ setOath(id: OathId, rank: number): void;
  /** L'expédition du tour : les nuits de ses trois feux et le meilleur temps ; null tant qu'elle est fermée. */ outing(): { stops: number[]; time: number; gold: number; shards: number } | null;
  mods(): NightMods; /** Les serments s'ouvrent après la nuit 1 ; le défi du jour après la nuit 3, la veille sans fin après la nuit 5. */ unlocked(what: 'serments' | 'defi' | 'expedition' | 'veille'): boolean;
  /** Défi du jour, ou null tant qu'il est fermé. */ daily(): DailyView | null;
  /* équipement */
  gear(): GearState; /** Porte la pièce dans son emplacement, ou la retire si elle y est déjà. */ equip(id: string): boolean; improveGear(id: string): boolean;
  /** Établi : pièces que l'on n'a pas encore. */ recipes(): RecipeView[]; craft(id: string): boolean; /** Matière contre un éclat. */ melting(): { need: Matters; ready: boolean }; melt(): boolean;
  /** Porte un geste de maîtrise, ou le retire s'il l'est déjà ; faux si son palier est fermé ou pendant une nuit. */ setArt(h: HeroId, id: ArtId): boolean;
  /** Porte les deux gestes d'un palier, contre le dernier ; ou y renonce. */ setTwin(h: HeroId, tier: 0 | 1): boolean;
  /** Pli prêté au héros mené, jusqu'au retour au village. */ readonly borrowed: PliId | null;
  /** Prend l'appui offert à ce héros, ou rend l'esquive ordinaire ; faux si rien ne change, ou pendant une nuit. */ setAppui(h: HeroId, way: StepWay | null): boolean;
  /** Renforce un attribut de ce héros et en cède un autre, pour toujours ; faux s'il n'y a rien à changer. */ setCorps(h: HeroId, up: AttrId, down: AttrId): boolean;
  /** Prend l'accent offert à la compétence de ce héros, ou s'en défait ; mêmes règles. */ setAccent(h: HeroId, use: SkillUse | null): boolean;
  /** Prend l'élan qui s'offre à ce héros, ou s'en défait ; mêmes règles. */ setFlow(h: HeroId, way: FlowWay | null): boolean;
  /** Prend la frappe qui s'offre à ce héros, ou s'en défait ; mêmes règles. */ setStrike(h: HeroId, way: StrikeWay | null): boolean; /** Même chose pour le coup de grâce. */ setEnd(h: HeroId, way: EndWay | null): boolean; /** Et pour l'enchaînement. */ setSerie(h: HeroId, way: SerieWay | null): boolean; /** Et pour le sursaut. */ setBrink(h: HeroId, way: BrinkWay | null): boolean; /** Et pour l'attente. */ setWait(h: HeroId, way: WaitWay | null): boolean; /** Et pour le regard. */ setGaze(h: HeroId, way: GazeWay | null): boolean; /** Deux habitudes alliées, ou plus rien. */ setAlloy(h: HeroId, alloy: Alloy | null): boolean; /** Jure de se passer d'un geste, ou s'en délie ; porte le fruit d'un vœu accompli. */ setVow(h: HeroId, id: VowId | null): boolean; setFruit(h: HeroId, id: VowId): boolean; /** Prend un contre parmi ceux qui s'offrent, ou s'en défait ; mêmes règles. */ setCounter(h: HeroId, id: CounterId | null): boolean; /** Et pour le second souffle. */ setBreath(h: HeroId, way: BreathWay | null): boolean; /** Et pour le repas. */ setMeal(h: HeroId, way: MealWay | null): boolean; /** Le côté où penche l'aventure, s'il y en a un ; le suivre, ou s'en défaire. */ readonly lean: ConvictionId | null; setConviction(h: HeroId, c: ConvictionId | null): boolean;
  /** Donne un signal à l'arme qui s'offre, en change, ou la laisse agir seule ; mêmes règles. */ setOrder(h: HeroId, id: OrderId | null, by?: Signal): boolean;
  /** Se défait du pli de ce héros ; faux s'il n'en a pas, ou pendant une nuit. */ unfold(h: HeroId): boolean;
  /** Accepte l'épreuve d'une voie, la porte ou la quitte ; jamais pendant une nuit. */ setVoie(h: HeroId, id: VoieId): boolean;
  /** Assume son tempérament, ou le prend à rebours, pour toujours. */ setTemper(h: HeroId, side: 0 | 1): boolean;
  /** Renonce à un geste ; null : le reprend, une fois pour toutes. */ setRenonce(h: HeroId, what: RenonceId | null): boolean; /** Noue les deux gestes qui s'offrent, ou s'en défait. */ setKnot(h: HeroId, knot: KnotId | null): boolean; /** Garde le don qui s'offre, ou s'en défait. */ setBorn(h: HeroId, gift: GiftId | null): boolean;
  /** Garde pour toujours l'une des deux façons de suivre sa voie. */ setFork(h: HeroId, side: 0 | 1): boolean;
  /** Porte un trait, ou le retire ; jamais pendant une nuit. */ setTrait(h: HeroId, id: TraitId): boolean;
  /** Apprend du héros croisé sur le chemin sa compétence ; faux s'il ne peut pas la montrer. */ takePass(): boolean; /** S'en sert, ou reprend la sienne. */ flipPass(h: HeroId): boolean;
  /** Apprend du héros croisé sur le chemin le geste qu'il porte ; faux s'il n'a rien à enseigner. */ learn(id: ArtId): boolean;
  /** Une braise noire qui ne s'éteint plus, pour le héros mené. */ readonly ember: NoireId | null; /** La garder pour toujours, ou la rendre au feu. */ settleEmber(keep: boolean): boolean;
  /** La rebouteuse ferme la blessure du héros mené, pour toujours ; faux s'il n'en a pas, ou pendant une nuit. */ mend(way: 0 | 1): boolean;
  /** Garde pour toujours le trait porté, et libère la place d'un second ; faux s'il n'a pas assez servi. */ keepTrait(h: HeroId): boolean;
  /** Rencontres du chemin et ronde du jour. */ tale(): TaleLine[]; /** La revanche demandée par un champion battu. */ grudge?(): GrudgeView | null;
  /** Ce que le village raconte de ce héros, une fois son nom reçu ; null avant la veillée. */ legend(): { name: string; /** Pourquoi ce nom. */ told: string; voices: { who: FolkId; text: string }[] } | null;
  /** Les aventures refermées, de la plus ancienne à la dernière. */ saison(): { name: string; text: string } | null; past(): { name: string; told: string; hero: HeroId; /** Quel hiver c'était ; null : comme un autre. */ saison: string | null; voices: { who: FolkId; text: string }[] }[];
  /** L'aventure a son nom : on peut la refermer, et n'en garder qu'une moitié. */ readonly pageDue: boolean; turnPage(keep: 'mains' | 'affaires'): boolean;
  /* quêtes */
  /** Fait d'armes visé pour les prochaines nuits ; null : aucun. */ aim(id: string | null): void;
  quests(): QuestView[]; acceptQuest(id: string): boolean; /** Rend une quête prête ; phrase de remerciement, ou null. */ claimQuest(id: string): string | null;
}
export interface Profile { version: 1; gold: number; hero: HeroId; nightsWon: number; best: Record<number, number>; upgrades: Record<string, number>; gear: string[]; seenGuide: boolean; settings: Settings;
  /** Pièce portée par emplacement, niveau des pièces (1 par défaut), éclats de fonte. */
  equipped: Partial<Record<GearSlot, string>>; gearLevels: Record<string, number>; shards: number; /** Ferraille, cuir, résine. */ matter: Matters; /** Trouvailles gardées, dans l'ordre où on les a prises. */ curios: CurioId[];
  oaths: Oaths; /** Meilleure ferveur tenue par nuit. */ heatBest: Record<number, number>;
  /** Meilleure vague de la veille sans fin. */ bestVigil: number; /** Meilleur temps de combat d'une expédition menée au bout ; 0 : aucune. */ bestTrip: number; daily: DailyRecord;
  /** Carnet des Sourds : les espèces déjà vues. */ foes: Partial<Record<FoeKind, FoeNote>>;
  /** Faits d'armes inscrits, et avec quel héros ; celui que l'on vise. */ feats: Partial<Record<string, HeroId>>; aim: string | null;
  /** Arène : champions battus, duels gagnés et perdus. */ arena: { beaten: string[]; won: number; lost: number; /** Coupes gagnées. */ cups: number };
  /** Parure choisie pour chaque héros. À lire par `wornLook`. */ looks: Partial<Record<HeroId, Look>>;
  /** Maîtrise : vagues tenues avec chaque héros, et gestes choisis. À lire par `wornArts`. */ held: Partial<Record<HeroId, number>>; arts: Partial<Record<HeroId, ArtId[]>>;
  /** Gestes retenus par le corps de chaque héros, et le pli qu'ils ont marqué. À lire par `wornPli`. */ plis: Partial<Record<HeroId, { n: Partial<Record<PliId, number>>; on?: PliId }>>;
  /** Esquives de chaque héros, par sens, et l'appui qu'il a pris. À lire par `wornAppui` et `offeredAppui`. */ appuis: Partial<Record<HeroId, { n: Partial<Record<StepWay, number>>; on?: StepWay }>>;
  /** Armes de l'arsenal nourries par chaque héros, et celle qu'il commande. À lire par `wornOrder` et `offeredOrder`. */ ordres: Partial<Record<HeroId, { n: Partial<Record<OrderId, number>>; on?: OrderId; by?: Signal }>>;
  /** Façon de frapper de chaque héros, et la frappe qu'il a prise. À lire par `wornStrike` et `offeredStrike`. */ frappes: Partial<Record<HeroId, { n: Partial<Record<StrikeWay, number>>; on?: StrikeWay }>>;
  /** Façon d'achever de chaque héros, et le coup de grâce qu'il a pris. À lire par `wornEnd` et `offeredEnd`. */ fins: Partial<Record<HeroId, { n: Partial<Record<EndWay, number>>; on?: EndWay }>>;
  /** Coups que chaque héros enchaîne, et l'enchaînement qu'il a pris. À lire par `wornSerie` et `offeredSerie`. */ series: Partial<Record<HeroId, { n: Partial<Record<SerieWay, number>>; on?: SerieWay }>>;
  /** Le tempérament de chaque héros, et ce qu'il en a fait. */ tempers: Partial<Record<HeroId, { id: TemperId; side: 0 | 1 }>>;
  /** Le geste auquel chaque héros a renoncé. `back` : il l'a repris, et n'y renoncera plus. */ renonces: Partial<Record<HeroId, { what: RenonceId; back?: true }>>;
  /** Gestes que chaque héros porte ensemble, et le nœud qu'il a pris. À lire par `wornKnot` et `offeredKnot`. */ noeuds: Partial<Record<HeroId, { n: Partial<Record<KnotId, number>>; on?: KnotId }>>;
  /** Les dons que chaque héros prend, et celui avec lequel il part. À lire par `wornBorn` et `offeredBorn`. */ innes: Partial<Record<HeroId, { n: Partial<Record<GiftId, number>>; on?: GiftId }>>;
  /** Où chaque héros attend la vague, et l'attente qu'il a prise. À lire par `wornWait` et `offeredWait`. */ attentes: Partial<Record<HeroId, { n: Partial<Record<WaitWay, number>>; on?: WaitWay }>>;
  /** Ce que fait chaque héros à bout de souffle, et la façon qu'il a prise. À lire par `wornBreath` et `offeredBreath`. */ souffles: Partial<Record<HeroId, { n: Partial<Record<BreathWay, number>>; on?: BreathWay }>>; /** Quand mange chaque héros, et la façon qu'il garde. À lire par `wornMeal` et `offeredMeal`. */ repas: Partial<Record<HeroId, { n: Partial<Record<MealWay, number>>; on?: MealWay }>>;
  /** Deux habitudes que chaque héros a alliées. À lire par `wornAlloy`. */ alliages: Partial<Record<HeroId, Alloy>>; /** Vœux de chaque héros. À lire par `wornVow` et `wornFruit`. */ voeux: Partial<Record<HeroId, Vow>>; /** Ce que chaque héros répond à chaque espèce, et le contre qu'il porte. À lire par `wornCounter` et `countersLeft`. */ contres: Partial<Record<HeroId, { n: Partial<Record<CounterId, number>>; on?: CounterId }>>;
  /** Ce que chaque héros a fait de son aventure. */ convictions: Partial<Record<HeroId, ConvictionId>>;
  /** Qui chaque héros choisit de frapper, et le regard qu'il a pris. À lire par `wornGaze` et `offeredGaze`. */ regards: Partial<Record<HeroId, { n: Partial<Record<GazeWay, number>>; on?: GazeWay }>>;
  /** Ce que chaque héros fait presque à terre, et le sursaut qu'il a pris. À lire par `wornBrink` et `offeredBrink`. */ sursauts: Partial<Record<HeroId, { n: Partial<Record<BrinkWay, number>>; on?: BrinkWay }>>;
  /** Ce qui arrête l'élan de chaque héros, et celui qu'il a pris. À lire par `wornFlow` et `offeredFlow`. */ elans: Partial<Record<HeroId, { n: Partial<Record<FlowWay, number>>; on?: FlowWay }>>;
  /** Attributs renforcés puis cédés, dans l'ordre. */ corps: Partial<Record<HeroId, (readonly [AttrId, AttrId])[]>>;
  /** Moments où chaque héros lance sa compétence, et l'accent qu'il lui a donné. À lire par `wornAccent` et `offeredAccent`. */ accents: Partial<Record<HeroId, { n: Partial<Record<SkillUse, number>>; on?: SkillUse }>>;
  /** Tour de main de chaque héros. */ tours: Partial<Record<HeroId, Tour>>; /** Champion dont chaque héros a appris la botte. À lire par `botteOf`. */ bottes: Partial<Record<HeroId, string>>;
  /** Braises noires prises, et la dernière. `kept` : gardée pour toujours, ou rendue au feu. À lire par `game/noires.ts`. */ noires: Partial<Record<HeroId, { n: number; last: NoireId; kept?: boolean }>>;
  /** Blessure laissée par une chute, puis la façon dont elle s'est fermée. À lire par `woundOf` et `scarOf`. */ scars: Partial<Record<HeroId, { kind: FoeKind; way?: 0 | 1 }>>;
  /** Palier dont on porte les deux gestes, contre le dernier. À lire par `twinOf`. */ twin: Partial<Record<HeroId, 0 | 1>>;
  /** Armes de garde avec lesquelles chaque héros a tenu une nuit, et la forme que Maud a donnée à la sienne. */ refaites: Partial<Record<HeroId, { n: number; tried: ArmId[]; kept?: ArmId }>>;
  /** Sourds abattus par chaque héros, et le nom gravé sur son arme. */ graves: Partial<Record<HeroId, { n: Partial<Record<FoeKind, number>>; on?: Grave }>>;
  /** Compétence apprise d'un autre héros ; `on` : il s'en sert. À lire par `passOf` et `learntPass`. */ passes: Partial<Record<HeroId, { by: HeroId; on: boolean }>>;
  /** Geste appris d'un autre héros, pour toujours, à la place du premier palier. À lire par `lessonOf`. */ learned: Partial<Record<HeroId, ArtId>>;
  /** Voies ouvertes, celle que l'on porte, et l'épreuve acceptée. À lire par `wornVoie`. */ voies: Partial<Record<HeroId, { open: VoieId[]; worn?: VoieId; trial?: VoieId; /** Vagues tenues en suivant chacune. */ n?: Partial<Record<VoieId, number>>; /** Façon gardée de chacune. */ fork?: Partial<Record<VoieId, 0 | 1>> }>>;
  /** Traits reçus en route, et celui de chaque héros. À lire par `wornTrait`. */ traits: TraitId[]; bent: Partial<Record<HeroId, TraitId>>;
  /** Vagues tenues avec le trait porté, puis celui que l'on a gardé pour toujours. À lire par `rootOf`. */ roots: Partial<Record<HeroId, { n: number; kept?: TraitId }>>;
  /** Suites de quêtes : rang atteint, avancement et état, par personnage. */
  quests: Partial<Record<NpcId, { step: number; count: number; accepted: boolean }>> }
export interface ShopItem { id: string; name: string; text: string; price: number; level: number; max: number }
export interface ChestLoot { id: string; name: string; text: string; rarity: 'commun' | 'rare' | 'précieux'; slot?: GearSlot; /** Éclats rendus par un doublon. */ shards?: number; /** L'autre pièce, que l'on peut prendre à la place. */ other?: { name: string; text: string; rarity: ChestLoot['rarity']; slot: GearSlot } }
export interface VillageEvent { id: VillageEventId; speaker: string; text: string; choices: string[] }
export interface NightReport { won: boolean; night: number; time: number; kills: number; level: number; gold: number; record: boolean; /** Voie que cette nuit vient d'ouvrir. */ voie?: string; /** Accent qui vient de s'offrir. */ accent?: SkillUse; /** Élan qui vient de s'offrir. */ elan?: FlowWay; /** Frappe qui vient de s'offrir. */ frappe?: StrikeWay; /** Coup de grâce qui vient de s'offrir. */ fin?: EndWay; /** Enchaînement qui vient de s'offrir. */ serie?: SerieWay; /** Sursaut qui vient de s'offrir. */ sursaut?: BrinkWay; /** Attente qui vient de s'offrir. */ attente?: WaitWay; /** Second souffle qui vient de s'offrir. */ souffle?: BreathWay; /** Repas qui vient de s'offrir. */ repas?: MealWay; /** Ce que cette nuit a fait du vœu. */ voeu?: { what: VowId; how: VowNews }; /** Un premier contre vient de s'offrir. */ contre?: true; /** Le côté où l'aventure vient de pencher. */ conviction?: ConvictionId; /** Regard qui vient de s'offrir. */ regard?: GazeWay; /** Don qui vient de s'offrir. */ inne?: GiftId; /** Nœud qui vient de s'offrir. */ noeud?: KnotId; /** Arme qui vient de s'offrir à l'ordre. */ ordre?: OrderId; /** Ce que la vague de trop a donné. */ rappel?: readonly [string, string]; /** La besace d'un veilleur, portée jusqu'à l'aube. */ sac?: readonly [string, string]; /** Pli que cette nuit vient de marquer. */ pli?: PliId; /** Appui que cette nuit vient d'offrir. */ appui?: StepWay; /** Celui qui vient de faire tomber le héros a pris son arme, ou l'a gardée. */ dette?: 'prise' | 'gardee'; /** Quête propre au héros dont la nuit est faite : son titre. */ signe?: string; /** Quête de l'hiver faite cette nuit : son titre. */ conte?: string; /** Braise noire portée cette nuit ; `lit` : elle ne s'est pas éteinte. */ noire?: { id: NoireId; lit: boolean }; hint?: string;
  /** Avis du tableau accepté avant la nuit. */ contract?: { text: string; done: boolean; gold: number };
  /** Ferveur de la nuit et première fois qu'elle est tenue. */ heat?: number; heatRecord?: boolean;
  /** Éclats gagnés. */ shards?: number; /** Veille sans fin : vagues tenues. */ vigil?: number; /** Expédition : feux tenus. */ trip?: { held: number; of: number }; daily?: NightOutcomeDaily;
  /** Quêtes qui ont avancé pendant la nuit. */ quests?: { title: string; count: number; goal: number; ready: boolean }[];
  /** Faits d'armes inscrits cette nuit. */ feats?: string[];
  /** Celui qui a fait tomber le héros. */ killer?: FoeKind; /** Sorte de Sourd dont cette chute laisse la blessure. */ wound?: FoeKind;
  /** Plus long élan, mises à mort. */ bestCombo?: number; executions?: number;
  /** Carnet : ce qui a blessé et ce qui a été arrêté. */ notes?: NightNotes }
/** `wounds` : PV perdus par espèce, du pire au moindre. `dodged` compte les gestes, `perfect` les esquives parfaites. */
export interface NightNotes { wounds: { kind: FoeKind | null; lost: number }[]; blocked: number; wrongSide: number; parried: number; dodged: number; perfect: number }

export type Screen = 'title' | 'hero' | 'nights' | 'play' | 'pause' | 'cards' | 'report' | 'settings' | 'dialog' | 'shop' | 'chest' | 'anvil' | 'etabli' | 'gear' | 'journal' | 'carnet' | 'faits' | 'maitrise'
  /** launch : premier écran, avant le titre. arena : choix nuit ou arène, puis salon. versus : présentation. duel : bilan. offline : connexion perdue. */
  | 'launch' | 'credits' | 'avis' | 'photo' | 'arena' | 'versus' | 'duel' | 'offline' | 'replay';
/** Tout ce que l'interface peut demander au jeu. */
export interface GameActions {
  newGame(): void; chooseHero(h: HeroId): void; startNight(n: number): void; toVillage(): void; toTitle(): void;
  /** Nuit tenue, à pied : le but devient la suivante. */ continueRoad(): void; /** À pied, le but devient le village : nuit tenue, perdue, ou abandonnée depuis la pause. */ walkHome(): void;
  /** Depuis la pause, sur la route : retour direct à Val-Tison, avec un fondu. */ rescue(): void;
  /** Exercice contre un Sourd déjà vu ; `night` : la nuit à proposer en sortant. */ practice(kind: FoeKind, night?: number): void;
  /** Mode photo, depuis la pause : la caméra quitte le héros, `stop` la rend et ramène à la pause. */
  photo: { start(): void; stop(): void; reset(): void; arms(show: boolean): void; /** Glissé, en pixels. */ drag(x: number, y: number): void; /** Enregistre l'image ; faux si c'est impossible. */ shoot(): Promise<boolean> };
  resume(): void; pause(): void; pick(c: Card): void; reroll(): void; banish(c: Card): void; closePanel(): void;
  applySettings(s: Partial<Settings>): void;
  /** Quitte l'application de bureau ; absent dans un navigateur. */ quit?(): void;
  arena: {
    rivals(): RivalView[]; state(): { net: NetState; code: string | null; ping: number; mode: DuelMode | null; /** Un geste est en jeu dans ce duel. */ staked?: boolean };
    /** Duel hors ligne : un champion du tableau, ou null pour s'entraîner. */ fight(rival: string | null): void; /** La revanche qu'un champion demande ; `stake` la joue avec cette mise, `refuse` la clôt. */ grudge(): GrudgeView | null; stake(id: StakeId): void; refuse(): void;
    /** `code` : rejoindre un salon. 'nouveau' : en ouvrir un. null : premier venu. */ online(code: string | 'nouveau' | null): void;
    cancel(): void; rematch(): void; leave(): void; last(): DuelReport | null;
    /** La Coupe : ce qu'en montre le salon, s'y engager, puis prendre une trempe et passer au combat suivant. */ cup(): CupDoor; enterCup(): void; temper(id: string): void;
    /** Revoir le duel qui vient de finir. */ replay: ReplayActions;
  };
}
/** Place choisie pour la caméra libre : où, vers où, et le point dont elle ne s'éloigne pas. */
export interface CamView { at: THREE.Vector3; yaw: number; pitch: number; around: THREE.Vector3 }
export interface Ui {
  show(s: Screen, data?: unknown): void; readonly screen: Screen;
  setLoading(k: number | null): void;
  update(dt: number): void;
}
export interface Fx { update(dt: number, time: number): void; clear(): void; /** Pose sur l'arme tenue sa matière de combat, avant la première image. */ dress(): void }
export interface Audio { unlock(): void; setMood(m: 'silence' | 'village' | 'calm' | 'combat' | 'boss' | 'dawn', /** Nuits tenues : la musique du village s'étoffe avec elles. */ nights?: number): void; update(dt: number): void; applySettings(): void }
