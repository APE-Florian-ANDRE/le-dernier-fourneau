/** Formes de `data` acceptées par show(screen, data), et contexte commun aux écrans. */
import type { DuelReport, NetFault, VersusData } from '../core/duel';
import type { Card, ChestLoot, Ctx, FoeKind, GameActions, GearSlot, GearState, GearView, HeroId, HeroStats, LevelId, Look, NightReport, NpcId, OathView, Progress, QuestView, Screen } from '../core/types';

export interface CardsData { cards: Card[] }
export interface NightsData { nights?: { index: number; name: string; intro?: string }[]; /** Préparatifs en cours, une ligne chacun. */ ready?: string[] }
/** Fin du passage à l'enclume : nombre de coups bien placés ; rend la phrase de conclusion. */
export interface AnvilData { onDone(hits: number): string
  /** Centre de la zone chaude, de 0 à 1, pour chaque coup. */ spots?: readonly number[];
  /** Trempes proposées si au moins un coup a porté ; `onTemper` rend le mot de Maud. */ tempers?: readonly { name: string; text: string }[]; onTemper?(index: number): string }
export interface DialogData { speaker: string; text: string; choices?: string[]; onChoice?: (index: number) => void; /** Il faut choisir : Échap ne referme pas. */ must?: boolean }
export interface ShopData { note?: string }
export interface ChestData { loot?: ChestLoot; note?: string; /** Identifiants des pièces que les coffres peuvent contenir. */ pool?: string[] }
export interface ReportData extends NightReport {
  /** Pages du registre ouvertes par cette nuit. */ opened?: ('serments' | 'defi' | 'expedition' | 'veille')[];
  /** On peut repartir à pied, nuit tenue ou perdue. `next` : la suivante se joue ailleurs. */ onFoot?: { next: boolean };
  /** Nuit perdue avec des préparatifs, conservés pour un nouvel essai immédiat. */ prepared?: boolean;
}
/** `choice` : demander d'abord « nuit ou arène » ; `nights` : ce que recevra alors le registre. `fault` : refus du serveur à dire au salon. `ask` : demande en ligne à relancer dès l'ouverture, une seule fois. */
export interface ArenaData { choice?: boolean; nights?: unknown; fault?: NetFault; ask?: { code: string | null } }
/** Connexion perdue. `retry` : relance la demande `code` (« nouveau », code d'un salon, ou null pour la recherche) ; `left` : secondes laissées pour revenir, si le jeu tente encore. */
export interface OfflineData { why?: NetFault | 'serveur' | 'coupure' | 'absence'; left?: number; code?: string | null; retry?: () => void }
export type { DuelReport, VersusData };
/** Sourd montré à l'ouverture. */
export interface FoeBookData { kind?: FoeKind }
/** Emplacement montré à l'ouverture. */
export interface GearData { slot?: GearSlot }

export interface ScreenEnv {
  ctx: Ctx; progress: Progress; actions: GameActions;
  /** Ouvre les réglages par-dessus l'écran courant, ou en revient. */
  openSettings(): void;
  /** Équipement et journal s'ouvrent aussi par-dessus l'écran courant. */
  openGear(slot?: GearSlot): void; openBench(): void; openJournal(): void; openCredits(): void; openFeedback(): void; openFoes(kind?: FoeKind): void; openFeats(): void; openArts(): void;
  /** Registre ouvert par-dessus le bilan ou le choix du portail ; `back` y ramène. */
  openNights(data?: unknown): void;
  /** Choix du héros par-dessus l'écran courant, sans voyage ; `back` en revient. */
  openHero(): void;
  /** Change de héros sur place. */
  setHero(h: HeroId): void;
  /** Porte une parure d'arène, visible aussitôt au village ; null : les armes de la forge. */
  wear(look: Look | null): void;
  /** Va au salon de l'arène, par le village s'il le faut. `leave` : quitte d'abord le duel. */
  goArena(leave?: boolean): void;
  /** Quitte réglages, équipement, journal ou registre : écran d'origine, ou retour au jeu. */
  back(): void;
  /** Écran affiché juste avant celui-ci. */
  from(): Screen;
  /** Nuit en cours : veille sans fin, ou nuit déjà tenue. */
  night(): { on: boolean; vigil: boolean; held: boolean; /** Une vague rappelée est en cours : partir la perd. */ called?: boolean };
  /** À pied, hors du village et hors d'une nuit. */
  road(): boolean;
  /** Exercice en cours : le Sourd, et la nuit perdue d'où l'on vient. */
  drill(): { kind: FoeKind; night?: number } | null;
  /** Lieu courant ; null s'il n'y en a pas encore. */
  place(): LevelId | null;
  /** Mot du guide à la toute première main de cartes ; ne se lit qu'une fois. */
  cardsNote(): string | null;
  /** Message lu par les lecteurs d'écran. */
  say(text: string): void;
}
export interface ScreenView {
  el: HTMLElement;
  focus?: HTMLElement | null;
  /** Retourne true si la touche a été consommée. */
  onKey?(code: string): boolean;
  /** Flèche d'abord proposée à l'écran ; true si elle a servi, sinon elle déplace le focus. */
  onArrow?(code: string): boolean;
  /** À chaque image, tant que l'écran est affiché. */
  update?(dt: number): void;
}
export type ScreenMake = (env: ScreenEnv, data: unknown) => ScreenView;
type Obj = Record<string, unknown>;
export const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null;
export const asCards = (d: unknown): Card[] =>
  Array.isArray(d) ? (d as Card[]) : isObj(d) && Array.isArray(d['cards']) ? (d['cards'] as Card[]) : [];
