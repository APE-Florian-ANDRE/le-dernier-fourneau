/** Sauvegarde `fourneau.v1` : chaque champ est vérifié, une donnée abîmée retombe sur sa valeur par défaut. */
import { HOURS, wrap } from './hours';
import { ARTS, wornArts, WAVES_PER_NIGHT } from './arts';
import { cleanLessons } from './lecons';
import { cleanTale, type Tale } from './tale';
import { cleanRoots, TRAIT_IDS } from './traits';
import { cleanScars } from './cicatrices';
import { cleanNoires } from './noires';
import { cleanGraves } from './gravure';
import { cleanRefaites } from './refonte';
import { cleanPasses } from './passes';
import { cleanTours } from './tour';
import { cleanBottes } from './revanche';
import { isSaison, type SaisonId } from './saisons';
import { cleanWinters, type Winter } from './hivers';
import { cleanAccents } from './accent';
import { cleanFlows } from './elan';
import { cleanEnds } from './fin';
import { cleanSeries } from './serie';
import { cleanBrinks } from './sursaut';
import { cleanWaits } from './attente';
import { cleanConvictions } from './conviction';
import { cleanGazes } from './regard';
import { cleanMeals } from './repas';
import { cleanBreaths } from './souffle';
import { cleanAlloys } from './alliage';
import { cleanCounters } from './contre';
import { cleanVows } from './voeu';
import { cleanStrikes } from './frappe';
import { cleanCorps } from './corps';
import { cleanOrders } from './ordre';
import { cleanAppuis } from './appui';
import { cleanPlis } from './pli';
import { cleanForks } from './fourches';
import { cleanBorn } from './inne';
import { cleanKnots } from './noeud';
import { cleanRenonces } from './renonce';
import { cleanTempers } from './temperament';
import { VOIES } from './voies';
import { CHOICE_IDS, type Chosen } from './choices';
import { emptyRecord } from './daily';
import { FEATS } from './feats';
import { FOE_KINDS, foesOf } from './foebook';
import { cleanKeys } from '../core/controls';
import { LOOKS } from '../core/looks';
import type { CurioId, HeroId, NpcId, Profile, Settings, VillageEventId } from '../core/types';
import { CURIO_MAX, curioById } from './curios';
import { HERO_IDS, NIGHT_COUNT } from './balance';
import { cleanOaths, MAX_HEAT } from './challenge';
import { dressUp, EVENT_IDS, GEAR, GEAR_MAX, gearById, SLOTS, UPGRADES } from './economy';
import { CONTRACT_IDS, isArm, isBoon, isTrempe, MARBLES, NEWS_IDS, type BoonId, type ContractId, type News } from './errands';

export const SAVE_KEY = 'fourneau.v1';
export const BROKEN_KEY = 'fourneau.v1.abime';
/** Partie remplacée par un import : gardée jusqu'au suivant. */
export const FORMER_KEY = 'fourneau.v1.avant';
export type Store = Pick<Storage, 'getItem' | 'setItem'>;

/** Ce que le contrat Profile ne prévoit pas, rangé à côté dans la même sauvegarde. */
export interface VillageMemory { event: VillageEventId | null; last: VillageEventId | null; discount: boolean; blessed: boolean; freeChests: number;
  /** Retours au village : fait tourner les avis et la maison généreuse. */ turn: number;
  /** Préparatifs déjà faits ou cadeaux déjà reçus depuis le dernier retour. */ used: string[];
  boons: BoonId[]; contract: ContractId | null;
  /** Billes de Tobin retrouvées. */ marbles: number[]; marblesPaid: boolean;
  /** Issue de la dernière nuit qui a compté : le village en parle. */ news: News | null;
  /** Dernière étape du relèvement déjà annoncée, en nuits tenues. */ risen: number;
  /** Heure qu'il est, de 0 à 24 (hours.ts). */ hour: number;
  /** Rang du temps qu'il fait (core/weather.ts). */ sky: number;
  /** Tirage propre à cette partie, donné après sa première nuit ; 0 avant. */ lot: number;
  /** Réponses données aux personnages. */ chosen: Chosen;
  /** Ce que l'on a pris sur la route. */ road: RoadMemory; /** Rencontres et rondes. */ tale: Tale; /** Les aventures menées à leur terme, de la plus ancienne à la dernière. */ winters: Winter[]; /** Quel hiver l'on vit (saisons.ts) ; `null` : comme un autre. */ saison: SaisonId | null }
