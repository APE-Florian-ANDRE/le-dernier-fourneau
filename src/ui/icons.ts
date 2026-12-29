/** Pictogrammes originaux au trait, viewBox 24. Chaque objet a une forme distincte : la couleur ne porte jamais seule le sens. */
import type { GearSlot, Matter, GiftId, HeroId, NoireId, UniqueId, WeaponId } from '../core/types';
import { markup } from './dom';

const D: Record<string, string> = {
  /* armes */
  arme_heros: 'M19 3 8.5 13.5M19 3l-1.500 4.500L10.500 15.500M6 12l6 6M8.500 15.500 4 20',
  javelots: 'M4 20 17 7M17 7l3-3M17 7l-.5-3L20 4l0 3.500zM3 13l7-7M14 21l7-7',
  braseros: 'M4 11h16l-3 6H7zM8 17l-2 4M16 17l2 4M12 8c-2-2 1-3 0-6 3 2 4 4 2 6',
  cor_de_brume: 'M3 8c4 0 5 9 11 9 4 0 6-4 7-12-3 3-5 5-8 5C9 10 8 5 3 5zM5 20h3M11 21h3',
  chaines: 'M9 7a3 3 0 0 0-4 4l2 2a3 3 0 0 0 4 0M11 9a3 3 0 0 1 4 0l1 1a3 3 0 0 1 0 4M13 15a3 3 0 0 0 0 4l1 1a3 3 0 0 0 4 0 3 3 0 0 0 0-4l-2-2',
  carreaux: 'M4 9c3-5 13-5 16 0M4 9l8 3 8-3M12 3v18M10 21h4M10 5l2-3 2 3',
  /* dons */
  souffle: 'M3 9h10a3 3 0 1 0-3-3M3 13h15a3 3 0 1 1-3 3M3 17h7a2 2 0 1 1-2 2',
  cuir_bouilli: 'M7 3 3 6l2 5v8l7 2 7-2v-8l2-5-4-3-2 3H9zM12 8v13M8 13h2M14 13h2',
  coeur: 'M12 20 4 12V7l4-3 4 3 4-3 4 3v5zM8 11h3l1-2 1 5 1-3h2',
  pas_leger: 'M6 3v10l-2 4 1 3h14v-3l-7-3V3zM6 8h6M2 8h2M1 12h2',
  poing: 'M5 10V7l3-2 3 1 3-1 3 1 2 2v6l-4 5H8l-3-4zM8 5v6M11.500 6v5M15 6v5M5 13h7l2 2',
  allonge: 'M3 21 21 3M21 3h-6M21 3v6M7 13l4 4M3 13v8h8',
  /* pièces uniques */
  lame_mere_fonte: 'M12 2 9 7v9h6V7zM6 16h12M12 16v6M5 12c-2-2 0-4-1-7M19 12c2-2 0-4 1-7',
  coulee_vive: 'M3 5h10l-2 5H6zM12 7c4 0 6 2 6 6v2M3 21c3-3 5 1 8-1s5 1 10-1M18 15l-2 3h4z',
  cor_des_profondeurs: 'M21 4c-6 0-7 8-12 8-4 0-5-2-6-4M21 4v10c-6 0-7 3-11 3-5 0-7-4-7-9M12 2v5M10 5l2 2 2-2M16 22v-4M14 20l2-2 2 2',
  ronde_de_fer: 'M12 3a9 9 0 1 0 9 9M12 7a5 5 0 1 0 5 5M21 12l-2.500-3M21 12l-3 2.500M12 11v2M11 12h2',
  tir_de_barrage: 'M2 7h13M12 4l3 3-3 3M2 12h18M17 9l3 3-3 3M2 17h13M12 14l3 3-3 3M21 3v5M21 16v5',
  pluie_de_pointes: 'M6 2v11M6 13l-2-4h4zM12 6v13M12 19l-2-4h4zM18 2v11M18 13l-2-4h4zM3 22h18',
  /* héros et compétences */
  brenna: 'M4 4h10v8c0 5-3 7-5 8-2-1-5-3-5-8zM9 4v16M4 10h10M19 2v14M16.500 16h5M19 16v5',
  oric: 'M5 3h14v7H5zM12 10v12M9 3v7M15 3v7M10 22h4',
  sifa: 'M7 2c11 3 11 17 0 20M7 2v20M3 12h18M21 12l-4-2.500M21 12l-4 2.500',
  ilse: 'M3 21 15 9M15 9l1-5 5-1-1 5zM13 7l4 4M5 14c-3 1-3 4-1 5M8 17c0 3-2 5-5 4',
  skill_ilse: 'M2 12h3M7 10h3v4H7zM10 12h3M13 10h3v4h-3zM16 12h2M18 12c0-3 1-5 4-6M18 12c0 3 1 5 4 6M18 12h4',
  skill_brenna: 'M4 10v4l8 5V5zM16 9v6M19 6v12M4 14l2 6h3l-1-4',
  skill_oric: 'M9 2h6v5H9zM12 7v6M4 13h16M7 17c3-2 7-2 10 0M3 21c5-3 13-3 18 0',
  skill_sifa: 'M12 21 12 4M12 21 5 6M12 21 19 6M12 4l-1.500 3h3zM5 6l0 3.500 2.500-1zM19 6l0 3.500-2.500-1M12 21 2 12M12 21l10-9',
  /* braises noires */
  faim: 'M4 6c4-3 12-3 16 0M4 6l2 5 2-3 2 4 2-4 2 4 2-4 2 3 2-5M5 18c4 3 10 3 14 0M7 18l2-3 3 3 3-3 2 3',
  hate: 'M13 2 5 13h6l-2 9 10-12h-6zM2 8h4M2 12h2',
  croute: 'M12 2 4 6v7c0 5 5 8 8 9 3-1 8-4 8-9V6zM12 2l-2 6 4 3-3 5 1 6M4 9l6-1M14 11l6-1',
  fievre: 'M12 3a3 3 0 0 0-3 3v8a4 4 0 1 0 6 0V6a3 3 0 0 0-3-3zM12 9v8M19 5v4M17 7h4M18 14h3',
  cendre: 'M5 4h14v8c0 5-4 7-7 9-3-2-7-4-7-9zM8 16l8-8M8 11l4-4M12 16l4-4',
  plomb: 'M6 10V6l3-2 3 1 3-1 3 2v6l-3 5H9l-3-4zM9 17v4h6v-4M3 21h18',
  corde: 'M6 2c12 4 12 16 0 20M6 2v20M10 12h11M18 9l3 3-3 3M9 8h8M9 16h8',
  hampe: 'M3 21 17 7M17 7l1-4 3 3zM12 5v3M19 12h-3M7 11l6 6M5 13l6 6',
  /* divers */
  lock: 'M5 11h14v10H5zM8 11V7l2-3h4l2 3v4M12 15v3',
  fer: 'M3 9c5-5 13-5 18 0-5-2-7-2-7-2l-1 3h-2l-1-3s-2 0-7 2M12 10v10',
  cuir: 'M4 8c0-3 4-3 4 0v10H4zM8 6h9c4 0 4 4 0 4H8M8 18h11v-8',
  resine: 'M6 9h12l-2 11H8zM7 9c0-3 10-3 10 0M10 9v5M14 9v3M14 7l3-5',
  coin: 'M8 3h8l5 5v8l-5 5H8l-5-5V8zM9 9h6M9 9v6h6M9 12h4',
  check: 'M4 13l5 5L20 6',
  shard: 'M13 2 20 9l-5 13-8-6 1-9zM13 2l-1 9 8-2M12 11l3 11M12 11l-5 5',
  heat: 'M12 2c1 5 6 7 6 13a6 6 0 0 1-12 0c0-3 2-4 2-7 2 1 3 2 3 4 2-3 2-6 1-10zM9 18h6',
  /* emplacements */
  arme: 'M19 3 9 13M19 3l-1 5-7 7M6 12l6 6M9 15l-5 5',
  torse: 'M8 3 4 5l1 6v9h14v-9l1-6-4-2-2 3h-4zM12 6v14M5 13h14',
  mains: 'M7 21v-6l-2-4V5h3v5M8 10V3h3v7M11 10V3h3v7M14 10V5h3v9l-1 7zM7 17h9',
  ceinture: 'M2 9h7M15 9h7M2 15h7M15 15h7M9 7h6v10H9zM12 12h5',
  pieds: 'M8 3v10l-3 5v3h14v-3l-6-4V3zM8 7h5M5 18h14',
  talisman: 'M5 2l7 8 7-8M12 10l5 5-5 7-5-7zM12 14v3',
};
export type IconId = WeaponId | GiftId | UniqueId | NoireId | HeroId | `skill_${HeroId}` | GearSlot | Matter | 'lock' | 'coin' | 'check' | 'shard' | 'heat';
export const icon = (id: IconId): HTMLElement =>
  markup(`<span class="ic" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="${D[id] ?? D['lock']}"/></svg></span>`);
