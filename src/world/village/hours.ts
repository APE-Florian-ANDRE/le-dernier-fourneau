/** Les heures de Val-Tison : ciel, astre et feux d'une journée d'hiver. */
import type { SkyState } from '../sky/atmosphere';

const DAY: SkyState = {
  zenith: 0x4679b8, horizon: 0xc3d5e6, glow: 0xfff0d8, stars: 0, clouds: 0.8, sun: [0.55, 0.52, 0.5], disc: 4, sunColor: 0xfff0dc, sunPower: 2.8,
  hemiSky: 0xbcd4f2, hemiGround: 0xa8a29c, hemiPower: 0.95, env: 0.5, fog: 0xbfd0e0, density: 0.0062, rim: 0xffffff, rimPower: 0.25, haze: 0xb9cde2,
};
const MORNING: SkyState = { ...DAY, zenith: 0x5a84ba, horizon: 0xf0cdb4, glow: 0xffc08c, sun: [0.8, 0.46, 0.3], disc: 3.2, sunColor: 0xffcf9e, sunPower: 3, hemiSky: 0xb4c6e6, fog: 0xd2c2ba, haze: 0xd4bfb6 };
const AFTERNOON: SkyState = { ...DAY, sun: [-0.3, 0.55, 0.66], sunColor: 0xfff0d6 };
const GOLDEN: SkyState = { ...DAY, zenith: 0x5a80b4, horizon: 0xf0cba4, glow: 0xffb468, sun: [-0.7, 0.45, 0.5], sunColor: 0xffbe7c, sunPower: 3.4, hemiSky: 0xb8c6e0, fog: 0xd6c2b0, haze: 0xd8bfae };
const DUSK: SkyState = { ...DAY, zenith: 0x2f4678, horizon: 0xd98a68, glow: 0xff8a50, clouds: 0.75, sun: [-0.86, 0.3, 0.36], disc: 2.6, sunColor: 0xff9a62, sunPower: 1.7, hemiSky: 0x8c9cc8, hemiGround: 0x7c7078, hemiPower: 1.05, env: 0.45, fog: 0x8f7a88, density: 0.0072, rimPower: 0.35, haze: 0x927a8a };
const NIGHT: SkyState = {
  zenith: 0x0d1730, horizon: 0x34486c, glow: 0x6684b4, stars: 1, clouds: 0.5, sun: [-0.5, 0.6, 0.45], disc: 2.4, sunColor: 0xa9c4f0, sunPower: 1.7,
  hemiSky: 0x7f9bd0, hemiGround: 0x5d6472, hemiPower: 1.2, env: 0.42, fog: 0x2f4263, density: 0.0085, rim: 0xa8c8ff, rimPower: 0.6, haze: 0x2f4263,
};
const LATE: SkyState = { ...NIGHT, zenith: 0x14213f, horizon: 0x4a5c80, stars: 0.7, sun: [-0.8, 0.34, 0.3], fog: 0x3b4d70, haze: 0x3b4d70 };

/** `fires` : force des feux, 1 en plein jour. */
export interface Moment { at: number; sky: SkyState; fires: number }
/** Dans l'ordre ; la dernière étape rejoint la première à minuit. */
export const MOMENTS: readonly Moment[] = [
  { at: 0, sky: NIGHT, fires: 1.7 }, { at: 5, sky: LATE, fires: 1.7 }, { at: 7, sky: MORNING, fires: 1.2 }, { at: 9.5, sky: DAY, fires: 1 }, { at: 14, sky: AFTERNOON, fires: 1 },
  { at: 17, sky: GOLDEN, fires: 1.15 }, { at: 18.6, sky: DUSK, fires: 1.5 }, { at: 20.5, sky: NIGHT, fires: 1.7 }, { at: 24, sky: NIGHT, fires: 1.7 },
];
export { DAY, GOLDEN };

/** Étapes qui encadrent l'heure, et avancée de l'une à l'autre. */
export function momentsAt(hour: number): { a: Moment; b: Moment; k: number; fires: number } {
  const h = ((hour % 24) + 24) % 24; let i = 0;
  while (i < MOMENTS.length - 2 && MOMENTS[i + 1]!.at <= h) i++;
  const a = MOMENTS[i]!, b = MOMENTS[i + 1]!, k = (h - a.at) / (b.at - a.at);
  return { a, b, k, fires: a.fires + (b.fires - a.fires) * k };
}
