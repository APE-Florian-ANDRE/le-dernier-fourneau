/** La route vivante : passants, butin et Sourds en travers du chemin. Vrais plans, vrais Sourds, vrais modèles. */
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { AssetLibrary } from '../src/core/assets';
import { modsOf } from '../src/core/mods';
import { HUSH } from '../src/core/hush';
import { mouthOf, NIGHT_PLACES, ORIGIN, PASSAGES, passagesOf } from '../src/core/route';
import type { Ctx, LevelId, ModelId, NightSpec, RoadSpot } from '../src/core/types';
import { createFoes } from '../src/foes';
import { NIGHTS } from '../src/foes/nights';
import type { FoeUnit } from '../src/foes/unit';
import type { Band } from '../src/game/band';
import { modelsOf, ROAD_FOES } from '../src/game/places';
import { createGameProgress } from '../src/game/progress';
import { cleanSave } from '../src/game/profile';
import { createRoadLife, purseOf, SPOTS, TOKENS, troop } from '../src/game/road';
import { GUET } from '../src/game/road/guet';
import { HUGHES, LISE, THECLE, TOBIN } from '../src/game/road/lines';
import { createBody } from '../src/world/build/body';
import type { Materials } from '../src/world/build/materials';
import { Nav } from '../src/world/build/nav';
import * as road from '../src/world/chemin/plan';
import type { Stage } from '../src/world/stage';
import { placeWayfarers, ROLES } from '../src/world/voyageurs';
import { fakeWorld, flatLevel, MemoryStore } from './aide';
import { modelSize, realModels } from './modeles';

const DT = 1 / 60, [OX, OZ] = ORIGIN.chemin;
type At = readonly [number, number];
const solids = road.solids(); solids.seal();
const nav = new Nav(road.HALF, solids, road.START), body = createBody({ origin: ORIGIN.chemin, passages: passagesOf('chemin'), heightAt: road.heightAt, surfaceAt: road.surfaceAt }, solids, nav);
const night = (n: number): NightSpec => NIGHTS[n - 1]!;

interface Said { speaker: string; text: string; choices?: string[]; onChoice?: (i: number) => void }
/** Le chemin et sa vie, sans rendu. Tout s'écrit en local. */
function trip(won = 1, turn = 0) {
  const { ctx } = fakeWorld(), shown = new Map<RoadSpot, At | null>(), said: Said[] = [];
  const level = { ...flatLevel(), id: 'chemin' as LevelId, heightAt: body.heightAt, resolve: body.resolve, steer: body.steer, road: { show: (id: RoadSpot, at: At | null) => { shown.set(id, at); } } };
  ctx.level = () => level; ctx.won = () => won;
  const progress = createGameProgress(ctx, new MemoryStore()), village = progress.village as { turn: number }; progress.profile.nightsWon = won; village.turn = turn;
  const foes = createFoes(ctx); ctx.foes = () => foes; const band = { foes } as unknown as Band, host = { ready: true };
  const life = createRoadLife({ ctx, progress, band: () => (host.ready ? band : null), open: (d) => { said.push(d); } }), hero = ctx.player() as unknown as { position: THREE.Vector3; velocity: THREE.Vector3; alive: boolean };
  hero.velocity ??= new THREE.Vector3();
  /** Il arrive en marchant, sauf vitesse donnée. */
  const stand = (x: number, z: number, speed = 4): void => { hero.position.set(x + OX, 0, z + OZ); hero.velocity.set(speed, 0, 0); };
  let t = 0; const run = (s: number): void => { for (let i = Math.round(s / DT); i > 0; i--) { nav.tick(); foes.update(DT, t += DT); life.step(DT, t); } };
  const units = (): FoeUnit[] => foes.list.filter((f) => f.alive) as unknown as FoeUnit[], last = (): Said => said.at(-1)!;
  const kill = (u: FoeUnit): void => { u.takeHit({ amount: 1e6, dir: 'left', kind: 'heavy', source: 'hero', point: u.position.clone(), push: new THREE.Vector3(1, 0, 0) }); };
  const talk = (who: string, n = 1): string => { for (let i = 0; i < n; i++) life.use(`passant:${who}` as RoadSpot); return last().text; };
  stand(0, 26); return { ctx, progress, village, foes, host, life, hero, stand, run, units, kill, shown, said, last, talk };
}
type Trip = ReturnType<typeof trip>;
/** Sourds de la nuit `n`, au couchant, déjà parus. */
const met = (n = 3): Trip => { const j = trip(n - 1); j.life.enter(night(n), 'village'); j.run(0.1); return j; };
/** Droit devant celui qui veille, à `d` mètres. */
const before = (j: Trip, d: number, speed?: number): void => { const p = j.units()[0]!.position; j.stand(p.x - OX + d, p.z - OZ, speed); };
/** Le temps qu'un pas ordinaire lui parvienne. */
const FELT = GUET.felt + 2 * DT;

