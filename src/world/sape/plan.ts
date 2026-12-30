/** Plan de la nuit 3, le Poste muet : un fond de sape à -1,7 m, une couronne tout autour. x vers l'est, z vers le sud, local.
 *
 * Le fond a 16 m de rayon, la couronne va de 17,3 à 30 m. Trois rampes les relient, à 0, 140 et 232 degrés ;
 * à l'ouest, un tunnel de plain-pied avec le fond coupe la couronne. Cinq trous de sape s'ouvrent au pied du mur,
 * chacun sous sa trappe de fonte ; la chaîne commune n'en tient que deux fermées. */
import * as THREE from 'three';
import { ORIGIN, PASSAGES } from '../../core/route';
import type { Strikeable, Surface } from '../../core/types';
import { PLAIN, tuned } from '../../core/works';
import type { ArenaPlan } from '../build/arena-plan';
import { Solids } from '../build/collide';
import { gallerySolids, southWall } from '../build/gallery';
import { gatesOf, HEARTH, polar, ring, type Spot } from '../build/round';
import { fbm3, smooth } from '../tex/noise';
import { yardSolid } from '../build/yard';

export const HALF = 52, REACH = 37, FLOOR = -1.7;
export const RAMPS = [0, 140, 232] as const, RAMP = { from: 13.6, length: 6.4, half: 2.9 } as const;
/** Mur qui retient la couronne : face, dos, hauteur du parapet. */
export const WALL = { in: 16.2, out: 17.3, top: 0.3 } as const;
/** Demi-largeur du tunnel, murs exclus ; épaisseur de ses murs. */
export const TUNNEL = 3.2, SIDE = 0.8;
/** Trous des bêtes de sape, au pied du mur : la trappe levée s'y adosse et ne gêne personne. */
export const HOLE = { r: 14.9, half: 0.7 } as const, HOLE_AT = [36, 108, 180, 252, 324] as const;
export const HOLES: readonly Spot[] = HOLE_AT.map((d) => polar(d, HOLE.r));
/** Trappes que la chaîne commune peut tenir fermées. */
export const HELD = PLAIN.sape.held;
/** Mètres : jamais plus près du héros, même quand les bêtes l'entendent. */
export const CLOSE = 5;
export const RUIN = { x: -1.2, z: 0.6, w: 4.4, d: 2.6, ry: 0.5, top: 0.5 } as const;
/** Ce qui traîne : x, z, rayon, hauteur au-dessus du sol du lieu. */
export const RUBBLE = [3.2, -2.4, 1, 1.4] as const, WINCH = [15, 17.5, 1.1, 1.6] as const, HEAP = [-9, -21, 1.1, 1.6] as const, CART = [-13.4, 25.2, 1, 1.3] as const;
export const FIRE = new THREE.Vector3(0, FLOOR, 11.4), START = new THREE.Vector3(0, FLOOR, 13.6);
/** Pans du mur entre deux ouvertures, en degrés. */
const open = (d: number, half: number): Spot => [d, Math.asin(half / 16.75) * 180 / Math.PI];
const GAPS: readonly Spot[] = [open(0, RAMP.half + 0.2), open(140, RAMP.half + 0.2), open(232, RAMP.half + 0.2), open(270, TUNNEL + SIDE)];
export const ARCS: readonly Spot[] = GAPS.map(([d, w], i) => { const [e, v] = GAPS[(i + 1) % GAPS.length]!; return [d + w, (e < d ? e + 360 : e) - v]; });
/** Murets des rampes : début, fin, hauteur. Ils suivent la pente, on se voit par-dessus. */
export const KERBS = [[13.6, 15.3, -0.75], [15.3, 17.3, 0.3], [17.3, 20, 0.5]] as const;

