/** Deux pistes dans la neige, parties ensemble du portail : de petits pas et de grands. Elles se séparent, et chacune finit derrière une maison. Pur : ni modèle, ni horloge. */
import type { TrailStep } from '../../core/types';

type Point = readonly [number, number];
/** `start` : où les pas commencent. `fork` : où ils se séparent. `small`, `big` : la suite de chacun ; le dernier point est le bout. */
export interface Sente { readonly start: Point; readonly way: readonly Point[]; readonly small: readonly Point[]; readonly big: readonly Point[] }
/** À l'ouest, derrière la maison du talus ; à l'est, derrière la forge et la dernière maison. */
export const SENTES: readonly [Sente, Sente] = [
  { start: [-2.7, -23], way: [[-3.2, -17.2], [-7.2, -16], [-9.6, -14], [-13.6, -14.2]], small: [[-21.4, -15.4], [-24.4, -10.4]], big: [[-17, -18.2], [-17.1, -21], [-14.8, -23.4]] },
  { start: [2.9, -23], way: [[3.4, -16.4], [8.4, -14.9], [13.4, -14.4]], small: [[21, -12.4], [24.6, -7.6], [26.4, -3.8], [26, 2.2]], big: [[17.4, -17.4], [15, -23.4]] },
];
export const forkOf = (s: Sente): Point => s.way.at(-1)!;
/** Où l'on se cache, à un pas du dernier petit pas ; où la lampe est plantée, au dernier des grands. */
export const hideOf = (s: Sente): Point => s.small.at(-1)!, lampOf = (s: Sente): Point => s.big.at(-1)!;
/** Mètres d'un pas au suivant, et taille du pied. */
const SMALL = { stride: 0.6, size: 0.7, side: 0.24 }, BIG = { stride: 0.92, size: 1.12, side: -0.24 };
/** Secondes : la neige commence à couvrir le début de la piste, puis en atteint le bout. */
export const COVER = { from: 60, to: 130 } as const;

function lay(path: readonly Point[], g: typeof SMALL): TrailStep[] {
  const out: TrailStep[] = [], legs = path.slice(1).map((b, i) => { const a = path[i]!; return { a, dx: b[0] - a[0], dz: b[1] - a[1], l: Math.hypot(b[0] - a[0], b[1] - a[1]) }; }), sum = legs.reduce((n, k) => n + k.l, 0);
  let gone = 0, left = false;
  for (const { a, dx, dz, l } of legs) {
    // Le pas suivant tombe où il doit, même passé un tournant.
    for (let s = Math.ceil(gone / g.stride) * g.stride - gone; s < l; s += g.stride) {
      const ux = dx / l, uz = dz / l, at = gone + s; left = !left;
      // Côte à côte : chacun marche de son côté du chemin.
      out.push({ x: a[0] + ux * s + uz * g.side, z: a[1] + uz * s - ux * g.side, dx: ux, dz: uz, left, drag: false, size: g.size, life: COVER.from + (COVER.to - COVER.from) * (at / sum) });
    }
    gone += l;
  }
  return out;
}
export const stepsOf = (s: Sente): TrailStep[] => [...lay([s.start, ...s.way, ...s.small], SMALL), ...lay([s.start, ...s.way, ...s.big], BIG)];