/** Rang d'une touche numérique : 0, 1, 2… ou -1. */
export const digit = (code: string): number => {
  const m = /^(?:Digit|Numpad)([1-9])$/.exec(code);
  return m ? Number(m[1]) - 1 : -1;
};

/* ---------- serments ---------- */
/** `heat` d'une vue vaut pour un rang. */
export const heatOf = (l: readonly OathView[]): number => l.reduce((n, o) => n + o.rank * o.heat, 0);
/** Récompenses annoncées pour une ferveur : progress.mods() ne vaut que pendant la nuit. Or et renommée en pour cent ; éclats de la nuit `night`, au plus haut la cinquième. */
export const heatPays = (heat: number, night = 5): { gold: number; xp: number; shards: number } => ({ gold: 7 * heat, xp: 2 * heat, shards: 2 + Math.ceil((heat * night) / 5) });
/** Éclats de plus si cette ferveur bat le record de la nuit. */
export const recordPays = (heat: number, best: number | undefined): number => 3 * Math.max(0, heat - (best ?? 0));
export interface DawnPay { /** Éclats en tout, record compris. */ total: number; record: number }
export const dawnPay = (heat: number, night: number, best: number | undefined): DawnPay => { const record = recordPays(heat, best); return { total: heatPays(heat, night).shards + record, record }; };
/** Le plus gros gain d'aube parmi les nuits écrites déjà ouvertes : le même chiffre que la meilleure ligne du registre. La veille, payée à la vague, n'y entre pas. */
export function topDawn(heat: number, nightsWon: number, best: Readonly<Record<number, number>>): DawnPay {
  let top = dawnPay(heat, 1, best[1]);
  for (let n = 2; n <= Math.min(5, nightsWon + 1); n++) { const d = dawnPay(heat, n, best[n]); if (d.total >= top.total) top = d; }
  return top;
}

/* ---------- images ---------- */
export type Picture = 'coffre_ferme' | 'coffre_entrouvert' | 'coffre_ouvert' | 'mannequin';
/** Rendues par tools/blender/images_ecrans.py. Chemin relatif à la page, comme les modèles. */
export const picture = (p: Picture): string => `images/${p}.webp`;
/** Rendues par tools/blender/ecrans/rendus.py. */
export type Scenery = 'nuit' | 'village' | 'arene' | HeroId;
export const scenery = (p: Scenery): string => `images/ecrans/${p}.webp`;
/** Les armes d'un héros, dans la parure qu'il porte. */
export const armsOf = (h: HeroId, look?: Look | null): string => `images/ecrans/${h}${look ? `_${look}` : ''}.webp`;
/** Portraits du carnet, rendus par le même outil. */
export const portrait = (k: FoeKind): string => `images/ecrans/sourd_${k}.webp`;
/** Chargées et décodées dès le lancement, puis gardées : ces écrans s'ouvrent sans clignoter. */
const kept: HTMLImageElement[] = [];
if (typeof Image !== 'undefined') for (const p of ['coffre_ferme', 'coffre_entrouvert', 'coffre_ouvert', 'mannequin'] as const) {
  const i = new Image(); i.src = picture(p); kept.push(i);
  i.decode().catch(() => undefined); // Une image absente laisse l'écran utilisable.
}

