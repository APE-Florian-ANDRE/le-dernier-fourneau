import { faceKill } from '../core/visage';
import { turns } from '../core/weather';
import { HOURS } from './hours';
import { stream } from '../core/math';
import { NEUTRAL } from '../core/mods';
import type { GiftId, KnotId, RenonceId, KnockRule, AlarmWay, BellRule, GrudgeEnd, GrudgeView, OrderId, Signal, StakeId, FlowWay, SkillUse, StrikeWay, EndWay, SerieWay, BrinkWay, WaitWay, GazeWay, BreathWay, MealWay, Alloy, CounterId, VowId, ConvictionId, FoeKind, NoireId, PliId, Renown, TenantId, TrempeId, ArmId, AttrId, ArtId, FolkId, TaleLine, TourWhat, TourWhen, TraitId, VoieId, Card, ChestLoot, Ctx, DailyPlan, DailyView, Foe, GearSetId, GearState, HeroId, HeroStats, Look, CurioId, Matters, NightMods, NightReport, OathId, OathView, Profile, Progress, QuestView, RecipeView, RunState, ShopItem, VillageEvent, GraveHow, StepWay, WaveSpec, NightPlace } from '../core/types';
import type { Arsenal } from './arsenal';
import { BANISHES, ELITE_GOLD, GOLD_BY_KIND, HERO_BASE, NIGHT_COUNT, REROLLS, nightBonus, xpToNext } from './balance';
import { computeMods, isOath, nightShards, oathRank, oathViews, VIGIL, VIGIL_PAYS, vigilGold, vigilShards } from './challenge';
import { DAILY, dailyEnd, dailyView } from './daily';
import { TRIP, tripStops } from './expedition';
import { payOf } from './fireside';
import { openTiers, pickArt, pickTwin, wornArts, passOf } from './arts';
import { mend, scarStat, wound, woundLine, woundOf } from './cicatrices';
import { HOLDS } from './renfort';
import { GLAS_FROM, glasLine } from './glas';
import { ALARM_PAY, ALARM_TRAIT, alarmDear, alarmDue, alarmWord, broken, type Alarm } from './alarme';
import { BLAZE_PAY, blazeDue, blazeWord, type Blaze } from './brasier';
import { WATCH_RULE, watchDue, watchWord } from './guetteur';
import { RAID, RAID_PAY, raidWord, type Bag } from './pillards';
import { setAccent, speak, wornAccent } from './accent';
import { flow, setFlow, wornFlow } from './elan';
import { finish, setEnd, wornEnd } from './fin';
import { setStrike, strike, wornStrike } from './frappe';
import { chain, setSerie, wornSerie } from './serie';
import { setBrink, survive, wornBrink } from './sursaut';
import { setWait, waited, wornWait } from './attente';
import { setConviction, sideOf, wornConviction } from './conviction';
import { gazed, setGaze, wornGaze } from './regard';
import { ate, setMeal, wornMeal } from './repas';
import { setBreath, winded, wornBreath } from './souffle';
import { setAlloy, wornAlloy } from './alliage';
import { countered, setCounter, wornCounter } from './contre';
import { setFruit, setVow, VOW_TEXT, vowed, VOWS, wornFruit, wornVow } from './voeu';
import { AGAINST, grown, setBorn, wornBorn } from './inne';
import { setKnot, tied, wornKnot } from './noeud';
import { renonceOf, renounce } from './renonce';
import { takeTemper, wornTemper } from './temperament';
import { aptsOf, CORPS, corpsDue, shift, shiftsOf, STAND } from './corps';
import { setAppui, tread, wornAppui } from './appui';
import { feed, setOrder, wornOrder } from './ordre';
import { crease, smooth, wornPli } from './pli';
import { letterDue, letterText, PACT_TRAIT, pactKept, pactLine } from './pacte';
import { CONTE_GOAL, conteLine, CONTES, finOf } from './contes';
import { emberWord } from './braises';
import { COUNCIL, councilOpen, councilWord, follows, leanOf, pebbles, wooded, woodDear, woodOf, type Wood } from './conseil';
import { slideWord } from './eboulis';
import { strayDue, strayed, strayHour, strayWay, strayWord, type StrayEnd } from './petits';
import { followed, followWord, type FollowEnd } from './suivi';
import { stormed, stormWord, type StormEnd } from './tourmente';
import { pupilDue, pupilWord, taught, type PupilEnd } from './apprenti';
import { iceDue, iceHour, iceWord, thirsted, type IceEnd } from './gel';
import { bellDue, bellWord, pealed, type BellEnd } from './clarine';
import { harkDue, harked, harkWord, type HarkEnd } from './ecoute';
import { captiveDue, captived, captiveWord, type CaptiveEnd } from './captif';
import { gloomDue, gloomed, gloomWord, type GloomEnd } from './eteint';
import { PACK_GOT, PACK_SAID, packDue, packWord } from './sac';
import { burnt, CLEAN, cleanHands, keptNoire, NOIRE, noireCard, noireDue, noireLine, omen, settle } from './noires';
import { engrave, graveLine, graveOf, tally } from './gravure';
import { inHand, reforge, refonteLine, tried } from './refonte';
import { flipPass, takePass } from './passes';
import { Cibles, LOST, type Verdict } from './cibles';
import { Lieu } from './lieux';
import { mayBuild, PLACE_WORKS } from './ouvrages';
import type { Shown } from '../core/wary';
import type { Works, WorkWay } from '../core/works';
import { SAISONS, seasoned, type SaisonId } from './saisons';
import { cleared, WINTERS, type Keep } from './hivers';
import { botteOf, botteCost, botteText, BOTTES, grudgeOf, grudgeWord, settleStake, stakesOf } from './revanche';
import { learnTour, tourFree, tourLine, tourOf, tourReady } from './tour';
import { isChief } from '../core/chief';
import { KNEEL_SAID } from './genou';
import { asleep, dreamDue, dreamHour, knockOf, sleeperOf, wakeful, type Sleeper } from './marcheur';
import { CIRCLE, CIRCLE_SAID, circleFrom, circleWave } from './cercle';
import { lootOf, RECALL, RECALL_SAID, recallNews, recallNight, recallWave, type RecallEnd, type RecallNow } from './rappel';
import { avisShard, billDue, forgeFavour, gathered, hostOf, meetHour, pending, STORIES, type Host } from './rendezvous';
import { culprit, openCase, payFor, readClue, REFILL, type Suspect } from './enquete';
import { learn } from './lecons';
import { lentPli, lesson, relayOf } from './releve';
import { ARMS } from '../core/looks';
import { COMES, debtDue, EVEN, fell, GONE, HOARD, letGo, QUITS, TAKEN, type Debt } from './dette';
import { askers, livingIn, LOGIS_FROM, type MarkId } from './logis';
import { closed, forgiven, lay, pileWord } from './restes';
import { chanceOf, SURPRISE, surpriseOf, type Surprise } from './surprises';
import { inPocket, letterFor, POSTAGE } from './lettres';
import { OWN, OWN_GOAL } from './propre';
import { guestDue, sideDue, LEAVES, taleLines, type Tale } from './tale';
import { KNOWN, NAMES, RENOWN, type NameId } from './noms';
import { namesFor, VEILLEE_FROM, voicesOf, type Memory, type Voice } from './veillee';
import { keepTrait, pickTrait, rootOf, TRAITS, wear, wornTrait } from './traits';
import { FORK, step, takeFork, wornFork } from './fourches';
import { openVoie, pickVoie, trialOf, voieOf, wornVoie } from './voies';
import { CHOICES, isChoice, type ChoiceId, type Chosen } from './choices';
import { FeatWatch, FEATS } from './feats';
import { pen } from './foebook';
import { ownsLook, wornLook } from './looks';
import { NEST } from './corneille';
import { CURIO_MAX, curioById, priceFor } from './curios';
import { BOND, bondLine, LIEN, pickedUp, SKY_NAMES, suitor, type Bond, type SkyPick } from './lien';
import { canPay, MATTER_MAX, MATTERS, MELT, recipeOf, recipeViews, COMMON_GEAR } from './matter';
import { OUT } from '../world/village/revival';
import { QuestBook } from './quests';
import { WEAPON_NAME, applyCard, drawCards, readyUniques, RECIPES, type CardKey } from './cards';
import { bonusText, chestCost, DUPLICATE_GOLD, DUPLICATE_SHARDS, EVENT_COST, EVENT_DISCOUNT, EVENT_IDS, EVENTS, gearById, gearLevel, gearScale, gearViews, levelCost, REFORGE_COST, reforgeable, rollGear, setCount, setViews, shopItems, sumBonus, SURGE, type Gear } from './economy';
import { BOONS, CONTRACTS, DOOR_GIFT, doorLine, edgeBoon, giftDoor, isArm, isEdge, isTrempe, tempersFor, MARBLES, posted, type BoonId, type ContractId } from './errands';
import { browserStore, defaultProfile, defaultVillage, fateOf, loadSave, PURSE, writeSave, type Store, type VillageMemory, type Vow } from './profile';
import { claimReceipt, dropReceipt, keepReceipt } from './receipt';
import { defeatHint, nightNotes, NightWatch } from './report';
import { arsenalPower, computeStats, type StatsInput, type Surge } from './stats';

/** Sourds abattus à partir desquels une nuit perdue compte comme un vrai retour. */
const REAL_NIGHT_KILLS = 10;
/** Rien de bâti : toujours le même objet, on le lit à chaque image. */
const NO_WORKS: Works = {}, NO_BOND: Bond = {};

type Opening = 'serments' | 'defi' | 'expedition' | 'veille';
/** Le bilan, plus ce que la nuit vient d'ouvrir et les préparatifs qui resserviront si l'on retente aussitôt. */
/** Une expédition en cours. `study` : des cartes attendent au prochain feu. */
export interface Trip { held: number; gold: number; shards: number; study: boolean; /** Ce qu'il restait du dernier feu, de 0 à 1. */ heat: number }
export interface NightOutcome extends NightReport { opened?: Opening[]; prepared?: boolean }

