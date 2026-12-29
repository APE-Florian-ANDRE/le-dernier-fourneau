/** Village vivant : préparatifs, avis, billes, portes, enclume ; et tout ce qui s'y trouve est accessible. */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { neighbours } from '../src/world/village/revival';
import { BOON_IDS, BOONS, CONTRACT_IDS, CONTRACTS, DOOR_GIFT, DOORS, doorLine, giftDoor, MARBLES, posted } from '../src/game/errands';
import { EVENTS } from '../src/game/economy';
import { cleanSave, loadSave, type Store } from '../src/game/profile';
import { createGameProgress } from '../src/game/progress';
import { emptyLog } from '../src/game/report';
import { VillageTalk } from '../src/game/village';
import { anselinLine, liseLine, MARBLES_DONE, maudLine, NEWS_LINES, type Teller } from '../src/game/villagers';
import { bowFlex, flexAt, isString, NOCK } from '../src/player/bowflex';
import { ViewModel } from '../src/player/viewmodel';
import { BARRELS, BENCHES, benchTurn, BOARD, doorstep, HEARTH, HOUSES, local, MANNEQUIN, MARBLES_AT, NPC_AT, SMITHY, solids, spawn, WELL } from '../src/world/village/plan';
import { mulberry32 } from '../src/core/math';
import type { Interactable, Screen, Ui } from '../src/core/types';
import { fakeWorld, flatLevel } from './aide';

function setup() {
  const { ctx } = fakeWorld(); const map = new Map<string, string>();
  const store: Store = { getItem: (k) => map.get(k) ?? null, setItem: (k, v) => { map.set(k, v); } };
  ctx.rng = mulberry32(4);
  const p = createGameProgress(ctx, store); ctx.stats = () => p.stats();
  const shown: { s: Screen; d: Record<string, unknown> }[] = [], notes: { title: string; line: string }[] = [];
  const level = { ...flatLevel(), interactables: [] as Interactable[] }; ctx.level = () => level;
  const ui = { screen: 'play' as Screen, show: (s: Screen, d?: unknown) => { shown.push({ s, d: (d ?? {}) as Record<string, unknown> }); }, setLoading: () => undefined, update: () => undefined } as Ui;
  ctx.bus.on('village:note', (e) => { notes.push(e); });
  const seats: number[] = [];
  return { ctx, p, store, shown, notes, level, seats, talk: new VillageTalk(ctx, p, ui, () => undefined, (_at, yaw) => { seats.push(yaw); }) };
}
type Choice = { choices: string[]; onChoice(i: number): void; text: string };

describe('préparatifs', () => {
  it('puits, foyer et enclume : une fois par retour, une seule nuit', () => {
    const { p, talk, notes } = setup(); const base = { ...p.stats() };
    talk.use('puits'); talk.use('puits'); talk.use('foyer'); expect(p.village.boons).toEqual(['eau', 'chaleur']); expect(notes).toHaveLength(3);
    expect(p.sharpen(3)).toBe('fil3'); expect(p.sharpen(3)).toBeNull(); expect(p.ready()).toHaveLength(3); expect(p.stats().maxHp).toBe(base.maxHp);
    p.startRun('brenna'); expect(p.stats().maxHp).toBe(base.maxHp + 6); expect(p.stats().maxStamina).toBe(base.maxStamina + 8); expect(p.stats().damage).toBeCloseTo(base.damage * 1.05); expect(p.ready()).toEqual([]);
    p.endRun(false, 1); expect(p.stats().maxHp).toBe(base.maxHp); p.startRun('brenna'); expect(p.stats().maxHp).toBe(base.maxHp); p.endRun(false, 1);
    expect(p.prepare('puits')).toBe(true);
  });
  it('les bonus restent modestes', () => { for (const b of BOON_IDS) { const s = { maxHp: 100, maxStamina: 100, damage: 100 } as never as Parameters<(typeof BOONS)['eau']['apply']>[0]; BOONS[b].apply(s); expect(s.maxHp + s.maxStamina + s.damage).toBeLessThanOrEqual(308); } });
  it('enclume ratée : rien, mais le tour est joué', () => { const { p } = setup(); expect(p.sharpen(0)).toBeNull(); expect(p.village.used).toContain('enclume'); expect(p.village.boons).toEqual([]); });
});