/* ---------- équipement ---------- */
export const wornIn = (g: GearState, slot: GearSlot): GearView | undefined => g.items.find((i) => i.slot === slot && i.equipped);
export interface SetShift { name: string; from: number; to: number; /** Paliers gagnés ou perdus. */ tiers: string[] }
/** Ce que porter cette pièce, ou la retirer si elle est portée, change aux ensembles. */
export function setShifts(g: GearState, it: GearView): SetShift[] {
  const worn = wornIn(g, it.slot), out: SetShift[] = [];
  for (const s of g.sets) {
    const to = s.have - (worn?.set === s.id ? 1 : 0) + (!it.equipped && it.set === s.id ? 1 : 0);
    if (to !== s.have) out.push({ name: s.name, from: s.have, to, tiers: s.tiers.filter((t) => t.on !== to >= t.need).map((t) => t.text) });
  }
  return out;
}
/** Ce qui manque pour payer un niveau ; null si tout y est. */
export function lacking(c: { gold: number; shards: number }, gold: number, shards: number): string | null {
  const g = Math.max(0, c.gold - gold), e = Math.max(0, c.shards - shards), out: string[] = [];
  if (g) out.push(`${g} or`);
  if (e) out.push(`${e} éclat${e > 1 ? 's' : ''}`);
  return out.length ? out.join(' et ') : null;
}
export interface StatLine { name: string; value: string; /** 1 : mieux qu'avant, -1 : moins bien, 0 : pareil. */ trend: -1 | 0 | 1; before: string }
const dec = (n: number, d: number): string => n.toFixed(d).replace('.', ',');
/** Nom, écriture, sens : `low` quand la plus petite valeur est la meilleure. */
const SHEET: { name: string; of: (s: HeroStats) => number; show: (n: number) => string; low?: boolean }[] = [
  { name: 'Points de vie', of: (s) => s.maxHp, show: (n) => String(Math.round(n)) },
  { name: 'Dégâts', of: (s) => s.damage, show: (n) => dec(n, 1) },
  { name: 'Durée d’un coup', of: (s) => s.swingTime, show: (n) => `${dec(n, 3)} s`, low: true },
  { name: 'Dégâts subis', of: (s) => 1 - s.armor, show: (n) => `${Math.round(n * 100)} %`, low: true },
  { name: 'Endurance', of: (s) => s.maxStamina, show: (n) => String(Math.round(n)) },
  { name: 'Récupération', of: (s) => s.staminaRegen, show: (n) => `${dec(n, 1)} /s` },
  { name: 'Vitesse', of: (s) => s.speed, show: (n) => `${dec(n, 2)} m/s` },
  { name: 'Coût de la course', of: (s) => s.runCost, show: (n) => `${dec(n, 1)} /s`, low: true },
  { name: 'Allonge', of: (s) => s.reach, show: (n) => `${dec(n, 2)} m` },
  { name: 'Garde', of: (s) => s.guardEfficiency, show: (n) => `× ${dec(n, 2)}` },
  { name: 'Parade', of: (s) => s.parryWindow, show: (n) => `${dec(n, 3)} s` },
  { name: 'Compétence', of: (s) => s.skillCooldown, show: (n) => `${dec(n, 1)} s`, low: true },
];
export const statLines = (s: HeroStats, prev: HeroStats = s): StatLine[] => SHEET.map((l) => {
  const value = l.show(l.of(s)), before = l.show(l.of(prev));
  const trend = value === before ? 0 : l.of(s) > l.of(prev) !== !!l.low ? 1 : -1;
  return { name: l.name, value, before, trend };
});

/* ---------- quêtes ---------- */
const RANK: Record<QuestView['state'], number> = { prete: 0, active: 1, offerte: 2, scellee: 3, faite: 4 };
/** Quête à montrer pour ce personnage : la plus avancée d'abord, la dernière rendue s'il n'en reste pas. */
export function questOf(l: readonly QuestView[], npc: NpcId): { now: QuestView | null; done: QuestView[] } {
  const mine = l.filter((q) => q.npc === npc), done = mine.filter((q) => q.state === 'faite');
  const left = mine.filter((q) => q.state !== 'faite').sort((a, b) => RANK[a.state] - RANK[b.state] || a.step - b.step);
  return { now: left[0] ?? null, done };
}