/** `turn` : valeur de `village.turn` au dernier retour au village ; la bourse et `gold` tiennent jusqu'au suivant. `taken` : objets déjà pris, `bourse` ou `jeton:<arène>`. `gold` : or versé depuis ce retour. */
export interface RoadMemory { turn: number; taken: string[]; gold: number; /** Absent tant qu'il n'a rien promis. */ hughes?: Vow }
/** Ce que Hughes a promis : le côté à dégager, 0 couchant, 1 levant. `turn` : le tour où il tient parole ; absent, c'est pour le prochain départ du village. */
export interface Vow { side: 0 | 1; turn?: number }
const cleanVow = (v: unknown): { hughes?: Vow } => (isObj(v) && (v.side === 0 || v.side === 1) ? { hughes: { side: v.side, ...(v.turn === undefined ? {} : { turn: int(v.turn, 0, 0, 1e6) }) } } : {});
/** Nombre de tirages différents. */
export const LOTS = 9e5;
/** Rang d'où partent les tirages d'un tour. Le tout premier trajet est le même pour tous ; ensuite, chaque partie suit le sien, et chaque hiver aussi. */
export const fateOf = (v: Pick<VillageMemory, 'lot'> & Partial<Pick<VillageMemory, 'winters'>>, turn: number): number => (turn > 0 || v.winters?.length ? turn + v.lot : turn);
export const PURSE = { id: 'bourse', max: 16 } as const;
const NPCS: readonly NpcId[] = ['maud', 'anselin', 'lise', 'tobin'];
export const USABLE = ['puits', 'foyer', 'enclume', 'cadeau', 'mine:0', 'mine:1', 'mine:2'] as const;
export interface SaveData { profile: Profile; village: VillageMemory }

export const defaultSettings = (): Settings => ({
  volume: 0.8, music: 0.6, ambience: 1, hours: true, weather: true, sensitivity: 1, fov: 80, sway: false, shake: 0.5, blood: 'full', quality: 'high',
  damageNumbers: false, safeColors: false, swapMouse: false, keys: {}, padLook: 1, padInvert: false, rumble: true, server: '', name: '', language: 'fr',
});
export const defaultProfile = (settings: Settings = defaultSettings()): Profile => ({
  version: 1, gold: 0, hero: 'brenna', nightsWon: 0, best: {}, upgrades: {}, gear: [], seenGuide: false, settings,
  equipped: {}, gearLevels: {}, shards: 0, matter: { fer: 0, cuir: 0, resine: 0 }, curios: [], oaths: {}, heatBest: {}, bestVigil: 0, bestTrip: 0, daily: emptyRecord(), foes: {}, feats: {}, aim: null, arena: { beaten: [], won: 0, lost: 0, cups: 0 }, looks: {}, held: {}, arts: {}, voies: {}, twin: {}, plis: {}, appuis: {}, accents: {}, elans: {}, frappes: {}, fins: {}, series: {}, sursauts: {}, attentes: {}, regards: {}, souffles: {}, repas: {}, alliages: {}, voeux: {}, contres: {}, convictions: {}, tempers: {}, renonces: {}, noeuds: {}, innes: {}, corps: {}, ordres: {}, scars: {}, tours: {}, bottes: {}, noires: {}, passes: {}, graves: {}, refaites: {}, traits: [], bent: {}, roots: {}, learned: {}, quests: {},
});
export const defaultVillage = (): VillageMemory => ({ event: null, last: null, discount: false, blessed: false, freeChests: 0, turn: 0, used: [], boons: [], contract: null, marbles: [], marblesPaid: false, news: null, risen: 0, hour: HOURS.first, sky: 0, lot: 0, chosen: {}, road: { turn: 0, taken: [], gold: 0 }, tale: {}, winters: [], saison: null });

type Raw = Record<string, unknown>;
const isObj = (v: unknown): v is Raw => typeof v === 'object' && v !== null && !Array.isArray(v);
const num = (v: unknown, d: number, a: number, b: number): number => (typeof v === 'number' && Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : d);
const int = (v: unknown, d: number, a: number, b: number): number => Math.floor(num(v, d, a, b));
const bool = (v: unknown, d: boolean): boolean => (typeof v === 'boolean' ? v : d);
const oneOf = <T>(v: unknown, all: readonly T[], d: T): T => (all.includes(v as T) ? (v as T) : d);

