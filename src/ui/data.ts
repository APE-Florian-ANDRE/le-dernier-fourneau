/** Formes de `data` acceptées par show(screen, data), et contexte commun aux écrans. */
import type { Card, ChestLoot, Ctx, GameActions, NightReport, Progress, Screen } from '../core/types';

export interface CardsData { cards: Card[] }
export interface NightsData { nights?: { index: number; name: string; intro?: string }[]; /** Préparatifs en cours, une ligne chacun. */ ready?: string[] }
/** Fin du passage à l'enclume : nombre de coups bien placés ; rend la phrase de conclusion. */
export interface AnvilData { onDone(hits: number): string }
export interface DialogData { speaker: string; text: string; choices?: string[]; onChoice?: (index: number) => void }
export interface ShopData { note?: string }
export interface ChestData { loot?: ChestLoot; note?: string }
export type ReportData = NightReport;

export interface ScreenEnv {
  ctx: Ctx; progress: Progress; actions: GameActions;
  /** Ouvre les réglages par-dessus l'écran courant, ou en revient. */
  openSettings(): void; closeSettings(): void;
  screen(): Screen;
  /** Message lu par les lecteurs d'écran. */
  say(text: string): void;
}
export interface ScreenView {
  el: HTMLElement;
  focus?: HTMLElement | null;
  /** Retourne true si la touche a été consommée. */
  onKey?(code: string): boolean;
}
type Obj = Record<string, unknown>;
export const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null;
export const asCards = (d: unknown): Card[] =>
  Array.isArray(d) ? (d as Card[]) : isObj(d) && Array.isArray(d['cards']) ? (d['cards'] as Card[]) : [];
/** Rang d'une touche numérique : 0, 1, 2… ou -1. */
export const digit = (code: string): number => {
  const m = /^(?:Digit|Numpad)([1-9])$/.exec(code);
  return m ? Number(m[1]) - 1 : -1;
};
