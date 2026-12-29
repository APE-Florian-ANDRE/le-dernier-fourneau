/** La vie du village : horaires, trajets sans glisser ni traverser, veillée, chien, corbeaux, fumées et bribes de voix. */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { WILD } from '../src/audio/sfx/wild';
import { mulberry32 } from '../src/core/math';
import type { Ctx, FolkId } from '../src/core/types';
import { WEATHER, type WeatherId } from '../src/core/weather';
import { DOG_LINES } from '../src/game/errands';
import { HOURS } from '../src/game/hours';
import { Nav } from '../src/world/build/nav';
import { Beasts, TROT } from '../src/world/village/beasts';
import { obstacles, deedsOf } from '../src/world/village/deeds';
import { Villagers, PACES } from '../src/world/village/npcs';
import { BARRELS, BENCHES, benchTurn, doorstep, HALF, HOUSES, HEARTH, local, MANNEQUIN, NPC_AT, PORTAL, solids, spawn, WELL } from '../src/world/village/plan';
import { chimneysAt, crowsOut, dogAt, KENNEL, PERCHES, ROUTINE, RUG, meetAt, stopAt, type Stop } from '../src/world/village/routine';
import { shove, Walker } from '../src/world/village/walker';
import { fakeWorld } from './aide';
import { realModels } from './modeles';

const IDS = ['maud', 'anselin', 'lise', 'tobin', 'odile', 'bremond'] as const;
const gap = (a: readonly [number, number], b: readonly [number, number]): number => Math.hypot(a[0] - b[0], a[1] - b[1]);
const built = (() => { const s = solids(); s.seal(); return { s, nav: new Nav(HALF, s, spawn) }; })();

describe('horaires', () => {
  it('à chaque heure chacun est quelque part ; le matin et au retour, tous à leur poste ; le soir, tous au feu', () => {
    for (const id of IDS) for (let i = 1; i < ROUTINE[id].length; i++) expect(ROUTINE[id][i]!.from).toBeGreaterThan(ROUTINE[id][i - 1]!.from);
    for (const h of [HOURS.first, HOURS.won, HOURS.still]) for (const id of IDS) expect(stopAt(id, h).post, `${id} à ${h} h`).toBe(true);
    for (const h of [20, 23.9, 0, HOURS.lost]) for (const id of IDS) expect(stopAt(id, h).fire, `${id} à ${h} h`).toBe(true);
    for (let h = 0; h < 24; h += 0.25) expect(IDS.filter((id) => stopAt(id, h).post || stopAt(id, h).fire).length).toBeGreaterThan(0);
  });
  it('chaque place est libre, joignable, et ne vole l’invite à rien d’autre', () => {
    const { s, nav } = built, goals: [string, readonly [number, number], number][] = [['foyer', [HEARTH.x, HEARTH.z], 3.35], ['puits', [WELL.x, WELL.z], 2.5], ['mannequin', [MANNEQUIN.x, MANNEQUIN.z], MANNEQUIN.reach], ['portail', [PORTAL.x, PORTAL.z + 1.4], 3], ...BENCHES.map((b, i): [string, readonly [number, number], number] => [`banc:${i}`, b, 1.15]), ...HOUSES.map((_h, i): [string, readonly [number, number], number] => [`porte:${i}`, doorstep(i), 1.5])];
    for (const id of IDS) for (const p of ROUTINE[id]) {
      expect(s.distance(p.at[0], p.at[1]), `${id} ${p.from} h`).toBeGreaterThan(0.36);
      const c = nav.nearest[nav.cell(p.at[0], p.at[1])]!; expect(gap([nav.at(c % nav.n), nav.at((c / nav.n) | 0)], p.at), `${id} ${p.from} h`).toBeLessThan(0.8);
    }
    // À chaque heure et pour chaque chose du village, il reste un endroit d'où c'est bien elle que l'on aborde.
    for (let h = 0; h < 24; h += 0.5) { const folk = IDS.map((id) => ({ at: stopAt(id, h).at, r: id === 'tobin' ? 2.2 : 2.6 })), dog = dogAt(h)?.at;
      for (const [name, at, r] of goals) { let ok = false;
        for (let a = 0; a < 6.28 && !ok; a += 0.2) for (const k of [0.35, 0.6, 0.95]) { const x = at[0] + Math.sin(a) * r * k, z = at[1] + Math.cos(a) * r * k; if (s.distance(x, z) < 0.45 || !nav.open[nav.nearest[nav.cell(x, z)]!]) continue; const d = gap([x, z], at); if (folk.every((f) => gap(f.at, [x, z]) > Math.min(f.r, d) + 0.1) && (!dog || gap(dog, [x, z]) > Math.min(1.45, d) + 0.05)) ok = true; }
        expect(ok, `${name} à ${h} h`).toBe(true); } }
  });
  it('jamais deux au même endroit ; les allées de l’arrivée et du portail restent dégagées, les bancs aussi', () => {
    for (let h = 0; h < 24; h += 0.25) {
      const at = [...IDS.map((id) => stopAt(id, h).at), ...(dogAt(h) ? [dogAt(h)!.at] : [])];
      at.forEach((a, i) => { for (const b of at.slice(i + 1)) expect(gap(a, b), `${h} h`).toBeGreaterThan(1.5); expect(Math.abs(a[0]), `${h} h`).toBeGreaterThan(1.2);
        for (const b of BENCHES) expect(gap(local({ x: b[0], z: b[1], ry: benchTurn(b[0], b[1]) }, 0, 0.64), a), `banc à ${h} h`).toBeGreaterThan(1.3); });
    }
  });
  it('les œuvres laissées par les choix ne gênent personne', () => {
    for (const a of [0, 1]) { const s = solids(true, obstacles(deedsOf({ maud_4: a, maud_6: a, anselin_4: a, lise_2: a, tobin_2: a, odile_1: a }))); s.seal(); for (const id of IDS) for (const p of ROUTINE[id]) expect(s.distance(p.at[0], p.at[1]), `${id} ${p.from} h, réponse ${a}`).toBeGreaterThan(0.3); for (const p of [RUG, KENNEL]) expect(s.distance(p[0], p[1])).toBeGreaterThan(0.3); }
  });
  it('les cheminées fument plus au réveil et au souper ; les bêtes se terrent par gros temps', () => {
    const [night, morning, noon, evening] = [3, 7.2, 12.5, 19].map(chimneysAt) as [number, number, number, number]; expect(morning).toBeGreaterThan(noon * 1.5); expect(evening).toBeGreaterThan(noon * 1.5); expect(evening).toBeGreaterThan(night); expect(chimneysAt(0)).toBeCloseTo(chimneysAt(24), 6);
    expect(crowsOut(12)).toBe(true); expect(crowsOut(22)).toBe(false); for (const w of ['vent', 'neige'] as const) { expect(crowsOut(12, WEATHER[w])).toBe(false); expect(dogAt(12, WEATHER[w])!.at).toEqual(KENNEL); }
    expect(dogAt(12)).toBeNull(); expect(dogAt(23)!.at).toEqual(RUG); for (const p of [...PERCHES, RUG, KENNEL]) expect(built.s.distance(p[0], p[1])).toBeGreaterThan(0.3); for (const p of PERCHES) for (const b of BARRELS) expect(gap(p, b)).toBeGreaterThan(0.6);
  });
});

