/** La Fosse aux étincelles : ancien puits de coulée, au crépuscule. `gates.col[0]` est le second départ, face au premier. */
import * as THREE from 'three';
import type { Ctx, Level } from '../../core/types';
import { Mountains } from '../build/terrain';
import { moltenMaterial } from '../fire/flames';
import type { SkyState } from '../sky/atmosphere';
import { commonMaterials, Stage, type BuildOptions } from '../stage';
import { noiseTexture } from '../tex/surfaces';
import { treeGeometry } from '../village/houses';
import { buildArena, ringGround } from './build';
import { Crowd } from './crowd';
import { BANNERS, BRAZIERS, CUPOLA, FREE, GATE, HALF, heightAt, inward, LEDGE, polar, RIVAL, solids, SPOUTS, STANDS, STANDS_AT, START, surfaceAt, TREES, WALL } from './plan';

/** Le soleil se couche de côté, jamais dans les yeux d'un des deux duellistes. */
export const DUSK: SkyState = {
  zenith: 0x24365f, horizon: 0xc4785a, glow: 0xff9a58, stars: 0.35, clouds: 0.8, sun: [-0.86, 0.42, 0.05], disc: 2.6, sunColor: 0xffb27c, sunPower: 2.1,
  hemiSky: 0x93a3d2, hemiGround: 0x7a6458, hemiPower: 1.45, env: 0.55, fog: 0x7d6672, density: 0.0085, rim: 0xc4ccff, rimPower: 0.9, haze: 0x7f6878,
};
export const NIGHTFALL: SkyState = { ...DUSK, zenith: 0x16213f, horizon: 0x7d5568, glow: 0xd07a58, stars: 0.8, sunPower: 1.3, hemiPower: 1.35, fog: 0x57516a, haze: 0x5c566e };
/** Du départ du clip « Frappe » au choc du marteau. */
const STRIKE = 0.45;

