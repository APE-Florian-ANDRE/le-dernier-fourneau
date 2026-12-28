/** Une arène en gris, tirée de son seul plan : chaque obstacle devient un bloc de sa taille, le sol suit les hauteurs. Elle se joue ; son décor viendra la remplacer. */
import * as THREE from 'three';
import { inGallery, passagesOf, ORIGIN } from '../../core/route';
import type { Ctx, Interactable, Level } from '../../core/types';
import { DAWN, NIGHT, nightSky } from '../sky/nights';
import { commonMaterials, Stage, type BuildOptions } from '../stage';
import type { SurfaceId } from '../tex/surfaces';
import type { ArenaPlan } from './arena-plan';
import { footprint, within } from './body';
import { gateGeometry, Portcullis } from './gallery';
import { boxGeo, cylGeo, Kit, place } from './kit';
import { HEARTH } from './round';
import { groundMesh, Mountains } from './terrain';

/** `ground` : matière du sol. `snow` : ce qu'il en porte, de 0 à 1. `seed` : crêtes au loin. */
export interface GreyLook { ground: SurfaceId; snow: number; seed: number; step?: number }

export async function greyArena(ctx: Ctx, plan: ArenaPlan, look: GreyLook, o: BuildOptions = {}): Promise<Level> {
  const { fire, reach } = plan, ways = passagesOf(plan.id), solids = plan.solids(), { step = 0.7 } = look, y = fire.y;
  const st = await Stage.open(ctx, {
    id: plan.id, half: plan.half, reach, origin: ORIGIN[plan.id], passages: ways, grids: plan.grids, surfaces: [...new Set<SurfaceId>(['roche', 'neige', 'moellons', 'bois', 'rondins', 'fer', 'terre', 'crepi', look.ground])],
    roof: new THREE.Vector4(1e4, 1e4, -1e4, -1e4), roofTop: 0, states: [NIGHT, DAWN], mountains: new Mountains(look.seed, 1), solids, spawn: plan.spawn, yaw: plan.yaw,
    flames: [{ x: fire.x, y: y + 0.5, z: fire.z, size: 1.7 }], smokes: [{ x: fire.x, y: y + 2.6, z: fire.z, size: 0.9, rise: 8, warm: 0.12 }],
    hearths: [{ x: fire.x, y: y + 2.4, z: fire.z, power: 58, reach: 24 }], glow: [{ x: fire.x, z: fire.z, radius: 15, power: 0.36 }],
    open: 1, snowTint: 0.28, mist: 0.12, heightAt: plan.heightAt, surfaceAt: plan.surfaceAt,
  }, o);
  const m = st.mats, k = st.kit; commonMaterials(m, () => false); m.make('sol', look.ground, { ground: true, bump: 1.1 });
  // Sous la galerie, le terrain s'efface : elle a son propre sol.
  const under = ways.map((p) => footprint(p, st.origin, -0.1)), edge = reach + 2, wide = 13, snow = (): number => look.snow;
  for (let z = -edge; z < edge; z += wide) { st.ground.add(groundMesh(-edge, edge, z, Math.min(edge, z + wide), step, plan.heightAt, snow, m.get('sol'), (a, b) => under.some((r) => within(r, a, b)))); await st.pace.rest(); }
  const named = new Set(plan.grids.flat()), [ox, oz] = st.origin;
  for (const [i, s] of solids.list.entries()) {
    // Une galerie se bâtit elle-même ; une grille ou un bord de fosse ne se montre pas tant qu'il n'est pas là.
    if (s.ghost || named.has(s.name) || ways.some((p) => inGallery(p, s.x + ox, s.z + oz))) continue;
    const low = Math.min(plan.heightAt(s.x, s.z), 0) - 0.6, high = s.top - low, ry = Math.atan2(s.s, s.c);
    k.area(`${s.x < 0 ? 'o' : 'e'}${s.z < 0 ? 'n' : 's'}`);
    if (s.box) k.add(s.top > 5 ? 'roche' : 'moellons', boxGeo(s.hx * 2, high, s.hz * 2), place(s.x, low + high / 2, s.z, ry)); else k.add(s.top > 5 ? 'rondins' : 'moellons', cylGeo(s.r, s.r, high, 18), place(s.x, low + high / 2, s.z));
    if (i % 24 === 23) await st.pace.rest();
  }
  k.area('feu'); for (let i = 0; i < 6; i++) k.add('rondins', cylGeo(0.07, 0.06, 0.9, 6), place(fire.x + Math.cos(i) * 0.2, y + HEARTH.top + 0.05, fire.z + Math.sin(i) * 0.2, i * 1.05, 1.1));
  // La grille du seuil tombe quand le feu s'allume, se relève à l'aube.
  const bars = new Kit(); gateGeometry(bars, 'galerie_fer', 4, 3.4); const grate = new Portcullis(bars, st, 0, 3.6, true); grate.group.position.set(0, grate.group.position.y, 36.15); grate.group.rotation.y = Math.PI / 2; st.gate('seuil', 'seuil', grate);
  const feu: Interactable = { id: 'feu', label: 'Allumer le feu de veille', position: fire.clone(), radius: 3, hidden: true };
  const level = await st.finish(plan.gates, [feu], { ...st.rule(plan), noCast: ['galerie_lampe'], gateNames: plan.gateNames });
  return nightSky(st, level);
}
