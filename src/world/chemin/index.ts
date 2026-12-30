/** Le chemin de la montagne, entre Val-Tison et les arènes : clairière, sapins, sentier haut, cinq portes. */
import * as THREE from 'three';
import { ORIGIN, passagesOf } from '../../core/route';
import type { Ctx, Level } from '../../core/types';
import { Kit, place } from '../build/kit';
import { groundMesh, Mountains } from '../build/terrain';
import { Fires, moltenMaterial } from '../fire/flames';
import type { SkyState } from '../sky/atmosphere';
import { commonMaterials, Stage, type BuildOptions } from '../stage';
import { noiseTexture } from '../tex/surfaces';
import { treeGeometry } from '../village/houses';
import { placeWayfarers } from '../voyageurs';
import { BARRELS, BAYS, CAIRNS, CART, chainName, EDGE, FIRES, HALF, heightAt, lampOf, LANTERNS, SHORTCUT, snowAt, solids, START, surfaceAt, TREES, WAGONS, WICKETS } from './plan';
import { BEACON, chain, DOOR_GLOW, DOOR_LIGHTS, DOOR_SMOKES, doors, SILLS } from './portes';
import { crest, relief, WALLS } from './relief';
import { traces, wicket } from './traces';

/** La nuit est tombée, la lune est haute : les corps se lisent, les lanternes comptent. */
export const EVENING: SkyState = {
  zenith: 0x14213f, horizon: 0x5a5f86, glow: 0x8f86a8, stars: 0.75, clouds: 0.6, sun: [-0.62, 0.55, 0.42], disc: 2.4, sunColor: 0xb4c8f0, sunPower: 2.1,
  hemiSky: 0x7f96cc, hemiGround: 0x5d6274, hemiPower: 1.25, env: 0.5, fog: 0x3d4a6c, density: 0.0085, rim: 0xa8c4ff, rimPower: 0.8, haze: 0x3d4a6c,
};

/** Demi-largeur du sol : un nombre entier de mailles, et le pied des parois par-dessus. */
const WIDE = 44.8;

