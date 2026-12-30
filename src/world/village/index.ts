import * as THREE from 'three';
import { PASSAGES, passagesOf } from '../../core/route';
import type { Ctx, Interactable, Level } from '../../core/types';
import { footprint, within } from '../build/body';
import { groundMesh, Mountains } from '../build/terrain';
import { moltenMaterial } from '../fire/flames';
import { commonMaterials, Stage, type BuildOptions } from '../stage';
import { noiseTexture } from '../tex/surfaces';
import { buildVillage, chimney, tarpaulin, treeGeometry } from './houses';
import { Beasts } from './beasts';
import { NOON, Villagers } from './npcs';
import { chimneysAt } from './routine';
import { shove } from './walker';
import { deedsOf, groundOf, obstacles, RIDGE, type DeedSpot } from './deeds';
import { GOODS, notice, Resident } from './logis';
import { COUNCIL_AT, COUNCIL_LABEL, councilSolids, councilTable, Pebbles } from './conseil';
import { wellIce } from './glace';
import { lampOf, SENTES } from './sentes';
import { CLUE_LABELS, TRACES } from './indices';
import { DAY, GOLDEN, momentsAt } from './hours';
import { revival } from './revival';
import { FOOT, walkAt, BARRELS, behindPorch, BENCHES, benchTurn, BOARD, CAVE, CHEST, doorstep, HALF, heightAt, HEARTH, HOUSES, INNER_TREES, local, MANNEQUIN, MARBLES_AT, PORCH, PORCH_BANNERS, PORTAL, RACK, REACH, SMITHY, snowAt, solids, STALL, spawn, stairwell, surfaceAt, TREES, WAGON, WELL } from './plan';


/** Les deux tonneaux d'avoine, parmi ceux du plan. */
const OATS: readonly number[] = [2, 3];
/** Maille du sol proche. */
const STEP = 0.68;
/** Rebouche ce que les mailles retirées sous le porche découvrent derrière son mur. */
export function porchPatch(height: (x: number, z: number) => number, mat: THREE.Material): THREE.Mesh {
  const [cx, cz] = local(PORCH, 0, -PORCH.depth), snap = (v: number): number => Math.round((v + 34) / STEP) * STEP - 34, mid = (v: number): number => Math.floor((v + 34) / STEP) * STEP - 34 + STEP / 2;
  const x = snap(cx), z = snap(cz), r = 3 * STEP;
  return groundMesh(x - r, x + r, z - r, z + r, STEP / 4, height, snowAt, mat, (a, b) => !stairwell(mid(a), mid(b)) || !behindPorch(a, b));
}