describe('qui barre la route', () => {
  it('personne avant la première nuit tenue, ni au retour ; trois au plus, jamais d’archer', () => {
    expect(troop(night(1), 0)).toEqual([]); expect(troop(null, 3)).toEqual([]);
    // Leurs modèles arrivent avec le chemin, pas avec l'arène.
    for (const k of ROAD_FOES) expect(modelsOf('chemin')).toContain(`f_${k}`);
    for (let won = 1; won <= 5; won++) for (let n = 1; n <= NIGHTS.length; n++) { const t = troop(night(n), won); expect(t.length).toBeGreaterThan(0); expect(t.length).toBeLessThanOrEqual(3); for (const k of t) expect(ROAD_FOES).toContain(k); }
    expect([2, 3, 4, 5].map((n) => troop(night(n), n - 1).join())).toEqual(['rodeur', 'rodeur,rodeur', 'piocheur,piocheur', 'piocheur,rodeur,rodeur']);
    const j = trip(0); j.life.enter(night(1), 'village'); j.run(1); expect(j.units()).toHaveLength(0);
  });
  it('de garde à leur place, plus tendres qu’à la nuit, et jamais élites, même sous serment', () => {
    const j = trip(4), mods = () => ({ ...modsOf(fakeWorld().ctx), eliteChance: 1 }); j.ctx.mods = mods; j.life.enter(night(5), 'village'); j.run(0.2);
    const u = j.units(); expect(u.map((f) => f.kind)).toEqual(['piocheur', 'rodeur', 'rodeur']); expect(j.ctx.mods).toBe(mods);
    for (const f of u) { expect(f.elite ?? null).toBeNull(); expect(f.hardness).toBe(GUET.hardness); expect(Math.hypot(f.position.x - OX - SPOTS.foes[0][0], f.position.z - OZ - SPOTS.foes[0][1])).toBeLessThan(2.5); }
    const bare = trip(1); delete bare.ctx.mods; bare.life.enter(night(2), 'village'); bare.run(0.1); expect(bare.units()).toHaveLength(1); expect('mods' in bare.ctx).toBe(false);
  });
  it('ils changent de côté à chaque retour au village', () => {
    const side = (turn: number): number => { const j = trip(2, turn); j.life.enter(night(3), 'village'); j.run(0.1); return Math.sign(j.units()[0]!.position.x); };
    expect([side(0), side(1), side(2)]).toEqual([-1, 1, -1]);
  });
});

