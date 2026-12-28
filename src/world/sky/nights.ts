/** Ciels des nuits de combat, communs aux arènes qui n'ont pas le leur. */
import type { Level } from '../../core/types';
import type { Stage } from '../stage';
import { mixSky, type SkyState } from './atmosphere';

/** Nuit claire de lune. */
export const NIGHT: SkyState = {
  zenith: 0x0b1428, horizon: 0x33476a, glow: 0x6684b4, stars: 1, clouds: 0.55, sun: [-0.45, 0.62, 0.6], disc: 2.4, sunColor: 0xa9c4f0, sunPower: 2.4,
  hemiSky: 0x7f9bd0, hemiGround: 0x5d6472, hemiPower: 1.6, env: 0.62, fog: 0x33476a, density: 0.0115, rim: 0xa8c8ff, rimPower: 1.5, haze: 0x2f4263,
};
/** Fin de nuit : la lune a baissé, l'est pâlit. La lumière sur la terrasse ne baisse jamais, les coups se lisent à toute heure. */
export const LATE: SkyState = {
  ...NIGHT, zenith: 0x35507f, horizon: 0xa59fb4, glow: 0xa9a4bc, stars: 0.12, clouds: 0.75, sun: [-0.74, 0.42, 0.36], hemiSky: 0x9db0d8, hemiGround: 0x6c6a76, hemiPower: 1.8, fog: 0x7c84a0, density: 0.0105, haze: 0x7a809c,
};
export const DAWN: SkyState = {
  zenith: 0x4f78b0, horizon: 0xf0b890, glow: 0xffa860, stars: 0, clouds: 0.75, sun: [0.85, 0.3, 0.38], disc: 3, sunColor: 0xffc890, sunPower: 3.3,
  hemiSky: 0xa9bfe0, hemiGround: 0x8a7a70, hemiPower: 1.2, env: 0.5, fog: 0xcfae9e, density: 0.008, rim: 0xffd9b0, rimPower: 0.5, haze: 0xd6b0a0,
};

/** Le ciel d'une arène glisse de la nuit vers l'aube ; par défaut, celui de la terrasse. */
export function nightSky(st: Stage, level: Level, night: SkyState = NIGHT, late: SkyState = LATE, day: SkyState = DAWN): Level {
  const sky: SkyState = { ...night, sun: [...night.sun] }; let watch = 0, dawn = 0;
  const show = (): void => { st.sky(mixSky(night, late, watch, sky), day, dawn, 1 - 0.55 * dawn); };
  level.setWatch = (k) => { k = Math.min(1, Math.max(0, k)); if (Math.abs(k - watch) < 5e-4 && k !== 0) return; watch = k; show(); };
  level.setDawn = (k) => { dawn = Math.min(1, Math.max(0, k)); show(); };
  return level;
}