export async function createVillage(ctx: Ctx, o: BuildOptions = {}): Promise<Level> {
  const won = ctx.won?.() ?? 5, who = ctx.tenant?.() ?? null, goods = who ? GOODS[who] : [], traces = ctx.inquiry?.() ? TRACES : [], vote = !!ctx.council?.(), iced = !!ctx.iced?.(), stray = ctx.strayed?.() ?? null, lampAt = stray === null ? null : lampOf(SENTES[stray]), now = revival(won, !!who), told = JSON.stringify(ctx.chosen?.() ?? {}), deeds = deedsOf(ctx.chosen?.() ?? {}), beacon = deeds.some((d) => d.deed.beacon);
  const [fx, fz] = local(SMITHY, 1.7, -1.3), py = heightAt(PORTAL.x, PORTAL.z) + 5.75, [hx, hz] = local(PORCH, 0, 0.7), [gx, gz] = local(PORCH, 0, -2.4), arena = local(PORCH, FOOT.x, FOOT.z);
  const st = await Stage.open(ctx, {
    id: 'village', half: HALF, reach: REACH, passages: passagesOf('village'), surfaces: ['roche', 'neige', 'paves', 'dalles', 'moellons', 'bois', 'rondins', 'fer', 'terre', 'crepi', 'tavaillons'],
    roof: new THREE.Vector4(1e4, 1e4, -1e4, -1e4), roofTop: 0, states: [DAY, GOLDEN], mountains: new Mountains(17, 1.05), solids: solids(now.stall, [...obstacles(deeds), ...goods.map((g) => ({ x: g.x, z: g.z, r: g.solid })), ...(vote ? councilSolids() : []), ...traces.filter((t) => t.solid).map((t) => ({ x: t.x, z: t.z, r: t.solid }))]), spawn, yaw: 0,
    flames: [...(beacon ? [{ x: RIDGE.x, y: RIDGE.y + 1.55, z: RIDGE.z, size: 1.9 }] : []), { x: HEARTH.x, y: 0.55, z: HEARTH.z, size: 1.9 }, { x: fx, y: 0.98, z: fz, size: 0.6 }, { x: PORTAL.x - 3.1, y: py, z: PORTAL.z, size: 0.7 }, { x: PORTAL.x + 3.1, y: py, z: PORTAL.z, size: 0.7 }],
    smokes: [...HOUSES.map((h, i) => { const [x, y, z] = chimney(h, i); return { x, y, z, size: 0.75, rise: 7.5 }; }).filter((_s, i) => HOUSES[i].smoke && now.lit(i)), { x: fx, y: 7.2, z: fz, size: 0.95, rise: 9 }, { x: HEARTH.x, y: 3.2, z: HEARTH.z, size: 0.6, rise: 6 }],
    hearths: [{ x: HEARTH.x, y: 1.9, z: HEARTH.z, power: 26, reach: 13 }, { x: fx, y: 1.9, z: fz, power: 15, reach: 9 }, { x: PORTAL.x - 3.1, y: py + 0.5, z: PORTAL.z + 1, power: 7, reach: 8 }, { x: PORTAL.x + 3.1, y: py + 0.5, z: PORTAL.z + 1, power: 7, reach: 8 }, { x: gx, y: 0.5, z: gz, power: 16, reach: 6, color: 0xff7a2a }, { x: hx, y: 2, z: hz, power: 5, reach: 6 }],
    glow: [{ x: HEARTH.x, z: HEARTH.z, radius: 9, power: 0.22 }, { x: fx, z: fz, radius: 6, power: 0.35 }, { x: hx, z: hz, radius: 4, power: 0.2 }],
    open: 2, snowTint: 0.35, mist: 0.1, heightAt: walkAt, surfaceAt,
  }, o);
  const m = st.mats, nz = noiseTexture(); commonMaterials(m, () => true);
  m.make('dalles', 'dalles', { snow: 0.7 }); m.make('sol', 'paves', { ground: true, bump: 1.1 }); m.make('glace', 'neige', { color: 0xc8e0f4, roughness: 0.3 });
  m.make('volet', 'bois', { color: 0x9db0b4, snow: 0.3 }); m.make('papier', 'crepi', { color: 0xfff2d8, bump: 0.3 }); m.make('toile_ocre', 'crepi', { color: 0xd29a4a, side: THREE.DoubleSide, bump: 0.5, snow: 0.35 });
  m.make('laiton', 'fer', { mixTile: true, metalness: 0.6, color: 0xf0b45c }); m.make('aiguilles', 'rondins', { color: 0x6f8f6c, snow: 0.95, side: THREE.DoubleSide, bump: 1.6 });
  m.add('lampe', new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 1.3, 0.45) })); m.add('fenetre', new THREE.MeshBasicMaterial({ color: new THREE.Color(0.95, 0.5, 0.17) })); m.add('ombre', new THREE.MeshBasicMaterial({ color: 0x0b0908 }));
  // L'heure du village : elle vient de la partie, le décor la suit. Lampes et fenêtres brillent davantage à la nuit.
  const lamps = [m.get('lampe'), m.get('fenetre')].map((x) => ({ color: (x as THREE.MeshBasicMaterial).color, day: (x as THREE.MeshBasicMaterial).color.clone() }));
  let shown = -1;
  const follow = (): void => {
    const h = ctx.hour?.() ?? NOON; if (Math.abs(h - shown) < 1e-4) return;
    shown = h; const t = momentsAt(h); st.sky(t.a.sky, t.b.sky, t.k, t.fires, true); st.puff = chimneysAt(h);
    for (const l of lamps) l.color.copy(l.day).multiplyScalar(0.75 + (t.fires - 1) * 1.6);
  };
  follow(); st.ticks.push(follow);
  const coals = m.add('braise', moltenMaterial(nz, [0.05, 0.04])); st.ticks.push((_dt, time) => { coals.uniforms.uTime.value = time; });
  // Sol : fin au centre, large au-delà ; il remonte en talus derrière la clôture.
  const out = (x: number, z: number) => { const r = Math.hypot(x, z); return heightAt(x, z) + Math.max(0, r - 30) * 0.13; };
  // Sous la galerie, le terrain passe plus bas que le sol du passage ; les grandes mailles descendent un peu avant.
  const wide = footprint(PASSAGES.portail, st.origin, 3.6), low = (x: number, z: number): number => (within(CAVE, x, z) ? Math.min(out(x, z), 0.6) : out(x, z)), far = (x: number, z: number): number => (within(wide, x, z) ? 0.3 : out(x, z) - 0.05);
  await st.pace.rest(); st.group.add(groundMesh(-34, 34, -34, 0, STEP, low, snowAt, m.get('sol'), stairwell)); await st.pace.rest(); st.group.add(groundMesh(-34, 34, 0, 34, STEP, low, snowAt, m.get('sol'), stairwell)); await st.pace.rest();
  st.group.add(porchPatch(out, m.get('sol')), groundMesh(-85, 85, -85, 85, 3.4, far, () => 1, m.get('sol'), (x, z) => Math.abs(x) < 33.9 && Math.abs(z) < 33.9));
  await st.spread(buildVillage(st.kit, now));
  // Sapins : deux silhouettes instanciées
  const all = [...TREES, ...INNER_TREES], q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), s = new THREE.Vector3(), mt = new THREE.Matrix4();
  for (let v = 0; v < 2; v++) {
    const own = all.filter((_t, i) => (i & 1) === v), im = new THREE.InstancedMesh(treeGeometry(31 + v), m.get('aiguilles'), own.length), trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.12, 0.2, 2.4, 7), m.get('rondins'), own.length);
    own.forEach(([x, z, k], i) => { const y = out(x, z) - 0.1; q.setFromAxisAngle(up, x * 3 + z); s.set(k, k * (1 + ((i * 37) % 10) * 0.03), k); im.setMatrixAt(i, mt.compose(p.set(x, y, z), q, s)); trunk.setMatrixAt(i, mt.compose(p.set(x, y + 1.1 * k, z), q, s)); });
    for (const o of [im, trunk]) { o.castShadow = o.receiveShadow = true; o.computeBoundingSphere(); st.group.add(o); }
    await st.pace.rest();
  }
  const [ax, az] = local(SMITHY, 0.9, 1.7), [bx, bz] = local(SMITHY, 2.9, 0.3);
  st.props.put('p_enclume', [{ x: ax, y: 0.06, z: az, ry: SMITHY.ry + 0.3 }]); const bellows = { x: bx, y: 0.06, z: bz, ry: SMITHY.ry }, [pump] = st.props.put('p_soufflet', [bellows]), trunk = { x: CHEST.x, y: 0, z: CHEST.z, ry: CHEST.ry };
  // Ce que les Sourds ont jeté à terre y reste jusqu'après la nuit suivante.
  let torn = JSON.stringify(ctx.broken?.() ?? [false, false]); const topple = (i: 0 | 1): void => { if (i) st.props.tip('p_coffre', trunk, 0.36); else st.props.tip('p_soufflet', bellows, 0.4, -Math.PI / 2, pump); };
  await st.pace.rest(); st.props.put('p_mannequin', [{ x: MANNEQUIN.x, y: heightAt(MANNEQUIN.x, MANNEQUIN.z), z: MANNEQUIN.z, ry: MANNEQUIN.ry }]);
  st.props.put('p_ratelier', [{ x: RACK.x, y: heightAt(RACK.x, RACK.z), z: RACK.z, ry: RACK.ry }]); st.props.put('p_banniere', PORCH_BANNERS.map(([x, z]) => ({ x, y: heightAt(x, z), z, ry: PORCH.ry })));
  await st.pace.rest(); st.props.put('p_charrette', [{ x: WAGON.x, y: 0, z: WAGON.z, ry: WAGON.ry }]); st.props.put('p_coffre', [trunk]); (ctx.broken?.() ?? []).forEach((b, i) => { if (b) topple(i ? 1 : 0); });
  st.props.put('p_tonneau', BARRELS.map(([x, z]) => ({ x, y: heightAt(x, z), z, ry: x * 3 })));
  // Le feu : la bâche part avec la charrette, ou dans les mains qui l'arrachent.
  const tarp = tarpaulin(m.get('toile_ocre')); st.group.add(tarp); let ashes = JSON.stringify(ctx.ashes?.() ?? null);
  const after = (i: 0 | 1, how: 0 | 1 | null): void => { if (i === 0 && how !== 0) tarp.visible = false; if (how === null) { if (i === 0) st.props.char('p_charrette', [0]); else st.props.char('p_tonneau', OATS); } };
  { const past = ctx.ashes?.(); if (past) for (const i of [0, 1] as const) after(i, past[i]); }
  for (const { deed } of deeds) st.props.put(deed.works[0]!.prop, deed.works.map((w) => ({ x: w.x, y: groundOf(w), z: w.z, ry: w.ry, scale: w.scale })));
  for (const id of new Set(goods.map((g) => g.prop))) st.props.put(id, goods.filter((g) => g.prop === id).map((g) => ({ x: g.x, y: heightAt(g.x, g.z), z: g.z, ry: g.ry, scale: g.scale })));
  for (const t of traces) st.props.put(t.prop, [{ x: t.x, y: heightAt(t.x, t.z) - (t.sink ?? 0), z: t.z, ry: t.ry }]);
  if (lampAt) { const lamp = st.props.put('p_lampe_mine', [{ x: lampAt[0], y: heightAt(...lampAt) - 0.05, z: lampAt[1], ry: 0.6 }]); st.ticks.push(() => { for (const o of lamp) o.root.visible = ctx.strayed!() != null; }); }
  const ice = iced ? wellIce(m.get('glace')) : null; if (ice) { const lid = new THREE.Group(); lid.add(ice.group); st.group.add(lid); st.ticks.push(() => { lid.visible = ctx.iced!(); }); }
  if (vote) { st.props.put('p_conseil', [councilTable()]); const p = new Pebbles(ctx); st.props.group.add(p.group); st.ticks.push((dt) => p.update(dt)); }
  if (now.stall) st.props.put('p_etal', [{ x: STALL.x, y: heightAt(STALL.x, STALL.z), z: STALL.z, ry: STALL.ry }]);
  await st.pace.rest();
  const steer = st.nav.steer.bind(st.nav), folk = new Villagers(ctx, steer); await st.pace.rest();
  const beasts = new Beasts(ctx, folk.where('tobin'), steer), guest = who ? new Resident(ctx, who) : null, bodies = [...folk.bodies, ...beasts.bodies, ...(guest ? [guest.body] : [])];
  st.group.add(folk.group, beasts.group); st.ticks.push((dt) => { folk.update(dt); beasts.update(dt, bodies); });
  if (guest) { folk.group.add(guest.root); st.ticks.push((dt) => guest.update(dt)); }
  if (ctx.keyed?.()) { const { sheet, key } = notice(ctx, m); st.group.add(sheet); st.props.group.add(key); st.ticks.push(() => { sheet.visible = key.visible = ctx.keyed!(); }); }
  // Billes de Tobin : petites, mais elles accrochent la lumière.
  const glass = st.own(new THREE.MeshStandardMaterial({ color: 0x3fb7c9, emissive: 0x1b8fa8, emissiveIntensity: 1.5, roughness: 0.08, metalness: 0.1 })), ball = new THREE.SphereGeometry(0.075, 18, 12);
  const marbles = MARBLES_AT.map(([x, z], i): Interactable => {
    const prop = new THREE.Mesh(ball, glass), y = Math.max(0, heightAt(x, z)) + 0.1; prop.position.set(x, y, z); prop.castShadow = true; st.group.add(prop);
    return { id: `bille:${i}`, label: 'Ramasser la bille', position: new THREE.Vector3(x, y, z), radius: 1.7, prop };
  });
  st.ticks.push((_dt, time) => { glass.emissiveIntensity = 1.5 + Math.sin(time * 2.6) * 0.9; });
  const spot = (id: Interactable['id'], label: string, [x, z]: readonly [number, number], radius: number): Interactable => ({ id, label, position: new THREE.Vector3(x, heightAt(x, z), z), radius });
  const spots = [
    spot('puits', 'Boire au puits', [WELL.x, WELL.z], 2.5), spot('foyer', 'Se réchauffer et nourrir le feu', [HEARTH.x, HEARTH.z], 3.35), spot('enclume', 'Affûter son arme à l’enclume', [ax, az], 1.5), spot('mannequin', 'Ouvrir l’espace d’équipement', [MANNEQUIN.x, MANNEQUIN.z], MANNEQUIN.reach), spot('tableau', 'Lire les avis du tableau', local(BOARD, -0.7, 0.6), 1.7),
    ...BENCHES.map((b, i): Interactable => { const [x, z] = local({ x: b[0], z: b[1], ry: benchTurn(b[0], b[1]) }, 0, 0.64); return { ...spot(`banc:${i}`, 'S’asseoir', b, 1.15), seat: { at: new THREE.Vector3(x, heightAt(x, z), z), yaw: benchTurn(b[0], b[1]) + Math.PI } }; }), ...HOUSES.map((_h, i) => spot(`porte:${i}`, 'Frapper à la porte', doorstep(i), 1.5)), ...marbles, ...(now.stall ? [spot('etal', 'Regarder l’étal', local(STALL, 0, 0.7), STALL.reach)] : []),
    ...deeds.flatMap(({ id, deed }) => (deed.look ? [spot(`oeuvre:${id}` as DeedSpot, deed.look.label, [deed.look.x, deed.look.z], deed.look.radius)] : [])),
  ];
  const [bx1, bz1] = BARRELS[OATS[0]!]!, [bx2, bz2] = BARRELS[OATS[1]!]!, oats = [(bx1 + bx2) / 2, (bz1 + bz2) / 2] as const, hot = (n: number, label: string, at: readonly [number, number], radius: number): Interactable => ({ ...spot(`brasier:${n}`, label, at, radius), hidden: true, urgent: true });
  const fires = [hot(0, 'Remplir le seau', [WELL.x, WELL.z], 2.5), hot(1, 'Jeter l’eau sur la charrette', [WAGON.x, WAGON.z], 3), hot(2, 'Jeter l’eau sur les tonneaux', oats, 2.6), hot(3, 'Arracher la bâche à mains nues', [WAGON.x, WAGON.z], 3), hot(4, 'Étouffer le feu à mains nues', oats, 2.6)];
  // Une fois l'affaire close, les traces restent jusqu'au retour suivant, sans plus rien proposer.
  const clues = traces.map((t, i) => spot(`indice:${i}`, CLUE_LABELS[i]!, [t.x, t.z], t.radius)); if (clues.length) st.ticks.push(() => { for (const c of clues) c.hidden = !ctx.inquiry!(); });
  const left = lampAt ? [spot('lampe', 'Prendre la lampe', lampAt, 1.7)] : []; if (left.length) st.ticks.push(() => { for (const l of left) l.hidden = ctx.strayed!() == null; });
  const chill = iced ? [hot(0, 'Prendre des braises', [HEARTH.x, HEARTH.z], 3.35), hot(1, 'Coller l’oreille à la glace', [WELL.x, WELL.z], 2.5), hot(2, 'Frapper la glace', [WELL.x, WELL.z], 2.5), hot(3, 'Verser les braises sur la glace', [WELL.x, WELL.z], 2.5)].map((h, i): Interactable => ({ ...h, id: `gel:${i}` })) : [];
  const level = await st.finish({}, [...left, ...chill, ...(vote ? [spot('conseil', COUNCIL_LABEL, [COUNCIL_AT.x, COUNCIL_AT.z], COUNCIL_AT.radius)] : []), ...clues, ...fires, ...folk.interactables, ...beasts.interactables, ...(guest ? [guest.spot] : []), ...spots, { ...spot('arene', 'Entrer dans la Fosse aux étincelles', arena, PORCH.reach), position: new THREE.Vector3(arena[0], walkAt(arena[0], arena[1]), arena[1]), seat: { at: new THREE.Vector3(arena[0], walkAt(arena[0], arena[1]), arena[1]), yaw: PORCH.ry + Math.PI } }, { id: 'portail', label: 'Prendre le chemin de la montagne', position: new THREE.Vector3(PORTAL.x, heightAt(0, PORTAL.z + 1.4), PORTAL.z + 1.4), radius: 3 }], { noCast: ['lampe', 'fenetre', 'braise', 'glace', 'galerie_lampe'] });
  // Les habitants bougent : ils ne sont pas dans les murs, mais on ne leur passe pas au travers.
  const walls = level.resolve; level.resolve = (pos, radius) => { walls(pos, radius); if (shove(bodies, pos, radius)) walls(pos, radius); };
  const base = level.dispose; level.dispose = () => { guest?.dispose(); folk.dispose(); beasts.dispose(); base(); };
  const lit: { at: [THREE.Vector3, THREE.Vector3]; ends: [0 | 1 | null, 0 | 1 | null] } = { at: [new THREE.Vector3(WAGON.x, 1.35, WAGON.z), new THREE.Vector3(oats[0], heightAt(...oats) + 0.95, oats[1])], ends: [null, null] };
  if (ice) level.ice = ice;
  level.blaze = { at: lit.at, done: (i, how) => { lit.ends[i] = how; ashes = JSON.stringify(lit.ends); after(i, how); } };
  const on = (x: number, z: number, y = 0): THREE.Vector3 => new THREE.Vector3(x, walkAt(x, z) + y, z), by = (o: { x: number; z: number; ry: number }, list: readonly (readonly [number, number])[]): THREE.Vector3[] => list.map(([a, b]) => on(...local(o, a, b)));
  // Ils attendent derrière le tournant de la galerie : du village, on ne les voit pas encore.
  level.siege = {
    from: [35.4, 36.7].flatMap((z) => [2.4, 3.5, 4.6].map((x) => on(x, -z))), goals: [on(...local(SMITHY, 1.7, 1), 0.9), on(CHEST.x, CHEST.z, 0.5)], anvil: on(ax, az, 1),
    stands: [by(SMITHY, [[2.3, 1.4], [0.7, 3], [1.95, 3.25]]), by(CHEST, [[-0.55, 1.1], [0.6, 1.15], [-1.3, 0.1]])],
    fell: (i) => { const d = JSON.parse(torn) as boolean[]; if (d[i]) return; d[i] = true; torn = JSON.stringify(d); topple(i); },
  };
  level.stale = () => JSON.stringify(ctx.broken?.() ?? [false, false]) !== torn ||  JSON.stringify(ctx.ashes?.() ?? null) !== ashes || (ctx.won?.() ?? 5) !== won || (ctx.tenant?.() ?? null) !== who || (ctx.inquiry?.() ?? false) !== (traces.length > 0) || !!ctx.council?.() !== vote || (!!ctx.iced?.() && !iced) || ((ctx.strayed?.() ?? null) !== null && stray === null) || JSON.stringify(ctx.chosen?.() ?? {}) !== told;
  return level;
}
