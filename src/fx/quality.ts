import type { Settings } from '../core/types';

/** Budgets par qualité. Les tampons sont alloués une fois à la taille « high ». */
export interface FxBudget {
  /** Particules de sang simultanées. */ blood: number;
  /** Autres particules simultanées. */ matter: number;
  /** Taches persistantes. */ decals: number;
  /** Facteur sur le nombre de particules émises. */ density: number;
  /** Lumières ponctuelles d'effet actives. */ lights: boolean;
}
export const BUDGETS: Record<Settings['quality'], FxBudget> = {
  low: { blood: 500, matter: 1100, decals: 120, density: 0.5, lights: false },
  medium: { blood: 1100, matter: 2300, decals: 260, density: 0.8, lights: true },
  high: { blood: 1800, matter: 3800, decals: 480, density: 1, lights: true },
};
/** Quantité de sang selon settings.blood. */
export const BLOOD_AMOUNT: Record<Settings['blood'], number> = { full: 1, reduced: 0.35, off: 0 };