describe('l’éveil et le renoncement', () => {
  it('à plus de huit mètres ils ne bougent pas ; à huit, ils se lèvent, et l’arme sort', () => {
    const j = met(); before(j, GUET.wake + 0.05); const at = j.units().map((u) => u.position.clone()); j.run(4);
    expect(j.life.awake).toBe(false); j.units().forEach((u, i) => expect(u.position.distanceTo(at[i]!)).toBeLessThan(0.02));
    const alert = vi.fn(); j.ctx.bus.on('foe:voice', alert); before(j, GUET.wake - 0.05); j.run(FELT); expect(j.life.awake).toBe(true); expect(alert).toHaveBeenCalledTimes(1);
  });
  it('une seconde pour voir venir : la braise monte, le masque se tourne, personne n’avance', () => {
    const j = met(), u = j.units()[0]!; j.stand(-34 + 4, 6 - 6); const from = u.position.clone(); j.run(FELT + GUET.stir * 0.7);
    expect(u.body.heat).toBeGreaterThan(0.2); expect(u.position.distanceTo(from)).toBeLessThan(0.05); const { x, z } = j.hero.position, want = Math.atan2(x - u.position.x, z - u.position.z); expect(Math.abs(Math.sin((want - u.heading) / 2))).toBeLessThan(0.15);
    j.run(1.6); expect(u.position.distanceTo(from)).toBeGreaterThan(0.8);
  });
  it('à vingt-cinq mètres de leur place ils renoncent, rentrent au pas, et se rendorment', () => {
    const j = met(); before(j, 6); j.run(2.5); expect(j.life.awake).toBe(true);
    j.stand(SPOTS.foes[0][0] + GUET.leash - 0.1, 6); j.run(DT); expect(j.life.awake).toBe(true); j.stand(SPOTS.foes[0][0] + GUET.leash, 6); j.run(DT); expect(j.life.awake).toBe(false);
    j.run(20); for (const u of j.units()) { expect(Math.hypot(u.position.x - OX + 34, u.position.z - OZ - 6)).toBeLessThan(2.6); expect(u.wishSpeed).toBe(0); }
    // Rentrés, ils se relèvent pour qui revient.
    before(j, 7); j.run(FELT); expect(j.life.awake).toBe(true);
  });
  it('à pas légers ou immobile, on passe tout près sans qu’ils sentent rien ; les frôler les réveille', () => {
    const j = met(); before(j, 2, HUSH - 0.1); j.run(6); expect(j.life.awake).toBe(false); before(j, 3, 0); j.run(3); expect(j.life.awake).toBe(false);
    before(j, GUET.brush - 0.05, 0); j.run(DT); expect(j.life.awake).toBe(true);
  });
  it('un pas de trop se rattrape : la braise s’avive, puis retombe si l’on s’arrête', () => {
    const j = met(), heat = (): number => j.units()[0]!.body.heat; before(j, 4); j.run(GUET.felt * 0.7); expect(j.life.awake).toBe(false); expect(heat()).toBeGreaterThan(0.15);
    before(j, 4, 0); j.run(1); expect(heat()).toBe(0); expect(j.life.awake).toBe(false); before(j, 4); j.run(FELT); expect(j.life.awake).toBe(true);
  });
  it('sauter près d’eux les réveille, même sans avancer', () => { const j = met(); before(j, 5, 0); j.hero.velocity.y = 2; j.run(FELT); expect(j.life.awake).toBe(true); });
  it('éveillés et sur le retour, ils ne se laissent plus prendre au pas léger', () => {
    const j = met(); before(j, 6); j.run(2.5); j.stand(SPOTS.foes[0][0] + GUET.leash, 6); j.run(DT); expect(j.life.awake).toBe(false); before(j, 6, 1); j.run(DT); expect(j.life.awake).toBe(true);
  });
  it('l’astuce se dit une fois par trajet, avec la touche du joueur', () => {
    const j = met(), said: string[] = []; j.ctx.bus.on('village:note', (e) => { said.push(e.line); }); before(j, GUET.near - 1, 0); j.run(1); before(j, 20, 0); j.run(1); before(j, GUET.near - 1, 0); j.run(1); expect(said).toEqual(['Tenez X pour marcher à pas légers : ils ne sentiront rien.']);
  });
  it('une galerie protège, même toute proche', () => {
    const j = met(); before(j, 5); j.run(2); expect(j.life.awake).toBe(true); const [x, z] = PASSAGES.forge.at; j.hero.position.set(x, 0, z); j.run(DT); expect(j.life.awake).toBe(false);
  });
  it('on ne cause pas avec un Sourd dans le dos', () => { const j = met(); before(j, 5); j.run(FELT); j.life.use('passant:hughes'); expect(j.said).toHaveLength(0); });
  it('celui qui est tombé reste à terre pour ce tour ; les autres, chassés avec l’arène voisine, reviennent', () => {
    const j = met(); before(j, 7); j.run(0.1); j.kill(j.units()[0]!); expect(j.units()).toHaveLength(1);
    j.stand(0, 26); j.run(0.1); j.host.ready = false; j.foes.clear(); j.run(0.2); expect(j.units()).toHaveLength(0); expect(j.life.awake).toBe(false);
    j.host.ready = true; j.run(0.2); expect(j.units()).toHaveLength(1);
    j.life.leave(); j.foes.clear(); j.life.enter(night(3), 'forge'); j.run(0.2); expect(j.units()).toHaveLength(1);
    before(j, 7); j.run(FELT); j.kill(j.units()[0]!); j.run(0.2); expect(j.life.awake).toBe(false); j.stand(0, 26); j.run(0.3); expect(j.units()).toHaveLength(0);
  });
  it('jamais ils ne paraissent sous les yeux du héros', () => {
    const j = trip(2); j.life.enter(night(3), 'village'); j.stand(-34 + GUET.shy - 1, 6); j.run(1); expect(j.units()).toHaveLength(0); j.stand(-34 + GUET.shy + 0.1, 6); j.run(0.1); expect(j.units()).toHaveLength(2);
  });
  it('par le plus court chemin, vers n’importe quelle porte et retour, on ne réveille personne', () => {
    const p = new THREE.Vector3(), t = new THREE.Vector3(), d = new THREE.Vector3();
    for (const shortcut of [false, true]) {
      solids.toggle(road.SHORTCUT, !shortcut); const grid = shortcut ? new Nav(road.HALF, solids, road.START) : nav, way = createBody({ origin: ORIGIN.chemin, passages: passagesOf('chemin'), heightAt: road.heightAt, surfaceAt: road.surfaceAt }, solids, grid);
      for (const id of NIGHT_PLACES) for (const home of [false, true]) {
        const a = mouthOf(PASSAGES.portail, 'chemin'), b = mouthOf(PASSAGES[id], 'chemin'), [from, to] = home ? [b, a] : [a, b]; p.set(from[0], 0, from[1]); t.set(to[0], 0, to[1]); let near = Infinity, done = false;
        for (let i = 0; i < 3000 && !done; i++) {
          grid.tick(); way.steer(p, t, d); p.addScaledVector(d, 0.1); way.resolve(p, 0.35); done = Math.hypot(t.x - p.x, t.z - p.z) < 0.8;
          for (const [x, z] of SPOTS.foes) for (const [dx, dz] of [[0, 0], [0.9, 1.9], [0.7, -1.8]]) near = Math.min(near, Math.hypot(p.x - OX - x - Math.sign(x) * dx!, p.z - OZ - z - dz!));
        }
        expect(done, `${id} ${home}`).toBe(true); expect(near, `${id} ${home}`).toBeGreaterThan(GUET.wake + 1);
      }
    }
    solids.toggle(road.SHORTCUT, true);
  });
});