describe('tableau des avis', () => {
  it('trois avis distincts, qui changent', () => { for (let t = 0; t < 12; t++) expect(new Set(posted(t)).size).toBe(3); expect(posted(0)).not.toEqual(posted(1)); });
  it('chaque avis distingue une nuit réussie d’une nuit quelconque', () => {
    const run = {} as never, log = emptyLog(); const good = { ...log, parried: 5, skills: 4, dodged: 8 }, bad = { ...log, low: 0.1, exhausted: 5 };
    for (const c of CONTRACT_IDS) { expect(CONTRACTS[c].done(good, run)).toBe(true); expect(CONTRACTS[c].done(bad, run)).toBe(false); }
  });
  it('payé à l’aube, gardé en cas de défaite', () => {
    const { p, talk, shown, ctx } = setup(); talk.use('tableau'); const d = shown.at(-1)!.d as unknown as Choice; expect(d.choices).toHaveLength(4);
    d.onChoice(0); expect(p.village.contract).toBe('parades');
    p.startRun('brenna'); expect(p.endRun(false, 1).contract).toMatchObject({ done: false }); expect(p.village.contract).toBe('parades');
    p.startRun('brenna'); for (let i = 0; i < 5; i++) ctx.bus.emit('player:hurt', { amount: 0, from: new THREE.Vector3(), dir: 'left', result: 'parried' });
    const before = p.profile.gold, r = p.endRun(true, 1); expect(r.contract).toMatchObject({ done: true, gold: 30 }); expect(p.profile.gold).toBe(before + r.gold + 30); expect(p.village.contract).toBeNull();
  });
  it('reclouer un avis', () => { const { p, talk, shown } = setup(); p.accept('talent'); talk.use('tableau'); (shown.at(-1)!.d as unknown as Choice).onChoice(1); expect(p.village.contract).toBeNull(); });
});

describe('billes, portes et bancs', () => {
  it('cinq billes ramassées ne reparaissent pas ; Tobin paie une fois', () => {
    const { p, talk, level, shown } = setup();
    for (let i = 0; i < MARBLES; i++) level.interactables.push({ id: `bille:${i}`, label: '', position: new THREE.Vector3(), radius: 1, prop: new THREE.Object3D() });
    const first = level.interactables[0]!; talk.use('bille:0'); expect(first.prop!.visible).toBe(false); expect(level.interactables).toHaveLength(4);
    talk.use('tobin'); expect((shown.at(-1)!.d as unknown as Choice).choices).toContain('Et tes billes ?');
    for (let i = 1; i < MARBLES; i++) talk.use(`bille:${i}`); expect(level.interactables).toHaveLength(0);
    talk.use('tobin'); expect(p.village.freeChests).toBe(1); talk.use('tobin'); expect(p.village.freeChests).toBe(1);
  });
  it('une seule porte donne, une fois par retour', () => {
    const { p, talk } = setup(); p.profile.nightsWon = 2; for (let k = 0; k < 2; k++) for (let i = 0; i < DOORS.length; i++) talk.use(`porte:${i}`);
    expect(p.profile.gold).toBe(DOOR_GIFT); for (let t = 0; t < 30; t++) expect(giftDoor(t)).not.toBe(5);
    expect(DOORS).toHaveLength(HOUSES.length); expect(new Set([0, 2, 5].map((n) => doorLine(0, n).line)).size).toBe(3);
  });
  it('le banc fait asseoir', () => { const { talk, notes, level, seats } = setup(); level.interactables.push({ id: 'banc:1', label: '', position: new THREE.Vector3(), radius: 1, seat: { at: new THREE.Vector3(1, 0, 2), yaw: 1 } }); talk.use('banc:1'); expect(seats).toEqual([1]); expect(notes).toHaveLength(1); });
});