/** Le contrat Progress, plus ce dont la boucle de jeu a besoin. */
export interface Veillee { voices: Voice[]; names: readonly [NameId, NameId] }
export interface GameProgress extends Progress {
  /** `trip` : premier feu d'une expédition. */ startRun(hero: HeroId, daily?: DailyPlan, trip?: boolean): void;
  /** Expédition en cours : feux tenus, et ce qu'ils ont déjà rapporté. */ readonly trip: Trip | null;
  /** Un feu tient : l'or est versé, la partie attend le suivant. */ holdLeg(): void; /** Ce qu'il reste du feu, avant de solder l'étape. */ embers(heat: number): void;
  /** Le feu d'expédition sur le héros : -1 il est mort, 1 il réchauffe. */ warmth(k: -1 | 0 | 1): void;
  /** Reprend la partie au feu suivant ; false s'il n'y a rien à reprendre. */ resumeRun(): boolean;
  /** Halte : des cartes de plus au prochain feu ; ou de la matière. */ study(): void; scavenge(got: Partial<Matters>): void; /** Une besace peut paraître cette nuit-là. */ packed(night: number): boolean; /** Elle est sur le dos du héros. */ burden(on: boolean): void; /** Ouverte au feu. */ unseal(): void; /** Laissée. */ forsake(): void; /** Le feu de veille peut tomber cette nuit-là ; comment cela a fini ; ce qu'il en reste. */ fades(night: number): boolean; settleFire(did: GloomEnd): void; readonly watchfire: GloomEnd | null; /** Hughes peut être emmené cette nuit-là ; comment cela a fini ; sa longe est tendue près du feu. */ abducts(night: number): boolean; settleRapt(did: CaptiveEnd): void; /** Un Sourd peut venir regarder cette nuit-là ; ce qu'il en a emporté. */ watches(night: number): boolean; /** Une cloche peut passer cette nuit-là ; comment cela a fini ; à charger d'avance. */ bells(night: number): boolean; settleBell(did: BellEnd): void; readonly belled: boolean; settlePupil(did: PupilEnd): void; /** Les Sourds peuvent s'arrêter pour écouter cette nuit-là ; ce que l'on a fait. */ harkens(night: number): boolean; settleHark(did: HarkEnd): void; /** Comment a fini la tourmente. */ weathered(did: StormEnd): void; /** Comment a fini celui qui suivait. */ trailed(did: FollowEnd, at?: readonly [number, number]): void; readonly tether: boolean; readonly tethered: 'rapt' | 'longe' | null; /** Sa lampe est au feu de veille. */ readonly lamplit: boolean; /** Ce qu'une arène peut avoir à montrer. */ readonly watchman: 'besace' | 'lampe' | null;
  /** Oublie cartes et butin de la dernière nuit : le héros tel qu'il part. Sans effet pendant une nuit. */
  bare(): void;
  readonly village: Readonly<VillageMemory>;
  /** Heure qu'il est au village, écrite avec la prochaine sauvegarde. */ setHour(h: number): void;
  /** Déjà pris sur la route ? La bourse revient au retour au village, si une nuit a compté depuis ; un jeton jamais. */ looted(id: string): boolean;
  /** Verse aussitôt une bourse (`bourse`, en or) ou un jeton (`jeton:<arène>`, en éclats), et sauvegarde. Rend ce qui est versé : zéro si c'était déjà pris. */ takeLoot(id: string, gold: number, shards?: number): { gold: number; shards: number };
  /** Ajoute de la matière prise en route, une fois par `id` et par tour. */ takeMatter(id: string, got: Partial<Matters>): boolean;
  /** Tombé en route : la bourse du tour est perdue, et la moitié de la matière. */ robbed(): { purse: boolean; matter: boolean };
  /** Rend (0) ou garde (1) le sac d'un pillard ; faux si c'est déjà fait. */ sack(b: Bag, did: 0 | 1): boolean;
  grudge(): GrudgeView | null; /** Issue d'une revanche ; null : on la refuse. */ settleGrudge(stake: StakeId | null, won: boolean): GrudgeEnd | null;
  /** Le guetteur a parlé, est tombé, ou n'avait rien à dire. Faux si c'est déjà écrit. */ watched(saw: Shown | null, felled: boolean): boolean; /** Il peut se tenir sur le chemin au prochain départ. */ readonly spied: boolean;
  /** Le feu peut prendre au village, à ce retour. */ readonly blazing: boolean; /** Ce qu'il en a laissé, pour le décor. */ readonly ashes: readonly [0 | 1 | null, 0 | 1 | null] | null; /** Les deux feux sont finis : on retient ce qui est sauf. */ quench(b: Omit<Blaze, 'turn'>): void;
  /** Les Sourds peuvent entrer au village, à ce retour. */ readonly besieged: boolean; /** Ce que l'on a décidé, tant qu'ils y sont. */ alarm: AlarmWay | null; /** Ce qu'ils ont laissé à terre. */ readonly broken: readonly [boolean, boolean]; /** C'est fini : on retient ce qui est sauf. */ withstand(a: Omit<Alarm, 'turn' | 'raw' | 'said'>): void;
  /** Vide le nid de la corneille (0), ou y laisse une pièce (1). */ nest(did: 0 | 1): void;
  /** Range une trouvaille ; false si le sac en est plein. */ takeCurio(id: CurioId): boolean;
  /** La vend à quelqu'un. L'or reçu, ou 0. */ sellCurio(id: CurioId, who: FolkId): number; /** La donne à qui la reconnaît, sans rien demander ; faux si ce n'est pas cette personne. */ giveCurio(id: CurioId, who: FolkId): boolean;
  /** Qui veut donner sa parole à ce retour. */ readonly suitor: FolkId | null; /** De qui on l'a. */ readonly bond: Readonly<Bond>; /** Accepte ou refuse, une fois pour toutes. */ pledgeWith(who: FolkId, yes: boolean): boolean; /** Le temps demandé à Brémond, une fois par retour. */ chooseSky(sky: SkyPick): boolean;
  /** Emporte l'arme d'un garde pour la prochaine nuit ; elle remplace celle que l'on portait déjà. */ takeArm(id: string, arm: ArmId): boolean;
  /** Emporte une pièce trouvée en route ; portée d'office si sa place est libre. */ takePiece(id: string, gear: string): boolean;
  /** Se chauffer au feu des veilleurs, une fois par montée : une carte dès le début de la prochaine nuit. */ warmHands(): boolean;
  /** Ouvrages bâtis dans les arènes. */ readonly works: Works; /** Bâtit l'ouvrage `way` de ce lieu, une fois pour toutes ; faux si la nuit n'est pas tenue, si c'est fait, ou si la matière manque. */ raise(place: NightPlace, way: WorkWay): boolean;
  /** Change la mémoire des rencontres, donne un trait s'il y en a un, et sauvegarde. */ retell(change: (t: Tale) => void, trait?: TraitId): void;
  /** La veillée des noms est due à ce héros ; null sinon. */ readonly veillee: Veillee | null; /** Reçoit l'un des deux noms proposés, une fois pour toutes. */ christen(id: NameId): void;
  /** La glace a fermé le puits. */ readonly iced: boolean; /** Comment elle a cédé. */ settleIce(did: IceEnd): void; /** Quelqu'un s'est levé cette nuit, et l'on ne le sait pas encore. */ readonly stirred: boolean; /** Tobin manque ce matin : de quel côté partent les pas ; null, il est là. */ readonly strayWay: 0 | 1 | null; /** Au bout d'une piste, ou sous la neige. */ settleStray(did: StrayEnd): void; /** Tobin a quelque chose à dire. */ stir(): void; /** Il l'a dit. */ hearTobin(): void; /** Qui se lève la nuit, tant que rien n'est joué. */ readonly sleeper: Sleeper | null; /** C'est l'heure. */ readonly dreaming: boolean; /** Comment cela finit ; null : personne n'était là. */ awaken(did: 'reveil' | KnockRule | null): void; readonly heeded: KnockRule | null;
  /** Vorgar peut plier le genou, et ce qu'il est devenu. */ readonly kneels: boolean; readonly bell: BellRule | null;
  /** Ce que les Sourds savent du héros, pendant une nuit. */ readonly renown: Renown | null; /** Un mort ne condamne plus les suivants. */ readonly forgiven: boolean; /** Le premier entré attend le coup du héros. */ readonly saluted: boolean; /** Blaise lui a dit quand crier. */ readonly heard: boolean; /** Dans cette vague, l'un d'eux peut le vouloir seul. */ readonly dared: boolean;
  /** Qui habite la maison de l'entrée ; qui en demande la clé, vide si elle est donnée ou s'il est trop tôt. */ readonly tenant: TenantId | null; /** La clé est sur la porte. */ readonly keyed: boolean; readonly askers: readonly TenantId[];
  /** La lettre laissée sous les pierres par l'hiver d'avant ; null : rien, ou déjà lue. */ readonly letter: string | null; promise(way: 0 | 1): boolean;
  /** Un hiver recommence, et l'on n'a pas dit lequel. */ readonly seasonDue: boolean; setSeason(id: SaisonId): boolean;
  /** Tour de main : null, rien à montrer encore ; vrai s'il peut en changer à ce retour. */ readonly tourOpen: boolean | null; learnTour(on: TourWhen, what: TourWhat): boolean; /** Fait graver l'arme du héros. */ engrave(kind: FoeKind, how: GraveHow): boolean; /** Fait refaire l'arme du héros sur une forme essayée. */ recast(arm: ArmId): boolean;
  /** Sorte de Sourd dont le héros mené garde la blessure ouverte ; null : rien à fermer. */ readonly wounded: FoeKind | null;
  /** Un billet vient d'arriver, et on ne l'a pas lu. */ readonly billed: boolean; /** Le rendez-vous tient toujours pour ce soir. */ readonly invited: boolean; /** Lit le billet. */ readBill(): void; /** Qui attend au puits, à cette heure. */ readonly meeting: Host | null; /** Répond à cette personne. */ answerMeeting(did: 0 | 1): boolean;
  /** Le conseil attend le caillou du héros. */ readonly voting: boolean; /** Où est allé le bois. */ readonly wood: Wood | undefined; /** Cailloux posés, tant que la table est là. */ readonly table: readonly [number, number] | null; /** Où cette personne posera le sien. */ leaning(who: FolkId): Wood;
  /** On a été prévenu. */ convene(): void; /** Tente de convaincre ; faux si elle refuse, null si l'on n'en a plus le temps. */ sway(who: FolkId): boolean | null; /** Pose son caillou : la jatte qui l'emporte. */ drop(w: Wood): Wood | null; /** Passe outre. */ force(): boolean;
  /** La caisse des avis a disparu, et l'affaire n'est pas close. */ readonly theft: boolean; /** Regarde un indice, ou ouvre seulement l'affaire. */ inspect(i?: number): string;
  /** Une seule accusation ; vrai si c'était bien cette personne. */ accuse(who: Suspect): boolean; /** Ce que l'on fait d'un aveu. */ settle(end: 'tu' | 'dit'): boolean; /** Remet la somme et clôt l'affaire. */ topUp(): boolean;
  /** Ce que paie un avis, selon ce qu'il reste dans la caisse. */ avisGold(id: ContractId): number;
  /** Donne la clé, une fois pour toutes. */ lodge(who: TenantId): boolean; /** Dit à Thècle où planter sa flamme, une fois par tour. */ mark(at: MarkId): boolean;
  /** Rang des tirages de ce tour, et de ceux du chemin, qui change au retour au village. */ readonly fate: number; readonly roadFate: number;
  /** Héros déjà mené qui attend sur le chemin ce tour-ci. */ readonly relay: HeroId | null;
  /** Son corps et celui du héros mené, à charger avec le chemin. */ readonly pair: readonly { hero: HeroId; look: Look | null }[];
  /** Prend le pli prêté, si c'est bien celui qu'on lui montre. */ borrow(id: PliId): boolean;
  /** Celui qui attend devient le héros mené, et l'autre attend à sa place. */ handOver(): HeroId | null;
  /** L'homme sans masque peut entrer à la prochaine nuit. */ readonly guest: boolean;
  /** Mathurin tient cette nuit-ci près du héros ; son corps doit être là ; il peut encore dire oui. */ readonly beside: boolean; readonly maybeBeside: boolean; readonly offersHold: boolean;
  /** Il monte ce soir. */ bring(): boolean; /** Ce que sa nuit devient. */ holds(what: keyof typeof HOLDS): void;
  /** Ce que quelqu'un a à dire du choix de ce héros ; une seule fois. */ word(who: FolkId): string | null;
  /** Remet la lettre que l'on porte pour lui, et l'or s'il la reçoit intacte ; null s'il n'y en a pas. */ post(who: FolkId): { text: string; gold: number } | null;
  /** Donne de la matière ; faux s'il en manque. */ spend(need: Partial<Matters>): boolean; /** Verse ce qu'une ronde rapporte. */ reward(got: Partial<Matters>, gold: number): void;
  /** Retient la promesse de Hughes, et sauvegarde ; null : elle est derrière nous. */ vow(v: Vow | null): void;
  readonly inRun: boolean;
  /** La vague que l'on peut rappeler au bout de cette nuit. */ recallable(night: number): { wave: WaveSpec; title: string; line: string } | null; /** Où en est ce rappel. */ readonly recalled: RecallNow | null;
  addXp(n: number): void;
  addGold(n: number): void;
  endRun(won: boolean, night: number): NightOutcome;
  /** Retour au village, d'où qu'on vienne : les préparatifs d'une nuit perdue sont oubliés. */
  comeHome(): void;
  /** Ce qui s'est ouvert et que Lise n'a pas encore annoncé ; la liste se vide en la lisant. */
  takeOpened(): Opening[];
  /** Tire éventuellement un événement au retour au village. */
  rollVillageEvent(): void;
  setHero(h: HeroId): void;
  wear(h: HeroId, look: Look | null): void;
  /** Préparatif du village ; false s'il a déjà servi depuis le dernier retour. */
  prepare(what: 'puits' | 'foyer'): boolean;
  /** Trempe choisie après la frappe, pour la prochaine nuit ; une seule à la fois. */ temper(id: TrempeId): void;
  /** Fin du passage à l'enclume : coups bien placés, de 0 à 3. */
  sharpen(hits: number): BoonId | null;
  contracts(): ContractId[];
  accept(id: ContractId | null): void;
  /** Ramasse une bille ; rend le nombre de billes retrouvées. */
  marble(i: number): number;
  /** Étape du relèvement que l'on n'a pas encore annoncée, puis null. */
  takeRisen(): number | null;
  /** Les billes sont toutes là : Tobin tient parole, une seule fois. */
  payMarbles(): boolean;
  /** Frappe à une porte. `gold` : pièces glissées par l'entrebâillement. */
  knock(i: number): { name: string; line: string; gold: number };
  /** Ce qui attend la prochaine nuit, en clair. */
  ready(): string[];
  /** Ce que Brémond a dit de la nuit qui vient, depuis le dernier retour ; null s'il n'a pas répondu. */
  readonly mine: number | null;
  /** Une seule question par retour ; false s'il a déjà répondu. */
  askMine(i: number): boolean;
  /** Quête rendue dont la question attend encore sa réponse. */
  asking(npc: FolkId): ChoiceId | null;
  /** Répond une fois pour toutes ; false si la question n'est pas posée. */
  choose(id: ChoiceId, answer: 0 | 1): boolean;
  resetProfile(): void;
  /** Armes automatiques de la nuit, construites par elle une fois ses modèles chargés ; null les rend. */
  arm(a: Arsenal | null): void;
  dispose(): void;
}

const OPENINGS: readonly Opening[] = ['serments', 'defi', 'expedition', 'veille'];
const emptyRun = (): RunState => ({ level: 1, xp: 0, xpNext: xpToNext(1), gold: 0, kills: 0, time: 0, weapons: [], gifts: [], rerolls: 0, banishes: 0 });

export class ProgressImpl implements GameProgress {
  readonly run: RunState = emptyRun();
  readonly profile: Profile;
  readonly village: VillageMemory;
  inRun = false;
  private hero: HeroId;
  private readonly cached: HeroStats = { ...HERO_BASE.brenna };
  private readonly banned = new Set<CardKey>(); /** Don avec lequel cette nuit a commencé. */ private born: GiftId | null = null; /** Vagues tenues cette nuit, avec les gestes portés. */ private ties = 0; /** La braise noire de cette nuit, tant qu'elle n'est pas venue. */ private omen: ReturnType<typeof omen> = null;
  private hand: Card[] = [];
  /** Défi du jour en cours, et rang du prochain tirage de cartes. */ private trial: DailyPlan | null = null; private draws = 0;
  private blessed = false;
  /** La cotte portée vient du village, et non des préparatifs gardés après une mort. */
  private lent = false;
  /** La dernière nuit a compté : entrer puis abandonner ne fait pas tourner le village. */
  private counted = true;
  /** Veille en cours, reconnue à sa première vague ; et veille interrompue, payée au chargement mais pas encore dite. */
  private vigilId = 0; private owed: { gold: number; shards: number } | null = null;
  private boons: BoonId[] = [];
  /** Préparatifs de la nuit qu'on vient de perdre, pour la retenter aussitôt. Jamais sauvegardés. */
  private lost: { boons: BoonId[]; blessed: boolean } | null = null;
  private opened: Opening[] = [];
  trip: Trip | null = null;
  private xpFrac = 0;
  private goldFrac = 0;
  private xpMul = 1;
  private goldMul = 1;
  /** Règles de la nuit, figées à son départ ; neutres au village. */
  private rules: NightMods = { ...NEUTRAL };
  private readonly surge: Surge = { flame: false, swift: false, tier: 0 };
  private flameLeft = 0;
  private swiftLeft = 0;
  private readonly watch: NightWatch; private readonly feats: FeatWatch; private look = 0;
  private arsenal: Arsenal | null = null;
  private readonly book: QuestBook;
  private readonly off: (() => void)[] = [];

  constructor(private readonly ctx: Ctx, private readonly store: Store | null = browserStore()) {
    const s = loadSave(store);
    // ctx.settings reste LA référence partagée : on y recopie les réglages sauvegardés.
    Object.assign(ctx.settings, s.profile.settings);
    s.profile.settings = ctx.settings;
    this.profile = s.profile;
    this.village = s.village; if (this.village.turn > 0) this.cast();
    this.hero = s.profile.hero;
    this.watch = new NightWatch(ctx.bus);
    this.feats = new FeatWatch(this.profile, (e) => ctx.bus.emit('feat:news', e));
    this.book = new QuestBook(ctx.bus, this.profile, () => this.inRun);
    this.owed = this.redeem();
    this.off.push(
      ctx.bus.on('player:vow', () => { this.tell(VOW_TEXT.broken, VOW_TEXT.brokenLine); }), ctx.bus.on('wave:start', (e) => { const vow = this.cached.voeu; if (vow && e.index === 0 && this.inRun) this.tell(VOW_TEXT.title, VOWS[vow].ask); if (this.recalled) return; this.tempt(e.index, e.total); this.welcome(e.index, e.total); this.summon(e.index, e.total); this.dare(e.index, e.total); }), ctx.bus.on('night:circle', (e) => this.circled(e.state)), ctx.bus.on('night:kneel', (e) => this.knelt(e.state)), ctx.bus.on('foe:spared', (e) => { if (e.foe.claims) this.letBe(); else this.spare(); }), ctx.bus.on('foe:yield', (e) => this.halted(e.state)), ctx.bus.on('wave:end', () => { if (this.cibles) this.rule(this.cibles.end()); else if (this.chance?.place) this.miss(true); else if (this.chance?.sans) this.seize(); else this.miss(); }), ctx.bus.on('foe:escape', (e) => { if (!e.foe.tag && this.chance?.goal.on === 'thief') this.miss(); }), ctx.bus.on('quest:progress', (e) => { if (e.id === SURPRISE && e.ready) this.seize(); }),
      ctx.bus.on('wave:start', (e) => { if (this.inRun && e.total <= 0) this.vigilId ||= Date.now(); }),
      ctx.bus.on('wave:end', () => { this.stand(); this.soothe(); this.eat(); this.noteVigil(); this.train(); if (this.recalled === 'prise') { this.recalled = 'repris'; this.tell(RECALL_SAID.won, lootOf(this.village.lot).back); } }),
      ctx.bus.on('night:recall', (e) => { if (e.state === 'offre') { this.recalled = 'offre'; this.dawnAt = this.run.time; } else if (e.state === 'prise') this.recalled = 'prise'; }),
      ctx.bus.on('foe:death', (e) => this.onKill(e.foe)),
      ctx.bus.on('foe:spawn', (e) => { if (this.inRun) pen(this.profile, e.foe.kind); }),
      ctx.bus.on('player:hurt', (e) => { if (e.amount > 0) this.struck = e.source ?? -1; }),
      ctx.bus.on('foe:spawn', (e) => { if (e.foe.claims) this.holder = e.foe.id; this.rule(this.cibles?.spawn(e.foe)); }), ctx.bus.on('foe:death', (e) => { this.rule(this.cibles?.death(e.foe, ctx.foes().list)); this.lieu.death(); }),
      // Le glas emprunte le son des cloches : seule une cloche du lieu compte.
      ctx.bus.on('place:act', (e) => { if (this.inRun) this.rule(this.lieu.act(e, e.what !== 'cloche' || !!ctx.level().targets?.some((t) => t.at.distanceToSquared(e.at) < 0.01))); }),
      ctx.bus.on('player:skill', () => this.ignite()),
      ctx.bus.on('player:hurt', (e) => { if (e.result === 'parried') this.slip('parade'); }), ctx.bus.on('player:dodge', () => this.slip('esquive')), ctx.bus.on('player:execute', () => this.slip('coup')),
      ctx.bus.on('player:shove', (e) => { if (e.hits > 0) this.slip('bourrade'); }), ctx.bus.on('foe:hit', (e) => { if (this.chance?.sans === 'visage' && faceKill(e)) this.miss(); }),
      ctx.bus.on('player:perfect', () => this.quicken()),
      ctx.bus.on('player:hurt', (e) => { if (e.result === 'parried') this.quicken(); }),
      ctx.bus.on('player:combo', (e) => { if (!this.inRun || this.surge.tier === e.tier) return; this.surge.tier = e.tier; if (this.full('sourd')) this.recompute(); }),
    );
    this.recompute();
  }

