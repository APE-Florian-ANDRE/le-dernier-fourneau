/** Bus typé : les systèmes se parlent par événements, jamais par import croisé. Propriété de l'intégrateur. */
import type * as THREE from 'three';
import type { AttackKind, Dir, EliteId, Foe, FoeKind, GateId, HeroGesture, HitResult, ModelId, Surface, WeaponId } from './types';

export interface GameEvents {
  /** Clavier ou manette : l'appareil en main a changé, ou le nom d'une touche vient d'être appris. */
  'controls:changed': Record<string, never>;
  /* héros */
  /** Le joueur vient d'appeler la vague suivante. */ 'wave:call': Record<string, never>;
  /** Où la vague a trouvé le héros. */ 'player:wait': { way: import('./types').WaitWay };
  /** Le héros vient de répondre à un Sourd. */ 'player:counter': { id: import('./types').CounterId };
  /** Il s'est servi du geste juré. */ 'player:vow': { what: import('./types').VowId };
  /** Il vient de manger, dans cette situation. */ 'player:ate': { way: import('./types').MealWay };
  /** Il était à bout, voilà ce qu'il a fait. */ 'player:winded': { way: import('./types').BreathWay };
  /** Qui il vient de choisir. */ 'player:gaze': { way: import('./types').GazeWay };
  /** Presque à terre, voilà ce qu'il a fait. */ 'player:brink': { way: import('./types').BrinkWay };
  /** Deux coups viennent de s'enchaîner. */ 'player:serie': { way: import('./types').SerieWay };
  'player:swing': { dir: Dir; kind: AttackKind; chain: number; way: import('./types').StrikeWay };
  'player:guard': { up: boolean; dir: Dir };
  'player:hurt': { amount: number; from: THREE.Vector3; dir: Dir; result: HitResult; /** Id de l'assaillant. */ source?: number };
  'player:exhausted': Record<string, never>;
  'player:refused': Record<string, never>;
  /** `way` : le sens voulu, même si l'esquive ordinaire finit de côté. */
  'player:dodge': { way: import('./types').StepWay };
  /** Une respiration commence ; `force` : 0,2 au repos, 1 à bout de souffle. */
  'player:breath': { out: boolean; force: number };
  'player:step': { surface: Surface; run: boolean; /** À pas légers : rien ne passe dans le sol. */ soft?: boolean };
  'player:skill': { name: string; duration: number; /** À quel moment on l'a lancée. */ use?: import('./types').SkillUse };
  'player:death': { by: FoeKind | null };
  /** Esquive au tout dernier instant : bref ralenti et riposte renforcée. */
  'player:perfect': { at: THREE.Vector3 };
  /** Bourrade : clic gauche en garde levée ; repousse sans blesser vraiment. */
  'player:shove': { hits: number };
  /** Un geste de maîtrise agit : `at` au sol, `radius` son étendue. */
  /** Halage : la chaîne se tend sur sa première prise. */ 'player:chain': { what: 'prise'; at: THREE.Vector3 };
  'player:art': { id: import('./types').ArtId | import('./types').VoieId | import('./types').TrempeId | `tour_${import('./types').TourWhat}` | `grave_${import('./types').GraveHow}` | `appui_${import('./types').StepWay}` | `temper_${import('./types').TemperRule}` | `renonce_${import('./types').RenonceId}` | 'renonce_tenu' | 'renonce_charge' | `accent_${import('./types').SkillUse}` | `corps_${import('./types').AttrId}` | `frappe_${import('./types').StrikeWay}` | `fin_${import('./types').EndWay}` | `serie_${import('./types').SerieWay}` | `sursaut_${import('./types').BrinkWay}` | `attente_${import('./types').WaitWay}` | `alliage_${import('./types').Metal}` | `contre_${import('./types').CounterWay}` | `repas_${import('./types').MealWay}` | 'voeu_rompu' | `voeu_${import('./types').VowId}` | `souffle_${import('./types').BreathWay}` | `conviction_${import('./types').ConvictionId}` | `regard_${import('./types').GazeWay}` | 'noeud_tendu' | 'noeud_joue' | 'elan_sang' | 'elan_sommet'; at: THREE.Vector3; radius: number };
  /** Un palier de maîtrise s'ouvre. */
  'art:open': { hero: import('./types').HeroId; tier: number };
  /** Mise à mort d'un ennemi chancelant ; `heal` : PV rendus. */
  'player:execute': { foe: Foe; point: THREE.Vector3; heal: number; /** Dans quelle situation ; rien si aucune ne se détache. */ way?: import('./types').EndWay };
  /** L'élan change de palier (0 à 3) ; `lost` : il vient de se briser. */
  'player:combo': { count: number; tier: number; lost: boolean; /** Ce qui l'entame, ou son dernier palier atteint. */ why?: import('./types').FlowWay };
  /** L'arc commence à se bander. */
  'player:draw': { time: number };
  'hero:gesture': { what: HeroGesture };
  /* contact */
  'foe:hit': { foe: Foe; amount: number; point: THREE.Vector3; push: THREE.Vector3; dir: Dir; kind: AttackKind; crit: boolean; killed: boolean; source: 'hero' | 'arsenal' };
  /** Un coup revu dans le film d'un duel : le son et le sang, rien de plus. */ 'replay:hit': GameEvents['foe:hit'];
  'foe:death': { foe: Foe; point: THREE.Vector3 };
  'foe:spawn': { foe: Foe };
  'foe:windup': { foe: Foe; kind: AttackKind; dir: Dir; time: number };
  'foe:voice': { foe: Foe; what: 'alert' | 'attack' | 'pain' | 'bell' };
  'world:clang': { point: THREE.Vector3; surface: Surface };
  /** Annonce au sol. line : de `at` vers `dir` sur `length`. circle/ring : rayon `radius`. */
  'telegraph': { shape: 'line' | 'circle' | 'ring' | 'charge'; at: THREE.Vector3; dir?: THREE.Vector3; length?: number; width?: number; radius?: number; time: number; ownerId: number };
  'telegraph:cancel': { ownerId: number };
  'projectile': { kind: 'bolt' | 'arrow' | 'javelin'; object: THREE.Object3D; alive: () => boolean };
  'elite:spawn': { foe: Foe; elite: EliteId };
  /** Un élite ardent a éclaté. */
  'elite:burst': { at: THREE.Vector3; radius: number };
  /* arsenal */
  /** `mode` : variante d'une pièce unique (`aspire` : l'onde rentre ; `forge` : version reforgée). */
  'arsenal:fire': { id: WeaponId; at: THREE.Vector3; radius: number; duration: number; mode?: 'aspire' | 'forge' };
  'pickup': { what: 'xp' | 'food'; at: THREE.Vector3 };
  /* nuit */
  'night:start': { name: string; intro: string };
  'wave:warn': { gates: GateId[]; from: THREE.Vector3[]; time: number };
  'wave:start': { index: number; total: number; title: string; line: string };
  'wave:end': { index: number };
  'boss:start': { foe: Foe; name: string };
  /** Nouvelle phase du chef : 1 puis 2. */
  'boss:phase': { foe: Foe; phase: number };
  /** Il sonne : `k` = part de la cloche déjà brisée (0 à 1), `left` = temps restant. */
  'boss:bell': { foe: Foe; k: number; left: number };
  /** Ouverture : il encaisse davantage pendant `time` secondes. */
  'boss:open': { foe: Foe; time: number; why: 'parry' | 'bell' | 'ladle' | 'miss' | 'slam' };
  /** Une flaque de fonte vient de se répandre ; `time` : secondes où elle brûle. */
  'melt:pool': { at: THREE.Vector3; radius: number; time: number; /** Bord de la poche d'où elle tombe. */ from: THREE.Vector3 | null };
  /** La Fondeuse a puisé dans le feu de veille ; `k` : part du feu emportée. */
  /** Trempe à la fonte : la riposte laisse une flaque sous le Sourd touché. */
  'hero:pour': { at: THREE.Vector3 };
  /** La lampe d'un veilleur se dresse au feu de veille : ceux qui l'approchent reculent. */ 'night:lamp': { at: THREE.Vector3; radius: number }; /** Celui qui regarde refait un geste. */ 'foe:mimic': { foe: import('./types').Foe; what: 'lame' | 'garde' | 'pas' }; /** Un coup, tout au fond de la montagne : les Sourds l'écoutent. */ 'night:hark': { at: THREE.Vector3 }; /** Une cloche sonne sur le dos d'un Sourd ; `split` : elle vient de se fendre. */ 'night:peal': { at: THREE.Vector3; radius: number; split: boolean }; /** Un Sourd se prend les pieds dans la longe. */ 'night:trip': { at: THREE.Vector3 };
  'fire:drawn': { at: THREE.Vector3; k: number };
  /** Le corps du chef touche le sol. */
  'boss:fall': { foe: Foe };
  /** La montagne se tait : l'annonce tombe dans `time` secondes. */ 'wave:hush': { time: number; boss: boolean };
  /** Plus un Sourd debout. `still` : un feu d'expédition tient, mais le jour ne se lève pas encore. */
  'night:dawn': { still?: boolean };
  'night:won': Record<string, never>;
  /** La dernière vague est tombée et d'autres s'en vont : on peut les rappeler ; on l'a fait, ou non. */
  'night:recall': { state: 'offre' | 'prise' | 'laisse'; title?: string; line?: string };
  /** Le feu d'une expédition, de 0 à 1. `turn` : il vient de passer un cap. */
  'fire:heat': { k: number; turn?: 'bas' | 'mort' | 'repris' };
  'level:up': { level: number };
  'unique:forged': { name: string };
  /* exercice */
  'practice:start': { kind: FoeKind; night?: number };
  /** Une réponse à un coup, bonne ou mauvaise ; `won` : l'objectif vient d'être atteint. */
  'practice:score': { kind: FoeKind; answer: import('./types').Answer; streak: number; won: boolean };
  /* village et interface */
  'interact:near': { id: string; label: string } | null;
  'interact:use': { id: string };
  /** Un geste du village vient d'aboutir : son et particules. */
  'village:act': { what: 'well' | 'hearth' | 'knock' | 'marble' | 'board' | 'sit' | 'gift' | 'ring' | 'pat' | 'pebble' };
  /** Vie du village, à entendre d'où elle vient : causerie, rire, air fredonné, corbeaux qui s'envolent. */
  'village:life': { what: 'murmure' | 'rire' | 'fredon' | 'envol' | 'corbeau' | 'chien' | 'gratte'; who?: import('./types').FolkId; at: { x: number; y: number; z: number } };
  /** Petit message sans panneau, au village. */
  /** À la veillée des noms, la parole passe à quelqu'un ; null : elle retourne à tous. */
  'village:tell': { who: import('./types').FolkId | null };
  /** Un feu du village, redit tant qu'il brûle ; à zéro, il s'éteint. `wet` : on vient d'y jeter de l'eau. */ 'village:fire': { at: import('three').Vector3; heat: number; wet?: boolean; /** Un feu de camp, entre ses pierres. */ small?: boolean };
  'village:note': { title: string; line: string; time?: number };
  'anvil:strike': { good: boolean };
  /** Trempe choisie à l'enclume ; `hot` : laissée à la braise. */ 'anvil:quench': { hot: boolean };
  /** Le héros vient d'être posé sur un banc ; son premier pas le relève. */
  /** Un seau plein à bout de bras, ou plus rien. `what` : un pot de braises ; `heat` : ce qu'il leur reste, de 0 à 1. */ 'hero:carry': { on: boolean; what?: 'braises'; heat?: number };
  'hero:sit': { /** L'œil descend à vue, sans voile. */ slow?: boolean };
  'ui:click': Record<string, never>;
  'ui:hover': Record<string, never>;
  /** Une quête avance ; `ready` : l'objectif est atteint, reste à la rendre. */
  'quest:progress': { id: string; title: string; count: number; goal: number; ready: boolean };
  /** Quête surprise : elle se présente, elle est tenue, ou la vague l'emporte. */ 'quest:surprise': { state: 'offre' | 'tenue' | 'passee'; title: string; text: string; goal: number; /** Un pillard entre avec elle. */ prey?: boolean; /** Rien à compter : il faut tenir jusqu'au bout de la vague. */ hold?: boolean };
  /** Un homme sans masque entre, les mains vides ; puis la vague passe, et il est encore debout. */
  'night:guest': { hardness: number };
  /** Celui qui a fait tomber le héros revient, son arme dans le dos. */
  'night:claim': { kind: FoeKind; rank: 1 | 2 | 3; arm: ModelId };
  'foe:spared': { foe: Foe };
  /** Le dernier de la vague ne se bat plus ; puis il s'en va, ou le héros l'abat. */
  /** Vorgar plie le genou, puis ce que le héros en fait. `appel` : il s'est mis à sonner. */ 'night:kneel': { state: 'offre' | 'appel' | import('./types').BellRule; foe: Foe };
  /** Un cercle se forme autour du héros, et ce qu'il en fait. `touche` : il a frappé l'un de ceux qui attendent. */ 'night:circle': { state: 'offre' | 'touche' | 'duel' | 'tenu' | 'trahi' | 'refus'; foe: Foe }; 'circle:touch': { foe: Foe; kind: AttackKind };
  'foe:yield': { foe: Foe; state: 'pose' | 'parti' | 'abattu' };
  /** Le pillard est ressorti avec son sac. */
  'foe:escape': { foe: Foe };
  'quest:accepted': { id: string; title: string };
  'quest:claimed': { id: string; title: string; reward: string };
  /** Fait d'armes : `done` vrai, il vient d'être inscrit ; faux, celui que l'on visait est rompu. */
  'feat:news': { name: string; done: boolean };
  'gear:equip': { id: string; slot: string; on: boolean };
  'gear:improve': { id: string; level: number };
  'gold:spent': { amount: number };
  'chest:open': { rarity: string };
  /** Geste arme en main, demandé au héros. */
  'hero:emote': { what: import('./types').HeroEmote };
  'oath:set': { id: string; rank: number };
  /* arène */
  'duel:start': { rival: string; mode: import('./duel').DuelMode };
  'duel:round': { round: number; score: [number, number]; in: number };
  'duel:go': Record<string, never>;
  'duel:end': { winner: 'me' | 'rival' | null; final: boolean; score: [number, number] };
  'duel:net': { state: import('./duel').NetState };
  /** Bref ralenti du monde (part de vitesse, durée réelle), sans toucher à la caméra. */
  'slowmo': { rate: number; time: number };
  /* à pied */
  /** Le lieu a changé sous les pas du héros, qui n'a pas bougé. */
  'place:cross': { from: import('./types').LevelId; to: import('./types').LevelId };
  /** Arrêté devant une herse : le lieu d'après n'est pas prêt, ou n'a pas pu l'être. */
  'place:wait': { door: import('./types').DoorId; on: boolean; failed: boolean };
  /** Une herse ou une grille tombe ou se lève. */
  'place:gate': { at: THREE.Vector3; shut: boolean };
  /** La porte de la Fosse, en bas de son escalier : on la passe, dans un sens ou dans l'autre. */
  'pit:door': { at: THREE.Vector3 };
  /** Une pièce de l'arène agit. `k` : 0 prévient, 1 fait. */
  'place:act': { what: 'herse' | 'mur' | 'trappe' | 'plancher' | 'cloche' | 'bloc' | 'lampe'; at: THREE.Vector3; k: 0 | 1 };
  /** Bourse ou jeton ramassé en chemin ; les gains sont ceux vraiment versés. */
  /** Le nid de la corneille, vidé. */
  'road:nest': { gold: number; shards: number };
  'road:loot': { id: string; gold: number; shards: number };
  /** Matière ramassée en route, et ce que l'on en a maintenant. */ 'road:matter': { got: Partial<import('./types').Matters>; have: import('./types').Matters };
  /** Une pièce d'équipement trouvée en route. */ 'road:piece': { name: string; rarity: string; worn: boolean };
  /** Une trouvaille sans usage. */ 'road:curio': { name: string; text: string };
  /** Elle est vendue ; `right` : à la bonne personne. */ 'curio:sold': { id: import('./types').CurioId; gold: number; right: boolean };
  /** Une rafale lève la neige autour du héros, pour `time` secondes. */ 'air:gust': { time: number; /** Bourrasque de nuit : elle pousse. */ strong?: boolean };
  /** Des pas déjà là quand on arrive, en coordonnées du monde ; une liste vide les efface. */ 'road:trail': { steps: readonly import('./types').TrailStep[] };
  /** La neige se referme sur le chemin, ou se lève. */ 'road:storm': { on: boolean };
  /** Trois coups sur une échelle, dans la neige. */ 'road:tap': { at: import('three').Vector3 };
  /** La glace du puits reçoit un coup, ou des braises (`warm`) ; `open` : elle a cédé. */ 'village:ice': { at: import('three').Vector3; warm: boolean; open: boolean };
  /** Trois coups contre le pilier du portail ; `own` : ceux du dormeur, sinon la réponse, au fond de la galerie. */ 'village:knock': { at: import('three').Vector3; own: boolean };
  /** Un coup sous des pierres ; `own` : celui du héros. */ 'road:knock': { at: import('three').Vector3; own: boolean };
  /** On vient de se baisser pour prendre quelque chose, là. */ 'road:take': { at: import('three').Vector3; rare: boolean };
  /** L'établi a servi. */ 'gear:craft': { id: string; rarity: string };
  /** Secousse et arrêt sur image demandés par le combat. */
  'shake': { power: number };
  'hitstop': { ms: number };
  'settings:changed': Record<string, never>;
}
type Fn<K extends keyof GameEvents> = (e: GameEvents[K]) => void;
export class EventBus {
  private map = new Map<keyof GameEvents, Set<(e: never) => void>>();
  on<K extends keyof GameEvents>(k: K, fn: Fn<K>): () => void {
    let s = this.map.get(k);
    if (!s) this.map.set(k, (s = new Set()));
    s.add(fn as (e: never) => void);
    return () => { s.delete(fn as (e: never) => void); };
  }
  emit<K extends keyof GameEvents>(k: K, e: GameEvents[K]): void {
    const s = this.map.get(k);
    if (s) for (const fn of [...s]) (fn as unknown as Fn<K>)(e);
  }
}