describe('nouvelles de la nuit', () => {
  const kills = (p: ReturnType<typeof setup>['p'], n: number): void => { (p.run as { kills: number }).kills = n; };
  const outcome = { tenue: (s: ReturnType<typeof setup>) => { s.p.startRun('brenna'); s.p.endRun(true, 1); s.p.takeOpened(); }, perdue: (s: ReturnType<typeof setup>) => { s.p.startRun('brenna'); kills(s.p, 10); s.p.endRun(false, 1); },
    avis: (s: ReturnType<typeof setup>) => { s.p.accept('sans_faiblir'); s.p.startRun('brenna'); s.p.endRun(true, 1); s.p.takeOpened(); } };
  const ISSUES = ['tenue', 'perdue', 'avis'] as const;
  /** Ce que dit un habitant, un seuil ou un banc quand on s'adresse à lui. */
  const DOOR = { odile: 'porte:0', bremond: 'porte:2' } as const;
  const hear = (s: ReturnType<typeof setup>, id: string): string => {
    const a = s.shown.length, b = s.notes.length;
    // Brémond et Odile disent la nouvelle là où ils sont : derrière leur porte, ou dehors.
    s.talk.use((id === 'odile' || id === 'bremond') && !neighbours(s.p.profile.nightsWon).includes(id) ? DOOR[id] : id);
    return s.shown.length > a ? String(s.shown.at(-1)!.d.text ?? s.shown.at(-1)!.d.note) : s.notes.length > b ? s.notes.at(-1)!.line : '';
  };
  const WHERE: [Teller, string][] = [['maud', 'maud'], ['anselin', 'anselin'], ['lise', 'lise'], ['tobin', 'tobin'], ['odile', 'odile'], ['bremond', 'bremond'], ['rebouteuse', 'porte:6'], ['banc', 'banc:0']];

  it('tenue, perdue ou avis payé ; un abandon ne change rien', () => {
    for (const k of ISSUES) {
      const s = setup(); expect(s.p.village.news).toBeNull(); outcome[k](s); expect(s.p.village.news).toBe(k); expect(loadSave(s.store).village.news).toBe(k);
      s.p.startRun('brenna'); kills(s.p, 3); s.p.endRun(false, 1); expect(s.p.village.news).toBe(k);
    }
    // Un avis manqué n'empêche pas la nuit d'être tenue.
    const s = setup(); s.p.accept('parades'); s.p.startRun('brenna'); s.p.endRun(true, 1); expect(s.p.village.news).toBe('tenue');
  });
  it('chacun la dit une fois par retour, puis retrouve ses répliques', () => {
    for (const k of ISSUES) {
      const s = setup(); for (const [who, id] of WHERE) expect(hear(s, id), who).not.toContain(NEWS_LINES[who][k]);
      for (let back = 0; back < 2; back++) {
        outcome[k](s); s.p.village.used.push('cadeau');
        for (const [who, id] of WHERE) { expect(hear(s, id), who).toContain(NEWS_LINES[who][k]); for (let n = 0; n < 2; n++) { const l = hear(s, id); expect(l, who).not.toBe(''); expect(l, who).not.toContain(NEWS_LINES[who][k]); } }
        expect(hear(s, 'banc:1')).not.toBe(NEWS_LINES.banc[k]);
      }
    }
  });
  it('jamais à la place d’une information utile', () => {
    const s = setup(), v = s.p.village as { discount: boolean; freeChests: number; event: string | null; turn: number; marbles: number[] }; outcome.tenue(s);
    expect(hear(s, 'lise')).toBe(`${NEWS_LINES.lise.tenue}\n${liseLine(1)}`); expect(hear(s, 'lise')).toBe(liseLine(1));
    v.discount = true; expect(hear(s, 'maud')).toBe(maudLine(1, true)); v.discount = false; expect(hear(s, 'maud')).toBe(NEWS_LINES.maud.tenue);
    v.freeChests = 1; expect(hear(s, 'anselin')).toBe(anselinLine(1, 0)); v.freeChests = 0; expect(hear(s, 'anselin')).toBe(NEWS_LINES.anselin.tenue);
    v.event = 'fete_du_feu'; expect(hear(s, 'tobin')).toBe(EVENTS.fete_du_feu.text); v.event = null;
    v.marbles = [0, 1, 2, 3, 4]; expect(hear(s, 'tobin')).toBe(MARBLES_DONE); expect(hear(s, 'tobin')).toBe(NEWS_LINES.tobin.tenue);
    v.turn = Array.from({ length: 9 }, (_, t) => t).find((t) => giftDoor(t) === 2)!; expect(hear(s, 'porte:2')).toContain(`${DOOR_GIFT} pièces`); expect(hear(s, 'bremond')).toContain(NEWS_LINES.bremond.tenue);
  });
  it('partie effacée : les nouvelles repartent de zéro', () => {
    const s = setup(); outcome.tenue(s); hear(s, 'maud'); s.p.resetProfile(); expect(s.p.village.news).toBeNull();
    s.talk.arrive(); outcome.perdue(s); expect(hear(s, 'maud')).toBe(NEWS_LINES.maud.perdue);
  });
  it('vouvoiement partout, sauf Tobin ; valeurs inconnues écartées', () => {
    for (const [who] of WHERE) for (const k of ISSUES) { const tu = /(^|[^\p{L}])(tu|te|toi|ton|ta|tes)([^\p{L}]|$)/iu, l = NEWS_LINES[who][k]; if (who === 'tobin') expect(l).not.toMatch(/vous/i); else expect(l).not.toMatch(tu); }
    for (const news of ['gagnée', 3, undefined]) expect(cleanSave({ village: { news } }).village.news).toBeNull();
    expect(cleanSave({ village: { event: null } }).village.news).toBeNull(); expect(cleanSave({ village: { news: 'perdue' } }).village.news).toBe('perdue');
  });
});