  /* ---------- nuit ---------- */
  /** Solde une expédition laissée en chemin. L'or des feux tenus est déjà versé. */
  private closeTrip(): Trip | null {
    const { trip } = this; if (!trip || this.inRun) return null;
    this.inRun = true; this.endRun(false, TRIP.code); return trip;
  }
  warmth(k: -1 | 0 | 1): void { if ((this.surge.fire ?? 0) === k) return; this.surge.fire = k; this.recompute(); }
  packed(night: number): boolean { return this.inRun && !this.trial && !this.trip && packDue(this.village.tale.sac, this.village.lot, night); }
  burden(on: boolean): void { if (!!this.surge.load === on) return; this.surge.load = on; this.recompute(); }
  unseal(): void { this.add(PACK_GOT); this.retell((t) => { t.sac ??= { did: 'ouvert', turn: this.village.turn }; }); }
  /** Jamais la nuit où une besace peut encore paraître : elle s'ouvre au feu. */
  fades(night: number): boolean { const { tale, lot } = this.village; return this.inRun && !this.trial && !this.trip && !packDue(tale.sac, lot, night) && gloomDue(tale.feu, lot, night); }
  settleFire(did: GloomEnd): void { this.retell((t) => { t.feu ??= { did, turn: this.village.turn }; }); }
  /** Une seule surprise de nuit à la fois : après la besace et le feu. */
  abducts(night: number): boolean { const { tale, lot } = this.village; return this.inRun && !this.trial && !this.trip && !packDue(tale.sac, lot, night) && !gloomDue(tale.feu, lot, night) && captiveDue(tale.captif, lot, night); }
  watches(night: number): boolean { const { tale, lot } = this.village; return this.inRun && !this.trial && !this.trip && !packDue(tale.sac, lot, night) && !gloomDue(tale.feu, lot, night) && !captiveDue(tale.captif, lot, night) && pupilDue(tale.eleve, lot, night); }
  harkens(night: number): boolean { const { tale, lot } = this.village; return this.inRun && !this.trial && !this.trip && !packDue(tale.sac, lot, night) && !gloomDue(tale.feu, lot, night) && !captiveDue(tale.captif, lot, night) && !pupilDue(tale.eleve, lot, night) && harkDue(tale.ecoute, lot, night); }
  bells(night: number): boolean { const { tale, lot } = this.village; return this.inRun && !this.trial && !this.trip && !packDue(tale.sac, lot, night) && !gloomDue(tale.feu, lot, night) && !captiveDue(tale.captif, lot, night) && !pupilDue(tale.eleve, lot, night) && !harkDue(tale.ecoute, lot, night) && bellDue(tale.clarine, lot, night); }
  settleBell(did: BellEnd): void { this.retell((t) => { t.clarine ??= { did, turn: this.village.turn }; }); }
  /** Comme pour Hughes : une nuit plus loin. */ get belled(): boolean { const { tale, lot } = this.village; return bellDue(tale.clarine, lot, Math.min(5, this.profile.nightsWon + 2)); }
  settleHark(did: HarkEnd): void { this.retell((t) => { t.ecoute ??= { did, turn: this.village.turn }; }); }
  settlePupil(did: PupilEnd): void { this.retell((t) => { t.eleve ??= { did, turn: this.village.turn }; }); }
  settleRapt(did: CaptiveEnd): void { this.retell((t) => { t.captif ??= { did, turn: this.village.turn }; }); }
  weathered(did: StormEnd): void { this.retell((t) => { t.tourmente ??= { did, turn: this.village.road.turn }; }); }
  trailed(did: FollowEnd, at?: readonly [number, number]): void { this.retell((t) => { t.suivi ??= { did, turn: this.village.road.turn, ...(at && { at }) }; }); }
  get tether(): boolean { return !this.trial && !this.trip && this.village.tale.captif?.did === 'sauve'; }
  /** Une arène se prépare d'avance : on voit une nuit plus loin. */
  get tethered(): 'rapt' | 'longe' | null { const { tale, lot } = this.village; return tale.captif ? (tale.captif.did === 'sauve' ? 'longe' : null) : captiveDue(undefined, lot, Math.min(5, this.profile.nightsWon + 2)) ? 'rapt' : null; }
  get watchfire(): GloomEnd | null { return this.trial || this.trip ? null : this.village.tale.feu?.did ?? null; }
  forsake(): void { this.retell((t) => { t.sac ??= { did: 'laisse', turn: this.village.turn }; }); }
  get lamplit(): boolean { return !this.trial && this.village.tale.sac?.did === 'rendu'; }
  get watchman(): 'besace' | 'lampe' | null { const { tale, lot } = this.village; return tale.sac ? (tale.sac.did === 'rendu' ? 'lampe' : null) : packDue(undefined, lot, Math.min(5, this.profile.nightsWon + 2)) ? 'besace' : null; }
  embers(heat: number): void { if (this.trip) this.trip.heat = heat; }
  holdLeg(): void {
    const { trip: t, run: r, profile: p } = this; if (!t || !this.inRun || t.held >= TRIP.legs - 1) return;
    this.addGold(payOf(TRIP.gold[t.held]!, t.heat)); r.gold += Math.round(r.gold * (this.rules.gold - 1));
    p.gold += r.gold; t.gold += r.gold; r.gold = 0; p.shards += TRIP.shards[t.held]!; t.shards += TRIP.shards[t.held]!;
    this.village.hour = TRIP.hours[t.held]!; t.held++;
    this.inRun = false; this.hand = []; this.calm(); this.arsenal?.clear(); this.recompute(); this.save();
  }
  resumeRun(): boolean {
    if (!this.trip || this.inRun) return false;
    this.inRun = true; this.recompute();
    if (this.trip.study) { this.trip.study = false; this.xpFrac = 0; for (let i = 0; i < TRIP.cards; i++) { this.run.xp = this.run.xpNext; this.levelUp(); } }
    return true;
  }
  study(): void { if (this.trip) this.trip.study = true; }
  scavenge(got: Partial<Matters>): void { this.add(got); this.save(); }
  recalled: RecallNow | null = null; /** Temps de la nuit quand sa dernière vague est tombée. */ private dawnAt = 0;
  recallable(night: number): ReturnType<GameProgress['recallable']> {
    const { tale, lot } = this.village, wave = this.inRun && !this.trial && !this.trip && !tale.rappel && night === recallNight(lot) ? recallWave(night) : null;
    return wave && { wave, title: RECALL_SAID.title, line: `${lootOf(lot).line} ${RECALL_SAID.ask}` };
  }
  startRun(hero: HeroId, daily?: DailyPlan, trip = false): void {
    this.recalled = null; this.soothed = this.sliced = this.dared = false;
    this.closeTrip(); this.trip = trip ? { held: 0, gold: 0, shards: 0, study: false, heat: 1 } : null;
    this.trial = daily ?? null; this.draws = 0;
    this.hero = hero; this.profile.hero = hero;
    this.arsenal?.clear();
    this.strip(); const told = daily ? null : wornOrder(this.profile, this.hero); if (told) this.run.ordre = told;
    const free = !daily && cleanHands(this.profile, this.hero) ? CLEAN : 0;
    this.run.rerolls = REROLLS + sumBonus(this.profile.upgrades).reroll + free;
    this.run.banishes = BANISHES + free;
    // Le défi du jour est le même pour tous : pas de braise noire.
    this.omen = daily || trip || this.profile.nightsWon < NOIRE.from ? null : omen(this.profile, this.hero, stream(this.village.lot, 71, this.village.turn));
    this.banned.clear(); this.hand = []; this.ties = 0; this.xpFrac = 0; this.goldFrac = 0;
    // Le don de naissance est déjà dans sa main, et son contraire n'est plus dans le jeu.
    this.born = daily ? null : wornBorn(this.profile, this.hero); if (this.born) { this.run.gifts.push({ id: this.born, level: 1 }); this.banned.add(AGAINST[this.born]); }
    this.blessed = this.lent = this.village.blessed; this.village.blessed = false;
    this.boons = this.village.boons; this.village.boons = [];
    // Retenter sans repasser au village : mêmes préparatifs, jamais ajoutés à de nouveaux. Une arme ramassée entre-temps ne fait que remplacer la précédente.
    if (this.lost && this.boons.every(isArm) && !this.blessed) { const found = this.boons; this.boons = [...this.lost.boons.filter((b) => !found.length || !isArm(b)), ...found]; this.blessed = this.lost.blessed; }
    this.lost = null;
    // Les préparatifs partent avec la nuit : recharger la page en plein combat ne doit pas bloquer le puits.
    this.village.used = this.village.used.filter((u) => u === 'cadeau');
    this.watch.reset(); this.feats.reset(); this.look = 0; this.calm();
    this.rules = daily ? { ...computeMods(daily.oaths), seed: daily.seed } : seasoned(computeMods(this.unlocked('serments') ? this.profile.oaths : {}), this.village.saison, finOf(this.village.saison, this.village.tale.conte)); if (trip) this.rules = { ...this.rules, food: this.rules.food * TRIP.food };
    if (!daily) { this.rules = wooded(this.rules, woodOf(this.village.tale.conseil)); if (!trip) this.rules = pealed(thirsted(harked(stormed(taught(followed(captived(strayed(gloomed(this.rules, this.village.tale.feu), this.village.tale.petits), this.village.tale.captif), this.village.tale.suivi), this.village.tale.eleve), this.village.tale.tourmente), this.village.tale.ecoute), this.village.tale.gel), this.village.tale.clarine); this.keepWord(); }
    this.loaf = !daily && this.bond.who === 'odile' ? Math.min(1, this.rules.food) * LIEN.bread : 0; if (this.loaf) this.rules = { ...this.rules, food: 0 };
    this.inRun = true;
    this.claim = null; this.holder = this.struck = -1;
    this.book.begin(); this.lieu.begin(daily ? null : this.works); this.chance = null; this.cibles?.clear(); this.cibles = null; const test = trialOf(this.profile, this.hero); if (test && !daily) this.book.side(test.id, test.name, test.goal);
    if (!daily && this.village.tale.propre?.[this.hero]?.step === 'promis') this.book.side(OWN_GOAL, OWN[this.hero].title, OWN[this.hero].goal);
    { const { saison, tale } = this.village; if (!daily && saison && tale.conte?.step === 'promis') this.book.side(CONTE_GOAL, CONTES[saison].title, CONTES[saison].goal); }
    this.recompute();
    if (!daily && this.village.tale.braises?.warm) { this.run.xp = this.run.xpNext; this.levelUp(); }
    this.save();
  }

  private strip(): void { delete this.run.noire; delete this.run.ordre; Object.assign(this.run, emptyRun()); this.run.weapons.push({ id: 'arme_heros', level: 1, cooldown01: 0 }); }
  bare(): void { if (this.inRun) return; this.arsenal?.clear(); this.strip(); this.recompute(); }

