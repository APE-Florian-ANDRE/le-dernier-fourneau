/** La journée de chacun à Val-Tison : où il se tient selon l'heure, et vers quoi il regarde. Pur : ni modèle, ni horloge. */
import type { FolkId } from '../../core/types';
import { hideOf, SENTES } from './sentes';
import { WEATHER, type Air } from '../../core/weather';
import { BOARD, CHEST, HEARTH, local, NPC_AT, PORCH, PORTAL, SMITHY, STALL, WAGON, WELL } from './plan';

type Point = readonly [number, number];
/** `post` : son poste, où il travaille. `fire` : la veillée, où l'on cause. */
export interface Stop { /** Heure d'arrivée ; valable jusqu'à l'étape suivante, la dernière passe minuit. */ from: number; at: Point; yaw: number; post?: true; fire?: true }
const look = (at: Point, to: { x: number; z: number }): number => Math.atan2(to.x - at[0], to.z - at[1]);
const stop = (from: number, at: Point, to: { x: number; z: number }): Stop => ({ from, at, yaw: look(at, to) });
/** Place autour du feu, entre les bancs et hors des deux allées ; angle en degrés depuis l'arrivée. */
const ring = (deg: number, r = 3.8): Point => { const a = (deg * Math.PI) / 180; return [HEARTH.x + Math.sin(a) * r, HEARTH.z + Math.cos(a) * r]; };
const fire = (from: number, deg: number, r?: number): Stop => ({ ...stop(from, ring(deg, r), HEARTH), fire: true });
const post = (from: number, id: FolkId, yaw: number): Stop => ({ from, at: NPC_AT[id], yaw, post: true });

const forge = (h: number): Stop => post(h, 'maud', SMITHY.ry + 0.35);
const chest = (h: number): Stop => post(h, 'anselin', look(NPC_AT.anselin, CHEST));
const board = (h: number): Stop => post(h, 'lise', BOARD.ry - 0.3);
const stall = (h: number): Stop => post(h, 'odile', STALL.ry - 0.5);
const gate = (h: number): Stop => post(h, 'bremond', look(NPC_AT.bremond, { x: 0, z: -17 }));
/** Dans l'ordre des heures. Au matin et au retour d'une nuit, chacun est à son poste. Personne ne disparaît : le soir, on se retrouve au feu. */
export const ROUTINE: Readonly<Record<FolkId, readonly Stop[]>> = {
  maud: [forge(6), stop(12, [6.1, 7.7], WELL), forge(13.3), fire(18.7, 75)],
  // Il marche lentement : du portail, il va droit au feu.
  anselin: [chest(6.2), stop(14, [-2.3, -21.6], PORTAL), fire(17.4, -100)],
  lise: [board(5.8), stop(13, [5.3, 10.8], WELL), board(14.4), fire(19.2, 150)],
  tobin: [post(6.4, 'tobin', look(NPC_AT.tobin, HEARTH)), stop(10.6, local(SMITHY, -3.6, 5.6), SMITHY), stop(12.2, [-9.4, 5.2], WAGON), stop(14, local(PORCH, 2.6, 4.2), PORCH), stop(16, [9.6, 12.6], WELL), fire(18, 35)],
  // Elle vend le matin, porte son panier au puits à midi.
  odile: [stall(5.6), stop(12.6, [10.2, 7.6], WELL), stall(14.2), fire(18.4, -122, 4.3)],
  // Il écoute le sol devant le portail, puis se rapproche du feu avant les autres.
  bremond: [gate(6), stop(12.2, [-5.4, 9.8], HEARTH), gate(14.6), fire(17, -77, 4.4)],
};
const during = <T extends { from: number }>(list: readonly T[], hour: number): T => { let s = list[list.length - 1]!; for (const k of list) if (k.from <= hour) s = k; return s; };
export const stopAt = (id: FolkId, hour: number): Stop => during(ROUTINE[id], hour);

/** Là où l'on attend quelqu'un le soir : sa place de midi, près du puits. */
const MEETS = Object.fromEntries((Object.keys(ROUTINE) as FolkId[]).map((id) => [id, ROUTINE[id].find((s) => !s.post && !s.fire && Math.hypot(s.at[0] - WELL.x, s.at[1] - WELL.z) < 4)])) as Partial<Record<FolkId, Stop>>;
export const meetAt = (id: FolkId): Stop | null => MEETS[id] ?? null;

/** Contre un pilier du portail, à portée de main : là où va qui marche en dormant. */
export const GATEWARD: Stop = stop(0, [2.9, -24.9], { x: 3.05, z: PORTAL.z });

/** Accroupi derrière une maison, tourné vers le bout des grands pas : là où Tobin s'est caché. */
export const HIDDEN: readonly [Stop, Stop] = [stop(0, hideOf(SENTES[0]), { x: -18.5, z: -8.5 }), stop(0, hideOf(SENTES[1]), { x: 20.5, z: 5 })];
/** Son chien ne l'a pas suivi : couché au départ des pas, il regarde de quel côté ils vont. */
export const LEFT_AT = SENTES.map((s): { at: Point; yaw: number } => ({ at: [s.start[0] * 0.55, s.start[1] + 1.4], yaw: look(s.start, { x: s.way[1]![0], z: s.way[1]![1] }) }));
/** Grand vent ou forte neige : les bêtes se terrent. */
export const rough = (air: Readonly<Air>): boolean => air.wind > 1.4 || air.snow > 2;
/** Le chien suit Tobin tout le jour, dort au feu la nuit, et s'abrite sous le toit de la forge par gros temps. */
export const KENNEL: Point = local(SMITHY, -2.3, 0.9), RUG: Point = ring(-22, 4.1);
export function dogAt(hour: number, air: Readonly<Air> = WEATHER.calme): { at: Point; yaw: number } | null {
  if (rough(air)) return { at: KENNEL, yaw: SMITHY.ry };
  return hour >= 6.5 && hour < 18.2 ? null : { at: RUG, yaw: look(RUG, HEARTH) + 1.35 };
}
/** Où les corbeaux se posent : deux près du puits, deux au bord du chemin de la porte. */
export const PERCHES: readonly Point[] = [[11.4, 7.1], [12.5, 8.4], [3.4, -17.6], [4.4, -18.9]];
export const crowsOut = (hour: number, air: Readonly<Air> = WEATHER.calme): boolean => hour >= 6.6 && hour < 18.4 && !rough(air);
/** Cheminées : on les charge au réveil et au souper, on les couvre pour la nuit. 1 : fumée ordinaire. */
export function chimneysAt(hour: number): number {
  const bump = (at: number, w: number): number => { const d = Math.abs(((hour - at + 36) % 24) - 12); return Math.exp(-((d / w) ** 2)); };
  return 0.6 + 0.6 * bump(7.2, 1.7) + 0.65 * bump(19, 2.2) + 0.2 * bump(0.5, 4);
}
