/** Recettes des particules : toutes les matières du jeu au même endroit. Couleurs linéaires ; au-delà de 1, le bloom prend. */
import { MODE } from './particleShader';
import type { Spec } from './particles';
import { TILE } from './textures';

type Rgb = readonly [number, number, number];
const make = (mode: number, tile: number, s0: number, s1: number, drag: number, grav: number, life: number, spin: number, add: number, c: Rgb, a: number): Spec =>
  ({ mode, tile, s0, s1, drag, grav, life, spin, add, r: c[0], g: c[1], b: c[2], a });
const BLOOD: Rgb = [0.46, 0.014, 0.011];

/** Sang. Les gouttes ont une gravité réelle : leur durée est calculée jusqu'au sol. */
export const B = {
  drop: make(MODE.streak, TILE.drop, 0.02, 0.016, 0.45, 9.8, 1, 0.032, 0, BLOOD, 0.96),
  heavy: make(MODE.streak, TILE.drop, 0.038, 0.03, 0.3, 9.8, 1, 0.022, 0, BLOOD, 0.98),
  drip: make(MODE.streak, TILE.drop, 0.015, 0.014, 0.15, 9.8, 1, 0.02, 0, BLOOD, 0.96),
  clot: make(MODE.sprite, TILE.clot, 0.05, 0.036, 0.5, 9.8, 1, 7, 0, [0.3, 0.01, 0.009], 0.97),
  /** Nappe brève au point d'impact : elle donne le poids du coup. */
  sheet: make(MODE.sprite, TILE.clot, 0.1, 0.34, 4, 3.5, 0.26, 1.5, 0, BLOOD, 0.85),
  mist: make(MODE.sprite, TILE.puffA, 0.12, 0.6, 4.2, 0.9, 0.62, 0.6, 0, [0.4, 0.016, 0.014], 0.34),
};
/** Acier, sol, feu, brume. */
export const M = {
  spark: make(MODE.streak, TILE.glow, 0.02, 0.009, 1.3, 7.5, 0.55, 0.026, 1, [9, 5, 1.8], 1),
  flash: make(MODE.sprite, TILE.flash, 0.4, 0.75, 1, 0, 0.1, 0, 1, [6, 4.6, 3], 0.9),
  chip: make(MODE.sprite, TILE.chip, 0.035, 0.03, 0.4, 9.8, 0.8, 11, 0, [0.3, 0.28, 0.26], 1),
  /** Terre remuée : mottes lourdes, et poussière brune qui retombe vite. */
  clod: make(MODE.sprite, TILE.chip, 0.095, 0.085, 0.35, 9.8, 0.95, 8, 0, [0.075, 0.052, 0.036], 1),
  earth: make(MODE.sprite, TILE.puffA, 0.38, 1.3, 2.2, 0.5, 1.2, 0.5, 0, [0.25, 0.19, 0.14], 0.62),
  /** Buée : pâle et vite dissoute, elle ne cache jamais un Sourd. */
  breath: make(MODE.sprite, TILE.puffB, 0.07, 0.42, 1.7, -0.12, 1.15, 0.35, 0, [0.74, 0.75, 0.77], 0.16),
  splinter: make(MODE.sprite, TILE.chip, 0.05, 0.045, 0.7, 9.8, 0.8, 13, 0, [0.34, 0.2, 0.1], 1),
  dust: make(MODE.sprite, TILE.puffA, 0.22, 1.05, 2.6, -0.12, 1.25, 0.4, 0, [0.42, 0.37, 0.32], 0.3),
  snow: make(MODE.sprite, TILE.puffB, 0.16, 0.75, 2.6, 1.1, 0.85, 0.5, 0, [0.85, 0.9, 0.97], 0.46),
  /** Neige soulevée par une rafale : une nappe basse étirée dans le vent, qui ne touche pas terre (le sol la couperait net), et ses grains. */
  gale: make(MODE.streak, TILE.puffB, 0.42, 0.95, 0.3, 0.05, 1.7, 0.24, 0, [1.15, 1.22, 1.36], 0.8),
  grain: make(MODE.streak, TILE.glow, 0.034, 0.024, 0.25, 0.5, 1.2, 0.09, 0, [1.4, 1.5, 1.65], 0.85),
  flake: make(MODE.sprite, TILE.drop, 0.022, 0.012, 1.4, 6.5, 0.8, 3, 0, [0.85, 0.9, 0.97], 0.9),
  ember: make(MODE.sprite, TILE.glow, 0.05, 0.018, 0.9, -1.2, 1.5, 0, 1, [6, 1.9, 0.4], 1),
  flame: make(MODE.flame, TILE.flame, 0.5, 0.34, 1, -1.9, 0.62, 0, 0.72, [2.6, 1.2, 0.42], 0.9),
  /** Éclatement d'un ardent : freinées net, les langues s'arrêtent au bord du rayon, plus hautes que le feu ordinaire. */
  burstFlame: make(MODE.flame, TILE.flame, 1.05, 0.75, 10, -2.4, 0.56, 0, 0.62, [2.5, 1, 0.3], 0.95),
  /** Tison projeté : lourd, il retombe et roule. */
  brand: make(MODE.streak, TILE.glow, 0.035, 0.012, 0.6, 9.8, 1.1, 0.03, 1, [6, 1.7, 0.32], 1),
  bladeFlame: make(MODE.flame, TILE.flame, 0.13, 0.05, 1.5, -2.6, 0.24, 0, 0.8, [2.8, 1.3, 0.45], 0.8),
  smoke: make(MODE.sprite, TILE.puffB, 0.4, 1.5, 1, -0.75, 2, 0.35, 0, [0.09, 0.08, 0.08], 0.2),
  soot: make(MODE.sprite, TILE.puffB, 0.7, 2.3, 1.5, -1.1, 2.4, 0.4, 0, [0.035, 0.03, 0.028], 0.5),
  /** Tailles unitaires : `size` vaut le diamètre en mètres. */
  fireBed: make(MODE.ground, TILE.embers, 1, 1, 1, 0, 1, 0, 0.75, [2.8, 1, 0.24], 0.9),
  scorch: make(MODE.ground, TILE.puffA, 0.25, 1, 1, 0, 0.7, 0, 0.9, [3, 1.1, 0.3], 0.5),
  shock: make(MODE.ground, TILE.ring, 0.16, 1, 1, 0, 0.48, 0, 0.35, [0.95, 0.85, 0.72], 0.6),
  shockFire: make(MODE.ground, TILE.ring, 0.16, 1, 1, 0, 0.5, 0, 0.9, [3.4, 1.4, 0.4], 0.8),
  shockHorn: make(MODE.ground, TILE.ring, 0.14, 1, 1, 0, 0.65, 0, 0.4, [0.62, 0.85, 1.05], 0.75),
  fog: make(MODE.sprite, TILE.puffB, 0.7, 2.2, 2.4, -0.1, 1.5, 0.3, 0, [0.62, 0.72, 0.8], 0.3),
  column: make(MODE.column, TILE.glow, 1.5, 11, 1, 0, 2.6, 0, 1, [2.8, 1.7, 0.6], 0.8),
  mote: make(MODE.sprite, TILE.glow, 0.055, 0.02, 1.2, -0.8, 1.3, 0, 1, [4, 2.7, 0.9], 1),
  leaf: make(MODE.sprite, TILE.glow, 0.05, 0.02, 1.2, -0.8, 1.1, 0, 1, [1.2, 3, 1.1], 1),
  trailBolt: make(MODE.segment, TILE.glow, 0.035, 0.01, 1, 0, 0.2, 0, 0.9, [2.6, 0.7, 0.24], 0.7),
  trailAlly: make(MODE.segment, TILE.glow, 0.03, 0.01, 1, 0, 0.16, 0, 0.6, [0.9, 0.95, 1.05], 0.5),
  trailFire: make(MODE.segment, TILE.glow, 0.06, 0.015, 1, 0, 0.26, 0, 1, [3.6, 1.4, 0.4], 0.8),
};
