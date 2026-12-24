/** Table de mixage : niveau de base de chaque son (les tampons sont tous normalisés vers 0,9 de crête). */
import type { SoundName } from './bank';

export const LEVEL: Partial<Record<SoundName, number>> = {
  whoosh_dague: 0.26, whoosh_epee: 0.34, whoosh_marteau: 0.5, whoosh_lance: 0.36,
  acier: 0.62, parade: 1, bouclier: 0.85, manche: 0.85, fonte: 0.5, pierre: 0.6, bois: 0.6, mou: 0.4,
  choc: 0.5, chair_lame: 0.8, chair_masse: 0.92, chair_pointe: 0.7, fatal: 0.8, masse: 1.15,
  arc_bande: 0.34, arc_lache: 0.7, arbalete: 0.8, cliquet: 0.42, trait: 0.35, chaine: 0.42,
  pas_stone: 0.2, pas_snow: 0.17, pas_wood: 0.22, pas_metal: 0.2, pas_dirt: 0.19, pas_lourd: 0.75, griffes: 0.42,
  esquive: 0.42, garde: 0.24, refus: 0.42, corps_tombe: 0.7, coeur: 0.5, inspire: 0.17, expire: 0.17,
  effort: 0.2, douleur: 0.34, agonie: 0.5, ralliement: 0.42,
  sourd_alerte: 0.5, sourd_attaque: 0.58, sourd_douleur: 0.46, sourd_mort: 0.6, rugissement: 0.62, bete_plainte: 0.38,
  flaire: 0.4, chute_gravats: 0.5,
  cloche: 1, cloche_choc: 0.6, corne: 0.42, niveau: 0.55, unique: 0.85, coffre: 0.7,
  butin_commun: 0.45, butin_rare: 0.5, butin_precieux: 0.6, or: 0.42, ui_clic: 0.32, ui_survol: 0.11, braise: 0.12,
  instant: 0.5, elan: 0.34, plume: 0.4, bourrade: 0.7, acheve: 0.75, sangle: 0.45,
  gong: 0.85, clameur: 0.42, soupir: 0.36, rumeur: 0.16, victoire: 0.75, defaite: 0.6, serment: 0.5, rideau: 0.16,
  embrasement: 0.6, feu: 0.4, vent: 0.3, grondement: 0.3, soufflet: 0.5, marteau_enclume: 0.4,
  corbeau: 0.3, chien: 0.34, loup: 0.34, chouette: 0.3, volet: 0.34, craquement: 0.32, glace: 0.3, goutte: 0.26, eboulis: 0.5, heure: 0.42, chuintement: 0.2, murmure: 0.2, rire: 0.2, fredon: 0.16, envol: 0.32,
};
export const levelOf = (n: SoundName): number => LEVEL[n] ?? 0.5;

export const MIX = {
  /** Volume général appliqué au carré, plus naturel sous la main. */
  curve: 2,
  music: 0.6, ambience: 0.75, ui: 1,
  /** Retours de réverbération. */
  hall: 0.5, outside: 0.4, village: 0.3, musicVerb: 0.35,
  limiter: { threshold: -5, ratio: 20, attack: 0.002, release: 0.14 },
};
export const VOICES = {
  /** Plafond total, puis nombre de voix en HRTF ; les autres passent en panoramique simple. */
  cap: 44, hrtf: 14,
  refDistance: 2.4, rolloff: 1.15, maxDistance: 70,
  /** Distance au-delà de laquelle un son mineur n'est pas joué. */
  cull: 45,
};