export function heightAt(x: number, z: number): number {
  for (const d of RAMPS) {
    const a = d * Math.PI / 180, along = x * Math.sin(a) + z * Math.cos(a), side = x * Math.cos(a) - z * Math.sin(a);
    if (Math.abs(side) <= RAMP.half && along >= RAMP.from && along <= RAMP.from + RAMP.length) return FLOOR * (1 - (along - RAMP.from) / RAMP.length);
  }
  return (x < 0 && x > -37.5 && Math.abs(z) < TUNNEL + 0.4) || Math.hypot(x, z) < 16.7 ? FLOOR : 0;
}
/** La neige tient sur la couronne, contre le rocher ; au fond, la terre remuée la boit. */
export function snowAt(x: number, z: number): number {
  const r = Math.hypot(x, z); if (heightAt(x, z) < -0.05) return 0;
  return smooth(20, 30, r) * 0.75 + (fbm3(x * 0.17 + 4, 2, z * 0.17, 3) - 0.5) * 1.1 - Math.exp(-(x * x) / 7) * (z > 0 ? 0.6 : 0);
}
export const surfaceAt = (x: number, z: number): Surface => (snowAt(x, z) > 0.55 ? 'snow' : 'dirt');
export function solids(): Solids {
  const s = new Solids(HALF);
  for (const [a, b] of ARCS) {
    const n = Math.ceil((b - a) / 5), step = (b - a) / n, c = (WALL.in + WALL.out) / 2, w = 2 * WALL.out * Math.tan(step * Math.PI / 360) + 0.02;
    for (let i = 0; i < n; i++) { const d = a + (i + 0.5) * step, [x, z] = polar(d, c); s.box(x, z, w, WALL.out - WALL.in, d * Math.PI / 180, WALL.top); }
  }
  ring(s, 30, 9, 10, [[0, 7], [270, 8]]); ring(s, 38, 14, 10, [[0, 7], [270, 6]]);
  for (const d of RAMPS) for (const e of [-1, 1]) for (const [from, to, top] of KERBS) { const a = d * Math.PI / 180, [x, z] = polar(d, (from + to) / 2), l = e * RAMP.half; s.box(x + l * Math.cos(a), z - l * Math.sin(a), 0.4, to - from, a, top); }
  for (const e of [-1, 1]) s.box(-26.1, e * (TUNNEL + SIDE / 2), 20.8, SIDE, 0, 9);
  s.rect(-57, -37, -6, 6, 10); southWall(s, 30.5); gallerySolids(s, PASSAGES.sape, ORIGIN.sape); yardSolid(s, 'sape');
  s.box(0, 36.15, 4, 0.3, 0, 6, -5, { name: 'seuil', ghost: true }); s.toggle('seuil', false);
  s.box(RUIN.x, RUIN.z, RUIN.w, RUIN.d, RUIN.ry, RUIN.top); s.circle(RUBBLE[0], RUBBLE[1], RUBBLE[2], FLOOR + RUBBLE[3]);
  for (const [x, z, r, top] of [WINCH, HEAP, CART]) s.circle(x, z, r, top);
  s.circle(FIRE.x, FIRE.z, HEARTH.r, FLOOR + HEARTH.top);
  return s;
}

/** Cinq trous, deux trappes fermées au plus : la troisième rouvre la plus ancienne. Les bêtes de sape sortent du trou ouvert le plus loin du héros. */
const rule: ArenaPlan['rule'] = (ctx, h) => {
  const mouths = HOLES.map(([x, z]) => h.world(x, z)), leaves = HOLE_AT.map((d) => { const [x, z] = polar(d, HOLE.r + 0.7); return h.world(x, z, FLOOR + 0.9); });
  /** Trappes fermées, la plus ancienne d'abord. */ const shut: number[] = []; let on = false, told = false, by = PLAIN.sape;
  const show = (i: number, closed: boolean): void => { targets[i]!.enabled = on && !closed; h.on(`trappe${i}`, closed ? 1 : 0); };
  const targets: Strikeable[] = leaves.map((at, i) => ({
    id: `trappe${i}`, at, radius: 0.85, enabled: false,
    struck: () => {
      if (!on || shut.includes(i)) return;
      shut.push(i); show(i, true); h.act('trappe', mouths[i]!, 1);
      if (shut.length > by.held) { const old = shut.shift()!; show(old, false); h.act('trappe', mouths[old]!, 0); }
      if (!told) { told = true; h.say('Les trappes', by.held > HELD ? 'Trois trappes tiennent. La quatrième rouvre la première.' : 'Deux trappes tiennent. La troisième rouvre la première.'); }
    },
  }));
  const reset = (): void => { shut.length = 0; for (let i = 0; i < targets.length; i++) show(i, false); };
  return {
    targets,
    rule: {
      start: () => { on = true; told = false; by = tuned(ctx, 'sape'); reset(); }, step: () => undefined, stop: () => { on = false; reset(); },
      entry: (kind, _at, hero) => {
        if (kind !== 'fouisseur') return null;
        let best: THREE.Vector3 | null = null, far = -Infinity;
        for (let i = 0; i < mouths.length; i++) { if (shut.includes(i)) continue; const m = mouths[i]!, d = (m.x - hero.x) ** 2 + (m.z - hero.z) ** 2; const k = by.near && d >= CLOSE * CLOSE ? 1e6 - d : d; if (k > far) { far = k; best = m; } }
        return best;
      },
    },
  };
};
export const PLAN: ArenaPlan = {
  id: 'sape', half: HALF, reach: REACH, solids, grids: [[]], heightAt, surfaceAt, spawn: START, yaw: 0, fire: FIRE,
  gates: gatesOf(heightAt, { col: [polar(196, 28), polar(202, 27.5), polar(208, 28), polar(214, 27.6)], galerie: [[-35.5, 0], [-34, 1.4], [-34, -1.4], [-32.5, 0]], corniche: [polar(84, 28), polar(92, 28), polar(100, 28), polar(108, 27.5)] }),
  gateNames: { col: 'L’ancien chemin', galerie: 'La galerie', corniche: 'Le bord' },
  rule,
};