interface Man { id: FolkId; clip: string; there: boolean; w: Walker; stop: Stop; m: { root: THREE.Object3D } }
async function town(hour = 9.5, sky: WeatherId = 'calme') {
  const { ctx } = fakeWorld(1), clock = { hour, sky }, heard: { what: string; who?: FolkId }[] = []; await realModels(ctx, [...IDS.map((n) => `n_${n}` as const), 'a_chien', 'a_corbeau', 'a_corbeau_vol']);
  Object.assign(ctx, { hour: () => clock.hour, weather: () => clock.sky } satisfies Partial<Ctx>); ctx.bus.on('village:life', (e) => heard.push({ what: e.what, ...(e.who ? { who: e.who } : null) }));
  const steer = built.nav.steer.bind(built.nav), eye = (x: number, z: number): void => { ctx.camera.position.set(x, 1.7, z); ctx.camera.updateMatrixWorld(true); }; eye(0, 200);
  const v = new Villagers(ctx, steer), b = new Beasts(ctx, v.where('tobin'), steer), all = (v as unknown as { all: Man[] }).all, bodies = [...v.bodies, ...b.bodies];
  const run = (s: number, each?: () => void, flow = 0): void => { for (let i = 0; i < s * 30; i++) { clock.hour = (clock.hour + flow / 30) % 24; built.nav.tick(); v.update(1 / 30); b.update(1 / 30, bodies); each?.(); } };
  return { ctx, clock, heard, eye, v, b, all, bodies, run, man: (id: FolkId) => all.find((n) => n.id === id)! };
}
describe('trajets', () => {
  it('une journée entière : personne ne traverse un mur ni un voisin, chacun arrive à l’heure', async () => {
    const t = await town(5); let inside = 0, close = 9, late = 0;
    t.run(14 * 60, () => {
      for (const n of t.all) { inside = Math.max(inside, 0.3 - built.s.distance(n.w.at.x, n.w.at.z)); late = Math.max(late, (n as unknown as { late: number }).late * (n.there ? 0 : 1)); for (const o of t.all) if (o !== n) close = Math.min(close, n.w.at.distanceTo(o.w.at)); }
    }, HOURS.pace);
    expect(inside, 'dans un mur').toBeLessThan(0.05); expect(close, 'l’un dans l’autre').toBeGreaterThan(0.45); expect(late, 'secondes de marche').toBeLessThan(75);
  });
  it.each(['lise', 'maud', 'tobin'] as const)('%s quitte le feu pour le puits, à pied, puis y retourne', async (id) => {
    const t = await town(21.4), n = t.man(id), home = n.w.at.clone(), [x, z] = meetAt(id)!.at; let step = 0, inside = 0, who: FolkId | null = null; const was = n.w.at.clone(); t.ctx.meeting = () => who;
    const each = (): void => { step = Math.max(step, was.distanceTo(n.w.at)); was.copy(n.w.at); inside = Math.max(inside, 0.3 - built.s.distance(n.w.at.x, n.w.at.z)); };
    who = id; t.run(30, each); expect(n.there).toBe(true); expect(Math.hypot(n.w.at.x - x, n.w.at.z - z)).toBeLessThan(0.6); who = null; t.run(30, each); expect(n.w.at.distanceTo(home)).toBeLessThan(0.6); expect(step).toBeLessThan(0.1); expect(inside).toBeLessThan(0.05);
  });
  it('le pied d’appui ne glisse pas : la marche avance à la vitesse du clip', async () => {
    const t = await town();
    for (const id of IDS) {
      const m = t.ctx.assets.spawn(`n_${id}`), clip = m.clips.find((c) => c.name === 'Walk')!; expect(clip, id).toBeDefined(); m.play('Walk', { fade: 0 }); m.mixer.update(0);
      const bones: THREE.Object3D[] = []; m.root.traverse((o) => { if (/^foot_[lr]$/.test(o.name)) bones.push(o); }); expect(bones).toHaveLength(2);
      const n = 40, seen = bones.map(() => [] as THREE.Vector3[]); for (let i = 0; i < n; i++) { m.root.updateMatrixWorld(true); bones.forEach((b, k) => seen[k]!.push(b.getWorldPosition(new THREE.Vector3()))); m.mixer.update(clip.duration / n); }
      for (const path of seen) { const low = Math.min(...path.map((p) => p.y)); let slip = 0, count = 0; for (let i = 0; i < n; i++) { const a = path[i]!, b = path[(i + 1) % n]!; if (a.y > low + 0.012 || b.y > low + 0.012) continue; slip += Math.abs((a.z - b.z) / (clip.duration / n) - PACES[id]); count++; } expect(count, id).toBeGreaterThan(8); expect(slip / count, `${id} : glissement en m/s`).toBeLessThan(0.16); }
    }
  });
  it('un saut d’heure pose chacun à sa place ; l’heure qui passe le fait marcher', async () => {
    const t = await town(9.5); t.run(0.1); expect(t.man('maud').clip).toBe('Work'); t.clock.hour = 22; t.run(0.1); for (const n of t.all) { expect(n.there).toBe(true); expect(gap([n.w.at.x, n.w.at.z], n.stop.at)).toBeLessThan(0.1); }
    t.clock.hour = 11.9; t.run(0.1); t.clock.hour = 12.05; t.run(2); const m = t.man('maud'); expect(m.clip).toBe('Walk'); expect(m.there).toBe(false); expect(gap([m.w.at.x, m.w.at.z], NPC_AT.maud)).toBeGreaterThan(0.8);
    const spot = t.v.interactables.find((i) => i.id === 'maud')!; expect(gap([spot.position.x, spot.position.z], [m.w.at.x, m.w.at.z])).toBeLessThan(1e-6);
  });
  it('on l’arrête en chemin pour lui parler, puis il repart ; hors de son poste, l’invite change', async () => {
    const t = await town(13.9), a = t.man('anselin'), label = (): string => t.v.interactables.find((i) => i.id === 'anselin')!.label; expect(label()).toContain('Ouvrir'); t.clock.hour = 14.05; t.run(3); expect(a.clip).toBe('Walk'); expect(label()).toContain('Demander');
    t.eye(a.w.at.x + 1.6, a.w.at.z); const x = a.w.at.x; t.run(4); expect(Math.abs(a.w.at.x - x)).toBeLessThan(0.1); expect(a.clip).toBe('Talk'); t.eye(0, 200); t.run(1); expect(a.clip).toBe('Walk');
  });
  it('on ne passe pas au travers d’un habitant ni du chien', async () => {
    const t = await town(); for (const b of t.bodies) { const p = b.at.clone(); expect(shove(t.bodies, p, 0.35)).toBe(true); expect(gap([p.x, p.z], [b.at.x, b.at.z])).toBeGreaterThan(b.r + 0.34); }
    expect(shove(t.bodies, new THREE.Vector3(0, 0, 20), 0.35)).toBe(false);
  });
  it('à la veillée, un seul parle à la fois et l’on entend sa voix ; seul, Tobin fredonne', async () => {
    const t = await town(21); const talk = new Set<string>(); t.run(110, () => { const s = t.all.filter((n) => n.clip === 'Talk'); expect(s.length).toBeLessThan(2); for (const n of s) talk.add(n.id); }); expect(talk.size).toBe(6);
    const said = t.heard.filter((h) => h.what === 'murmure' || h.what === 'rire'); expect(said.length).toBeGreaterThan(8); expect(said.length).toBeLessThan(36); expect(said.every((h) => h.who)).toBe(true);
    const day = await town(9.5); day.run(70); expect(day.heard.map((h) => h.what)).toContain('fredon'); expect(day.heard.some((h) => h.what === 'murmure')).toBe(false);
  });
});

