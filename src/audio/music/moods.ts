/** Caractère de chaque climat musical. Tonique commune : ré. */
import type { Audio } from '../../core/types';
export type Mood = Parameters<Audio['setMood']>[0];
export type Playing = Exclude<Mood, 'silence'>;

export interface MoodSpec {
  bpm: number;
  /** Doubles croches par mesure : 12 = trois temps, 16 = quatre, 14 = sept croches boiteuses. */
  steps: number;
  /** Gamme en demi-tons depuis ré. */
  scale: readonly number[];
  /** Suites de fondamentales (degrés de la gamme), une par mesure, tirées à chaque section. */
  roads: readonly (readonly number[])[];
  /** Niveaux : bourdon, cordes tenues, chant de corde, lames, percussions, voix. */
  drone: number; pad: number; lead: number; bars: number; drums: number; chant: number;
  /** Coupe-haut du bourdon. */
  dark: number;
  /** Notes chantées par mesure, environ. */
  busy: number;
}
export const MOODS: Record<Playing, MoodSpec> = {
  village: { bpm: 63, steps: 12, scale: [0, 2, 4, 7, 9, 10], roads: [[0, 0, 4, 0, 3, 3, 1, 0], [0, 5, 5, 0, 3, 1, 1, 0], [0, 4, 3, 3, 0, 5, 1, 0]],
    drone: 0.11, pad: 0.42, lead: 0.5, bars: 0.7, drums: 0.3, chant: 0.26, dark: 520, busy: 2.4 },
  calm: { bpm: 69, steps: 16, scale: [0, 2, 3, 5, 7, 9, 10], roads: [[0, 0, 6, 6, 3, 3, 0, 0], [0, 0, 2, 2, 6, 6, 4, 4], [0, 5, 5, 3, 3, 6, 0, 0]],
    drone: 0.2, pad: 0.46, lead: 0.42, bars: 0.42, drums: 0.5, chant: 0, dark: 640, busy: 1.5 },
  combat: { bpm: 112, steps: 16, scale: [0, 2, 3, 5, 7, 8, 10], roads: [[0, 0, 5, 5, 0, 0, 6, 4], [0, 0, 3, 3, 5, 5, 6, 6], [0, 2, 0, 2, 5, 5, 1, 1]],
    drone: 0.17, pad: 0.62, lead: 0.72, bars: 0.08, drums: 0.5, chant: 0, dark: 1300, busy: 5 },
  boss: { bpm: 126, steps: 14, scale: [0, 1, 3, 5, 6, 8, 10], roads: [[0, 0, 0, 1, 0, 0, 5, 1], [0, 0, 4, 4, 0, 0, 1, 1], [0, 6, 5, 4, 0, 6, 1, 1]],
    drone: 0.2, pad: 0.66, lead: 0.72, bars: 0.06, drums: 0.52, chant: 0.32, dark: 1700, busy: 5 },
  dawn: { bpm: 72, steps: 12, scale: [0, 2, 4, 6, 7, 9, 11], roads: [[0, 4, 1, 1, 0, 4, 5, 4], [0, 0, 1, 4, 5, 5, 1, 0]],
    drone: 0.12, pad: 0.5, lead: 0.6, bars: 0.6, drums: 0.3, chant: 0.3, dark: 900, busy: 2.8 },
};
export const isUrgent = (m: Mood): boolean => m === 'combat' || m === 'boss';
