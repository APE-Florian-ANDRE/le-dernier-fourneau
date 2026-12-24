/** Parures d'arène côté progression : qui les donne, ce qu'on possède, ce qu'on porte. Seul le choix s'enregistre :
 * la possession se lit dans les champions battus et les Coupes, si bien que les victoires d'avant comptent aussi. */
import { LOOKS } from '../core/looks';
import type { HeroId, Look, Profile } from '../core/types';

export const LOOK_NAMES: Readonly<Record<Look, string>> = { bleui: 'Acier bleui', airain: 'Airain de cloche', braise: 'Scorie vive' };
const FOR: Readonly<Record<HeroId, string>> = { brenna: 'Brenna', oric: 'Oric', sifa: 'Sifa', ilse: 'Ilse' };
/** Ce que remet chaque champion à sa première défaite. Recopié ici de src/game/arena.ts, que le lancement ne charge pas ; un essai tient les deux d'accord. */
export const GIFTS: readonly { champion: string; name: string; hero: HeroId; look: Look }[] = [
  { champion: 'perrine', name: 'Perrine Lagoutte', hero: 'brenna', look: 'bleui' }, { champion: 'nielle', name: 'Nielle Corvaz', hero: 'sifa', look: 'bleui' },
  { champion: 'come', name: 'Côme Brandevin', hero: 'oric', look: 'bleui' }, { champion: 'solenne', name: 'Solenne Ravier', hero: 'ilse', look: 'bleui' },
  { champion: 'mahaut', name: 'Mahaut Ferrecroix', hero: 'brenna', look: 'airain' }, { champion: 'gaspard', name: 'Gaspard Lorme', hero: 'oric', look: 'airain' },
  { champion: 'yselt', name: 'Yselt Crampon', hero: 'ilse', look: 'airain' }, { champion: 'hersande', name: 'Hersande Tisonnier', hero: 'sifa', look: 'airain' },
];
const giver = (hero: HeroId, look: Look) => GIFTS.find((g) => g.hero === hero && g.look === look);
export const ownsLook = (p: Profile, hero: HeroId, look: Look): boolean => (look === 'braise' ? p.arena.cups > 0 : p.arena.beaten.includes(giver(hero, look)?.champion ?? ''));
/** Parure portée ; null : les armes de la forge. Une parure que l'on ne possède pas ne se porte pas, quoi que dise la sauvegarde. */
export function wornLook(p: Profile, hero: HeroId = p.hero): Look | null { const l = p.looks[hero]; return l && ownsLook(p, hero, l) ? l : null; }
/** La parure que vient de donner ce champion, ou la première Coupe. */
export function giftText(from: string | 'coupe'): string {
  if (from === 'coupe') return `${LOOK_NAMES.braise}, pour tous vos héros`;
  const g = GIFTS.find((x) => x.champion === from); return g ? `${LOOK_NAMES[g.look]}, pour ${FOR[g.hero]}` : '';
}
export interface LookView { look: Look | null; name: string; owned: boolean; worn: boolean; /** Comment l'obtenir. */ how: string }
export function lookViews(p: Profile, hero: HeroId): LookView[] {
  const on = wornLook(p, hero);
  return [{ look: null, name: 'Armes de la forge', owned: true, worn: on === null, how: '' }, ...LOOKS.map((look) => ({
    look, name: LOOK_NAMES[look], owned: ownsLook(p, hero, look), worn: on === look, how: look === 'braise' ? 'Gagnez une Coupe des Braises' : `Battez ${giver(hero, look)!.name}`,
  }))];
}