  endRun(won: boolean, night: number): NightOutcome {
    const r = this.run, p = this.profile, l = this.watch.log, heat = this.rules.heat, vigil = night === VIGIL, { trip } = this;
    if (vigil) won = false;
    // La nuit a fini avec sa dernière vague : le rappel ne compte pas dans son temps.
    const end: RecallEnd | null = won && this.inRun && this.recalled ? (this.recalled === 'repris' ? 'repris' : this.recalled === 'prise' ? 'perdu' : 'laisse') : null; this.recalled = null;
    if (end) { r.time = this.dawnAt; if (end === 'perdu') r.gold = Math.ceil(r.gold * (1 - RECALL.loss)); }
    // La ferveur se paie à l'arrivée : quitter une nuit difficile à peine entamée ne rapporte pas plus qu'une nuit simple.
    const paid = won || (vigil && l.waves >= VIGIL_PAYS), kept = paid || (trip !== null && trip.held > 0);
    if (this.inRun && paid) {
      this.addGold(trip ? payOf(TRIP.gold[TRIP.legs - 1]!, trip.heat) : won ? nightBonus(night) : vigilGold(l.waves));
      r.gold += Math.round(r.gold * (this.rules.gold - 1));
    }
    // Le défi du jour tient ses propres comptes : ni l'histoire ni les records des nuits n'avancent.
    const trial = this.inRun && this.trial ? dailyEnd(p.daily, this.trial, won, r.time, l.waves) : null;
    const before = trip ? p.bestTrip || undefined : p.best[night];
    const record = trial ? trial.record : this.inRun && (vigil ? l.waves > p.bestVigil : won && (before === undefined || r.time < before));
    const report: NightOutcome = { won, night, time: r.time, kills: r.kills, level: r.level, gold: r.gold, record };
    if (!won) report.hint = defeatHint(l, r, night);
    if (!won && l.killer) report.killer = l.killer;
    if (this.inRun) {
      const died = !won && !this.ctx.player().alive, shut = OPENINGS.filter((w) => !this.unlocked(w));
      const notes = nightNotes(l); if (notes) report.notes = notes;
      report.bestCombo = l.combo; report.executions = l.executions;
      if (heat > 0) report.heat = heat;
      let shards = 0;
      if (trip) {
        const held = trip.held + (won ? 1 : 0); report.trip = { held, of: TRIP.legs }; report.gold = r.gold + trip.gold;
        if (won) { shards = TRIP.shards[TRIP.legs - 1]!; if (record) p.bestTrip = r.time; }
      } else if (vigil) { report.vigil = l.waves; shards = vigilShards(l.waves); p.bestVigil = Math.max(p.bestVigil, l.waves); }
      else if (trial) { shards = trial.shards; r.gold += trial.gold; report.gold = r.gold; report.daily = { tries: trial.tries, waves: trial.waves, gold: trial.gold, shards }; }
      else if (won) {
        const old = p.heatBest[night] ?? 0;
        shards = nightShards(heat, old, night);
        if (heat > old) { p.heatBest[night] = heat; report.heatRecord = true; }
      }
      if (shards > 0) p.shards += shards;
      if (shards + (trip?.shards ?? 0) > 0) report.shards = shards + (trip?.shards ?? 0);
      if (won && this.surge.load) { this.village.tale.sac = { did: 'rendu', turn: this.village.turn }; report.sac = [PACK_SAID.home, PACK_SAID.homeLine]; }
      if (end) { this.village.tale.rappel = { did: end }; report.rappel = recallNews(end, this.village.lot); if (end === 'repris') { this.add(lootOf(this.village.lot).got); p.shards += RECALL.shards; report.shards = (report.shards ?? 0) + RECALL.shards; } }
      p.gold += r.gold;
      if (won && record && !trial && !trip) p.best[night] = r.time;
      if (won && !trial && !trip) p.nightsWon = Math.min(NIGHT_COUNT, Math.max(p.nightsWon, night));
      const opened = shut.filter((w) => this.unlocked(w));
      if (opened.length) { report.opened = opened; this.opened.push(...opened); }
      if (won && !trial) tried(p, this.hero, this.boons);
      this.lost = died && !vigil && (this.boons.length > 0 || this.blessed) ? { boons: this.boons, blessed: this.blessed } : null;
      if (this.lost) report.prepared = true;
      this.counted = won || r.kills >= REAL_NIGHT_KILLS;
      const v = this.village; if (this.counted || kept) { v.hour = won ? HOURS.won : HOURS.lost; v.sky++; }
      // Repartir vivant d'une nuit qui n'a pas eu lieu ne coûte rien : ni la cotte, ni le rabais. Une mort garde ses propres règles.
      if (this.counted || kept || died) v.discount = false; else if (this.lent) v.blessed = true;
      if (v.contract) {
        const c = CONTRACTS[v.contract], done = (won || (this.bond.who === 'lise' && c.tallied === true && this.counted)) && c.done(l, r), gold = this.avisGold(v.contract);
        report.contract = { text: `${c.title} : ${c.text}`, done, gold };
        if (done) { p.gold += gold; const extra = avisShard(v.tale.billet, v.lot); if (extra) { p.shards += extra; report.shards = (report.shards ?? 0) + extra; } }
        // Un avis manqué reste au clou tant que la nuit n'est pas tenue.
        if (won || done) v.contract = null;
      }
      const feats = this.feats.end(won, night, l, r, this.hero); if (feats.length) report.feats = feats;
      const moved = this.book.end({ won, died, night, heat, kills: r.kills, hp01: Math.max(0, l.low) });
      if (moved.length) report.quests = moved; this.chance = null; this.lieu.drop(); this.cibles?.clear(); this.cibles = null;
      const passed = this.book.reached.find((id): id is VoieId => id === trialOf(p, this.hero)?.id); if (passed) { openVoie(p, this.hero, passed); report.voie = voieOf(passed).name; }
      const fold = trial ? null : crease(p, this.hero, l); if (fold) report.pli = fold;
      const step = trial ? null : tread(p, this.hero, l.steps); if (step) report.appui = step;
      const tone = trial ? null : speak(p, this.hero, l.uses); if (tone) report.accent = tone;
      const surge = trial ? null : flow(p, this.hero, l.flows); if (surge) report.elan = surge;
      const edge = trial ? null : strike(p, this.hero, l.blows); if (edge) report.frappe = edge;
      const last = trial ? null : finish(p, this.hero, l.ends); if (last) report.fin = last;
      const pair = trial ? null : chain(p, this.hero, l.pairs); if (pair) report.serie = pair;
      const brink = trial ? null : survive(p, this.hero, l.brinks); if (brink) report.sursaut = brink;
      const wait = trial ? null : waited(p, this.hero, l.waits); if (wait) report.attente = wait;
      const gaze = trial ? null : gazed(p, this.hero, l.gazes); if (gaze) report.regard = gaze;
      const air = trial ? null : winded(p, this.hero, l.winds); if (air) report.souffle = air; const meal = trial ? null : ate(p, this.hero, l.meals); if (meal) report.repas = meal;
      const vow = trial ? null : vowed(p, this.hero, l.waves, l.vow); if (vow) report.voeu = vow; if (!trial && countered(p, this.hero, l.answers)) report.contre = true;
      const { lean } = this; if (!trial && lean && lean !== this.village.tale.penche) report.conviction = this.village.tale.penche = lean;
      const gift = trial ? null : grown(p, this.hero, this.run.gifts, this.born); if (gift) report.inne = gift;
      const knot = trial ? null : tied(p, this.hero, this.ties); if (knot) report.noeud = knot;
      const arm = trial || !this.counted ? null : feed(p, this.hero, this.run.weapons); if (arm) report.ordre = arm;
      const { noire } = this.run; if (noire) report.noire = { id: noire, lit: burnt(p, this.hero, noire) };
      const own = v.tale.propre?.[this.hero]; if (own?.step === 'promis' && this.book.reached.includes(OWN_GOAL)) { own.step = 'tenu'; report.signe = OWN[this.hero].title; }
      const { conte } = v.tale; if (conte?.step === 'promis' && v.saison && this.book.reached.includes(CONTE_GOAL)) { conte.step = 'tenu'; report.conte = CONTES[v.saison].title; }
      { const { lien } = v.tale; if (lien?.who) { delete lien.ciel; if (this.counted && !trial) { const t = this.boons.find(isTrempe), w = pickedUp(this.run.weapons); if (lien.who === 'maud') { if (t) lien.trempe = t; else delete lien.trempe; } if (lien.who === 'tobin' && w) lien.arme = w; } } }
      if (this.counted) { delete v.tale.brasier?.sore; delete v.tale.alarme?.raw; if (!trial) delete v.tale.braises?.warm; this.add(gathered(v.tale.billet, v.lot)); this.add(wakeful(v.tale.marcheur, v.lot)); if (asleep(v.tale.marcheur)) v.tale.marcheur!.missed = true; if (pending(v.tale.billet)) v.tale.billet = { turn: v.turn, missed: true }; v.used = []; v.turn++; this.cast(); v.news = report.contract?.done ? 'avis' : kept ? 'tenue' : 'perdue'; } else v.used = v.used.filter((u) => u === 'cadeau');
      if (died && this.counted && !trial && !trip) {
        const mine = this.claim && this.struck === this.holder ? this.claim : null, debt = fell(v.tale.dette?.[this.hero], l.killer, v.turn, mine);
        if (debt) { (v.tale.dette ??= {})[this.hero] = debt; report.dette = mine ? 'gardee' : 'prise'; }
        const hurt = wound(p, this.hero, l.killer); if (hurt) report.wound = hurt;
      }
    }
    this.inRun = false; this.trial = null; this.trip = null; this.blessed = this.lent = false; this.boons = []; this.hand = []; delete this.run.noire; this.omen = null;
    this.rules = { ...NEUTRAL }; this.calm();
    this.arsenal?.clear();
    this.recompute();
    this.save();
    if (this.vigilId) { dropReceipt(this.store); this.vigilId = 0; }
    return report;
  }

  update(dt: number, time: number): void {
    this.rule(this.cibles?.tick(dt)); this.lieu.tick(dt);
    if (!this.inRun) return;
    this.run.time += dt;
    const l = this.watch.log, hero = this.ctx.player();
    l.low = Math.min(l.low, hero.hp / this.cached.maxHp);
    // Entre deux paliers, l'élan monte sans événement.
    if (hero.combo && hero.combo.count > l.combo) l.combo = hero.combo.count;
    if ((this.look -= dt) <= 0) { this.look = 0.25; if (this.feats.check(l, this.run, this.hero)) this.save(); }
    if (this.flameLeft > 0 && (this.flameLeft -= dt) <= 0) { this.surge.flame = false; this.recompute(); }
    if (this.swiftLeft > 0 && (this.swiftLeft -= dt) <= 0) { this.surge.swift = false; this.recompute(); }
    this.arsenal?.update(dt, time);
  }

  addXp(n: number): void {
    if (!this.inRun || n <= 0) return;
    this.xpFrac += n * this.xpMul;
    const whole = Math.floor(this.xpFrac);
    this.xpFrac -= whole;
    this.run.xp += whole;
    this.levelUp();
  }
  private levelUp(): void {
    while (this.run.xp >= this.run.xpNext) {
      this.run.xp -= this.run.xpNext;
      this.run.level++;
      this.run.xpNext = xpToNext(this.run.level);
      this.ctx.bus.emit('level:up', { level: this.run.level });
    }
  }

  addGold(n: number): void {
    this.goldFrac += n * this.goldMul;
    const whole = Math.floor(this.goldFrac + 1e-6);
    this.goldFrac -= whole;
    this.run.gold += whole;
  }

  /* ---------- ensembles complets ---------- */
  private full(set: GearSetId): boolean { return setCount(this.profile.equipped, set) >= 3; }
  private ignite(): void {
    if (!this.inRun || !this.full('fondeur')) return;
    this.flameLeft = SURGE.flameTime;
    if (!this.surge.flame) { this.surge.flame = true; this.recompute(); }
  }
  private quicken(): void {
    if (!this.inRun || !this.full('guetteur')) return;
    this.swiftLeft = SURGE.swiftTime;
    if (!this.surge.swift) { this.surge.swift = true; this.recompute(); }
  }
  private calm(): void { this.surge.flame = this.surge.swift = false; this.surge.fire = 0; this.surge.load = false; this.surge.tier = 0; this.flameLeft = this.swiftLeft = 0; }

  private onKill(foe: Foe): void {
    if (!this.inRun) return;
    if (foe.claims) this.recover(); else if (foe.mild && !foe.yielded && !isChief(foe.kind)) this.slay();
    this.run.kills++; pen(this.profile, foe.kind).slain++; tally(this.profile, this.hero, foe.kind);
    this.addGold(GOLD_BY_KIND[foe.kind] * (foe.elite ? ELITE_GOLD : 1));
  }

  /* ---------- cartes ---------- */
  /** Au défi du jour, chaque main a son propre tirage : mêmes choix, mêmes cartes, pour tout le monde. */
  private deck(): () => number { return this.trial ? stream(this.trial.seed, 1, this.draws++) : this.ctx.rng; }
  draw(): Card[] { const o = this.omen, dark = o && this.run.level >= o.level ? [noireCard(o.id)] : []; if (dark.length) this.omen = null; return (this.hand = [...drawCards(this.run, this.hero, this.deck(), { banned: this.banned }), ...dark]); }

  pick(c: Card): void {
    if (!this.inRun) return;
    if (c.kind === 'noire') { if (!this.hand.some((k) => k.id === c.id)) return; this.run.noire = c.id as NoireId; this.hand = []; this.recompute(); return; }
    if (!applyCard(this.run, c)) return;
    this.hand = [];
    const hp = this.cached.maxHp;
    this.recompute();
    // Un gain de PV maximum se ressent tout de suite.
    if (this.cached.maxHp > hp) this.ctx.player().heal(this.cached.maxHp - hp);
    if (c.kind === 'unique') this.ctx.bus.emit('unique:forged', { name: RECIPES.find((r) => r.id === c.id)?.name ?? c.name });
  }

  reroll(): Card[] | null {
    if (!this.inRun || this.run.rerolls <= 0) return null;
    this.run.rerolls--;
    const avoid = new Set(this.hand.map((c) => c.id));
    // La braise noire ne se relance pas : elle reste où elle est.
    return (this.hand = [...drawCards(this.run, this.hero, this.deck(), { banned: this.banned, avoid }), ...this.hand.filter((c) => c.kind === 'noire')]);
  }

  banish(c: Card): Card[] | null {
    // Une unique prête ne se bannit pas : ce serait gâcher toute la nuit.
    if (!this.inRun || this.run.banishes <= 0 || c.kind === 'unique' || c.kind === 'noire') return null;
    const i = this.hand.findIndex((k) => k.id === c.id);
    if (i < 0) return null;
    this.run.banishes--;
    this.banned.add(c.id);
    // Seule la carte bannie change ; les autres restent à leur place.
    const shown = new Set<CardKey>([...this.banned, ...this.hand.map((k) => k.id)]);
    const forged = readyUniques(this.run).length;
    const next = drawCards(this.run, this.hero, this.deck(), { banned: shown, count: forged + 1 }).find((k) => k.kind !== 'unique');
    if (next) this.hand = this.hand.map((k, j) => (j === i ? next : k));
    else this.hand = this.hand.filter((_, j) => j !== i);
    return this.hand;
  }

  /* ---------- valeurs ---------- */
  stats(): HeroStats { return this.cached; }

  private recompute(): void {
    const { upgrades, equipped, gearLevels } = this.profile;
    const input: StatsInput = { hero: this.hero, run: this.run, upgrades, equipped, gearLevels, blessed: this.blessed, boons: inHand(this.profile, this.hero, this.boons), mods: this.rules, surge: this.surge, arts: wornArts(this.profile, this.hero), voie: wornVoie(this.profile, this.hero), fork: wornFork(this.profile, this.hero), trait: wornTrait(this.profile, this.hero), kept: rootOf(this.profile, this.hero), pli: this.borrowed ?? wornPli(this.profile, this.hero), appui: wornAppui(this.profile, this.hero), accent: wornAccent(this.profile, this.hero), elan: wornFlow(this.profile, this.hero), frappe: wornStrike(this.profile, this.hero), fin: wornEnd(this.profile, this.hero), serie: wornSerie(this.profile, this.hero), sursaut: wornBrink(this.profile, this.hero), attente: wornWait(this.profile, this.hero), regard: wornGaze(this.profile, this.hero), souffle: wornBreath(this.profile, this.hero), repas: wornMeal(this.profile, this.hero), alliage: wornAlloy(this.profile, this.hero), contre: wornCounter(this.profile, this.hero), voeu: wornVow(this.profile, this.hero), fruit: wornFruit(this.profile, this.hero), conviction: wornConviction(this.profile, this.hero), temper: wornTemper(this.profile, this.hero), renonce: renonceOf(this.profile, this.hero), noeud: wornKnot(this.profile, this.hero), corps: shiftsOf(this.profile, this.hero), apts: aptsOf(this.profile, this.hero), scar: scarStat(this.profile, this.hero), tour: tourOf(this.profile, this.hero), botte: botteOf(this.profile, this.hero), noire: this.run.noire ?? keptNoire(this.profile, this.hero), skill: passOf(this.profile, this.hero), grave: graveOf(this.profile, this.hero) };
    computeStats(this.cached, input);
    // Une écuelle d'avoine avant la nuit, ou des mains qui font mal. Pas au défi du jour.
    const { brasier } = this.village.tale; if (brasier && !this.trial) { if (brasier.tonneaux !== undefined) this.cached.maxStamina += BLAZE_PAY.stamina; if (brasier.sore) this.cached.maxHp -= BLAZE_PAY.sore; }
    // Ce qu'un guetteur a pu dire. Pas au défi du jour.
    const saw = this.trial ? undefined : this.village.tale.guetteur?.saw; if (saw) this.cached.wary = saw; else delete this.cached.wary;
    const p = arsenalPower(input);
    this.arsenal?.setPower(p.damage, p.area);
    const b = sumBonus(upgrades, equipped, gearLevels);
    this.xpMul = (1 + b.xp) * this.rules.xp; this.goldMul = 1 + b.gold;
  }