export async function createRoad(ctx: Ctx, o: BuildOptions = {}): Promise<Level> {
  const lamps = LANTERNS.map((l) => { const [x, z] = lampOf(l); return { x, y: heightAt(l[0], l[1]) + 1.75, z }; }), nz = noiseTexture();
  const st = await Stage.open(ctx, {
    id: 'chemin', half: HALF, origin: ORIGIN.chemin, passages: passagesOf('chemin'), grids: [[SHORTCUT], []], surfaces: ['roche', 'neige', 'moellons', 'dalles', 'bois', 'rondins', 'fer', 'terre', 'crepi'],
    roof: new THREE.Vector4(1e4, 1e4, -1e4, -1e4), roofTop: 0, states: [EVENING, EVENING], mountains: await Mountains.paced(o?.pace, 23, 1.05), solids: solids(), spawn: START, yaw: 0,
    flames: [{ ...BEACON, size: 2.6 }], smokes: [...DOOR_SMOKES], hearths: [...lamps.map((l) => ({ ...l, power: 10, reach: 8, color: 0xffa050 })), ...DOOR_LIGHTS], glow: [...lamps.map((l) => ({ x: l.x, z: l.z, radius: 5, power: 0.15 })), ...DOOR_GLOW],
    open: 1, snowTint: 0.3, mist: 0.12, heightAt, surfaceAt,
  }, o);
  const m = st.mats, k = st.kit; commonMaterials(m, () => false);
  m.make('sol', 'terre', { ground: true, mixTile: true }); m.make('aiguilles', 'rondins', { color: 0x5f7a5e, snow: 0.95, side: THREE.DoubleSide, bump: 1.6 }); m.make('dalles', 'dalles', { snow: 0.7 }); m.make('glace', 'neige', { color: 0xbcd8f0, roughness: 0.3 });
  m.make('drap', 'crepi', { color: 0xc4c8d2, side: THREE.DoubleSide, bump: 0.4 }); m.make('brindille', 'rondins', { color: 0x8a705c });
  for (const [id, r, g, b] of [['lampe', 3.2, 1.55, 0.5], ['ambre', 3.6, 2, 0.45], ['fanal', 3.4, 2.9, 2.1]] as const) m.add(id, new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b) }));
  const molten = m.add('coulee', moltenMaterial(nz, [0, 1.6])); st.ticks.push((_dt, time) => { molten.uniforms.uTime.value = time; });
  for (let z = -EDGE; z < EDGE; z += 16) for (const x of [-WIDE, 0]) { st.ground.add(groundMesh(x, x + WIDE, z, z + 16, 0.64, heightAt, snowAt, m.get('sol'))); await st.pace.rest(); }
  await st.spread(relief(k)); await st.spread(doors(k)); await st.spread(traces(k));
  await st.spread(trees(st));
  const on = (x: number, z: number, ry = 0, scale = 1) => ({ x, y: heightAt(x, z), z, ry, scale });
  st.props.put('p_lanterne', LANTERNS.map(([x, z, a]) => on(x, z, a))); await st.pace.rest(); st.props.put('p_charrette', [on(CART.x, CART.z, CART.ry)]); st.props.put('p_tonneau', BARRELS.map(([x, z]) => on(x, z, x * 3))); await st.pace.rest();
  st.props.put('p_wagonnet', WAGONS.map(([x, z, ry]) => ({ ...on(x, z, ry), y: heightAt(x, z) + (ry > 1 ? 0.12 : -0.08) }))); st.props.put('p_cairn', CAIRNS.map(([x, z]) => on(x, z, x))); st.props.put('p_brasero', FIRES.map(([x, z]) => on(x, z, x))); await st.pace.rest();
  gates(st, ctx);
  const folk = placeWayfarers(st, ctx); st.ticks.push((dt) => folk.update(dt));
  const level = await st.finish({}, folk.interactables, { noCast: ['lampe', 'ambre', 'fanal', 'coulee', 'glace', 'neige', 'brindille', 'galerie_lampe'] }); level.road = { show: folk.show, crow: folk.crow, dog: folk.dog };
  // Un autre héros attend ce tour-ci : il faut son corps.
  const here = new Set((ctx.relay?.() ?? []).map((r) => r.hero)); level.stale = () => (ctx.relay?.() ?? []).some((r) => !here.has(r.hero));
  return level;
}
/** Une pièce à part, que l'on montre ou que l'on cache. */
function piece(st: Stage, name: string, make: (k: Kit) => void): THREE.Group {
  const k = new Kit(), g = new THREE.Group(); g.name = name; make(k); k.build(g, st.mats); st.ground.add(g); return g;
}
/** Ce qui s'ouvre avec les nuits tenues : le raccourci, puis une porte par nuit. Le chemin peut être déjà là quand une nuit s'achève. */
function gates(st: Stage, ctx: Ctx): void {
  for (const i of WICKETS.keys()) piece(st, `portillon${i}`, (k) => wicket(k, i, 'montants'));
  const shut = piece(st, 'raccourci_ferme', (k) => { for (const i of WICKETS.keys()) wicket(k, i, 'ferme'); }), free = piece(st, 'raccourci_ouvert', (k) => { for (const i of WICKETS.keys()) wicket(k, i, 'ouvert'); });
  const chains = BAYS.map((x, i) => piece(st, chainName(i), (k) => { k.from(place(x - 3.5, SILLS[i]!, -32)); chain(k); k.from(null); }));
  const [ox, oz] = st.origin, fires = FIRES.map(([x, z], i) => { const f = new Fires([{ x: x + ox, y: heightAt(x, z) + 1.05, z: z + oz, size: 0.85 }], [], noiseTexture()); f.group.name = `feu_porte${i}`; st.group.add(f.group); return f; }), smoke = new THREE.Color();
  let held = -1;
  const look = (): void => {
    const won = ctx.won?.() ?? 5; if (won === held) return; held = won;
    st.grid(won >= 1 ? 1 : 0); shut.visible = won < 1; free.visible = !shut.visible;
    // La nuit qui vient et toutes celles d'avant ; la même règle que les herses.
    for (let i = 0; i < BAYS.length; i++) { const open = i <= won; chains[i]!.visible = !open; fires[i]!.group.visible = open; st.plan.solids.toggle(chainName(i), !open); }
  };
  look(); st.ticks.push(look, (_dt, time) => { for (const f of fires) if (f.group.visible) f.update(time, smoke); });
}
/** Deux silhouettes de sapins au bord du sentier ; une troisième série, au sommet des parois, sans ombre portée. */
function* trees(st: Stage): Generator<void> {
  const q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), s = new THREE.Vector3(), mt = new THREE.Matrix4(), trunk = new THREE.CylinderGeometry(0.13, 0.24, 4, 7);
  // Branches relevées : on passe dessous sans avoir le nez dedans, et le regard file entre les troncs.
  const lift = 1.25, plant = (list: readonly (readonly [number, number, number, number])[], seed: number, cast: boolean): void => {
    const tops = new THREE.InstancedMesh(treeGeometry(seed), st.mats.get('aiguilles'), list.length), trunks = new THREE.InstancedMesh(trunk.clone(), st.mats.get('rondins'), list.length);
    list.forEach(([x, y, z, k], i) => { q.setFromAxisAngle(up, x * 3 + z); s.set(k, k * (1 + ((i * 37) % 10) * 0.035), k); tops.setMatrixAt(i, mt.compose(p.set(x, y + lift * k, z), q, s)); trunks.setMatrixAt(i, mt.compose(p.set(x, y + 1.9 * s.y, z), q, s)); });
    for (const t of [tops, trunks]) { t.castShadow = cast; t.receiveShadow = true; t.computeBoundingSphere(); st.ground.add(t); }
  };
  for (const v of [0, 1]) { plant(TREES.filter((_t, i) => (i & 1) === v).map(([x, z, k]) => [x, heightAt(x, z) - 0.1, z, k] as const), 52 + v * 9, true); yield; }
  const far: [number, number, number, number][] = [];
  for (const { line: [a, b], o } of WALLS) {
    const dx = b![0] - a![0], dz = b![1] - a![1], l = Math.hypot(dx, dz); if (l < 9) continue;
    for (let d = 2, i = 0; d < l - 2; d += 2.1 + ((i * 7) % 5) * 0.8, i++) { const x = a![0] + (dx * d) / l, z = a![1] + (dz * d) / l, back = 6.6 + ((i * 3) % 4) * 0.9; if (z < -31 || Math.abs(x - BEACON.x) < 7 && z > 31) continue; far.push([x + (dz / l) * back, crest(o, x, z) - 1.7, z - (dx / l) * back, 0.7 + ((i * 11) % 7) * 0.12]); }
  }
  plant(far, 47, false); trunk.dispose(); yield;
}
