/** État d'un ciel : tout ce qui règle la lumière, l'air et l'horizon d'un lieu à un instant. */
export interface SkyState {
  zenith: number; horizon: number; glow: number; stars: number; clouds: number;
  /** Direction vers l'astre. */ sun: [number, number, number]; disc: number; sunColor: number; sunPower: number;
  hemiSky: number; hemiGround: number; hemiPower: number; env: number;
  fog: number; density: number; rim: number; rimPower: number; haze: number;
}