describe('le butin', () => {
  it('une bourse, une seule fois, de huit à seize pièces', () => {
    expect(purseOf(night(1), 0)).toBe(8); for (let n = 1; n <= NIGHTS.length; n++) for (let w = 0; w <= 5; w++) { expect(purseOf(night(n), w)).toBeGreaterThanOrEqual(8); expect(purseOf(night(n), w)).toBeLessThanOrEqual(16); } expect(purseOf(null, 0)).toBe(8);
    const j = trip(2); j.life.enter(night(3), 'village'); expect(j.shown.get('butin:bourse')).toEqual(SPOTS.purse[0]);
    j.life.use('butin:bourse'); expect(j.progress.profile.gold).toBe(purseOf(night(3), 2)); expect(j.shown.get('butin:bourse')).toBeNull();
    j.life.use('butin:bourse'); j.life.enter(night(3), 'village'); expect(j.shown.get('butin:bourse')).toBeNull(); expect(j.progress.profile.gold).toBe(purseOf(night(3), 2));
  });
  it('sans Sourds, la bourse attend à l’écart', () => { const j = trip(0); j.life.enter(night(1), 'village'); expect(j.shown.get('butin:bourse')).toEqual(SPOTS.alone); });
  it('cinq jetons, un éclat chacun, une fois par partie', () => {
    const j = trip(1); j.life.enter(night(2), 'village'); NIGHT_PLACES.forEach((id, i) => { expect(j.shown.get(`butin:jeton:${id}`)).toEqual(TOKENS[i]); j.life.use(`butin:jeton:${id}`); j.life.use(`butin:jeton:${id}`); });
    expect(j.progress.profile.shards).toBe(5); j.life.enter(null, 'forge'); for (const id of NIGHT_PLACES) expect(j.shown.get(`butin:jeton:${id}`)).toBeNull(); j.life.use('butin:lumignon'); expect(j.progress.profile.shards).toBe(5);
  });
  it('tout ce que l’on pose tient sur un sol libre et atteignable', () => {
    const p = new THREE.Vector3(), d = new THREE.Vector3(), list: At[] = [SPOTS.hughes, SPOTS.thecle, SPOTS.lise, SPOTS.tobin, SPOTS.alone, ...SPOTS.foes, ...SPOTS.purse, ...SPOTS.mark, ...TOKENS];
    for (const [x, z] of list) { p.set(x + OX, 0, z + OZ); body.resolve(p, 0.3); expect(Math.hypot(p.x - OX - x, p.z - OZ - z), `${x} ${z}`).toBeLessThan(0.05); body.steer(p, new THREE.Vector3(road.START.x + OX, 0, road.START.z + OZ), d); expect(d.length(), `${x} ${z}`).toBeGreaterThan(0.5); }
  });
});

