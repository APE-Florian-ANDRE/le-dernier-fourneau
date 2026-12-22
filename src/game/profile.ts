/** Sauvegarde `fourneau.v1` : chaque champ est vérifié, une donnée abîmée retombe sur sa valeur par défaut. */
import type { HeroId, Profile, Settings, VillageEventId } from '../core/types';
import { HERO_IDS, NIGHT_COUNT } from './balance';
import { EVENT_IDS, GEAR, UPGRADES } from './economy';
import { CONTRACT_IDS, isBoon, MARBLES, NEWS_IDS, type BoonId, type ContractId, type News } from './errands';

export const SAVE_KEY = 'fourneau.v1';
export const BROKEN_KEY = 'fourneau.v1.abime';
export type Store = Pick<Storage, 'getItem' | 'setItem'>;

/** Ce que le contrat Profile ne prévoit pas, rangé à côté dans la même sauvegarde. */
export interface VillageMemory { event: VillageEventId | null; last: VillageEventId | null; discount: boolean; blessed: boolean; freeChests: number;
  /** Retours au village : fait tourner les avis et la maison généreuse. */ turn: number;
  /** Préparatifs déjà faits ou cadeaux déjà reçus depuis le dernier retour. */ used: string[];
  boons: BoonId[]; contract: ContractId | null;
  /** Billes de Tobin retrouvées. */ marbles: number[]; marblesPaid: boolean;
  /** Issue de la dernière nuit qui a compté : le village en parle. */ news: News | null }
export const USABLE = ['puits', 'foyer', 'enclume', 'cadeau'] as const;
export interface SaveData { profile: Profile; village: VillageMemory }

export const defaultSettings = (): Settings => ({
  volume: 0.8, music: 0.6, sensitivity: 1, fov: 80, sway: false, shake: 0.5, blood: 'full', quality: 'high',
  damageNumbers: false, safeColors: false, swapMouse: false,
});
export const defaultProfile = (settings: Settings = defaultSettings()): Profile => ({
  version: 1, gold: 0, hero: 'brenna', nightsWon: 0, best: {}, upgrades: {}, gear: [], seenGuide: false, settings,
});
export const defaultVillage = (): VillageMemory => ({ event: null, last: null, discount: false, blessed: false, freeChests: 0, turn: 0, used: [], boons: [], contract: null, marbles: [], marblesPaid: false, news: null });

type Raw = Record<string, unknown>;
const isObj = (v: unknown): v is Raw => typeof v === 'object' && v !== null && !Array.isArray(v);
const num = (v: unknown, d: number, a: number, b: number): number => (typeof v === 'number' && Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : d);
const int = (v: unknown, d: number, a: number, b: number): number => Math.floor(num(v, d, a, b));
const bool = (v: unknown, d: boolean): boolean => (typeof v === 'boolean' ? v : d);
const oneOf = <T>(v: unknown, all: readonly T[], d: T): T => (all.includes(v as T) ? (v as T) : d);

export function cleanSettings(v: unknown): Settings {
  const d = defaultSettings();
  if (!isObj(v)) return d;
  return {
    volume: num(v.volume, d.volume, 0, 1), music: num(v.music, d.music, 0, 1),
    sensitivity: num(v.sensitivity, d.sensitivity, 0.05, 10), fov: num(v.fov, d.fov, 55, 115),
    sway: bool(v.sway, d.sway),
    shake: oneOf<Settings['shake']>(v.shake, [0, 0.5, 1], d.shake),
    blood: oneOf<Settings['blood']>(v.blood, ['full', 'reduced', 'off'], d.blood),
    quality: oneOf<Settings['quality']>(v.quality, ['low', 'medium', 'high'], d.quality),
    damageNumbers: bool(v.damageNumbers, d.damageNumbers), safeColors: bool(v.safeColors, d.safeColors), swapMouse: bool(v.swapMouse, d.swapMouse),
  };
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
  const village = defaultVillage();
  const m = raw.village;
  if (isObj(m)) {
    village.event = oneOf<VillageEventId | null>(m.event, EVENT_IDS, null);
    village.last = oneOf<VillageEventId | null>(m.last, EVENT_IDS, null);
    village.discount = bool(m.discount, false); village.blessed = bool(m.blessed, false);
    village.freeChests = int(m.freeChests, 0, 0, 9);
    village.turn = int(m.turn, 0, 0, 1e6);
    if (Array.isArray(m.used)) for (const u of USABLE) if (m.used.includes(u)) village.used.push(u);
    if (Array.isArray(m.boons)) {
      village.boons = [...new Set(m.boons.filter(isBoon))];
      // Un seul affûtage à la fois : le premier fait foi.
      const edge = village.boons.find((b) => b.startsWith('fil')); village.boons = village.boons.filter((b) => !b.startsWith('fil') || b === edge);
    }
    village.contract = oneOf<ContractId | null>(m.contract, CONTRACT_IDS, null);
    if (Array.isArray(m.marbles)) for (let i = 0; i < MARBLES; i++) if (m.marbles.includes(i)) village.marbles.push(i);
    village.marblesPaid = bool(m.marblesPaid, false);
    village.news = oneOf<News | null>(m.news, NEWS_IDS, null);
  }
  return { profile, village };
}

export function browserStore(): Store | null {
  try { return typeof localStorage === 'undefined' ? null : localStorage; } catch { return null; }
}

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

export function writeSave(store: Store | null, s: SaveData): boolean {
  if (!store) return false;
  try { store.setItem(SAVE_KEY, JSON.stringify({ ...s.profile, village: s.village })); return true; } catch (e) {
    console.warn('[sauvegarde] écriture refusée', e);
    return false;
  }
}