  /** Une vague tenue forme le héros qui la tient. Un palier ouvert en pleine nuit se choisit au retour. */
  private train(): void {
    if (!this.inRun) return;
    const p = this.profile, h = this.hero, had = openTiers(p, h), grown = corpsDue(p, h);
    p.held[h] = (p.held[h] ?? 0) + 1; this.ties++;
    // Rien n'est écrit ici : un onglet oublié en pleine veille effacerait ce qu'un autre vient d'encaisser. `endRun` sauvegarde.
    const tier = openTiers(p, h);
    if (tier > had) this.ctx.bus.emit('art:open', { hero: h, tier });
    if (!grown && corpsDue(p, h)) this.tell(CORPS.title, CORPS.news);
    if (step(p, h)) this.tell(FORK.title, FORK.news);
    if (wear(p, h)) this.tell('Ce trait tient à vous', 'Au village, vous pourrez le garder pour toujours, dans la maîtrise.');
  }
  setArt(h: HeroId, id: ArtId): boolean {
    if (this.inRun || !pickArt(this.profile, h, id)) return false;
    this.recompute(); this.save();
    return true;
  }
  setTwin(h: HeroId, tier: 0 | 1): boolean { if (this.inRun || !pickTwin(this.profile, h, tier)) return false; this.recompute(); this.save(); return true; }
  setCorps(h: HeroId, up: AttrId, down: AttrId): boolean { if (this.inRun || !shift(this.profile, h, up, down)) return false; this.recompute(); this.save(); return true; }
  setAccent(h: HeroId, use: SkillUse | null): boolean { if (this.inRun || !setAccent(this.profile, h, use)) return false; this.recompute(); this.save(); return true; }
  setEnd(h: HeroId, way: EndWay | null): boolean { if (this.inRun || !setEnd(this.profile, h, way)) return false; this.recompute(); this.save(); return true; }
  setWait(h: HeroId, way: WaitWay | null): boolean { if (this.inRun || !setWait(this.profile, h, way)) return false; this.recompute(); this.save(); return true; }
  get lean(): ConvictionId | null { return sideOf(this.village.tale); }
  setConviction(h: HeroId, c: ConvictionId | null): boolean { if (this.inRun || !setConviction(this.profile, h, c, this.lean)) return false; this.recompute(); this.save(); return true; }
  setAlloy(h: HeroId, alloy: Alloy | null): boolean { if (this.inRun || !setAlloy(this.profile, h, alloy)) return false; this.recompute(); this.save(); return true; }
  setVow(h: HeroId, id: VowId | null): boolean { if (this.inRun || !setVow(this.profile, h, id)) return false; this.recompute(); this.save(); return true; }
  setCounter(h: HeroId, id: CounterId | null): boolean { if (this.inRun || !setCounter(this.profile, h, id)) return false; this.recompute(); this.save(); return true; }
  setFruit(h: HeroId, id: VowId): boolean { if (this.inRun || !setFruit(this.profile, h, id)) return false; this.recompute(); this.save(); return true; }
  setMeal(h: HeroId, way: MealWay | null): boolean { if (this.inRun || !setMeal(this.profile, h, way)) return false; this.recompute(); this.save(); return true; }
  setBreath(h: HeroId, way: BreathWay | null): boolean { if (this.inRun || !setBreath(this.profile, h, way)) return false; this.recompute(); this.save(); return true; }
  setGaze(h: HeroId, way: GazeWay | null): boolean { if (this.inRun || !setGaze(this.profile, h, way)) return false; this.recompute(); this.save(); return true; }
  setBrink(h: HeroId, way: BrinkWay | null): boolean { if (this.inRun || !setBrink(this.profile, h, way)) return false; this.recompute(); this.save(); return true; }
  setSerie(h: HeroId, way: SerieWay | null): boolean { if (this.inRun || !setSerie(this.profile, h, way)) return false; this.recompute(); this.save(); return true; }
  setStrike(h: HeroId, way: StrikeWay | null): boolean { if (this.inRun || !setStrike(this.profile, h, way)) return false; this.recompute(); this.save(); return true; }
  setFlow(h: HeroId, way: FlowWay | null): boolean { if (this.inRun || !setFlow(this.profile, h, way)) return false; this.recompute(); this.save(); return true; }
  setOrder(h: HeroId, id: OrderId | null, by?: Signal): boolean { if (this.inRun || !setOrder(this.profile, h, id, by)) return false; this.save(); return true; }
  setAppui(h: HeroId, way: StepWay | null): boolean { if (this.inRun || !setAppui(this.profile, h, way)) return false; this.recompute(); this.save(); return true; }
  unfold(h: HeroId): boolean { if (this.inRun || !smooth(this.profile, h)) return false; this.recompute(); this.save(); return true; }
  get tourOpen(): boolean | null { return this.inRun || !tourReady(this.profile, this.hero) ? null : tourFree(this.profile, this.hero, this.village.turn); }
  recast(arm: ArmId): boolean { if (this.inRun || !reforge(this.profile, this.hero, arm)) return false; this.recompute(); this.save(); return true; }
  engrave(kind: FoeKind, how: GraveHow): boolean { if (this.inRun || !engrave(this.profile, this.hero, kind, how)) return false; this.recompute(); this.save(); return true; }
  learnTour(on: TourWhen, what: TourWhat): boolean { if (this.inRun || !learnTour(this.profile, this.hero, on, what, this.village.turn)) return false; this.recompute(); this.save(); return true; }
  /** L'aventure a reçu son nom : on peut la refermer. */ get pageDue(): boolean { return !this.inRun && !this.trip && this.profile.nightsWon >= VEILLEE_FROM && this.legend() !== null; }
  /** Au premier soir d'un nouvel hiver seulement. */ get seasonDue(): boolean { const { winters, turn, saison } = this.village; return !this.inRun && winters.length > 0 && turn === 0 && this.profile.nightsWon === 0 && saison === null; }
  setSeason(id: SaisonId): boolean { if (!this.seasonDue) return false; this.village.saison = id; this.save(); return true; }
  /** Ce que l'on avait choisi l'hiver d'avant. */ private get before(): Chosen | undefined { return this.village.winters.at(-1)?.chosen; }
  get letter(): string | null { const { chosen, tale } = this.village; return !this.inRun && this.profile.nightsWon > 0 && letterDue(this.before, chosen, tale.pacte) ? letterText(this.before!, chosen) : null; }
  promise(way: 0 | 1): boolean { if (!this.letter) return false; this.retell((t) => { t.pacte = { way }; }); return true; }
  turnPage(keep: Keep): boolean {
    const { profile: p, village: v, hero } = this, name = v.tale.noms?.[hero]; if (!this.pageDue || !name) return false;
    const winters = [...v.winters, { hero, name, tale: v.tale, chosen: v.chosen, vigil: p.bestVigil, ...(v.saison && { saison: v.saison }) }].slice(-WINTERS);
    Object.assign(v, defaultVillage(), { winters }); this.cast(); Object.assign(p, cleared(keep));
    this.opened.length = 0; this.lost = null; this.boons = []; this.blessed = false; this.recompute(); this.save(); return true;
  }
  get wounded(): FoeKind | null { return this.inRun ? null : woundOf(this.profile, this.hero); }
  get ember(): NoireId | null { return noireDue(this.profile, this.hero); }
  settleEmber(keep: boolean): boolean { if (this.inRun || !settle(this.profile, this.hero, keep)) return false; this.recompute(); this.save(); return true; }
  mend(way: 0 | 1): boolean { if (this.inRun || !mend(this.profile, this.hero, way)) return false; this.recompute(); this.save(); return true; }
  setKnot(h: HeroId, knot: KnotId | null): boolean { if (this.inRun || !setKnot(this.profile, h, knot)) return false; this.recompute(); this.save(); return true; }
  setBorn(h: HeroId, gift: GiftId | null): boolean { if (this.inRun || !setBorn(this.profile, h, gift)) return false; this.save(); return true; }
  setRenonce(h: HeroId, what: RenonceId | null): boolean { if (this.inRun || !renounce(this.profile, h, what)) return false; this.recompute(); this.save(); return true; }
  setTemper(h: HeroId, side: 0 | 1): boolean { if (this.inRun || !takeTemper(this.profile, h, side)) return false; this.recompute(); this.save(); return true; }
  setFork(h: HeroId, side: 0 | 1): boolean { if (this.inRun || !takeFork(this.profile, h, side)) return false; this.recompute(); this.save(); return true; }
  setVoie(h: HeroId, id: VoieId): boolean { if (this.inRun || !pickVoie(this.profile, h, id)) return false; this.recompute(); this.save(); return true; }
  setTrait(h: HeroId, id: TraitId): boolean { if (this.inRun || !pickTrait(this.profile, h, id)) return false; this.recompute(); this.save(); return true; }
  takePass(): boolean { const { relay: who } = this; if (!who || !takePass(this.profile, who, this.hero)) return false; this.recompute(); this.save(); return true; }
  flipPass(h: HeroId): boolean { if (this.inRun || !flipPass(this.profile, h)) return false; this.recompute(); this.save(); return true; }
  learn(id: ArtId): boolean { const { relay: who } = this; if (!who || !learn(this.profile, who, this.hero, id)) return false; this.recompute(); this.save(); return true; }
  keepTrait(h: HeroId): boolean { if (this.inRun || !keepTrait(this.profile, h)) return false; this.recompute(); this.save(); return true; }
  private get memory(): Memory { return { tale: this.village.tale, chosen: this.village.chosen, hero: this.hero, vigil: this.profile.bestVigil }; }
  get veillee(): Veillee | null { return this.inRun || this.profile.nightsWon < VEILLEE_FROM || this.village.tale.noms?.[this.hero] ? null : { voices: voicesOf(this.memory), names: namesFor(this.memory) }; }
  get tenant(): TenantId | null { return livingIn(this.village.tale.logis, this.village.turn); }
  get keyed(): boolean { return !this.village.tale.logis && this.profile.nightsWon >= LOGIS_FROM; }
  get billed(): boolean { return !this.inRun && billDue(this.village.tale.billet, this.profile.nightsWon, this.village.lot); }
  get invited(): boolean { return !this.inRun && pending(this.village.tale.billet); }
  readBill(): void { if (this.billed) this.retell((t) => { t.billet = { turn: this.village.turn }; }); }
  // Sans l'heure qui passe, il ferait toujours jour : on attend alors tout de suite.
  get meeting(): Host | null { return this.invited && (!this.ctx.settings.hours || meetHour(this.village.hour)) ? hostOf(this.village.lot) : null; }
  answerMeeting(did: 0 | 1): boolean { if (!this.invited) return false; const who = hostOf(this.village.lot); this.retell((t) => { t.billet = { turn: this.village.turn, did }; }, did === 0 ? STORIES[who].trait : undefined); return true; }
  get voting(): boolean { return !this.inRun && councilOpen(this.village.tale.conseil, this.profile.nightsWon); }
  get wood(): Wood | undefined { return woodOf(this.village.tale.conseil); }
  get table(): readonly [number, number] | null { const { tale, lot, turn } = this.village, c = tale.conseil; return this.voting || (!this.inRun && c?.out !== undefined && c.turn === turn) ? pebbles(c, lot) : null; }
  leaning(who: FolkId): Wood { return leanOf(this.village.tale.conseil, this.village.lot, who); }
  convene(): void { if (this.voting && !this.village.tale.conseil) this.retell((t) => { t.conseil = { turn: this.village.turn }; }); }
  sway(who: FolkId): boolean | null {
    if (!this.voting) return null; this.convene(); const c = this.village.tale.conseil!, tries = c.tries ?? []; if (tries.includes(who) || tries.length >= COUNCIL.tries) return null;
    const { quests } = this.profile, { chosen, tale } = this.village, yes = follows({ quests, chosen, ...(tale.lettres ? { lettres: tale.lettres } : {}), ...(tale.lien ? { lien: tale.lien } : {}) }, who); c.tries = [...tries, who]; if (yes) c.swayed = [...(c.swayed ?? []), who]; this.save(); return yes;
  }
  drop(w: Wood): Wood | null {
    if (!this.voting) return null; this.convene(); const { tale, lot, turn } = this.village, c = tale.conseil!; c.vote = w; const [up, home] = pebbles(c, lot); c.out = up > home ? 0 : 1; c.turn = turn; this.save(); return c.out;
  }
  force(): boolean { const c = this.village.tale.conseil; if (this.inRun || !c || c.out === undefined || c.vote === c.out || c.forced || c.turn !== this.village.turn) return false; c.forced = true; this.save(); return true; }
  get theft(): boolean { return !this.inRun && openCase(this.village.tale.enquete, this.profile.nightsWon); }
  /** Ouvre l'affaire si ce n'est fait, et note ce que l'on a regardé. */
  inspect(i?: number): string { this.retell((t) => { const q = (t.enquete ??= { turn: this.village.turn, seen: [] }); if (i !== undefined && !q.seen.includes(i)) q.seen = [...q.seen, i].sort(); }); return i === undefined ? '' : readClue(i, this.village.lot); }
  accuse(who: Suspect): boolean {
    const q = this.village.tale.enquete, right = who === culprit(this.village.lot); if (!this.theft || !q || q.who) return right && q?.who === who;
    q.who = who; if (!right) { q.end = 'tort'; q.turn = this.village.turn; } this.save(); return right;
  }
  settle(end: 'tu' | 'dit'): boolean { const q = this.village.tale.enquete; if (!this.theft || !q?.who) return false; q.end = end; q.turn = this.village.turn; this.save(); return true; }
  topUp(): boolean { const { profile: p, village: v } = this; if (!this.theft || v.tale.enquete?.who || p.gold < REFILL) return false; p.gold -= REFILL; v.tale.enquete = { turn: v.turn, seen: v.tale.enquete?.seen ?? [], end: 'paye' }; this.save(); return true; }
  avisGold(id: ContractId): number { const gold = Math.round(payFor(this.village.tale.enquete, CONTRACTS[id].gold) * (this.village.tale.conseil?.forced ? 1 - COUNCIL.avis : 1)); return this.bond.who === 'lise' ? Math.round(gold * (1 - LIEN.avis)) : gold; }
  get askers(): TenantId[] { return this.inRun ? [] : askers(this.village.tale, this.profile.nightsWon); }
  lodge(who: TenantId): boolean { if (!this.askers.includes(who)) return false; this.retell((t) => { t.logis = { who, turn: this.village.turn }; }); return true; }
  mark(at: MarkId): boolean { const { road } = this.village; if (this.tenant !== 'thecle' || this.looted('logis') || this.looted(at)) return false; road.taken.push('logis'); this.retell((t) => { t.logis!.mark = { at, turn: road.turn }; }); return true; }
  christen(id: NameId): void { if (this.veillee?.names.includes(id)) this.retell((t) => { (t.noms ??= {})[this.hero] = id; }); }
  saison(): { name: string; text: string } | null { const id = this.village.saison; return id && { name: SAISONS[id].name, text: finOf(id, this.village.tale.conte)?.now ?? SAISONS[id].text }; }
  past(): ReturnType<Progress['past']> { return this.village.winters.map((w) => ({ name: NAMES[w.name].name, told: NAMES[w.name].told, hero: w.hero, saison: w.saison ? SAISONS[w.saison].name : null, voices: voicesOf(w) })); }
  legend(): { name: string; told: string; voices: Voice[] } | null { const id = this.village.tale.noms?.[this.hero]; return id ? { name: NAMES[id].name, told: NAMES[id].told, voices: voicesOf(this.memory) } : null; }
  tale(): TaleLine[] { const w = woundLine(this.profile, this.hero), l = taleLines(this.village.tale, this.village.road.turn, this.hero, this.village.lot); const g = glasLine(this.village.chosen.glas), t = tourLine(this.profile, this.hero), m = graveLine(this.profile, this.hero), r = refonteLine(this.profile, this.hero), n = pactLine(this.before, this.village.chosen, this.village.tale.pacte); const c = conteLine(this.village.saison, this.village.tale.conte); const e = noireLine(this.profile, this.hero), b = bondLine(this.village.tale.lien, this.suitor); return [...(b ? [b] : []), ...(c ? [c] : []), ...(e ? [e] : []), ...(n ? [n] : []), ...(w ? [w] : []), ...(t ? [t] : []), ...(m ? [m] : []), ...(r ? [r] : []), ...l, ...(g ? [g] : [])]; }
  word(who: FolkId): string | null {
    const own = this.village.tale.propre?.[this.hero], d = OWN[this.hero]; if (own?.step !== 'dit' || own.said || d.who !== who) { const w = pileWord(this.village.tale.restes, who) ?? raidWord(this.village.tale.pillards, who) ?? watchWord(this.village.tale.guetteur, who) ?? grudgeWord(this.village.tale.revanche, who) ?? alarmWord(this.village.tale.alarme, who) ?? blazeWord(this.village.tale.brasier, who) ?? emberWord(this.village.tale.braises, who) ?? slideWord(this.village.tale.eboulis, who) ?? packWord(this.village.tale.sac, who) ?? gloomWord(this.village.tale.feu, who) ?? captiveWord(this.village.tale.captif, who) ?? pupilWord(this.village.tale.eleve, who) ?? followWord(this.village.tale.suivi, who) ?? stormWord(this.village.tale.tourmente, who) ?? harkWord(this.village.tale.ecoute, who) ?? bellWord(this.village.tale.clarine, who) ?? iceWord(this.village.tale.gel, who) ?? strayWord(this.village.tale.petits, who, this.village.turn) ?? councilWord(this.village.tale.conseil, who); if (w) this.save(); return w; }
    own.said = true; this.save(); return d.answers[own.did ?? 0].word;
  }
  post(who: FolkId): { text: string; gold: number } | null {
    const mail = this.village.tale.lettres, l = letterFor(who), state = mail?.[who]; if (this.inRun || !mail || !l || !inPocket(mail, who)) return null;
    const whole = state === 'fermee', gold = whole ? POSTAGE : 0; mail[who] = whole ? 'remise' : 'lue'; this.profile.gold += gold; this.save(); return { text: whole ? l.sealed : l.broken, gold };
  }
  retell(change: (t: Tale) => void, trait?: TraitId): void {
    change(this.village.tale); const p = this.profile;
    // Le premier trait se porte d'office par le héros qui l'a mérité ; ensuite, on choisit dans la maîtrise.
    if (trait && !p.traits.includes(trait)) { p.traits.push(trait); p.bent[this.hero] ??= trait; this.recompute(); }
    this.save();
  }
  get works(): Works { return this.village.tale.ouvrages ?? NO_WORKS; }
  raise(place: NightPlace, way: WorkWay): boolean {
    if (this.trip || this.works[place] !== undefined || !mayBuild(place, this.profile.nightsWon) || !this.spend(PLACE_WORKS[place][way].need)) return false;
    this.retell((t) => { (t.ouvrages ??= {})[place] = way; }); return true;
  }
  spend(need: Partial<Matters>): boolean {
    const { matter } = this.profile, full = { fer: 0, cuir: 0, resine: 0, ...need }; if (this.inRun || !canPay(matter, full)) return false; this.pay(full); this.save(); return true;
  }
  reward(got: Partial<Matters>, gold: number): void { this.profile.gold += gold; if (Object.keys(got).length) this.add(got); this.save(); }
  /** Une partie reçoit son tirage une seule fois. */ private cast(): void { this.village.lot ||= this.ctx.lot?.() ?? 0; }
  get fate(): number { return fateOf(this.village, this.village.turn); }
  get roadFate(): number { return fateOf(this.village, this.village.road.turn); }
  get relay(): HeroId | null { const { village: v } = this; return this.inRun || this.trip || this.profile.nightsWon < 1 || v.turn !== v.road.turn ? null : relayOf(this.profile, v.tale.releve, v.turn, this.hero, this.fate); }
  get pair(): readonly { hero: HeroId; look: Look | null }[] { const { village: v, profile: p } = this, who = this.trip ? null : relayOf(p, v.tale.releve, v.road.turn, this.hero, this.roadFate); return who ? [who, this.hero].map((h) => ({ hero: h, look: wornLook(p, h) })) : []; }
  /** Prêté pour la nuit ; le défi du jour, le même pour tous, l'ignore. */ get borrowed(): PliId | null { return this.trial ? null : lentPli(this.village.tale.releve, this.village.turn, this.hero); }
  borrow(id: PliId): boolean { const { relay: who, village: v } = this; if (!who || lesson(this.profile, v.tale.releve, v.turn, who, this.hero) !== id) return false; this.retell((t) => { t.releve = { turn: v.turn, who, lent: id, to: this.hero }; }); this.recompute(); return true; }
  handOver(): HeroId | null { const { relay: who, village: v, hero } = this; if (!who) return null; this.setHero(who); this.retell((t) => { t.releve = { ...(t.releve?.turn === v.turn ? t.releve : null), turn: v.turn, who: hero }; }); return who; }
  /** Mathurin tient cette nuit-ci près du héros. */ get beside(): boolean { const { doux } = this.village.tale; return !this.trial && !this.trip && doux?.avec === this.village.road.turn; }
  /** Son corps doit être là : il vient, ou il peut encore dire oui en chemin. */ get maybeBeside(): boolean { return this.beside || this.offersHold; }
  get offersHold(): boolean { const { tale, road } = this.village; return tale.logis?.who !== 'mathurin' && sideDue(tale.doux, this.profile.nightsWon, road.turn); }
  /** Il monte ce soir. */ bring(): boolean { if (!this.offersHold) return false; this.retell((t) => { t.doux!.avec = this.village.road.turn; }); return true; }
  /** Ce que sa nuit devient, au fil des prises et à l'aube. */
  holds(what: keyof typeof HOLDS): void {
    const { doux } = this.village.tale; if (!doux || !this.beside) return;
    if (what === 'part' || what === 'tombe') this.retell((t) => { t.doux!.chutes = what === 'tombe' ? 2 : 1; });
    else if (what === 'aube') { this.add(LEAVES[this.village.road.turn % LEAVES.length]!); this.retell((t) => { t.doux!.tenues = (t.doux!.tenues ?? 0) + 1; }); }
    const [title, line] = HOLDS[what]; this.tell(title, line);
  }
  get guest(): boolean { return guestDue(this.village.tale.doux, this.profile.nightsWon, this.village.road.turn); }
  /** Jamais dans la même vague qu'une quête surprise, ni en veille, ni au défi du jour, ni en expédition. */
  private welcome(index: number, waves: number): void {
    if (!this.inRun || this.trial || this.trip || waves < 2 || !this.guest) return;
    if (index !== this.guestWave(waves)) return;
    const known = this.village.tale.doux !== undefined; this.ctx.bus.emit('night:guest', { hardness: 1 });
    this.tell(known ? 'Mathurin est revenu' : 'Les mains vides', known ? 'Il vient se chauffer. Laissez-le approcher.' : 'L’un d’eux n’a ni masque ni pioche. Il marche vers le feu.');
  }
  private guestWave(waves: number): number { return surpriseOf(this.fate, waves, this.hero)?.wave === 1 && waves > 2 ? 2 : 1; }
  /** Le porteur de l'arme, tel qu'il est entré cette nuit. */ private claim: Debt | null = null; /** Son identifiant, et celui du dernier à avoir blessé le héros. */ private holder = -1; private struck = -1;
  /** Vague où le porteur entre ; 0 s'il ne vient pas. Jamais avec l'homme sans masque. */
  private claimWave(waves: number): number {
    if (!this.inRun || this.trial || this.trip || waves < 2 || !debtDue(this.village.tale.dette?.[this.hero], this.village.turn)) return 0;
    const at = this.guest && this.guestWave(waves) === 1 ? 2 : 1; return at < waves ? at : 0;
  }
  private summon(index: number, waves: number): void {
    if (this.claim || index < 1 || index !== this.claimWave(waves)) return;
    const d = this.claim = { ...this.village.tale.dette![this.hero]! }, [right, left] = ARMS[this.hero];
    this.ctx.bus.emit('night:claim', { kind: d.kind, rank: d.rank, arm: left === 'w_arc' ? left : right });
    this.tell(COMES.title, d.rank === 1 ? COMES.first : d.rank === 2 ? COMES.again : COMES.last);
  }
  private owe(d: Debt, trait?: 'arme_reprise' | 'arme_laissee'): boolean { const fresh = !!trait && !this.profile.traits.includes(trait); this.retell((t) => { (t.dette ??= {})[this.hero] = d; }, trait); return fresh; }
  /** La fin d'une dette. La première de chaque sorte laisse un trait. */
  private even(d: Debt, trait: 'arme_reprise' | 'arme_laissee', said: { title: string; line: string }): void {
    const t = TRAITS[trait]; if (this.owe(d, trait)) this.tell(`Trait : ${t.name}`, [said.line, t.text, t.cost].join(' ')); else this.tell(said.title, said.line);
  }
  private letBe(): void {
    const d = this.claim; if (!d) return; const next = letGo(d, this.village.turn);
    if (next.end) { this.profile.shards += QUITS; this.even(next, 'arme_laissee', EVEN); } else { this.owe(next); this.tell(GONE.title, GONE.line); }
  }
  private recover(): void { const d = this.claim; if (!d) return; this.claim = null; this.add(HOARD[d.rank]); this.even({ ...d, end: 'reprise' }, 'arme_reprise', TAKEN); }
  private spare(): void {
    const { doux } = this.village.tale, { turn } = this.village.road;
    if (!doux) { this.retell((t) => { t.doux = { step: 'epargne', turn }; }); this.tell('Il s’est chauffé les mains', 'Il ne vous a rien demandé. Il redescend par le chemin.'); return; }
    if (doux.step !== 'dit') return; this.add(LEAVES[turn % LEAVES.length]!); this.save(); this.tell('Il a laissé quelque chose', 'De quoi forger, remonté de la mine à votre intention.');
  }
  /** Tué de la main du héros : aucune autre ne l'atteint. */
  private slay(): void {
    const t = TRAITS.main_lourde; this.retell((k) => { k.doux = { step: 'abattu', turn: this.village.road.turn }; }, 'main_lourde');
    this.tell(`Trait : ${t.name}`, ['Il n’avait rien dans les mains.', t.text, t.cost].join(' '));
  }
  dared = false;
  /** Une seule chose à la fois : jamais dans la vague d'un imprévu, d'une dette ou d'une visite. */
  private dare(index: number, waves: number): void {
    const { tale, lot } = this.village; this.dared = this.inRun && !this.trial && !this.trip && !tale.cercle && this.profile.nightsWon >= circleFrom(lot) && index === circleWave(waves)
      && !this.chance && index !== this.claimWave(waves) && !(this.guest && index === this.guestWave(waves));
  }
  private circled(state: keyof typeof CIRCLE_SAID): void {
    this.dared = false; if (!this.inRun) return;
    if (state === 'tenu' || state === 'trahi' || state === 'refus') { if (state === 'tenu') this.profile.shards += CIRCLE.shards; this.retell((t) => { t.cercle = { did: state }; }); }
    const [title, line] = CIRCLE_SAID[state]; this.ctx.bus.emit('village:note', { title, line, time: state === 'offre' ? 10 : 5 });
  }
  private get straying(): boolean { return !this.inRun && strayDue(this.village.tale.petits, this.village.lot, this.profile.nightsWon) && !this.blazing && !this.besieged && !this.stirred && !this.sleeper; }
  /** Son absence passe après une nouvelle qu'il aurait à dire. L'heure ne compte que tant que rien n'est su. */
  get strayWay(): 0 | 1 | null { return this.straying && !this.village.event && (!this.ctx.settings.hours || strayHour(this.village.hour)) ? strayWay(this.village.lot) : null; }
  /** Une seule histoire à la fois, et celle-ci passe après les autres. */
  get iced(): boolean { const { tale, lot, event, hour } = this.village; return !this.inRun && iceDue(tale.gel, lot, this.profile.nightsWon) && !event && !this.straying && !this.blazing && !this.besieged && !this.stirred && !this.sleeper && (!this.ctx.settings.hours || iceHour(hour)); }
  settleIce(did: IceEnd): void { this.retell((t) => { t.gel ??= { did, turn: this.village.turn }; }); }
  settleStray(did: StrayEnd): void { this.retell((t) => { t.petits ??= { did, turn: this.village.turn }; }); }
  get stirred(): boolean { return !this.inRun && !this.billed && !this.invited && dreamDue(this.village.tale.marcheur, this.profile.nightsWon, this.village.lot); }
  stir(): void { if (this.stirred) this.retell((t) => { t.marcheur = { turn: this.village.turn }; }); }
  hearTobin(): void { if (this.sleeper) this.retell((t) => { t.marcheur!.told = true; }); }
  get sleeper(): Sleeper | null { return !this.inRun && asleep(this.village.tale.marcheur) ? sleeperOf(this.village.lot) : null; }
  get dreaming(): boolean { return !!this.sleeper && (!this.ctx.settings.hours || dreamHour(this.village.hour)); }
  awaken(did: 'reveil' | KnockRule | null): void { if (this.sleeper) this.retell((t) => { Object.assign(t.marcheur!, did ? { did } : { missed: true }); }); }
  get heeded(): KnockRule | null { return this.inRun && !this.trial && !this.trip ? knockOf(this.village.tale.marcheur) : null; }
  /** Vorgar plie le genou une seule fois, à sa nuit. */ get kneels(): boolean { return this.inRun && !this.trial && !this.trip && !this.village.tale.genou; }
  get bell(): BellRule | null { return this.inRun && !this.trial && !this.trip ? this.village.tale.genou?.did ?? null : null; }
  private knelt(state: keyof typeof KNEEL_SAID): void {
    if (!this.inRun) return; if (state !== 'offre' && state !== 'appel') this.retell((t) => { t.genou = { did: state }; });
    const [title, line] = KNEEL_SAID[state]; this.ctx.bus.emit('village:note', { title, line, time: state === 'offre' ? 13 : state === 'appel' ? 3 : 6 });
  }
  get heard(): boolean { return this.inRun && !this.trial && this.village.tale.eboulis?.did === 0; }
  get saluted(): boolean { return this.inRun && !this.trial && !this.trip && this.village.tale.cercle?.did === 'tenu'; }
  get renown(): Renown | null { const id = this.village.tale.noms?.[this.hero]; return id && this.village.tale.cercle?.did !== 'trahi' && this.inRun && !this.trial && !closed(this.village.tale.restes) ? RENOWN[id] : null; }
  get forgiven(): boolean { return forgiven(this.village.tale.restes); }
  /** Le dernier de la vague s'est arrêté, ou l'on sait ce qu'il devient. */
  private halted(state: 'pose' | 'parti' | 'abattu'): void {
    const known = this.renown; if (!known) return;
    if (state === 'pose') { this.tell('Il a reconnu votre nom', 'Il ne se bat plus. Frappez, ou laissez-le partir.'); return; }
    this.retell((t) => lay((t.restes ??= {}), state === 'parti' ? 'pioches' : 'masques'));
    if (state === 'abattu') { this.tell('Il ne se défendait plus', this.forgiven ? 'Les autres l’ont vu. Ils ne s’arrêteront pas tout de suite.' : 'Cette nuit, plus aucun ne s’arrêtera.'); return; }
    if (known === 'partage') { this.add(LEAVES[this.run.kills % LEAVES.length]!); this.save(); }
    this.tell(KNOWN[known].title, KNOWN[known].line);
  }
  /** « Tenir debout » : le répit remonte au moins au tiers. */
  private stand(): void { const h = this.ctx.player(), least = this.cached.maxHp * STAND; if (!this.inRun || !h.alive || h.hp >= least || !this.cached.apts?.includes('coffre')) return; h.heal(least - h.hp); this.ctx.bus.emit('player:art', { id: 'corps_coffre', at: h.position.clone(), radius: 1 }); }
  /* ---------- la parole donnée ---------- */
  get bond(): Readonly<Bond> { return this.village.tale.lien ?? NO_BOND; }
  get suitor(): FolkId | null { const { tale, chosen, turn, lot } = this.village; return this.inRun ? null : suitor({ quests: this.profile.quests, chosen, ...(tale.lettres ? { lettres: tale.lettres } : {}), ...(tale.lien ? { lien: tale.lien } : {}) }, this.profile.nightsWon, turn, lot, this.ctx.settings.weather); }
  pledgeWith(who: FolkId, yes: boolean): boolean {
    if (this.suitor !== who) return false; const { turn } = this.village;
    this.retell((t) => { const l = (t.lien ??= {}); if (yes) { l.who = who; l.turn = turn; } else { l.non = [...(l.non ?? []), who]; l.vu = turn; } }); return true;
  }
  chooseSky(sky: SkyPick): boolean {
    if (this.inRun || this.bond.who !== 'bremond' || this.bond.ciel) return false; const v = this.village;
    v.boons = v.boons.filter((b) => b !== 'chaleur'); if (!v.used.includes('foyer')) v.used.push('foyer');
    this.retell((t) => { t.lien!.ciel = sky; }); return true;
  }
  /** Au départ : la trempe de la veille sous la nouvelle, l'arme que Tobin a gardée. */
  private keepWord(): void {
    const { who, trempe, arme } = this.bond, now = this.boons.find(isTrempe);
    if (who === 'maud' && now && trempe && now !== trempe && !this.boons.includes(trempe)) this.boons = [...this.boons.filter((b) => !isEdge(b)), trempe];
    if (who === 'tobin' && arme) { this.run.weapons.push({ id: arme, level: 1, cooldown01: 0 }); this.rules = { ...this.rules, xp: this.rules.xp * LIEN.xp }; }
  }
  /** Part de PV rendue par une tranche du pain d'Odile. */ private loaf = 0; private sliced = false;
  private eat(): void {
    const h = this.ctx.player(), { maxHp } = this.cached; if (!this.loaf || !this.inRun || !h.alive || h.hp >= maxHp) return;
    h.heal(maxHp * this.loaf); if (!this.sliced) { this.sliced = true; this.tell(BOND.bread, BOND.breadLine); }
  }
  /** Le bocal de la rebouteuse, au premier répit d'une nuit. */ private soothed = false;
  private soothe(): void {
    if (this.soothed || !this.inRun || this.trial || this.village.tale.pillards?.simples !== 0) return; this.soothed = true; const h = this.ctx.player(); if (!h.alive || h.hp >= this.cached.maxHp) return;
    h.heal(this.cached.maxHp * RAID_PAY.balm); this.tell(RAID.balm, RAID.balmLine);
  }
  get blazing(): boolean { return !this.inRun && blazeDue(this.village.tale.brasier, this.village.lot, this.profile.nightsWon); }
  get ashes(): readonly [0 | 1 | null, 0 | 1 | null] | null { const { brasier: b } = this.village.tale; return b ? [b.chariot ?? null, b.tonneaux ?? null] : null; }
  quench(b: Omit<Blaze, 'turn'>): void { this.retell((t) => { t.brasier ??= { turn: this.village.turn, ...b }; }, b.sore && 'mains_brulees'); this.recompute(); }
  alarm: AlarmWay | null = null;
  get besieged(): boolean { const { tale, lot, turn } = this.village; return !this.inRun && alarmDue(tale.alarme, tale.brasier, lot, this.profile.nightsWon, turn); }
  get broken(): readonly [boolean, boolean] { return broken(this.village.tale.alarme); }
  withstand(a: Omit<Alarm, 'turn' | 'raw' | 'said'>): void {
    if (this.village.tale.alarme) return; const both = a.forge === 0 && a.coffres === 0;
    if (a.forge === 0) this.add(ALARM_PAY.matter); if (a.coffres === 0) this.village.freeChests = Math.min(9, this.village.freeChests + ALARM_PAY.chests);
    this.retell((t) => { t.alarme = { turn: this.village.turn, ...a, ...(both ? {} : { raw: true as const }) }; }, both ? ALARM_TRAIT[a.way] : undefined); this.recompute();
  }
  warmHands(): boolean { const { braises: b } = this.village.tale; if (this.inRun || b?.did !== 0 || b.warm || this.looted('chauffe')) return false; this.village.road.taken.push('chauffe'); b.warm = true; this.save(); return true; }
  sack(b: Bag, did: 0 | 1): boolean {
    const { pillards: r } = this.village.tale; if (this.inRun || !r || r[b] !== undefined) return false; r[b] = did;
    if (b === 'outils' && did === 0) this.village.freeChests += RAID_PAY.chests; else if (b === 'simples' && did === 1) { this.profile.gold += RAID_PAY.gold; this.ctx.bus.emit('road:loot', { id: 'besace', gold: RAID_PAY.gold, shards: 0 }); }
    this.save(); return true;
  }
  grudge(): GrudgeView | null {
    const p = this.profile, who = this.inRun ? null : grudgeOf(p, this.village.tale.revanche, this.village.lot), b = who && BOTTES[who];
    return who && b ? { who, stakes: stakesOf(p, this.hero), botte: { name: b.name, text: botteText(b), cost: botteCost(b) }, replaces: botteOf(p, this.hero) !== null } : null;
  }
  settleGrudge(stake: StakeId | null, won: boolean): GrudgeEnd | null {
    const who = this.grudge()?.who; if (!who) return null; const out = stake ? settleStake(this.profile, who, stake, won) : null; if (stake && !out) return null;
    this.retell((t) => { t.revanche = { turn: this.village.turn, who, end: !stake ? 'refusee' : won ? 'gagnee' : 'perdue' }; }); this.recompute(); this.save(); return out;
  }
  get spied(): boolean { const { tale, lot } = this.village; return watchDue(tale.guetteur, lot, this.profile.nightsWon); }
  watched(saw: Shown | null, felled: boolean): boolean {
    if (this.inRun || this.village.tale.guetteur) return false; this.retell((t) => { t.guetteur = { turn: this.village.road.turn, ...(saw ? { saw } : felled ? { felled: true as const } : {}) }; });
    if (felled) this.profile.shards += WATCH_RULE.shards; this.recompute(); this.save(); return true;
  }
  private tell(title: string, line: string): void { this.ctx.bus.emit('village:note', { title, line, time: 6 }); }
  /** Quête surprise en cours. */ private chance: Surprise | null = null;
  private tempt(index: number, waves: number): void {
    // Ni la première nuit de toutes, ni la veille, ni le défi du jour.
    if (!this.inRun || this.trial || waves <= 0 || this.profile.nightsWon < 1) return;
    const s = chanceOf(this.fate, waves, this.hero, this.borrowed ?? wornPli(this.profile, this.hero)); if (s?.wave !== index || index === this.claimWave(waves)) return;
    const what = (s.what.goal.on === 'thief' || this.trip ? null : this.lieu.offer(this.fate, this.ctx.level().id, index)) ?? s.what, { title, goal, goalText } = what;
    this.chance = what; if (what.place) this.lieu.take(what.place); else if (what.aim) this.cibles = new Cibles(what.aim); else if (!what.sans) this.book.side(SURPRISE, title, goal); this.ctx.bus.emit('quest:surprise', { state: 'offre', title, text: goalText, goal: goal.n, ...(goal.on === 'thief' && { prey: true }), ...((what.sans || what.aim) && { hold: true }) });
  }
  /** Les Sourds désignés par l'imprévu, le temps d'une vague. */ private cibles: Cibles | null = null;
  /** Ce que le lieu a usé cette nuit, et son propre imprévu. */ private readonly lieu = new Lieu((n) => { const c = this.chance; if (c?.place) this.ctx.bus.emit('quest:progress', { id: SURPRISE, title: c.title, count: n, goal: c.goal.n, ready: n >= c.goal.n }); });
  private rule(v: Verdict | undefined): void { if (v === 'tenue') this.seize(); else if (v === 'perdue') this.miss(); }
  private seize(): void { const c = this.chance; if (!c) return; this.chance = null; this.lieu.drop(); this.cibles?.clear(); this.cibles = null; this.book.drop(SURPRISE); this.add(c.got); this.profile.shards += c.shards ?? 0; this.ctx.bus.emit('quest:surprise', { state: 'tenue', title: c.title, text: '', goal: c.goal.n, ...(c.sans && { hold: true }) }); }
  /** `quiet` : la vague est finie, il n'y a rien à expliquer. */ private miss(quiet = false): void { const c = this.chance; if (!c) return; this.chance = null; this.lieu.drop(); this.cibles?.clear(); this.cibles = null; this.book.drop(SURPRISE); const why = c.aim ? LOST[c.aim] : c.place && !quiet ? this.lieu.lost(c.place) : undefined; this.ctx.bus.emit('quest:surprise', { state: 'passee', title: why ? why[0] : c.title, text: why ? why[1] : '', goal: c.goal.n, ...(c.goal.on === 'thief' && { prey: true }), ...(c.sans && { hold: true }) }); }
  /** Le geste que l'on s'était interdit vient de partir. */ private slip(id: PliId): void { if (this.chance?.sans === id) this.miss(); }
  setHero(h: HeroId): void { this.lost = null; this.hero = h; this.profile.hero = h; this.recompute(); this.save(); }
  wear(h: HeroId, look: Look | null): void {
    if (look && !ownsLook(this.profile, h, look)) return;
    if (look) this.profile.looks[h] = look; else delete this.profile.looks[h];
    this.save();
  }

