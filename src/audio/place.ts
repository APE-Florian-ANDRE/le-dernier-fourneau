/** Bruits de passage de chaque lieu : quoi, quand, d'où. Les yeux fermés, on sait où l'on est et quelle heure il est. */
import type { Level, LevelId } from '../core/types';
import { WEATHER, type Air } from '../core/weather';
import type { SoundName } from './bank';
import type { Voices } from './mix/voices';

export interface Accent {
  name: SoundName;
  /** Secondes entre deux, au hasard entre ces bornes. */ every: readonly [number, number];
  /** Distance et hauteur d'où il vient ; `spot` : début du nom d'une chose du lieu, qui en est alors la source. */
  far: readonly [number, number]; high: number; spot?: string;
  /** Bête : elle se terre par grand vent ou forte neige. */ beast?: true; /** Le vent le fait battre. */ loose?: true;
  gain: number; reach: number; cut?: number; rate?: number;
  /** Heures du village où il s'entend, bornes comprises, à cheval sur minuit s'il le faut. */ from?: number; to?: number;
  /** Sous la voûte seulement, ou dehors seulement. */ roof?: boolean;
}
/** Une arène à découvert : le gel et la pierre, sous n'importe quel ciel. */
const HEIGHTS: readonly Accent[] = [
  { name: 'glace', every: [20, 48], far: [18, 32], high: 6, gain: 0.7, reach: 8, roof: false },
  { name: 'eboulis', every: [45, 110], far: [38, 44], high: 16, gain: 0.8, reach: 12, cut: 1500, roof: false },
];
export const ACCENTS: Record<LevelId, readonly Accent[]> = {
  neige: HEIGHTS, sape: HEIGHTS, fonte: HEIGHTS, cloche: HEIGHTS,
  chemin: [
    ...HEIGHTS,
    { name: 'goutte', every: [3, 8], far: [3, 9], high: 0.3, gain: 0.7, reach: 4, roof: true },
    { name: 'craquement', every: [18, 44], far: [12, 24], high: 4, gain: 0.7, reach: 6, roof: false },
    { name: 'corbeau', beast: true, every: [20, 50], far: [18, 32], high: 10, gain: 0.8, reach: 8, from: 6.5, to: 18.5, roof: false },
    { name: 'loup', beast: true, every: [50, 120], far: [36, 44], high: 14, gain: 1, reach: 14, cut: 2600, from: 21, to: 5, roof: false },
  ],
  village: [
    { name: 'corbeau', beast: true, every: [14, 38], far: [16, 30], high: 9, gain: 0.8, reach: 7, from: 6.5, to: 18.5 },
    { name: 'chien', beast: true, every: [30, 75], far: [24, 34], high: 1, gain: 0.8, reach: 8, cut: 3800, from: 6, to: 22 },
    { name: 'volet', loose: true, every: [22, 55], far: [14, 24], high: 2, spot: 'porte:', gain: 0.8, reach: 5 },
    { name: 'chouette', beast: true, every: [16, 40], far: [20, 32], high: 6, gain: 0.8, reach: 9, from: 20, to: 5.5 },
    { name: 'loup', beast: true, every: [50, 120], far: [36, 44], high: 14, gain: 1, reach: 14, cut: 2600, from: 21, to: 5 },
    { name: 'craquement', every: [26, 60], far: [14, 28], high: 3, gain: 0.7, reach: 6, from: 18, to: 9 },
  ],
  forge: [
    { name: 'glace', every: [20, 48], far: [18, 32], high: 6, gain: 0.7, reach: 8, roof: false },
    { name: 'eboulis', every: [45, 110], far: [38, 44], high: 16, gain: 0.8, reach: 12, cut: 1500, roof: false },
    { name: 'goutte', every: [3, 9], far: [5, 14], high: 0.3, gain: 0.8, reach: 4, roof: true },
    { name: 'craquement', every: [16, 40], far: [8, 18], high: 7, gain: 0.8, reach: 6, roof: true },
    { name: 'chuintement', every: [14, 34], far: [10, 20], high: 1, gain: 0.7, reach: 6, roof: true },
  ],
  arene: [
    { name: 'goutte', every: [6, 16], far: [8, 18], high: 0.3, gain: 0.8, reach: 5 },
    { name: 'chuintement', every: [16, 36], far: [12, 22], high: 1, gain: 0.7, reach: 6 },
    { name: 'eboulis', every: [60, 130], far: [36, 44], high: 14, gain: 0.7, reach: 10, cut: 1200 },
  ],
};
/** Heures sonnées à la chapelle, et nombre de coups. */
export const CHIMES: readonly (readonly [number, number])[] = [[7, 3], [12, 5], [18, 3]];
const CHAPEL = { x: -52, y: 16, z: -30 }, STROKE = 1.9;

export const heardAt = (a: Accent, hour: number): boolean => a.from === undefined || a.to === undefined || (a.from <= a.to ? hour >= a.from && hour <= a.to : hour >= a.from || hour <= a.to);

export class PlaceSounds {
  private level: Level | null = null; private due: number[] = []; private hour = -1;
  constructor(private voices: Voices) {}
  /** `busy` : on se bat, le lieu se tait et laisse toute la place aux annonces. */
  update(dt: number, level: Level, hour: number, inside: number, busy: boolean, air: Readonly<Air> = WEATHER.calme): void {
    const list = ACCENTS[level.id], { voices } = this;
    if (level !== this.level) { this.level = level; this.hour = hour; this.due = list.map((a) => voices.range(a.every[0] * 0.3, a.every[1] * 0.6)); }
    if (level.id === 'village') this.chime(hour);
    if (busy) return;
    for (let i = 0; i < list.length; i++) {
      const a = list[i]!; if (!heardAt(a, hour) || (a.roof !== undefined && a.roof !== inside > 0.5)) continue;
      if (a.beast && (air.wind > 1.4 || air.snow > 2)) continue;
      if ((this.due[i]! -= dt * (a.loose ? air.wind : 1)) > 0) continue;
      this.due[i] = voices.range(a.every[0], a.every[1]);
      voices.play(a.name, { at: this.from(a, level), bus: 'ambience', gain: a.gain * voices.range(0.7, 1), reach: a.reach, prio: 0, spread: 0.05, send: 0.9, gap: 1, max: 1, cut: (a.cut ?? 9000) * air.muffle, ...(a.rate ? { rate: a.rate } : null) });
    }
  }
  private from(a: Accent, level: Level): { x: number; y: number; z: number } {
    const { voices } = this, all = a.spot ? level.interactables.filter((o) => o.id.startsWith(a.spot!)) : [];
    const o = all[Math.min(all.length - 1, Math.floor(voices.range(0, all.length)))];
    if (o) return { x: o.position.x, y: o.position.y + a.high, z: o.position.z };
    const w = voices.range(0, Math.PI * 2), d = voices.range(a.far[0], a.far[1]);
    return { x: voices.ear.x + Math.cos(w) * d, y: voices.ear.y + a.high, z: voices.ear.z + Math.sin(w) * d };
  }
  /** L'heure vient de passer : un saut (retour de nuit, réglage) ne sonne pas. */
  private chime(hour: number): void {
    const was = this.hour; this.hour = hour;
    if (hour <= was || hour - was > 1) return;
    for (const [at, n] of CHIMES) if (was < at && hour >= at) for (let i = 0; i < n; i++) this.voices.play('heure', { at: CHAPEL, bus: 'ambience', reach: 16, gain: 0.9 - i * 0.05, prio: 3, spread: 0.002, delay: i * STROKE, gap: 0.5, send: 1, cut: 6000 });
  }
}