/** Nom montré à l'adversaire, vide si rien n'est saisi. Même règle que src/net/verify.ts, que le lancement ne doit pas charger ; tests/accueil.test.ts les compare. */
export const cleanName = (v: unknown): string => (typeof v !== 'string' ? '' : Array.from(v.slice(0, 200).normalize('NFKC')
  .replace(/[^\p{L}\p{M}\p{N} '’._-]/gu, ' ').replace(/(\p{M})\p{M}+/gu, '$1').replace(/\s+/g, ' ').trim()).slice(0, 16).join('').trim());
/** Adresse ws:// ou wss:// ; vide si elle ne se lit pas, et l'arène reste hors ligne. */
export const cleanServer = (v: unknown): string => { const s = typeof v === 'string' ? v.trim() : ''; return s.length <= 200 && /^wss?:\/\/[^\s/]+(\/\S*)?$/i.test(s) ? s : ''; };
/** Serveur du jeu, donné à la construction (VITE_SERVEUR). Vide : chacun entre le sien. Jamais écrit dans la sauvegarde : il peut changer. */
export const HOUSE = cleanServer(import.meta.env?.VITE_SERVEUR);
export const serverOf = (s: { server: string }, house = HOUSE): string => s.server || house;

export function cleanSettings(v: unknown): Settings {
  const d = defaultSettings();
  if (!isObj(v)) return d;
  return {
    volume: num(v.volume, d.volume, 0, 1), music: num(v.music, d.music, 0, 1), ambience: num(v.ambience, d.ambience, 0, 1), hours: bool(v.hours, d.hours), weather: bool(v.weather, d.weather),
    sensitivity: num(v.sensitivity, d.sensitivity, 0.05, 10), fov: num(v.fov, d.fov, 55, 115),
    sway: bool(v.sway, d.sway),
    shake: oneOf<Settings['shake']>(v.shake, [0, 0.5, 1], d.shake),
    blood: oneOf<Settings['blood']>(v.blood, ['full', 'reduced', 'off'], d.blood),
    quality: oneOf<Settings['quality']>(v.quality, ['low', 'medium', 'high'], d.quality),
    damageNumbers: bool(v.damageNumbers, d.damageNumbers), safeColors: bool(v.safeColors, d.safeColors), swapMouse: bool(v.swapMouse, d.swapMouse),
    keys: cleanKeys(v.keys), padLook: num(v.padLook, d.padLook, 0.2, 3), padInvert: bool(v.padInvert, d.padInvert), rumble: bool(v.rumble, d.rumble),
    server: cleanServer(v.server), name: cleanName(v.name), language: oneOf<Settings['language']>(v.language, ['fr', 'en'], d.language),
  };
}

/** Tenue et niveaux. Avant l'équipement porté, toutes les pièces agissaient : ces sauvegardes sont habillées d'office. */
function cleanGear(p: Profile, raw: Raw): void {
  if (isObj(raw.gearLevels)) for (const id of p.gear) { const l = int(raw.gearLevels[id], 1, 1, GEAR_MAX); if (l > 1) p.gearLevels[id] = l; }
  if (isObj(raw.equipped)) {
    for (const s of SLOTS) { const id = raw.equipped[s]; if (typeof id === 'string' && p.gear.includes(id) && gearById(id)?.slot === s) p.equipped[s] = id; }
    return;
  }
  const d = dressUp(p.gear);
  p.equipped = d.equipped;
  if (!isObj(raw.gearLevels)) p.gearLevels = d.gearLevels;
}

export function cleanSave(v: unknown): SaveData {
  const raw = isObj(v) ? v : {};
  const profile = defaultProfile(cleanSettings(raw.settings));
  profile.gold = int(raw.gold, 0, 0, 999_999);
  profile.hero = oneOf<HeroId>(raw.hero, HERO_IDS, 'brenna');
  profile.nightsWon = int(raw.nightsWon, 0, 0, NIGHT_COUNT);
  profile.seenGuide = bool(raw.seenGuide, false);
  if (isObj(raw.best)) for (let n = 1; n <= NIGHT_COUNT; n++) {
    const t = raw.best[String(n)];
    if (typeof t === 'number' && Number.isFinite(t) && t > 0) profile.best[n] = t;
  }
  if (isObj(raw.upgrades)) for (const u of UPGRADES) {
    const l = int(raw.upgrades[u.id], 0, 0, u.max);
    if (l > 0) profile.upgrades[u.id] = l;
  }
  if (Array.isArray(raw.gear)) for (const g of GEAR) if (raw.gear.includes(g.id)) profile.gear.push(g.id);
  cleanGear(profile, raw);
  profile.shards = int(raw.shards, 0, 0, 99_999);
  profile.oaths = cleanOaths(raw.oaths);
  if (isObj(raw.heatBest)) for (let n = 1; n <= NIGHT_COUNT; n++) { const k = int(raw.heatBest[String(n)], 0, 0, MAX_HEAT); if (k > 0) profile.heatBest[n] = k; }
  profile.bestVigil = int(raw.bestVigil, 0, 0, 9999); profile.bestTrip = num(raw.bestTrip, 0, 0, 1e6);
  if (!isObj(raw.foes)) profile.foes = foesOf(profile.nightsWon);
  else for (const k of FOE_KINDS) { const f = raw.foes[k]; if (isObj(f)) profile.foes[k] = { slain: int(f.slain, 0, 0, 999_999), learned: bool(f.learned, false) }; }
  if (isObj(raw.feats)) for (const f of FEATS) { const by = raw.feats[f.id]; if (HERO_IDS.includes(by as HeroId)) profile.feats[f.id] = by as HeroId; }
  if (FEATS.some((f) => f.id === raw.aim && !profile.feats[f.id])) profile.aim = raw.aim as string;
  if (isObj(raw.daily)) {
    const d = raw.daily, day = int(d.day, 0, 0, 1e6);
    profile.daily = { day, tries: int(d.tries, 0, 0, 9999), time: num(d.time, 0, 0, 1e5), waves: int(d.waves, 0, 0, 99), paid: int(d.paid, 0, 0, 1e6), held: int(d.held, 0, 0, 99_999) };
  }
  if (isObj(raw.looks)) for (const h of HERO_IDS) { const l = LOOKS.find((x) => x === (raw.looks as Record<string, unknown>)[h]); if (l) profile.looks[h] = l; }
  // Partie d'avant la maîtrise : ses nuits comptent pour le héros qu'elle joue.
  if (!isObj(raw.held)) { if (profile.nightsWon > 0) profile.held[profile.hero] = profile.nightsWon * WAVES_PER_NIGHT; }
  else for (const h of HERO_IDS) { const n = int(raw.held[h], 0, 0, 99_999); if (n > 0) profile.held[h] = n; }
  if (isObj(raw.arts)) for (const h of HERO_IDS) {
    const l = raw.arts[h]; if (!Array.isArray(l)) continue;
    profile.arts[h] = ARTS[h].flatMap((t) => t.arts.map((a) => a.id)).filter((a) => l.includes(a));
    profile.arts[h] = wornArts(profile, h);
  }
  profile.bottes = cleanBottes(raw.bottes, HERO_IDS); profile.plis = cleanPlis(raw.plis, HERO_IDS); profile.appuis = cleanAppuis(raw.appuis, HERO_IDS); profile.accents = cleanAccents(raw.accents, HERO_IDS); profile.elans = cleanFlows(raw.elans, HERO_IDS); profile.frappes = cleanStrikes(raw.frappes, HERO_IDS); profile.fins = cleanEnds(raw.fins, HERO_IDS); profile.series = cleanSeries(raw.series, HERO_IDS); profile.sursauts = cleanBrinks(raw.sursauts, HERO_IDS); profile.attentes = cleanWaits(raw.attentes, HERO_IDS); profile.regards = cleanGazes(raw.regards, HERO_IDS); profile.souffles = cleanBreaths(raw.souffles, HERO_IDS); profile.repas = cleanMeals(raw.repas, HERO_IDS); profile.alliages = cleanAlloys(raw.alliages, HERO_IDS); profile.voeux = cleanVows(raw.voeux, HERO_IDS); profile.contres = cleanCounters(raw.contres, HERO_IDS); profile.convictions = cleanConvictions(raw.convictions, HERO_IDS); profile.tempers = cleanTempers(raw.tempers, HERO_IDS); profile.renonces = cleanRenonces(raw.renonces, HERO_IDS); profile.noeuds = cleanKnots(raw.noeuds, HERO_IDS); profile.innes = cleanBorn(raw.innes, HERO_IDS); profile.corps = cleanCorps(raw.corps, HERO_IDS); profile.ordres = cleanOrders(raw.ordres, HERO_IDS); profile.scars = cleanScars(raw.scars, HERO_IDS); profile.tours = cleanTours(raw.tours, HERO_IDS); profile.noires = cleanNoires(raw.noires, HERO_IDS); profile.passes = cleanPasses(raw.passes, HERO_IDS); profile.graves = cleanGraves(raw.graves, HERO_IDS); profile.refaites = cleanRefaites(raw.refaites, HERO_IDS);
  if (isObj(raw.twin)) for (const h of HERO_IDS) { const n = raw.twin[h]; if (n === 0 || n === 1) profile.twin[h] = n; }
  cleanLessons(profile, raw.learned, HERO_IDS);
  if (isObj(raw.voies)) for (const h of HERO_IDS) {
    const v = raw.voies[h]; if (!isObj(v)) continue; const mine = VOIES[h].map((k) => k.id), { open } = v, got = Array.isArray(open) ? mine.filter((k) => open.includes(k)) : [];
    const worn = got.find((k) => k === v.worn), trial = mine.find((k) => k === v.trial && !got.includes(k)); profile.voies[h] = { open: got, ...(worn && { worn }), ...(trial && { trial }), ...cleanForks(v, got) };
  }
  const { traits } = raw; if (Array.isArray(traits)) profile.traits = TRAIT_IDS.filter((t) => traits.includes(t));
  if (isObj(raw.bent)) for (const h of HERO_IDS) { const t = profile.traits.find((k) => k === (raw.bent as Raw)[h]); if (t) profile.bent[h] = t; }
  cleanRoots(profile, raw.roots, HERO_IDS);
  if (isObj(raw.arena)) {
    const { beaten } = raw.arena;
    if (Array.isArray(beaten)) profile.arena.beaten = [...new Set(beaten.filter((k): k is string => typeof k === 'string' && /^\w{1,32}$/.test(k)))].slice(0, 32);
    profile.arena.won = int(raw.arena.won, 0, 0, 99_999); profile.arena.lost = int(raw.arena.lost, 0, 0, 99_999); profile.arena.cups = int(raw.arena.cups, 0, 0, 99_999);
  }
  if (Array.isArray(raw.curios)) profile.curios = raw.curios.filter((c): c is CurioId => typeof c === 'string' && !!curioById(c)).slice(0, CURIO_MAX);
  if (isObj(raw.matter)) for (const m of ['fer', 'cuir', 'resine'] as const) profile.matter[m] = int(raw.matter[m], 0, 0, 99);
  if (isObj(raw.quests)) for (const id of NPCS) {
    const q = raw.quests[id];
    if (isObj(q)) profile.quests[id] = { step: int(q.step, 0, 0, 99), count: int(q.count, 0, 0, 99_999), accepted: bool(q.accepted, false) };
  }
  const village = defaultVillage();
  // Une partie d'avant le relèvement n'en reçoit pas l'annonce après coup.
  village.risen = profile.nightsWon;
  const m = raw.village;
  if (isObj(m)) {
    village.event = oneOf<VillageEventId | null>(m.event, EVENT_IDS, null);
    village.last = oneOf<VillageEventId | null>(m.last, EVENT_IDS, null);
    village.discount = bool(m.discount, false); village.blessed = bool(m.blessed, false);
    village.freeChests = int(m.freeChests, 0, 0, 9);
    village.turn = int(m.turn, 0, 0, 1e6); village.hour = wrap(num(m.hour, HOURS.first, 0, 24)); village.sky = int(m.sky, 0, 0, 1e6); village.lot = int(m.lot, 0, 0, LOTS);
    if (Array.isArray(m.used)) for (const u of USABLE) if (m.used.includes(u)) village.used.push(u);
    if (Array.isArray(m.boons)) {
      village.boons = [...new Set(m.boons.filter(isBoon))];
      // Un seul affûtage à la fois : le premier fait foi.
      const edge = village.boons.find((b) => b.startsWith('fil')); village.boons = village.boons.filter((b) => !b.startsWith('fil') || b === edge);
      const temper = village.boons.find(isTrempe); village.boons = village.boons.filter((b) => !isTrempe(b) || b === temper);
      const arm = village.boons.find(isArm); village.boons = village.boons.filter((b) => !isArm(b) || b === arm);
    }
    village.contract = oneOf<ContractId | null>(m.contract, CONTRACT_IDS, null);
    if (Array.isArray(m.marbles)) for (let i = 0; i < MARBLES; i++) if (m.marbles.includes(i)) village.marbles.push(i);
    village.marblesPaid = bool(m.marblesPaid, false);
    village.news = oneOf<News | null>(m.news, NEWS_IDS, null);
    village.risen = int(m.risen, profile.nightsWon, 0, profile.nightsWon);
    if (isObj(m.road)) {
      const { taken } = m.road;
      village.road = { turn: int(m.road.turn, 0, 0, 1e6), gold: int(m.road.gold, 0, 0, PURSE.max), taken: Array.isArray(taken) ? [...new Set(taken.filter((k): k is string => typeof k === 'string' && /^[\w:-]{1,32}$/.test(k)))].slice(0, 32) : [], ...cleanVow(m.road.hughes) };
    }
    village.tale = cleanTale(m.tale); village.winters = cleanWinters(m.winters, HERO_IDS); village.saison = village.winters.length && isSaison(m.saison) ? m.saison : null;
    if (isObj(m.chosen)) for (const id of CHOICE_IDS) { const a = m.chosen[id]; if (a === 0 || a === 1) village.chosen[id] = a; }
  }
  return { profile, village };
}

export function browserStore(): Store | null {
  try { return typeof localStorage === 'undefined' ? null : localStorage; } catch { return null; }
}

/** Une partie, même abîmée, a déjà été écrite ici. */
export const hasSave = (store: Store | null): boolean => { try { return !!store?.getItem(SAVE_KEY); } catch { return false; } };

export function loadSave(store: Store | null): SaveData {
  let text: string | null = null;
  try { text = store?.getItem(SAVE_KEY) ?? null; } catch { /* stockage interdit : on joue sans sauvegarde */ }
  if (!text) return cleanSave(null);
  try { return cleanSave(JSON.parse(text)); } catch {
    console.warn('[sauvegarde] données illisibles, copie conservée sous', BROKEN_KEY);
    try { store?.setItem(BROKEN_KEY, text); } catch { /* sans gravité */ }
    return cleanSave(null);
  }
}

/** Partie importée, en attente du rechargement : le jeu encore ouvert ne doit plus écrire l'ancienne par-dessus. */
const sealed = new WeakSet<Store>();

export function writeSave(store: Store | null, s: SaveData): boolean {
  if (!store || sealed.has(store)) return false;
  try { store.setItem(SAVE_KEY, JSON.stringify({ ...s.profile, village: s.village })); return true; } catch (e) {
    console.warn('[sauvegarde] écriture refusée', e);
    return false;
  }
}

/* ---------- export et import ---------- */
const WEIGHT = 200_000;
/** Lit un fichier apporté par le joueur ; null si ce n'est pas une sauvegarde du jeu. Chaque champ repasse par `cleanSave`. */
export function readSave(text: string | null): SaveData | null {
  if (!text || text.length > WEIGHT) return null;
  let raw: unknown;
  try { raw = JSON.parse(text); } catch { return null; }
  return isObj(raw) && raw.version === 1 && typeof raw.gold === 'number' && typeof raw.nightsWon === 'number' ? cleanSave(raw) : null;
}
const peek = (store: Store | null, key: string): string | null => { try { return store?.getItem(key) ?? null; } catch { return null; } };
export const exportSave = (store: Store | null): string | null => (readSave(peek(store, SAVE_KEY)) ? peek(store, SAVE_KEY) : null);
/** La partie mise de côté par le dernier import. */
export const formerSave = (store: Store | null): SaveData | null => readSave(peek(store, FORMER_KEY));
/** Met la partie en cours de côté, puis pose l'autre. La page doit ensuite être rechargée. */
export function replaceSave(store: Store | null, next: SaveData): boolean {
  const now = peek(store, SAVE_KEY);
  if (!store || sealed.has(store)) return false;
  // Sans copie de l'ancienne, on ne remplace rien.
  if (now) try { store.setItem(FORMER_KEY, now); } catch { return false; }
  if (!writeSave(store, next)) return false;
  sealed.add(store);
  return true;
}