  /* ---------- village ---------- */
  private discount(): number { return (this.village.discount ? EVENT_DISCOUNT : 0) + forgeFavour(this.village.tale.billet, this.village.lot); }
  /** Rabais de la forge, moins ce que lui coûte la casse. */ private favour(): number { return this.discount() - alarmDear(this.village.tale.alarme)[0] - woodDear(this.village.tale.conseil); }
  shop(): ShopItem[] { return shopItems(this.profile.upgrades, this.favour()); }

  buy(id: string): boolean {
    const item = this.shop().find((i) => i.id === id);
    if (!item || item.level >= item.max || this.profile.gold < item.price) return false;
    this.profile.gold -= item.price;
    this.profile.upgrades[id] = item.level + 1;
    this.recompute(); this.save();
    this.ctx.bus.emit('gold:spent', { amount: item.price });
    return true;
  }

  setHour(h: number): void { if (turns(this.village.hour, h)) this.village.sky++; this.village.hour = h; }
  chestPrice(): number { const off = this.discount() - alarmDear(this.village.tale.alarme)[1] - woodDear(this.village.tale.conseil) + (this.village.tale.brasier?.chariot === undefined ? 0 : BLAZE_PAY.chest) - (this.bond.who === 'anselin' ? LIEN.dear : 0); return this.village.freeChests > 0 ? 0 : reforgeable(this.profile).length ? Math.round((REFORGE_COST * (1 - off)) / 5) * 5 : chestCost(this.profile.gear.length, off); }