describe('sauvegarde du village', () => {
  it('aller-retour, et données abîmées écartées', () => {
    const { p, store } = setup(); p.prepare('foyer'); p.sharpen(2); p.accept('souffle'); p.marble(3); p.marble(1); expect(loadSave(store).village).toEqual(p.village); expect(p.village.marbles).toEqual([1, 3]);
    const { village } = cleanSave({ village: { boons: ['fil3', 'fil1', 'eau', 'eau', 'triche'], used: ['puits', 'x', 4], contract: 'riche', marbles: [0, 0, 9, 'a'], turn: -4 } });
    expect(village).toMatchObject({ boons: ['fil3', 'eau'], used: ['puits'], contract: null, marbles: [0], turn: 0 });
    // Une sauvegarde d'avant le village vivant reste valable.
    expect(cleanSave({ gold: 12, village: { event: null, freeChests: 1 } }).village).toMatchObject({ freeChests: 1, boons: [], marbles: [] });
  });
});

describe('plan', () => {
  it('chaque point d’interaction s’atteint à pied', () => {
    const s = solids(); s.seal(); const at = new THREE.Vector3();
    const spots: [string, readonly [number, number], number][] = [
      ['puits', [WELL.x, WELL.z], 2.5], ['foyer', [HEARTH.x, HEARTH.z], 3.35], ['enclume', local(SMITHY, 0.9, 1.7), 1.5], ['mannequin', [MANNEQUIN.x, MANNEQUIN.z], MANNEQUIN.reach], ['tableau', local(BOARD, -0.7, 0.6), 1.7],
      ...BENCHES.map((b, i) => [`banc ${i}`, b, 1.15] as [string, readonly [number, number], number]), ...HOUSES.map((_h, i) => [`porte ${i}`, doorstep(i), 1.5] as [string, readonly [number, number], number]), ...MARBLES_AT.map((b, i) => [`bille ${i}`, b, 1.7] as [string, readonly [number, number], number]),
    ];
    for (const [name, [x, z], r] of spots) {
      let ok = false;
      for (let a = 0; a < 24 && !ok; a++) for (const k of [0.6, 0.9]) { at.set(x + Math.sin(a * 0.262) * r * k, 0, z + Math.cos(a * 0.262) * r * k); const px = at.x, pz = at.z; s.push(at, 0.36); if (Math.hypot(at.x - px, at.z - pz) < 1e-3) ok = true; }
      expect(ok, name).toBe(true);
    }
    for (const [x, z] of BENCHES) { const [sx, sz] = local({ x, z, ry: benchTurn(x, z) }, 0, 0.64); at.set(sx, 0, sz); s.push(at, 0.36); expect(Math.hypot(at.x - sx, at.z - sz)).toBeLessThan(0.03); }
    // Aucune bille dans un mur ou un tonneau.
    for (const [i, [x, z]] of MARBLES_AT.entries()) { at.set(x, 0, z); s.push(at, 0.08); expect(Math.hypot(at.x - x, at.z - z), `bille ${i}`).toBeLessThan(1e-3); for (const [bx, bz] of BARRELS) expect(Math.hypot(bx - x, bz - z)).toBeGreaterThan(0.45); }
  });
  it('le mannequin se détache depuis l’arrivée, tourné vers elle', () => {
    /** Cap vu de l'arrivée et demi-largeur apparente. */
    const cap = ([x, z]: readonly [number, number], half: number) => ({ a: Math.atan2(x - spawn.x, spawn.z - z), h: half / Math.hypot(x - spawn.x, z - spawn.z) });
    const me = cap([MANNEQUIN.x, MANNEQUIN.z], 0.33), mast: [number, number] = [6.6, 6.4];
    for (const [name, o] of [['mât', cap(mast, 0.075)], ['poteau', cap(local(SMITHY, SMITHY.w / 2, SMITHY.d / 2), 0.15)], ['Maud', cap(NPC_AT.maud, 0.36)]] as const) expect(Math.abs(me.a - o.a), name).toBeGreaterThan(me.h + o.h);
    expect(Math.sin(MANNEQUIN.ry - Math.atan2(spawn.x - MANNEQUIN.x, spawn.z - MANNEQUIN.z))).toBeCloseTo(0, 5); expect(Math.cos(MANNEQUIN.ry)).toBeGreaterThan(0);
  });
  it('le passage vers Maud et l’enclume reste libre, chacune garde son appui', () => {
    const s = solids(); s.seal(); const anvil = local(SMITHY, 0.9, 1.7), spots: Record<string, [readonly [number, number], number]> = { maud: [NPC_AT.maud, 2.6], enclume: [anvil, 1.5], mannequin: [[MANNEQUIN.x, MANNEQUIN.z], MANNEQUIN.reach] };
    /** Même choix que `Interactor` : le plus proche, à portée. */
    const near = (p: THREE.Vector3) => Object.entries(spots).map(([id, [[x, z], r]]) => ({ id, d: Math.hypot(x - p.x, z - p.z), r })).filter((o) => o.d <= o.r).sort((a, b) => a.d - b.d)[0]?.id;
    for (const [from, id] of [[spawn, 'enclume'], [spawn, 'maud'], [spawn, 'mannequin'], [new THREE.Vector3(6, 0, -1.5), 'enclume'], [new THREE.Vector3(6, 0, -1.5), 'maud'], [new THREE.Vector3(6, 0, -1.5), 'mannequin']] as const) {
      const at = from.clone().setY(0), [x, z] = spots[id]![0], far = Math.hypot(x - at.x, z - at.z), step = 0.07; let n = 0;
      while (near(at) !== id && n < 2000) { const d = Math.hypot(x - at.x, z - at.z); at.x += ((x - at.x) / d) * step; at.z += ((z - at.z) / d) * step; s.push(at, 0.36); n++; }
      // Tout droit vers la cible, un détour d'un pas ou deux au plus.
      expect(n * step, `${id} depuis ${from.x},${from.z}`).toBeLessThan(far + 1.5);
    }
  });
});