describe('bêtes', () => {
  interface D { clip: string; w: Walker } interface C { state: string; at: THREE.Vector3; ground: { root: THREE.Object3D }; wings: { root: THREE.Object3D } }
  const inner = (b: Beasts): { dog: D; crows: C[] } => b as unknown as { dog: D; crows: C[] };
  it('le chien suit Tobin sans lui marcher dessus, puis s’assied', async () => {
    const t = await town(10.55), { dog } = inner(t.b), tobin = t.man('tobin'); let near = 9; t.run(1); t.clock.hour = 10.65; t.run(30, () => { near = Math.min(near, dog.w.at.distanceTo(tobin.w.at)); });
    expect(tobin.there).toBe(true); expect(near).toBeGreaterThan(0.55); expect(dog.w.at.distanceTo(tobin.w.at)).toBeLessThan(2.8); expect(dog.clip).toBe('Sit'); expect(TROT).toBeGreaterThanOrEqual(PACES.tobin);
  });
  it('la nuit il dort au feu ; par grand vent il file sous le toit de la forge', async () => {
    const t = await town(23), { dog } = inner(t.b); t.run(2); expect(dog.clip).toBe('Lie'); expect(gap([dog.w.at.x, dog.w.at.z], RUG)).toBeLessThan(0.2);
    t.clock.sky = 'vent'; t.run(1); expect(dog.clip).toBe('Walk'); t.run(45); expect(gap([dog.w.at.x, dog.w.at.z], KENNEL)).toBeLessThan(0.2); expect(dog.clip).toBe('Lie');
  });
  it('les corbeaux s’envolent à l’approche, avec leurs voisins, et reviennent quand on s’éloigne', async () => {
    const t = await town(12), { crows } = inner(t.b), [a, b, c] = crows as [C, C, C]; t.run(1); expect(crows.every((k) => k.state === 'pose' && k.ground.root.visible && !k.wings.root.visible)).toBe(true);
    t.eye(a.at.x + 3, a.at.z); t.run(0.6); expect([a.state, b.state, c.state]).toEqual(['part', 'part', 'pose']); expect(a.wings.root.visible && !a.ground.root.visible).toBe(true); expect(t.heard.filter((h) => h.what === 'envol')).toHaveLength(1);
    let low = 99; t.run(3.5, () => { if (a.state === 'part') low = Math.min(low, a.wings.root.position.y); }); expect(a.state).toBe('loin'); expect(low).toBeGreaterThan(-0.5); t.run(60); expect(a.state).toBe('loin'); t.eye(0, 200); t.run(60); expect(a.state).toBe('pose');
    t.clock.hour = 23; t.run(0.1); expect(crows.every((k) => k.state === 'loin')).toBe(true);
  });
});

describe('voix', () => {
  it('murmures, rires et airs sont brefs, bornés, et tous différents', () => {
    for (const n of ['murmure', 'rire', 'fredon', 'envol'] as const) { const made = Array.from({ length: WILD[n].n }, (_x, v) => WILD[n].make(22050, mulberry32(50 + v), v)); for (const o of made) { let top = 0, sum = 0; for (const x of o) { expect(Number.isFinite(x)).toBe(true); top = Math.max(top, Math.abs(x)); sum += x * x; } expect(top).toBeGreaterThan(0.3); expect(top).toBeLessThanOrEqual(1); expect(sum / o.length).toBeGreaterThan(1e-4); expect(o.length / 22050).toBeLessThan(4.6); } expect(new Set(made.map((o) => o.reduce((s, x) => s + Math.abs(x), 0).toFixed(3))).size).toBe(made.length); }
  });
  it('le chien a plusieurs réponses', () => { expect(new Set(DOG_LINES).size).toBe(DOG_LINES.length); expect(DOG_LINES.length).toBeGreaterThan(2); });
});