  openChest(): ChestLoot | null {
    const price = this.chestPrice(); this.twin = null;
    if (this.profile.gold < price) return null;
    if (this.village.freeChests > 0) this.village.freeChests--;
    else { this.profile.gold -= price; this.ctx.bus.emit('gold:spent', { amount: price }); }
    const old = reforgeable(this.profile), two = this.bond.who === 'anselin', draw = (): Gear => (old.length ? old[Math.floor(this.ctx.rng() * old.length)] as Gear : rollGear(this.ctx.rng, this.profile.gear)), g = draw();
    // La parole d'Anselin : une seconde pièce, jamais la même.
    let other: Gear | null = null; if (two) for (let i = 0; i < 40 && !other; i++) { const o = draw(); if (o.id !== g.id) other = o; }
    const loot = this.grant(g); if (other) { this.twin = other; loot.other = { name: other.name, text: old.length ? bonusText(other.bonus, gearScale(gearLevel(this.profile.gearLevels, other.id) + 1)) : other.text, rarity: other.rarity, slot: other.slot }; }
    return loot;
  }
  /** La seconde pièce du dernier coffre, tant que l'on peut encore changer d'avis. */
  private twin: Gear | null = null; private undo: () => void = () => undefined;
  swapChest(): ChestLoot | null {
    const { twin } = this; if (!twin || this.inRun) return null; this.twin = null; this.undo(); return this.grant(twin);
  }
  private grant(g: Gear): ChestLoot {
    const p = this.profile;
    if (reforgeable(p).includes(g)) { const was = p.gearLevels[g.id]; this.undo = () => { if (was === undefined) delete p.gearLevels[g.id]; else p.gearLevels[g.id] = was; }; return this.reforge(g); }
    const loot: ChestLoot = { id: g.id, name: g.name, text: g.text, rarity: g.rarity, slot: g.slot }, worn = p.equipped[g.slot];
    const back = this.receive(g);
    this.undo = back ? () => { p.gold -= back.gold; p.shards -= back.shards; } : () => { p.gear = p.gear.filter((id) => id !== g.id); if (worn) p.equipped[g.slot] = worn; else delete p.equipped[g.slot]; };
    if (back) {
      loot.shards = back.shards;
      loot.text = `Vous l’aviez déjà : le père Anselin vous en rend ${back.gold} or et ${back.shards} éclat${back.shards > 1 ? 's' : ''}.`;
    }
    this.recompute(); this.save();
    this.ctx.bus.emit('chest:open', { rarity: g.rarity });
    return loot;
  }

  /** Plus rien à trouver : le coffre rend une de vos pièces, un niveau plus haut. */
  private reforge(g: Gear): ChestLoot {
    const p = this.profile, level = p.gearLevels[g.id] = gearLevel(p.gearLevels, g.id) + 1;
    this.recompute(); this.save();
    this.ctx.bus.emit('chest:open', { rarity: g.rarity }); this.ctx.bus.emit('gear:improve', { id: g.id, level });
    return { id: g.id, name: g.name, rarity: g.rarity, slot: g.slot, text: `Vous avez tout trouvé : le père Anselin a remis cette pièce au feu. Niveau ${level}. ${bonusText(g.bonus, gearScale(level))}` };
  }

  /** Range une pièce, portée tout de suite si son emplacement est libre ; rend ce que vaut un doublon. */
  private receive(g: Gear): { gold: number; shards: number } | null {
    const p = this.profile;
    if (p.gear.includes(g.id)) {
      const back = { gold: DUPLICATE_GOLD[g.rarity], shards: DUPLICATE_SHARDS[g.rarity] };
      p.gold += back.gold; p.shards += back.shards;
      return back;
    }
    p.gear.push(g.id);
    p.equipped[g.slot] ??= g.id;
    return null;
  }

  comeHome(): void {
    const t = this.closeTrip();
    if (t) queueMicrotask(() => this.ctx.bus.emit('village:note', { title: 'L’expédition s’arrête là', line: `Feux tenus : ${t.held} sur ${TRIP.legs}. Ce qu’ils ont rapporté est à vous.`, time: 5 }));
    this.lost = null; this.bare(); this.refill();
    const o = this.owed; this.owed = null;
    // Après l'arrivée : changer de lieu vide les annonces.
    if (o) queueMicrotask(() => this.ctx.bus.emit('village:note', { title: 'Veille interrompue', line: `Les vagues tenues ont été payées : ${o.gold} or et ${o.shards} éclat${o.shards > 1 ? 's' : ''}.`, time: 5 }));
  }
  /** Après chaque vague tenue, ce que rapporterait un départ immédiat : ni plus, ni deux fois. */
  private noteVigil(): void {
    const { waves } = this.watch.log;
    if (!this.inRun || !this.vigilId || waves < VIGIL_PAYS) return;
    const gold = Math.floor(this.run.gold + this.goldFrac + vigilGold(waves) * this.goldMul + 1e-6);
    keepReceipt(this.store, { id: this.vigilId, waves, gold: gold + Math.round(gold * (this.rules.gold - 1)) });
  }
  /** Jeu fermé de force pendant une veille : le reçu est encaissé une seule fois, au chargement suivant. */
  private redeem(): { gold: number; shards: number } | null {
    const r = claimReceipt(this.store), p = this.profile;
    if (!r || r.waves < VIGIL_PAYS || !this.unlocked('veille')) return null;
    const shards = vigilShards(r.waves);
    p.gold += r.gold; p.shards += shards; p.bestVigil = Math.max(p.bestVigil, r.waves);
    this.save();
    return { gold: r.gold, shards };
  }
  takeOpened(): Opening[] { return this.opened.splice(0); }

  rollVillageEvent(): void {
    this.comeHome();
    const v = this.village;
    if (!this.counted || v.event || this.straying || this.profile.nightsWon < 1 || this.ctx.rng() > 0.65) return;
    const c = EVENT_IDS.filter((id) => id !== v.last && !(id === 'marchand_ambulant' && v.discount));
    v.event = c[Math.floor(this.ctx.rng() * c.length)] ?? null;
    this.save();
  }