describe('arc', () => {
  it('seul l’arc se déforme : la flèche encochée partage sa géométrie avec celles qui volent', () => {
    const { ctx } = fakeWorld(), made = new Map<string, THREE.BufferGeometry>();
    const spawn = ctx.assets.spawn.bind(ctx.assets);
    ctx.assets.spawn = (id) => { const m = spawn(id), g = made.get(id) ?? new THREE.BoxGeometry(0.02, 1, 0.02); made.set(id, g); m.root.add(new THREE.Mesh(g)); return m; };
    new ViewModel(ctx).setHero('sifa');
    for (const id of ['w_arc', 'w_fleche']) expect(made.get(id)!.morphAttributes['position']).toBeUndefined();
  });
  it('l’arc planté au décor garde sa géométrie, celui qu’on tient a la sienne ; elles partent ensemble', () => {
    const g = new THREE.BoxGeometry(0.02, 1, 0.02), held = (): THREE.Mesh => { const m = new THREE.Mesh(g); bowFlex(m)(0.5); return m; }, planted = new THREE.Mesh(g), a = held(), b = held();
    expect(planted.geometry.morphAttributes['position']).toBeUndefined(); expect(a.geometry).not.toBe(g); expect(b.geometry).toBe(a.geometry); expect(a.geometry.morphAttributes['position']).toHaveLength(1); expect(a.morphTargetInfluences).toEqual([0.5]); expect(a.geometry.getAttribute('position')).toBe(g.getAttribute('position'));
    bowFlex(a)(1); expect(a.geometry).toBe(b.geometry); let gone = 0; a.geometry.addEventListener('dispose', () => { gone++; }); g.dispose(); expect(gone).toBe(1); expect(held().geometry).not.toBe(a.geometry);
  });
  it('la corde part de la main et rejoint les branches ployées', () => {
    const d = new THREE.Vector3(); expect(isString(0, NOCK.y, NOCK.rest)).toBe(true); flexAt(0, NOCK.y, NOCK.rest, d); expect(d.z).toBeCloseTo(NOCK.draw, 2);
    flexAt(0, 0.05, 0, d); expect(d.length()).toBe(0); flexAt(0, 0.7, 0.1, d); expect(d.z).toBeGreaterThan(0.1); expect(d.y).toBeLessThan(0);
  });
});