export async function createArena(ctx: Ctx, o: BuildOptions = {}): Promise<Level> {
  const fires = [...BRAZIERS.map((a) => { const [x, z] = polar(a, 14.6); return { x, y: LEDGE, z }; }), ...[-1.55, 1.55].map((x) => ({ x, y: GATE.h + 0.26, z: GATE.r0 + 1.4 }))];
  const becs = SPOUTS.map((a) => polar(a, 12.35)), mouth = Math.atan2(polar(SPOUTS[1]!, WALL)[0] - CUPOLA.x, polar(SPOUTS[1]!, WALL)[1] - CUPOLA.z), mx = CUPOLA.x + Math.sin(mouth) * 3.4, mz = CUPOLA.z + Math.cos(mouth) * 3.4;
  const st = await Stage.open(ctx, {
    id: 'arene', half: HALF, surfaces: ['roche', 'neige', 'paves', 'dalles', 'moellons', 'bois', 'rondins', 'fer', 'crepi'], roof: new THREE.Vector4(1e4, 1e4, -1e4, -1e4), roofTop: 0,
    states: [DUSK, NIGHTFALL], mountains: new Mountains(29, 1.05), solids: solids(), spawn: START.clone(), yaw: 0,
    flames: fires.map((f) => ({ x: f.x, y: f.y + 1.05, z: f.z, size: 0.85 })), smokes: [{ x: CUPOLA.x, y: heightAt(CUPOLA.x, CUPOLA.z) + CUPOLA.h, z: CUPOLA.z, size: 1.3, rise: 12, warm: 0.45 }],
    hearths: [...fires.map((f) => ({ x: f.x, y: f.y + 1.9, z: f.z, power: 20, reach: 13 })), ...becs.map(([x, z]) => ({ x, y: 1.1, z, power: 15, reach: 9, color: 0xff7a2a })), { x: mx, y: 5.2, z: mz, power: 24, reach: 12, color: 0xff7a2a }],
    glow: [...becs.map(([x, z]) => ({ x, z, radius: 6.5, power: 0.34 })), ...Array.from({ length: 20 }, (_, i) => { const [x, z] = polar((i / 20) * Math.PI * 2, 12.45); return { x, z, radius: 3.6, power: 0.16 }; }), ...fires.map((f) => ({ x: f.x, z: f.z, radius: 7, power: 0.14 })), { x: mx, z: mz, radius: 7, power: 0.3 }],
    snowTint: 0.3, mist: 0.12, keepMistOut: (x, z) => Math.hypot(x, z) < 20, heightAt, surfaceAt,
  }, o);
  const m = st.mats, nz = noiseTexture(); commonMaterials(m, (s) => s === 'crepi');
  m.make('dalles', 'dalles', { snow: 0.8 }); m.make('sol', 'dalles', { ground: true, bump: 1.15 }); m.make('sol_haut', 'paves', { ground: true }); m.make('aiguilles', 'rondins', { color: 0x5f7a5e, snow: 0.95, side: THREE.DoubleSide, bump: 1.6 });
  // Fonte et laiton usés par les pas : assez mats pour rester lisibles au crépuscule.
  m.make('fonte', 'fer', { mixTile: true, metalness: 0.6, bump: 1.1, color: 0xb9b2ac }); m.make('laiton', 'fer', { mixTile: true, metalness: 0.6, bump: 0.7, color: 0xf0b45c });
  m.add('lampe', new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 1.55, 0.5) }));
  const flows = [m.add('metal_coule', moltenMaterial(nz, [-0.9, 0])), m.add('metal_chute', moltenMaterial(nz, [0, 4.5])), m.add('metal_calme', moltenMaterial(nz, [0.18, 0.12]))];
  st.group.add(ringGround([0.01, ...Array.from({ length: 24 }, (_, i) => ((i + 1) / 24) * (FREE + 0.2))], 72, () => 0, m.get('sol')), ringGround([WALL + 0.25, 14, 15, 16, 17, 18, 19, 20.5, 22, 24, 26.5, 29, 33, 40, 52, 85], 80, (x, z) => heightAt(x, z) + Math.max(0, Math.hypot(x, z) - 30) * 0.12, m.get('sol_haut')));
  buildArena(st.kit);
  const q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), s = new THREE.Vector3(), mt = new THREE.Matrix4();
  const trees = new THREE.InstancedMesh(treeGeometry(41), m.get('aiguilles'), TREES.length), trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.12, 0.2, 2.4, 6), m.get('rondins'), TREES.length);
  TREES.forEach(([x, z, k], i) => { const y = heightAt(x, z) + Math.max(0, Math.hypot(x, z) - 30) * 0.12 - 0.1; q.setFromAxisAngle(up, x * 3 + z); trees.setMatrixAt(i, mt.compose(p.set(x, y, z), q, s.setScalar(k))); trunks.setMatrixAt(i, mt.compose(p.set(x, y + 1.1 * k, z), q, s)); });
  for (const o of [trees, trunks]) { o.receiveShadow = true; o.computeBoundingSphere(); st.group.add(o); }

  const around = (a: number, r: number) => { const [x, z] = polar(a, r); return { x, y: LEDGE, z, ry: inward(a) }; };
  st.props.put('p_gradin', STANDS.map((a) => around(a, STANDS_AT))); st.props.put('p_banniere', BANNERS.map((b) => around(b.a, b.r))); st.props.put('p_brasero', fires.map((f, i) => ({ ...f, ry: i * 1.3 })));
  const gong = st.props.put('p_gong', [{ x: 0, y: GATE.h + 0.26, z: -(GATE.r0 + 1.3), ry: 0 }])[0], crowd = new Crowd(ctx); st.group.add(crowd.group);
  let ringIn = Infinity, ringing = 0;
  const strike = (): void => { ringIn = Infinity; if (!gong) return; gong.play('Frappe', { loop: false, restart: true, fade: 0 }); ringing = 3.1; };
  // Le gong tombe sur le départ de la manche : le marteau part juste avant. Il sonne aussi la fin de chacune.
  const off = [
    ctx.bus.on('duel:round', (e) => { ringIn = Math.max(0, e.in - STRIKE); crowd.cheer(1.6); }), ctx.bus.on('duel:go', () => crowd.cheer(2.4)),
    ctx.bus.on('duel:end', (e) => { strike(); crowd.cheer(e.final ? 12 : 4); }),
  ];
  st.ticks.push((dt, time) => {
    for (let i = 0; i < flows.length; i++) flows[i]!.uniforms.uTime.value = time;
    if (ringIn < Infinity && (ringIn -= dt) <= 0) strike();
    if (ringing > 0 && gong) { ringing -= dt; gong.mixer.update(dt); }
    crowd.update(dt);
  });
  const level = await st.finish({ col: [RIVAL.clone()] }, [], { noCast: ['metal_coule', 'metal_chute', 'metal_calme', 'lampe', 'laiton', 'fonte'] }), base = level.dispose;
  level.dispose = () => { for (const f of off) f(); crowd.dispose(); base(); };
  return level;
}