  villageEvent(): VillageEvent | null { return this.village.event ? EVENTS[this.village.event] : null; }

  resolveEvent(choice: number): string {
    const v = this.village; const id = v.event;
    if (!id) return '';
    let text: string;
    if (id === 'marchand_ambulant') {
      v.discount = choice === 0;
      text = choice === 0 ? 'J’y cours ! Maud et le père Anselin te feront trente pour cent de moins, jusqu’à la prochaine nuit.' : 'Comme tu veux. Sa mule a mangé mon bonnet, de toute façon.';
    } else if (id === 'blesse_du_col') {
      if (choice === 0 && this.profile.gold < EVENT_COST) {
        // L'événement reste ouvert : le joueur peut revenir avec de quoi payer.
        return 'Tu n’as pas assez… Je lui tiens la main en attendant. Reviens vite.';
      }
      if (choice === 0) {
        this.profile.gold -= EVENT_COST; v.blessed = true;
        this.ctx.bus.emit('gold:spent', { amount: EVENT_COST });
        text = 'Il dormira. Il m’a dit où ils sont fragiles, sous le masque, et il t’a laissé sa cotte. Prochaine nuit : PV +15, dégâts +8 %.';
      } else text = 'Il n’a rien dit. Il a juste tourné la tête vers la montagne.';
    } else { v.freeChests++; text = 'Le coffre est chez le père Anselin. Tu me montreras ce qu’il y a dedans ?'; }
    v.last = id; v.event = null;
    this.save();
    return text;
  }

  private once(what: string): boolean {
    if (this.village.used.includes(what)) return false;
    this.village.used.push(what);
    return true;
  }
  prepare(what: 'puits' | 'foyer'): boolean {
    if (!this.once(what)) return false;
    this.village.boons.push(what === 'puits' ? 'eau' : 'chaleur');
    this.save();
    return true;
  }
  sharpen(hits: number): BoonId | null {
    if (!this.once('enclume')) return null;
    const b = edgeBoon(hits);
    if (b) this.village.boons.push(b);
    this.save();
    return b;
  }
  temper(id: TrempeId): void {
    const v = this.village; if (!v.used.includes('enclume') || !tempersFor(v.chosen).includes(id)) return;
    v.boons = [...v.boons.filter((b) => !isTrempe(b)), id]; this.save();
  }
  contracts(): ContractId[] { return posted(this.fate); }
  accept(id: ContractId | null): void { this.village.contract = id; this.save(); }
  marble(i: number): number {
    const m = this.village.marbles;
    if (i >= 0 && i < MARBLES && !m.includes(i)) { m.push(i); m.sort((a, b) => a - b); this.save(); }
    return m.length;
  }
  takeRisen(): number | null {
    const { nightsWon } = this.profile;
    if (nightsWon <= this.village.risen) return null;
    this.village.risen = nightsWon; this.save();
    return nightsWon;
  }
  payMarbles(): boolean {
    const v = this.village;
    if (v.marblesPaid || v.marbles.length < MARBLES) return false;
    v.marblesPaid = true; v.freeChests++;
    this.save();
    return true;
  }
  get mine(): number | null { const u = this.village.used.find((x) => x.startsWith('mine:')); return u ? Number(u.slice(5)) : null; }
  askMine(i: number): boolean {
    if (this.mine !== null || !this.once(`mine:${i}`)) return false;
    this.save(); return true;
  }
  knock(i: number): { name: string; line: string; gold: number } {
    const gold = this.tenant !== 'mathurin' && i === giftDoor(this.fate) && this.profile.nightsWon > 0 && this.once('cadeau') ? DOOR_GIFT : 0;
    if (gold) { this.profile.gold += gold; this.save(); }
    return { ...doorLine(i, this.profile.nightsWon), gold };
  }
  ready(): string[] {
    const v = this.village, out = v.boons.map((b) => `${BOONS[b].name}, ${BOONS[b].text}`);
    const { who, trempe, arme, ciel } = this.bond, now = v.boons.find(isTrempe);
    if (who === 'maud' && trempe && now && now !== trempe) out.push(`Sous la nouvelle, la trempe d’hier : ${BOONS[trempe].name}`);
    if (who === 'tobin' && arme) out.push(`Gardée par Tobin : ${WEAPON_NAME[arme]}`); if (ciel) out.push(SKY_NAMES[ciel]);
    if (v.blessed) out.push('Cotte du blessé, PV +15, dégâts +8 %');
    if (v.contract) out.push(`Avis : ${CONTRACTS[v.contract].text}, ${this.avisGold(v.contract)} or`);
    return out;
  }
  pledge(): string | null {
    const id = this.village.contract;
    return this.inRun && id ? `Avis : ${CONTRACTS[id].text}, ${CONTRACTS[id].at(this.watch.log)}` : null;
  }

  /* ---------- défi ---------- */
  oaths(): OathView[] { return oathViews(this.profile.oaths); }
  setOath(id: OathId, rank: number): void {
    if (this.inRun || !this.unlocked('serments') || !isOath(id) || !Number.isFinite(rank)) return;
    const r = oathRank(id, rank), o = this.profile.oaths;
    if (r === (o[id] ?? 0)) return;
    if (r > 0) o[id] = r; else delete o[id];
    this.save();
    this.ctx.bus.emit('oath:set', { id, rank: r });
  }
  /** Lu à chaque image par les Sourds : toujours le même objet pendant une nuit. */
  mods(): NightMods { return this.rules; }
  unlocked(what: Opening): boolean { return this.profile.nightsWon >= (what === 'serments' ? 1 : what === 'defi' ? DAILY.after : what === 'expedition' ? TRIP.after : NIGHT_COUNT); }
  outing(): { stops: number[]; time: number; gold: number; shards: number } | null {
    if (!this.unlocked('expedition')) return null; const sum = (l: readonly number[]): number => l.reduce((a, b) => a + b, 0);
    return { stops: tripStops(this.fate, this.profile.nightsWon), time: this.profile.bestTrip, gold: sum(TRIP.gold), shards: sum(TRIP.shards) };
  }
  daily(): DailyView | null { return this.unlocked('defi') ? dailyView(this.profile.daily) : null; }

  /* ---------- équipement ---------- */
  gear(): GearState { const p = this.profile; return { shards: p.shards, items: gearViews(p, this.favour()), sets: setViews(p.equipped), stats: this.cached }; }
  equip(id: string): boolean {
    const g = gearById(id), p = this.profile;
    if (this.inRun || !g || !p.gear.includes(id)) return false;
    const on = p.equipped[g.slot] !== id;
    if (on) p.equipped[g.slot] = id; else delete p.equipped[g.slot];
    this.recompute(); this.save();
    this.ctx.bus.emit('gear:equip', { id, slot: g.slot, on });
    return true;
  }
  improveGear(id: string): boolean {
    const g = gearById(id), p = this.profile;
    if (this.inRun || !g || !p.gear.includes(id)) return false;
    const level = gearLevel(p.gearLevels, id), cost = levelCost(g, level, this.favour());
    if (!cost || p.gold < cost.gold || p.shards < cost.shards) return false;
    p.gold -= cost.gold; p.shards -= cost.shards; p.gearLevels[id] = level + 1;
    this.recompute(); this.save();
    this.ctx.bus.emit('gold:spent', { amount: cost.gold });
    this.ctx.bus.emit('gear:improve', { id, level: level + 1 });
    return true;
  }

  /* ---------- quêtes : elles se prennent et se rendent de vive voix, jamais en pleine nuit ---------- */
  quests(): QuestView[] {
    const { chosen } = this.village;
    return this.book.views().map((q) => { const a = isChoice(q.id) ? chosen[q.id] : undefined; return isChoice(q.id) && a !== undefined && q.state === 'faite' ? { ...q, chosen: CHOICES[q.id].answers[a].say } : q; });
  }
  aim(id: string | null): void { if (this.inRun) return; this.profile.aim = FEATS.some((f) => f.id === id && !this.profile.feats[f.id]) ? id : null; this.save(); }
  acceptQuest(id: string): boolean {
    if (this.inRun || !this.book.accept(id)) return false;
    this.save();
    return true;
  }
  looted(id: string): boolean { return this.village.road.taken.includes(id); }
  /** De retour au village après une nuit qui a compté : une autre bourse se perdra. Enchaîner les arènes à pied n'en donne pas une par nuit. */
  private refill(): void {
    const { road, turn } = this.village; if (road.turn === turn) return;
    road.turn = turn; road.gold = 0; road.taken = road.taken.filter((k) => k.startsWith('jeton:'));
  }
  takeLoot(id: string, gold: number, shards = 0): { gold: number; shards: number } {
    if (this.looted(id)) return { gold: 0, shards: 0 };
    const { road } = this.village, purse = id === PURSE.id;
    const got = { gold: purse ? Math.max(0, Math.min(PURSE.max - road.gold, Math.floor(gold))) : 0, shards: purse ? 0 : Math.max(0, Math.floor(shards)) };
    road.taken.push(id); road.gold += got.gold; this.profile.gold += got.gold; this.profile.shards += got.shards; this.save();
    this.ctx.bus.emit('road:loot', { id, ...got }); return got;
  }
  private add(got: Partial<Matters>): void {
    const { matter } = this.profile; for (const m of MATTERS) matter[m] = Math.min(MATTER_MAX, matter[m] + (got[m] ?? 0));
    this.ctx.bus.emit('road:matter', { got, have: { ...matter } });
  }
  takeMatter(id: string, got: Partial<Matters>): boolean {
    if (this.looted(id)) return false; this.village.road.taken.push(id); this.add(got); this.save(); return true;
  }
  takePiece(id: string, gear: string): boolean {
    const g = COMMON_GEAR.find((k) => k.id === gear), p = this.profile; if (this.looted(id) || !g || p.gear.includes(gear)) return false;
    this.village.road.taken.push(id); this.receive(g); this.recompute(); this.save();
    this.ctx.bus.emit('road:piece', { name: g.name, rarity: g.rarity, worn: p.equipped[g.slot] === g.id }); return true;
  }
  takeArm(id: string, arm: ArmId): boolean {
    if (this.looted(id)) return false; const v = this.village; v.road.taken.push(id); v.boons = [...v.boons.filter((b) => !isArm(b)), arm]; this.save(); return true;
  }
  nest(did: 0 | 1): void {
    const p = this.profile; if (this.village.tale.corneille || (did === 1 && p.gold < NEST.coin)) return;
    if (did === 0) { p.gold += NEST.gold; p.shards += NEST.shards; } else p.gold -= NEST.coin;
    this.retell((t) => { t.corneille = { did, turn: this.village.road.turn }; });
    if (did === 0) this.ctx.bus.emit('road:nest', { gold: NEST.gold, shards: NEST.shards });
  }
  robbed(): { purse: boolean; matter: boolean } {
    const purse = !this.looted(PURSE.id), { matter } = this.profile; let lost = 0; if (purse) this.village.road.taken.push(PURSE.id);
    for (const m of MATTERS) { const n = Math.ceil(matter[m] / 2); matter[m] -= n; lost += n; }
    this.save(); return { purse, matter: lost > 0 };
  }
  takeCurio(id: CurioId): boolean {
    const c = curioById(id), { curios } = this.profile; if (!c || this.looted('curio') || curios.length >= CURIO_MAX) return false;
    this.village.road.taken.push('curio'); curios.push(id); this.save(); this.ctx.bus.emit('road:curio', { name: c.name, text: c.text }); return true;
  }
  sellCurio(id: CurioId, who: FolkId): number {
    const c = curioById(id), p = this.profile, i = p.curios.indexOf(id); if (!c || i < 0 || this.inRun) return 0;
    const gold = priceFor(c, who); p.curios.splice(i, 1); p.gold += gold; this.save(); this.ctx.bus.emit('curio:sold', { id, gold, right: c.who === who }); return gold;
  }
  giveCurio(id: CurioId, who: FolkId): boolean {
    const c = curioById(id), p = this.profile, i = p.curios.indexOf(id); if (!c || i < 0 || this.inRun || c.who !== who) return false;
    p.curios.splice(i, 1); this.retell((t) => { const d = ((t.lien ??= {}).dons ??= {}); d[who] = (d[who] ?? 0) + 1; }); return true;
  }
  recipes(): RecipeView[] { return recipeViews(this.profile); }
  private pay(need: Matters): void { for (const m of MATTERS) this.profile.matter[m] -= need[m]; }
  craft(id: string): boolean {
    const g = COMMON_GEAR.find((k) => k.id === id), p = this.profile; if (this.inRun || !g || p.gear.includes(id)) return false;
    const { need, gold } = recipeOf(g); if (p.gold < gold || !canPay(p.matter, need)) return false;
    this.pay(need); p.gold -= gold; this.receive(g); this.recompute(); this.save();
    this.ctx.bus.emit('gold:spent', { amount: gold }); this.ctx.bus.emit('gear:craft', { id, rarity: g.rarity }); return true;
  }
  melting(): { need: Matters; ready: boolean } { return { need: MELT, ready: canPay(this.profile.matter, MELT) }; }
  melt(): boolean {
    if (this.inRun || !this.melting().ready) return false;
    this.pay(MELT); this.profile.shards++; this.save(); this.ctx.bus.emit('gear:craft', { id: 'fonte', rarity: 'commun' }); return true;
  }
  vow(v: Vow | null): void { const { road } = this.village; if (v) road.hughes = v; else delete road.hughes; this.save(); }
  claimQuest(id: string): string | null {
    const c = this.inRun ? null : this.book.claim(id);
    if (!c) return null;
    const { gold = 0, shards = 0, gear, chests = 0 } = c.reward, g = gear ? gearById(gear) : undefined;
    this.profile.gold += gold; this.profile.shards += shards; this.village.freeChests += chests;
    if (g) this.receive(g);
    this.recompute(); this.save();
    return c.thanks;
  }

  asking(npc: FolkId): ChoiceId | null {
    const { chosen } = this.village;
    // Odile n'a pas de quête : elle demande dès qu'elle est à son étal.
    if (npc === 'odile') return this.profile.nightsWon >= OUT.odile && chosen.odile_1 === undefined ? 'odile_1' : null;
    for (const { id, npc: who, state } of this.quests()) if (who === npc && state === 'faite' && isChoice(id) && chosen[id] === undefined) return id;
    // La cloche ne vient d'aucune quête : Lise en parle une fois Vorgar tombé.
    return npc === 'lise' && this.profile.nightsWon >= GLAS_FROM && chosen.glas === undefined ? 'glas' : null;
  }
  choose(id: ChoiceId, answer: 0 | 1): boolean {
    if (this.inRun || this.asking(CHOICES[id].npc) !== id) return false;
    const { chosen, tale } = this.village; chosen[id] = answer;
    if (pactKept(this.before, chosen, tale.pacte)) this.retell((t) => { t.pacte!.kept = true; }, PACT_TRAIT[tale.pacte!.way]); else this.save();
    return true;
  }

  resetProfile(): void {
    Object.assign(this.profile, defaultProfile(this.ctx.settings));
    Object.assign(this.village, defaultVillage());
    dropReceipt(this.store); this.vigilId = 0; this.owed = null;
    this.inRun = false; this.counted = true; this.lost = null; this.opened = []; this.rules = { ...NEUTRAL }; this.calm();
    this.recompute(); this.save();
  }
  save(): void { writeSave(this.store, { profile: this.profile, village: this.village }); }
  arm(a: Arsenal | null): void { this.arsenal?.dispose(); this.arsenal = a; if (a) this.recompute(); }
  dispose(): void { for (const f of this.off) f(); this.off.length = 0; this.watch.dispose(); this.book.dispose(); this.arm(null); }
}

export const createGameProgress = (ctx: Ctx, store?: Store | null): GameProgress => new ProgressImpl(ctx, store);