describe('qui l’on croise', () => {
  const there = (j: Trip): string => ROLES.filter((r) => j.shown.get(r.id)).map((r) => r.id.slice(8)).join();
  it('chacun selon le but, les nuits tenues et le sens', () => {
    const seen = (won: number, goal: number, from: LevelId): string => { const j = trip(won); j.life.enter(goal ? night(goal) : null, from); return there(j); };
    expect(seen(0, 1, 'village')).toBe('hughes'); expect(seen(0, 0, 'forge')).toBe('hughes'); expect(seen(1, 2, 'village')).toBe('hughes,thecle,aubin,tobin'); expect(seen(1, 0, 'forge')).toBe('hughes,thecle,lise,aubin');
    expect(seen(1, 2, 'forge')).toBe('hughes,thecle,aubin'); expect(seen(3, 1, 'village')).toBe('hughes,aubin,tobin');
  });
  it('au moins deux échanges par personne, et des phrases qui changent d’une nuit à l’autre', () => {
    const lists = [HUGHES.first, THECLE.first, TOBIN.first].map((f) => [1, 2, 3, 4, 5].map((n) => (f as (m: { goal: number; won: number }) => string[])({ goal: n, won: n - 1 }).join('|')));
    expect(new Set(lists[0]).size).toBe(5); expect(new Set(lists[1]).size).toBeGreaterThanOrEqual(4); expect(new Set(lists[2]).size).toBe(5);
    expect(new Set([1, 2, 3, 4, 5].map((won) => LISE.back({ goal: 0, won })[0])).size).toBe(5); expect(HUGHES.back({ goal: 0, won: 5 })).not.toBe(HUGHES.back({ goal: 0, won: 1 })); expect(THECLE.back({ goal: 0, won: 5 })).not.toEqual(THECLE.back({ goal: 0, won: 1 }));
  });
  it('Hughes dégage le côté choisi, au tour suivant seulement', () => {
    for (const [pick, sign] of [[0, 1], [1, -1]] as const) for (const turn of [1, 2]) {
      const j = trip(2); j.life.enter(night(3), 'village'); j.talk('hughes', 2); expect(j.last().choices).toEqual([...HUGHES.sides]); j.last().onChoice!(pick); expect(j.last().text).toBe(HUGHES.reply); expect(j.talk('hughes')).toBe(HUGHES.after[pick]);
      j.run(0.1); expect(Math.sign(j.units()[0]!.position.x)).toBe(-1); j.life.leave(); j.foes.clear(); j.village.turn = turn; j.life.enter(night(3), 'village'); j.run(0.1); expect(Math.sign(j.units()[0]!.position.x)).toBe(sign);
    }
  });
  it('sa promesse survit à un rechargement, se tient tout un tour, puis s’oublie', () => {
    const first = trip(2, 2); first.life.enter(night(3), 'village'); first.talk('hughes', 2); first.last().onChoice!(0);
    // Revenir d'une arène ne la dépense pas : elle vaut pour le prochain départ.
    first.life.leave(); first.life.enter(null, 'sape'); expect(first.progress.village.road.hughes).toEqual({ side: 0 });
    /** La même partie, relue depuis sa sauvegarde. */
    const reload = (j: Trip, turn: number): Trip => { const k = trip(2, turn); k.progress.village.road.hughes = cleanSave(JSON.parse(JSON.stringify({ village: { road: j.progress.village.road } }))).village.road.hughes; return k; };
    const side = (j: Trip): number => { j.life.enter(night(3), 'village'); j.run(0.1); return Math.sign(j.units()[0]!.position.x); };
    const again = reload(first, 4); expect(side(again)).toBe(1); expect(again.progress.village.road.hughes).toEqual({ side: 0, turn: 4 }); expect(side(reload(again, 4))).toBe(1);
    const later = reload(again, 6); expect(side(later)).toBe(-1); expect(later.progress.village.road.hughes).toBeUndefined();
  });
  it('reparler à Hughes pendant le tour où il tient parole ne change rien : ni le côté, ni les tombés, ni la bourse', () => {
    for (const pick of [0, 1] as const) {
      const j = trip(2, 4); j.progress.vow({ side: pick }); j.life.enter(night(3), 'village'); j.run(0.1); const [x] = SPOTS.foes[pick ? 0 : 1], purse = j.shown.get('butin:bourse'); expect(Math.sign(j.units()[0]!.position.x)).toBe(Math.sign(x));
      before(j, 7); j.run(0.1); for (const u of j.units()) j.kill(u); j.stand(0, 26); j.run(0.2);
      expect(j.talk('hughes', 2)).toBe(HUGHES.kept[pick]); expect(j.last().choices).toBeUndefined(); expect(j.progress.village.road.hughes).toEqual({ side: pick, turn: 4 });
      j.life.leave(); j.foes.clear(); j.life.enter(night(3), 'neige'); j.run(0.3); expect(j.units()).toHaveLength(0); expect(j.shown.get('butin:bourse')).toEqual(purse);
      // Au tour suivant, il redemande.
      j.life.leave(); j.village.turn = 5; j.life.enter(night(3), 'village'); j.talk('hughes', 2); expect(j.last().choices).toEqual([...HUGHES.sides]);
    }
  });
  it('promise avant la première nuit, sa parole attend le premier départ où des Sourds barrent la route', () => {
    const j = trip(0); j.life.enter(night(1), 'village'); j.talk('hughes', 5); j.last().onChoice!(0);
    // Repartir sans s'être battu, autant de fois qu'on veut : rien n'est dépensé.
    for (let i = 0; i < 2; i++) { j.life.leave(); j.life.enter(night(1), 'village'); expect(j.progress.village.road.hughes).toEqual({ side: 0 }); }
    j.life.leave(); j.ctx.won = () => 1; j.village.turn = 2; j.life.enter(night(2), 'village'); j.run(0.1); expect(Math.sign(j.units()[0]!.position.x)).toBe(1); expect(j.progress.village.road.hughes).toEqual({ side: 0, turn: 2 });
  });
  it('au retour, Hughes n’a qu’un mot', () => { const j = trip(1); j.life.enter(null, 'forge'); const a = j.talk('hughes'); expect(j.talk('hughes')).toBe(a); expect(j.last().choices).toBeUndefined(); });
  it('Thècle plante son lumignon où l’on veut, et n’en a qu’un', () => {
    const j = met(); expect(j.shown.get('butin:lumignon')).toBeNull(); j.talk('thecle', 3); j.last().onChoice!(0); expect(j.last().text).toBe(THECLE.foes[0]); expect(j.shown.get('butin:lumignon')).toEqual(SPOTS.mark[0]); expect(j.talk('thecle')).toBe(THECLE.after);
    const k = met(); k.talk('thecle', 3); k.last().onChoice!(1); expect(k.last().text).toBe(THECLE.purse[0]); const at = k.shown.get('butin:lumignon')!; expect(Math.hypot(at[0] - SPOTS.purse[0][0], at[1] - SPOTS.purse[0][1])).toBeLessThan(2);
  });
  it('bourse prise, elle montre un jeton : celui de la nuit qui vient d’abord ; plus rien, elle garde son huile', () => {
    const j = met(); j.life.use('butin:bourse'); j.talk('thecle', 3); j.last().onChoice!(1); expect(j.last().text).toBe(THECLE.tokens[NIGHT_PLACES.indexOf(night(3).place as (typeof NIGHT_PLACES)[number])]);
    const k = met(); k.life.use('butin:bourse'); for (const id of NIGHT_PLACES) k.life.use(`butin:jeton:${id}`); k.talk('thecle', 3); k.last().onChoice!(1); expect(k.last().text).toBe(THECLE.nothing); expect(k.shown.get('butin:lumignon')).toBeNull();
    const l = met(2); before(l, 7); l.run(0.1); l.kill(l.units()[0]!); l.stand(0, 26); l.run(0.1); l.talk('thecle', 3); l.last().onChoice!(0); expect(l.last().text).toBe(THECLE.nobody);
    const m = trip(2); m.life.enter(null, 'neige'); expect(m.talk('thecle')).toBe(THECLE.back({ goal: 0, won: 2 })[0]);
  });
  it('Lise et Tobin partent quand on ne les voit plus, une fois qu’ils l’ont dit', () => {
    const j = trip(2); j.life.enter(night(3), 'village'); j.stand(12, 25); j.talk('tobin', 2); j.stand(-34, -14); j.run(0.1); expect(j.shown.get('passant:tobin')).not.toBeNull();
    j.talk('tobin'); j.stand(12, 20); j.run(0.1); expect(j.shown.get('passant:tobin')).not.toBeNull(); j.stand(-34, -14); j.run(0.1); expect(j.shown.get('passant:tobin')).toBeNull();
    const k = trip(1); k.life.enter(null, 'forge'); k.talk('lise', 2); k.stand(0, 26); k.run(0.1); expect(k.shown.get('passant:lise')).toBeNull();
  });
});

