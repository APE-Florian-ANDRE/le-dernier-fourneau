import type { Settings } from '../core/types';
/** Réglages par niveau de qualité : tout ce qui se paie en temps d'image est ici. */
export interface WorldQuality {
  /** Pixels rendus au plus, avant montée en taille. */ pixels: number; maxRatio: number;
  samples: number; ao: boolean; aoSteps: number; bloom: boolean; fxaa: boolean;
  shadow: number; shadowSpan: number; lights: number; snow: number; mist: number;
}
export const QUALITY: Record<Settings['quality'], WorldQuality> = {
  low: { pixels: 1.1e6, maxRatio: 1, samples: 0, ao: false, aoSteps: 0, bloom: true, fxaa: true, shadow: 1024, shadowSpan: 40, lights: 4, snow: 1400, mist: 10 },
  medium: { pixels: 2.0e6, maxRatio: 1.5, samples: 2, ao: true, aoSteps: 3, bloom: true, fxaa: false, shadow: 2048, shadowSpan: 48, lights: 6, snow: 3200, mist: 20 },
  high: { pixels: 3.3e6, maxRatio: 2, samples: 4, ao: true, aoSteps: 5, bloom: true, fxaa: false, shadow: 3072, shadowSpan: 54, lights: 6, snow: 5200, mist: 28 },
};
