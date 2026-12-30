/** Corps des passants et objets à ramasser, posés sur le chemin. La route décide qui est là ; ici, on les montre et on les fait vivre. */
import * as THREE from 'three';
import type { ArmId, Ctx, HeroId, Interactable, Look, ModelId, ModelInstance, NpcClip, RoadDog, RoadSpot } from '../../core/types';
import type { Stage } from '../stage';
import { ARMS, armsOf, SHAPES } from '../../core/looks';
import { Corneille } from './corneille';
import { Suie } from './suie';
import { bundle, hoard, lumignon, prop, token, wick, type Bundle } from './objets';

export interface Wayfarers {
  /** Rendus au chemin avec `hidden` : `show` les fait paraître. */ interactables: Interactable[];
  /** Coordonnées locales du chemin ; null cache. */ show(id: RoadSpot, at: readonly [x: number, z: number] | null, which?: ArmId | HeroId): void;
  /** La corneille : voir `road.crow`. */ crow(to: readonly [x: number, z: number] | null, fly: boolean): number;
  readonly dog: RoadDog;
  update(dt: number): void;
}
/** `pace` : vitesse du clip Walk (tools/blender/models). `beat` : aller et retour, en mètres depuis sa place ; sans lui, on attend sur place. `yaw` : où il regarde quand personne ne vient. */
interface Role { readonly id: RoadSpot; readonly model: ModelId; readonly label: string; readonly yaw: number; readonly pace: number; readonly r: number; readonly beat?: readonly [x: number, z: number]; readonly gear?: Bundle; /** Héros de la relève. */ readonly hero?: HeroId }
export const ROLES: readonly Role[] = [
  { id: 'passant:hughes', model: 'n_hughes', label: 'Parler à Hughes', yaw: 1.9, pace: 0.95, r: 0.4, gear: 'bat' },
  // Elle compte les pas d'une lanterne à l'autre : elle les fait vraiment.
  { id: 'passant:thecle', model: 'n_thecle', label: 'Parler à Thècle', yaw: 0.5, pace: 1, r: 0.36, beat: [5.2, 0.4], gear: 'echelle' },
  { id: 'passant:lise', model: 'n_lise', label: 'Parler à Lise', yaw: -2.6, pace: 1.15, r: 0.36 },
  // Il s'appuie sur sa hampe et guette la crête.
  { id: 'passant:aubin', model: 'n_aubin', label: 'Parler au garde', yaw: 2.2, pace: 0.72, r: 0.38 },
  // Il regarde les sapins, ou la lanterne.
  { id: 'passant:mathurin', model: 'n_mathurin', label: 'S’approcher de lui', yaw: -2.1, pace: 1.15, r: 0.4 },
  { id: 'passant:tobin', model: 'n_tobin', label: 'Écouter Tobin', yaw: -2.4, pace: 1.1, r: 0.3 },
  { id: 'passant:blaise', model: 'n_blaise', label: 'Parler à Blaise', yaw: 0.2, pace: 0.72, r: 0.4 },
];
const NAMES: Readonly<Record<HeroId, string>> = { brenna: 'Parler à Brenna', oric: 'Parler à Oric', sifa: 'Parler à Sifa', ilse: 'Parler à Ilse' };
const RELAY = (hero: HeroId): Role => ({ id: 'passant:releve', model: `d_${hero}`, label: NAMES[hero], yaw: 1.06, pace: 1, r: 0.42, hero });
/** Ses armes en main, dans la parure qu'on lui a choisie. */
function equip(ctx: Ctx, m: ModelInstance, hero: HeroId, look: Look | null): void {
  m.root.traverse((o) => { if (o.name.startsWith('acc_')) o.visible = false; });
  const [right, left] = ARMS[hero], held = ([[right, 'weapon_r'], [left, 'shield_l']] as const).flatMap(([id, at]) => { const bone = id && m.bone(at); if (!id || !bone) return []; const { root } = ctx.assets.spawn(id); bone.add(root); return [[id, root] as const]; });
  if (look) void ctx.assets.wear(armsOf(hero), look).then(() => { for (const [id, root] of held) ctx.assets.coat(root, id, look); });
  m.root.traverse((o) => { o.frustumCulled = false; });
}
/** Plantée dans la neige : hauteur du milieu de poignée, demi-tour si la pointe est en haut du modèle, et penchant. */
const PLANTED: Readonly<Record<'w_epee' | 'w_marteau' | 'w_arc' | 'w_lance', readonly [y: number, flip: boolean, lean: number]>> = { w_epee: [0.8, true, 0.16], w_marteau: [0.66, true, 0.22], w_arc: [0.6, false, 0.3], w_lance: [1.12, true, 0.14] };
/** Blocs d'un tas, puis d'un tas ouvert : [x, hauteur, z, taille]. */
const HEAP = [[-0.95, -0.2, 0.15, 1.35], [0.9, -0.22, -0.05, 1.5], [0.05, -0.2, 0.85, 1.15], [0.1, -0.2, -0.85, 1.55], [-0.35, 0.6, -0.15, 1.2], [0.6, 0.65, -0.35, 1.05], [0.15, 1.15, -0.4, 0.8], [-0.75, 0.35, 0.75, 0.6], [1.0, 0.1, 0.95, 0.55], [-1.75, -0.1, 0.7, 0.45], [1.85, -0.1, 0.35, 0.5], [0.75, -0.08, 1.75, 0.32], [-0.9, -0.08, 1.6, 0.36]] as const;
const ROLLED = [[-1.75, -0.2, -0.35, 1.35], [1.75, -0.22, -0.4, 1.5], [0.1, -0.2, -1.55, 1.55], [-1.3, -0.15, -1.3, 1.05], [1.55, -0.12, 0.8, 0.8], [-1.75, -0.1, 0.8, 0.6], [2.1, -0.1, 1.2, 0.45], [0.95, -0.08, 1.75, 0.32], [-0.9, -0.08, 1.6, 0.36]] as const;
/** Mètres : il remarque le héros, lui parle, retourne à ses affaires, l'aura oublié. */
const NOTICE = 6.5, CHAT = 3.1, LEAVE = 8, FORGET = 24, SEEN = 40;
/** Taille des deux lampes. */
const LAMP = 1.35;
const turn = (from: number, to: number): number => Math.atan2(Math.sin(to - from), Math.cos(to - from));