describe('les corps', () => {
  const PEOPLE = ['n_hughes', 'n_thecle', 'n_aubin', 'n_mathurin', 'n_blaise'] as const satisfies readonly ModelId[], STEPS = 24, DEG = 180 / Math.PI;
  const model = async (id: ModelId) => { const assets = new AssetLibrary(); await realModels({ assets } as unknown as Ctx, [id]); const m = assets.spawn(id), at = (b: string): THREE.Vector3 => m.root.getObjectByName(b)!.getWorldPosition(new THREE.Vector3()); return { m, at }; };
  it('trois modèles, 3,1 Mo au plus', () => { for (const id of PEOPLE) expect(modelSize(id), id).toBeLessThan(1.5e6); expect(modelSize('n_hughes') + modelSize('n_thecle') + modelSize('p_bourse')).toBeLessThan(3.1e6); });
  it.each(PEOPLE)('%s : deux bras, deux mains, et les quatre gestes', async (id) => {
    const { m, at } = await model(id); for (const c of ['Idle', 'Talk', 'Greet', 'Walk']) expect(m.clips.map((k) => k.name), c).toContain(c);
    m.root.updateMatrixWorld(true); for (const s of ['l', 'r']) { expect(at(`hand_${s}`).distanceTo(at(`upperarm_${s}`))).toBeGreaterThan(0.35); }
    // Chaque main porte vraiment de la matière : un bras manquant s'est déjà vu.
    const weight = { hand_l: 0, hand_r: 0, forearm_l: 0, forearm_r: 0 } as Record<string, number>;
    m.root.traverse((o) => { const s = o as THREE.SkinnedMesh; if (!s.isSkinnedMesh) return; const { skinIndex: bi, skinWeight: bw } = s.geometry.attributes; for (let i = 0; i < bi!.count; i++) for (let k = 0; k < 4; k++) { const n = s.skeleton.bones[bi!.getComponent(i, k)]!.name; if (n in weight) weight[n]! += bw!.getComponent(i, k); } });
    for (const [n, w] of Object.entries(weight)) expect(w, n).toBeGreaterThan(60);
  });
  it.each(PEOPLE)('%s : genoux dans l’axe, pieds sous le corps, chevilles entières', async (id) => {
    const { m, at } = await model(id);
    for (const [name, knee, yaw, wide, low] of [['Walk', 0.025, 12, 1.15, 50], ['Idle', 0.045, 24, 1.75, 55]] as const) {
      const clip = m.clips.find((c) => c.name === name)!; m.mixer.stopAllAction(); m.mixer.clipAction(clip).play(); let kn = 0, ya = 0, wi = 0, hi = 0, min = 180, max = 0;
      for (let i = 0; i < STEPS; i++) { m.mixer.setTime((clip.duration * i) / STEPS); m.root.updateMatrixWorld(true); for (const [s, x] of [['l', 1], ['r', -1]] as const) {
        const h = at(`thigh_${s}`), k = at(`shin_${s}`), a = at(`foot_${s}`), f = at(`toe_${s}`).sub(a), bend = a.clone().sub(k).angleTo(f) * DEG; kn += Math.abs(k.x - (h.x + (a.x - h.x) * ((h.y - k.y) / (h.y - a.y)))); ya += Math.atan2(f.x * x, f.z) * DEG; wi += a.x * x; hi += h.x * x; min = Math.min(min, bend); max = Math.max(max, bend); } }
      const n = STEPS * 2; expect(kn / n, `${name} genou`).toBeLessThan(knee); expect(ya / n, `${name} pied`).toBeLessThan(yaw); expect(wi, `${name} écart`).toBeLessThan(hi * wide); expect(wi / n).toBeGreaterThan(0.03); expect(min, `${name} cheville`).toBeGreaterThan(low); expect(max, `${name} cheville`).toBeLessThan(102);
    }
  });
  it.each(PEOPLE)('%s : à la vitesse de son rôle, le pied posé ne patine pas', async (id) => {
    const { m, at } = await model(id), { pace } = ROLES.find((r) => r.model === id)!; m.mixer.clipAction(m.clips.find((c) => c.name === 'Walk')!).play(); let sum = 0, l = at('toe_l'), r = at('toe_r'); const N = 180;
    for (let i = 0; i < N; i++) { m.mixer.update(DT); m.root.updateMatrixWorld(true); const l2 = at('toe_l'), r2 = at('toe_r'), [a, c] = l2.y < r2.y ? [l, l2] : [r, r2]; sum += Math.hypot((c.x - a.x) / DT, (c.z - a.z) / DT + pace); l = l2; r = r2; }
    expect(sum / N / pace).toBeLessThan(0.4);
  });
});