interface Folk { role: Role; m: ModelInstance; spot: Interactable; gear: THREE.Group | null; home: THREE.Vector2; yaw: number; clip: NpcClip | 'Salute' | ''; /** Fin du geste en cours. */ left: number; met: boolean; near: boolean; /** Marche : vers le bout ou vers la place, et pause avant de repartir. */ away: boolean; wait: number; speed: number }
interface Thing { root: THREE.Object3D; spot: Interactable | null }

export function placeWayfarers(st: Stage, ctx: Ctx): Wayfarers {
  const [ox, oz] = st.origin, eye = new THREE.Vector3(), interactables: Interactable[] = [], things = new Map<RoadSpot, Thing>(), y = (x: number, z: number): number => st.plan.heightAt(x, z);
  const spotOf = (id: RoadSpot, label: string, radius: number): Interactable => { const s: Interactable = { id, label, position: new THREE.Vector3(), radius, hidden: true }; interactables.push(s); return s; };
  // Les corps des héros n'ont pas les gestes des gens d'ici : ils saluent de l'arme, et parlent sans bouger les mains.
  const pair = ctx.relay?.() ?? [];
  const folk = [...ROLES, ...pair.map((r) => RELAY(r.hero))].map((role): Folk => {
    const m = ctx.assets.spawn(role.model), gear = role.gear ? bundle(role.gear, st.mats) : null;
    // Les modèles sont partagés par la bibliothèque : dans ce groupe-là, le lieu ne libère pas leur géométrie.
    m.root.visible = false; st.props.group.add(m.root); if (gear) { gear.visible = false; st.ground.add(gear); } if (role.hero) equip(ctx, m, role.hero, pair.find((r) => r.hero === role.hero)?.look ?? null);
    return { role, m, gear, spot: spotOf(role.id, role.label, 2.6), home: new THREE.Vector2(), yaw: role.yaw, clip: '', left: 0, met: false, near: false, away: false, wait: 0, speed: 0 };
  });
  const purse = ctx.assets.spawn('p_bourse'); purse.root.visible = false; purse.root.scale.multiplyScalar(1.3); st.props.group.add(purse.root);
  things.set('butin:bourse', { root: purse.root, spot: spotOf('butin:bourse', 'Ramasser la bourse', 1.9) });
  for (const id of ['forge', 'neige', 'sape', 'fonte', 'cloche'] as const) { const root = token(st.mats); root.visible = false; st.ground.add(root); things.set(`butin:jeton:${id}`, { root, spot: spotOf(`butin:jeton:${id}`, 'Prendre le jeton', 1.9) }); }
  // Matières : deux trouvailles de chaque par tour, et ce que laissent trois Sourds au plus (rangs 2 à 4).
  const rough = (id: RoadSpot, model: ModelId, label: string, size: number): void => { const { root } = ctx.assets.spawn(model); root.visible = false; root.scale.multiplyScalar(size); st.props.group.add(root); things.set(id, { root, spot: spotOf(id, label, 1.9) }); };
  for (let i = 0; i < 5; i++) { rough(`butin:fer:${i}`, 'p_ferraille', 'Ramasser la ferraille', 1.7); rough(`butin:cuir:${i}`, 'p_cuir', 'Prendre le cuir', 1.5); if (i < 2) rough(`butin:resine:${i}`, 'p_resine', 'Prendre la résine', 1.75); }
  // Trouvailles : petites, donc un peu grandies, avec un mot pour chacune.
  const odd = { boussole: ['Ramasser la boussole', 1.6], cle: ['Ramasser la clé', 1.5], cheval: ['Ramasser le jouet', 1.4], medaille: ['Ramasser la médaille', 1.7], poincon: ['Ramasser l’étui', 1.5], rouleau: ['Ramasser le rouleau', 1.3] } as const;
  for (const k of Object.keys(odd) as (keyof typeof odd)[]) rough(`butin:${k}`, `p_${k}`, odd[k][0], odd[k][1] * 1.3);
  rough('butin:sac', 'p_sac', 'Fouiller le sac', 1.35); for (const i of [0, 1]) rough(`butin:besace:${i}`, 'p_sac', 'Ouvrir le sac', 1.35); rough('butin:paquet', 'p_sac', 'Prendre le paquet d’Aubin', 1.1); rough('butin:masque', 'p_masque', 'Regarder le masque', 1.15);
  // Un signe par héros, et la lettre du tour, un peu grandie pour qu'on la voie sur la neige.
  rough('butin:signe:brenna', 'p_role', 'Regarder la planche', 1.55); rough('butin:signe:oric', 'p_fer', 'Regarder le fer', 1.6); rough('butin:signe:sifa', 'p_fleche', 'Regarder la flèche', 1.6); rough('butin:signe:ilse', 'p_croc', 'Regarder le croc', 1.7);
  // Un objet par hiver, au même endroit : un seul se montre.
  rough('butin:conte:gel', 'p_seau', 'Regarder le seau', 1.35); rough('butin:conte:masques', 'p_moule', 'Regarder le moule', 1.45); rough('butin:conte:court', 'p_tambour', 'Regarder le tambour', 1.15); rough('butin:conte:blanc', 'p_jalon', 'Regarder le jalon', 1.1);
  // Une pioche pour chacun de ceux qu'on a laissés partir, un masque pour chacun de ceux qu'on a abattus : une invite par rangée.
  for (let i = 0; i < 3; i++) for (const [row, model, label] of [['pioches', 'p_pioche', 'Regarder les pioches'], ['masques', 'p_visage', 'Regarder les masques']] as const) {
    const id: RoadSpot = `butin:${row}:${i}`, { root } = ctx.assets.spawn(model), set = new THREE.Group(); set.add(root); set.visible = false; st.props.group.add(set);
    // Un peu renversé contre sa pierre, et grandi pour qu'on le voie du sentier.
    if (row === 'masques') { root.rotation.x = -0.26; set.scale.setScalar(1.55); const rock = prop(st.mats, i); rock.scale.setScalar(1.55); rock.visible = false; st.ground.add(rock); set.userData['rock'] = rock; }
    things.set(id, { root: set, spot: i ? null : spotOf(id, label, 2.3) });
  }
  rough('butin:lettre', 'p_lettre', 'Ramasser la lettre', 1.35);
  // Deux lampes, grandies pour se voir d'un bout à l'autre de la clairière ; le reste de mèche tremble, la flamme ranimée tient.
  const waning: THREE.Object3D[] = []; let age = 0;
  (['p_lampe_mine', 'p_lampe_guet'] as const).forEach((model, i) => {
    rough(`butin:lampe:${i}`, model, 'Se pencher sur la lampe', LAMP);
    for (const [name, full] of [['veilleuse', false], ['flamme', true]] as const) { const root = wick(st.mats, full); root.traverse((o) => { if (o instanceof THREE.Sprite) st.own(o.material); }); root.scale.setScalar(LAMP); root.visible = false; st.ground.add(root); things.set(`butin:${name}:${i}`, { root, spot: null }); if (!full) waning.push(root); }
  });
  // Le pot de braises, le feu des veilleurs, et l'endroit d'où l'on peut le verser.
  rough('butin:pot', 'p_pot_braises', 'Prendre le pot de braises', 1); rough('butin:guet', 'p_feu_guet', 'S’approcher du feu des veilleurs', 1); things.get('butin:guet')!.spot!.radius = 2.4;
  { const none = new THREE.Group(); none.visible = false; st.ground.add(none); things.set('butin:verser', { root: none, spot: spotOf('butin:verser', 'Verser les braises', 5.5) }); }
  // Deux tas de pierres, et ce qui en reste une fois ouverts : les blocs roulés sur les côtés.
  const heaps = ([0, 1] as const).map((i) => {
    for (const [name, blocks] of [['tas', HEAP], ['trou', ROLLED]] as const) {
      const set = new THREE.Group(); set.visible = false; st.props.group.add(set);
      blocks.forEach(([x, h, z, k], n) => { const { root } = ctx.assets.spawn('p_bloc'); root.position.set(x, h, z); root.scale.multiplyScalar(k); root.rotation.set(n * 0.7 % 0.5, n * 2.3 + i, n * 1.1 % 0.4); set.add(root); });
      things.set(`butin:${name}:${i}`, { root: set, spot: name === 'tas' ? spotOf(`butin:tas:${i}`, 'Écouter sous les pierres', 3.1) : null }); if (name === 'tas') things.get(`butin:tas:${i}`)!.spot!.urgent = true;
    }
    return things.get(`butin:tas:${i}`)!.root;
  });
  // Le nid, et ce qu'elle y a rangé en rond : on le voit partir quand on le vide.
  let home: readonly [number, number] | null = null; rough('butin:nid', 'p_nid', 'Regarder dans le nid', 1);
  { const set = new THREE.Group(); set.visible = false; st.props.group.add(set); (['p_medaille', 'p_cle', 'p_medaille'] as const).forEach((model, i) => { const { root } = ctx.assets.spawn(model), a = i * 2.1 + 0.5; root.scale.multiplyScalar(i === 1 ? 0.75 : 1); root.position.set(0.045 + Math.cos(a) * 0.085, 0.985, Math.sin(a) * 0.085); root.rotation.set(0.12, a, 0.1); set.add(root); }); things.set('butin:tresor', { root: set, spot: null }); }
  // Celui qui suivait : son masque au portail, ce qu'il a lâché, ou lui, assis dans la neige, tourné vers le village.
  rough('butin:suivi:masque', 'p_visage', 'Regarder le masque du portail', 1.55); rough('butin:suivi:sac', 'p_sac', 'Ramasser ce qu’il a lâché', 1.1);
  const sat = ctx.assets.spawn('f_rodeur'), seat = things.set('butin:suivi:assis', { root: sat.root, spot: spotOf('butin:suivi:assis', 'Regarder celui qui s’est assis', 2.3) }).get('butin:suivi:assis')!.root; sat.root.visible = false; st.props.group.add(sat.root); sat.play('Sit', { fade: 0 });
  const crow = new Corneille(ctx, st.props.group, st.origin, () => home);
  // Suie : son invite le suit ; ce qu'il déterre tient à moitié dans la neige.
  const dog = new Suie(ctx, st.props.group, st.origin), heel = new THREE.Group(), call = spotOf('butin:suie', 'Se pencher près de Suie', 3.3); heel.visible = false; st.ground.add(heel); things.set('butin:suie', { root: heel, spot: call });
  rough('butin:flair:fer', 'p_ferraille', 'Ramasser la ferraille', 1.7); rough('butin:flair:cuir', 'p_cuir', 'Prendre le cuir', 1.5); rough('butin:flair:resine', 'p_resine', 'Prendre la résine', 1.75);
  rough('butin:part', 'p_ferraille', 'Prendre la part de mine', 1.7);
  // La ronde des cairns : l'invite d'abord, puis le lumignon que l'on a planté.
  for (let i = 0; i < 3; i++) {
    const none = new THREE.Group(), glow = lumignon(st.mats); none.visible = glow.visible = false; st.ground.add(none, glow);
    things.set(`butin:cairn:${i}`, { root: none, spot: spotOf(`butin:cairn:${i}`, 'Planter un lumignon', 2.2) }); things.set(`butin:lueur:${i}`, { root: glow, spot: null });
  }
  { const root = hoard(st.mats); root.visible = false; st.ground.add(root); things.set('butin:cache', { root, spot: spotOf('butin:cache', 'Creuser dans la neige', 1.8) }); }
  // L'arme d'un garde : celle que manie le héros du moment, déjà chargée pour lui. Le socle tourne et se déplace, le corps reste penché.
  const blade = new THREE.Group(); blade.visible = false; st.props.group.add(blade); things.set('butin:arme', { root: blade, spot: spotOf('butin:arme', 'Regarder l’arme', 1.9) }); let planted = '';
  const plant = (arm?: ArmId): void => {
    const [right, left] = ARMS[ctx.stats().hero], id = left === 'w_arc' ? left : right, key = `${id}:${arm}`; if (key === planted || id === 'w_dague') return; planted = key; blade.clear();
    const { root } = ctx.assets.spawn(id), [h, flip, lean] = PLANTED[id]; root.position.set(0, h, 0); root.rotation.set(flip ? Math.PI + lean : lean, 0.3, 0, 'XYZ'); if (arm) root.scale.multiply(eye.fromArray(SHAPES[arm])); blade.add(root);
  };
  const lamp = lumignon(st.mats); lamp.visible = false; st.ground.add(lamp); things.set('butin:lumignon', { root: lamp, spot: null });

  // On ne traverse pas quelqu'un : le héros et les Sourds en sont écartés, comme au village.
  const { solids } = st.plan, walls = solids.push.bind(solids);
  const pit = things.get('butin:guet')!.root, round = [[pit, 0.62], [seat, 0.5], ...heaps.map((h) => [h, 1.6] as const)] as const;
  solids.push = (p, radius) => {
    for (const [o, r] of round) if (o.visible) { const dx = p.x - o.position.x, dz = p.z - o.position.z, m = r + radius, d = Math.hypot(dx, dz); if (d < m) { const k = d > 1e-4 ? m / d : 0; p.x = o.position.x + (k ? dx * k : m); p.z = o.position.z + dz * k; } }
    for (const f of folk) {
      if (!f.m.root.visible) continue; const at = f.m.root.position, dx = p.x - at.x, dz = p.z - at.z, m = f.role.r + radius, d = Math.hypot(dx, dz);
      if (d < m) { const k = d > 1e-4 ? m / d : 0; p.x = at.x + (k ? dx * k : m); p.z = at.z + dz * k; }
    }
    return walls(p, radius);
  };

  const has = (f: Folk, clip: NpcClip | 'Salute'): number => { for (const c of f.m.clips) if (c.name === clip) return c.duration; return 0; };
  const loop = (f: Folk, clip: NpcClip, fade = 0.35): void => { if (clip !== f.clip) { f.clip = clip; f.m.play(clip, { fade }); } };
  const put = (f: Folk, x: number, z: number): void => { const h = y(x, z); f.m.root.position.set(x, h, z); f.spot.position.set(x + ox, h, z + oz); };
  /** Un aller et retour au pas de son clip ; vrai tant qu'on marche. */
  const stroll = (f: Folk, dt: number): boolean => {
    const { beat, pace } = f.role; if (!beat) return false; if (f.wait > 0) { f.wait -= dt; return false; }
    const p = f.m.root.position, dx = f.home.x + (f.away ? beat[0] : 0) - p.x, dz = f.home.y + (f.away ? beat[1] : 0) - p.z, d = Math.hypot(dx, dz);
    if (d < 0.08) { f.away = !f.away; f.wait = 3.2; f.speed = 0; return false; }
    const want = Math.atan2(dx, dz), off = Math.abs(turn(f.yaw, want)); f.yaw += turn(f.yaw, want) * (1 - Math.exp(-4.5 * dt));
    // On se tourne d'abord, puis on part ; on ralentit pour s'arrêter. La cadence du clip suit : les pieds ne glissent pas.
    const goal = off > 0.6 ? 0 : Math.min(1, 0.35 + d); f.speed += (goal - f.speed) * (1 - Math.exp(-6 * dt)); const s = Math.min(d, pace * f.speed * dt); put(f, p.x + (dx / d) * s, p.z + (dz / d) * s);
    return f.speed > 0.05;
  };
  return {
    interactables, crow: (to, fly) => crow.go(to, fly), dog,
    show(id, at, which) {
      if (id === 'butin:nid') home = at;
      const f = folk.find((k) => k.role.id === id && (at ? !k.role.hero || k.role.hero === which : !k.role.hero || k.m.root.visible));
      if (f) {
        const same = !!at && f.m.root.visible && f.home.x === at[0] && f.home.y === at[1]; if (same) return;
        f.m.root.visible = !!at; f.spot.hidden = !at; if (f.gear) f.gear.visible = !!at; if (!at) return;
        f.home.set(at[0], at[1]); f.yaw = f.role.yaw; f.met = f.near = f.away = false; f.left = f.speed = 0; f.wait = 1; f.clip = ''; put(f, at[0], at[1]); f.m.root.rotation.y = f.yaw; loop(f, 'Idle', 0); f.m.mixer.update(0);
        if (f.gear) f.gear.position.set(at[0], y(at[0], at[1]), at[1]);
        return;
      }
      const t = things.get(id); if (!t) return; if (at && id === 'butin:arme') plant(which as ArmId | undefined);
      const rock = t.root.userData['rock'] as THREE.Object3D | undefined; if (rock) rock.visible = !!at;
      t.root.visible = !!at; if (t.spot) t.spot.hidden = !at; if (!at) return;
      const h = y(at[0], at[1]); t.root.position.set(at[0], h, at[1]);
      // Un jeton regarde le sentier ; une bourse tombe comme elle veut.
      t.root.rotation.y = id.startsWith('butin:jeton') ? Math.sin(at[0]) * 0.4 : /^butin:(lampe|veilleuse|flamme)/.test(id) ? (at[0] < 0 ? 1.1 : -1.1) : id.startsWith('butin:masques') ? Math.sin(at[0] * 9) * 0.16 : id.startsWith('butin:conte') ? 0.25 : id === 'butin:suivi:assis' ? Math.atan2(7 - at[0], 32 - at[1]) : id === 'butin:suivi:masque' ? Math.PI * 0.86 : at[0] * 1.7; if (rock) { rock.position.copy(t.root.position); rock.rotation.y = t.root.rotation.y; }
      t.spot?.position.set(at[0] + ox, h, at[1] + oz);
    },
    update(dt) {
      age += dt; waning.forEach((w, i) => { for (const c of w.children) c.visible = Math.sin(age * 9 + i * 2) + Math.sin(age * 5.3 + i) > -1.1; });
      ctx.camera.getWorldPosition(eye); const ex = eye.x - ox, ez = eye.z - oz; crow.update(dt, ex, ez); dog.update(dt); if (seat.visible) sat.mixer.update(dt); if (!call.hidden) call.position.copy(dog.at);
      for (const f of folk) {
        const { root } = f.m; if (!root.visible) continue;
        const p = root.position, dx = ex - p.x, dz = ez - p.z, d = Math.hypot(dx, dz); if (d > FORGET) f.met = false; f.near = d < (f.near ? LEAVE : NOTICE);
        if (f.left > 0) f.left -= dt;
        if (f.near) {
          f.speed = 0; f.yaw += turn(f.yaw, Math.atan2(dx, dz)) * (1 - Math.exp(-4.2 * dt));
          if (!f.met && f.left <= 0) { f.met = true; const hi = f.role.hero ? 'Salute' : 'Greet', s = has(f, hi); if (s) { f.left = s - 0.25; f.clip = hi; f.m.play(hi, { fade: 0.25, loop: false, restart: true }); } }
          if (f.left <= 0) loop(f, !f.role.hero && d < (f.clip === 'Talk' ? CHAT + 0.6 : CHAT) ? 'Talk' : 'Idle');
        } else if (f.left <= 0) {
          const walking = stroll(f, dt); if (!walking && !f.role.beat) f.yaw += turn(f.yaw, f.role.yaw) * (1 - Math.exp(-2.5 * dt));
          loop(f, walking ? 'Walk' : 'Idle', 0.25);
        }
        root.rotation.y = f.yaw; if (d < SEEN) f.m.mixer.update(f.clip === 'Walk' ? dt * f.speed : dt);
      }
    },
  };
}