describe('le premier départ', () => {
  it('une phrase dit où mène le chemin, avant la toute première nuit et seulement en sortant du village', () => {
    const heard = (won: number, guided: boolean, from: LevelId): number => { const j = trip(won), note = vi.fn(); j.progress.profile.seenGuide = guided; j.ctx.bus.on('village:note', note); j.life.enter(night(won + 1), from); return note.mock.calls.length; };
    expect(heard(0, false, 'village')).toBe(1); expect(heard(0, true, 'village')).toBe(0); expect(heard(1, false, 'village')).toBe(0); expect(heard(0, false, 'forge')).toBe(0);
  });
});

describe('sur le chemin', () => {
  const stage = async () => {
    const { ctx } = fakeWorld(), s = road.solids(), group = new THREE.Group(), ground = new THREE.Group(), mat = new THREE.MeshBasicMaterial(); s.seal(); await realModels(ctx, ['n_hughes', 'n_thecle', 'n_lise', 'n_tobin', 'p_bourse']);
    const st = { origin: ORIGIN.chemin, plan: { heightAt: road.heightAt, solids: s }, props: { group }, own: <T>(m: T): T => m, ground, mats: { get: () => mat } as unknown as Materials } as unknown as Stage, w = placeWayfarers(st, ctx);
    const spot = (id: RoadSpot) => w.interactables.find((i) => i.id === id)!, eye = (x: number, z: number): void => { ctx.camera.position.set(x + OX, 1.6, z + OZ); ctx.camera.updateMatrixWorld(true); }, run = (t: number): void => { for (let i = Math.round(t / DT); i > 0; i--) w.update(DT); };
    const bodyOf = (k: number): THREE.Object3D => group.children[k]!; eye(0, 90); return { w, s, spot, eye, run, bodyOf, ground };
  };
  it('tout est caché tant que la route n’a rien dit, puis paraît, posé au sol', async () => {
    const j = await stage(); for (const i of j.w.interactables) expect(i.hidden).toBe(true); expect(j.w.interactables).toHaveLength(68);
    for (const [id, at] of [['passant:hughes', SPOTS.hughes], ['butin:bourse', SPOTS.purse[0]], ['butin:jeton:sape', TOKENS[2]!]] as const) { j.w.show(id, at); const i = j.spot(id); expect(i.hidden).toBe(false); expect(i.position.toArray()).toEqual([at[0] + OX, road.heightAt(at[0], at[1]), at[1] + OZ]); }
    j.w.show('butin:lumignon', SPOTS.mark[0]); j.w.show('butin:inconnu', [0, 0]); expect(j.ground.children.filter((c) => c.visible)).toHaveLength(3);
    for (const id of ['passant:hughes', 'butin:bourse'] as const) { j.w.show(id, null); expect(j.spot(id).hidden).toBe(true); } expect(j.bodyOf(0).visible).toBe(false);
  });
  it('on contourne quelqu’un, on ne contourne pas un absent', async () => {
    const j = await stage(), p = { x: SPOTS.hughes[0] + 0.1, z: SPOTS.hughes[1] } as THREE.Vector3; j.s.push(p, 0.35); expect(p.x).toBeCloseTo(SPOTS.hughes[0] + 0.1); j.w.show('passant:hughes', SPOTS.hughes); j.s.push(p, 0.35); expect(p.x - SPOTS.hughes[0]).toBeCloseTo(0.75);
    p.x = SPOTS.hughes[0]; p.z = SPOTS.hughes[1]; j.s.push(p, 0.35); expect(Math.hypot(p.x - SPOTS.hughes[0], p.z - SPOTS.hughes[1])).toBeCloseTo(0.75);
  });
  it('Thècle fait vraiment ses pas, s’arrête pour le héros et se tourne vers lui', async () => {
    const j = await stage(); j.w.show('passant:thecle', SPOTS.thecle); const b = j.bodyOf(1); let far = 0, top = 0, x = b.position.x;
    for (let i = 0; i < 1500; i++) { j.w.update(DT); far = Math.max(far, b.position.x - SPOTS.thecle[0]); top = Math.max(top, Math.abs(b.position.x - x) / DT); x = b.position.x; expect(b.position.y).toBeCloseTo(road.heightAt(b.position.x, b.position.z)); expect(j.spot('passant:thecle').position.x).toBeCloseTo(b.position.x + OX); }
    expect(far).toBeGreaterThan(4.5); expect(top).toBeLessThan(1.05); const at = b.position.clone(); j.eye(at.x + 2, at.z + 2); j.run(5); expect(b.position.distanceTo(at)).toBeLessThan(0.05); expect(Math.abs(Math.sin((b.rotation.y - Math.PI / 4) / 2))).toBeLessThan(0.05);
    j.eye(0, 90); j.run(6); expect(b.position.distanceTo(at)).toBeGreaterThan(0.5);
  });
  it('ceux qui attendent reprennent leur pose quand on s’en va ; redire la même place ne les secoue pas', async () => {
    const j = await stage(); j.w.show('passant:lise', SPOTS.lise); const b = j.bodyOf(2), yaw = b.rotation.y; j.eye(SPOTS.lise[0] + 2, SPOTS.lise[1]); j.run(3); expect(Math.abs(b.rotation.y - yaw)).toBeGreaterThan(0.5); const now = b.rotation.y; j.w.show('passant:lise', SPOTS.lise); expect(b.rotation.y).toBe(now); j.eye(0, 90); j.run(6); expect(Math.abs(Math.sin((b.rotation.y - yaw) / 2))).toBeLessThan(0.03);
  });
});
