/** Le conseil : un tas de bois, sept cailloux, deux personnes à convaincre, et un vote que l'on peut perdre. */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { FolkId, Ui } from '../src/core/types';
import { cleanCouncil, COUNCIL, councilLine, councilOpen, councilWord, leanings, leanOf, pebbles, VOTE, VOTERS, wooded, woodOf, type Wood } from '../src/game/conseil';
import { CONTRACTS } from '../src/game/errands';
import { FLAMBEE, Flambee } from '../src/game/flambee';
import { closeness, FOLK } from '../src/game/lien';
import { modelsOf } from '../src/game/places';
import { loadSave } from '../src/game/profile';
import { createGameProgress } from '../src/game/progress';
import { VillageTalk } from '../src/game/village';
import { createVillage } from '../src/world/village';
import { COUNCIL_AT, councilModels, councilSolids } from '../src/world/village/conseil';
import { BENCHES, doorstep, HOUSES, MARBLES_AT, NPC_AT, solids } from '../src/world/village/plan';
import { ROUTINE } from '../src/world/village/routine';
import { fakeWorld, flatLevel, MemoryStore } from './aide';
import { realModels } from './modeles';

interface Said { speaker: string; text: string; choices?: string[]; onChoice?: (i: number) => void }
const count = (lot: number): number => FOLK.filter((w) => leanings(lot)[w] === 0).length;
/** Une partie où tant de personnes penchent pour le feu d'en haut. */
const lotOf = (up: number): number => { for (let l = 1; ; l++) if (count(l) === up) return l; };
function game(up = 4, won: number = COUNCIL.from, store = new MemoryStore()) {
  const { ctx } = fakeWorld(), said: Said[] = [], notes: { title: string; line: string }[] = [], level = flatLevel(400); ctx.level = () => level; ctx.won = () => won;
  const p = createGameProgress(ctx, store); p.profile.nightsWon = won; Object.assign(p.village, { lot: lotOf(up) }); p.profile.gold = 100; p.takeRisen(); ctx.bus.on('village:note', (e) => { notes.push(e); });
  const ui = { show: (s: string, d?: unknown) => { if (s === 'dialog') said.push(d as Said); } } as unknown as Ui, talk = new VillageTalk(ctx, p, ui, () => undefined, () => undefined);
  const last = (): Said => said.at(-1)!, pick = (t: string): void => { const i = last().choices!.indexOf(t); expect(i, `${t} dans ${last().choices!.join(', ')}`).toBeGreaterThanOrEqual(0); last().onChoice!(i); };
  const help = (...who: FolkId[]): void => { p.village.tale.lien = { ...p.village.tale.lien, dons: Object.fromEntries(who.map((w) => [w, 1])) }; }, lean = (w: Wood): FolkId[] => FOLK.filter((f) => p.leaning(f) === w);
  const ask = (who: FolkId): void => { talk.use(who); pick(who === 'tobin' ? VOTE.aboutTobin : VOTE.about); }, turn = (who: FolkId): void => { ask(who); pick(who === 'tobin' ? VOTE.turnTobin : VOTE.turn); };
  const vote = (w: Wood): void => { talk.use('conseil'); pick(VOTE.choices[w]); const n = said.length; talk.rise(1); expect(said.length).toBe(n); talk.use('conseil'); expect(said.length).toBe(n); talk.rise(COUNCIL.count); }, next = (): void => { (p.village as { turn: number }).turn++; p.comeHome(); };
  return { ctx, p, talk, said, notes, last, pick, help, lean, ask, turn, vote, next, store };
}

describe('les avis de chacun', () => {
  it('quatre ou cinq d’un côté, toujours les mêmes dans une partie, et chacun peut pencher des deux côtés', () => {
    const sides = new Set<string>(); let up = 0; for (let l = 1; l <= 600; l++) { expect(leanings(l)).toEqual(leanings(l)); expect([1, 2, 4, 5]).toContain(count(l)); if (count(l) > 3) up++; for (const w of FOLK) sides.add(`${w}${leanings(l)[w]}`); }
    expect(sides.size).toBe(12); expect(up).toBeGreaterThan(240); expect(up).toBeLessThan(360);
  });
  it('sept cailloux : jamais d’égalité, et deux personnes convaincues suffisent toujours à renverser le vote', () => {
    for (let l = 1; l <= 200; l++) {
      const few: Wood = count(l) > 3 ? 1 : 0, foes = FOLK.filter((w) => leanings(l)[w] !== few).slice(0, 2), alone = pebbles({ turn: 0, vote: few }, l), two = pebbles({ turn: 0, vote: few, swayed: foes }, l);
      expect(alone[0] + alone[1]).toBe(7); expect(alone[few]).toBeLessThan(4); expect(two[few]).toBeGreaterThan(3);
    }
    expect(pebbles({ turn: 0 }, 3)).toEqual([0, 0]);
  });
  it('les textes suivent les règles de la maison', () => {
    for (const t of JSON.stringify([VOTE, VOTERS]).match(/"[^"]+"/g)!) { expect(t).not.toMatch(/[—–']/); expect(t).not.toMatch(/\d/); }
    expect(VOTE.tally).toHaveLength(8);
  });
});

describe('au village', () => {
  it('pas avant la troisième nuit ; ensuite on l’annonce une fois, la table paraît, et le journal le garde', () => {
    const early = game(4, COUNCIL.from - 1); expect(early.p.voting).toBe(false); expect(early.p.table).toBeNull(); early.talk.use('lise'); expect(early.last().choices).not.toContain(VOTE.about);
    const g = game(); expect(g.p.table).toEqual([0, 0]); for (let i = 0; i < 40; i++) g.talk.rise(10); expect(g.notes.filter((n) => n.title === VOTE.title)).toHaveLength(1); expect(g.p.tale().find((l) => l.title === VOTE.title)).toMatchObject({ text: VOTE.open, state: 'encours' });
  });
  it('chacun dit son avis ; aidé, il suit ; sinon il refuse, et l’on n’a que deux essais', () => {
    const g = game(4), [a, b, c] = g.lean(0); g.help(a!); g.ask(a!); expect(g.last().text).toBe(VOTERS[a!].lean[0]); g.turn(a!); expect(g.last().text).toBe(VOTERS[a!].yes); expect(g.p.leaning(a!)).toBe(1); g.ask(a!); expect(g.last().text).toBe(VOTERS[a!].with);
    g.turn(b!); expect(g.last().text).toBe(VOTERS[b!].no); expect(g.p.leaning(b!)).toBe(0); g.ask(b!); expect(g.last().text).toContain(VOTERS[b!].no); expect(g.last().choices).toEqual([VOTE.back]);
    g.help(a!, c!); g.ask(c!); expect(g.last().text).toContain(VOTE.tired); expect(g.p.sway(c!)).toBeNull(); expect(closeness({ quests: {}, chosen: {}, lien: g.p.village.tale.lien! }, c!)).toBeGreaterThanOrEqual(COUNCIL.need);
  });
  it('refuser la parole de quelqu’un, c’est perdre son caillou', () => {
    const g = game(4), [a] = g.lean(0); g.help(a!); g.p.village.tale.lien!.non = [a!]; expect(g.p.sway(a!)).toBe(false);
  });
  it('avec la majorité, c’est réglé tout de suite ; la table reste jusqu’au retour suivant', () => {
    const g = game(5); g.talk.use('conseil'); for (const r of VOTE.rules) expect(g.last().text).toContain(r); g.pick(VOTE.choices[2]); expect(g.notes.at(-1)!.line).toBe(VOTE.listen); expect(g.p.voting).toBe(true);
    g.vote(0); expect(g.last().text).toContain(VOTE.tally[6]); expect(g.last().choices).toEqual([VOTE.bow]); expect(g.p.wood).toBe(0); expect(g.p.table).toEqual([6, 1]); expect(g.p.force()).toBe(false); expect(g.p.drop(1)).toBeNull();
    g.talk.use('conseil'); expect(g.notes.at(-1)!.line).toBe(VOTE.done); g.next(); expect(g.p.table).toBeNull(); expect(g.p.wood).toBe(0);
  });
  it('contre l’avis des autres, on perd ; on peut s’incliner, ou passer outre et le payer', () => {
    const g = game(4); g.vote(1); expect(g.last().text).toContain(VOTE.lost); expect(g.last().text).toContain(VOTE.price); g.pick(VOTE.bow); expect(g.p.wood).toBe(0); g.p.accept('parades'); expect(g.p.avisGold('parades')).toBe(CONTRACTS.parades.gold);
    expect(g.p.force()).toBe(true); expect(g.p.wood).toBe(1); expect(g.p.avisGold('parades')).toBe(Math.round(CONTRACTS.parades.gold * 0.75)); expect(g.p.tale().find((l) => l.title === VOTE.title)!.text).toContain(VOTE.against); expect(g.p.force()).toBe(false);
    const h = game(4); h.vote(1); h.pick(VOTE.force[1]); expect(h.notes.at(-1)).toMatchObject({ title: VOTE.forced }); const late = game(4); late.vote(1); late.next(); expect(late.p.force()).toBe(false);
  });
  it('deux amis convaincus renversent le vote', () => {
    const g = game(4), [a, b] = g.lean(0); g.help(a!, b!); g.turn(a!); g.turn(b!); g.vote(1); expect(g.last().text).toContain(VOTE.goes[1]); expect(g.last().choices).toEqual([VOTE.bow]); expect(g.p.table).toEqual([2, 5]);
  });
});

describe('ce que le bois change', () => {
  const decided = (w: Wood) => { const g = game(w ? 1 : 5), was = { forge: g.p.shop()[0]!.price, chest: g.p.chestPrice() }; g.vote(w); return { g, was }; };
  it('en haut : forge et coffres plus chers, répits plus longs ; dans les maisons, l’inverse', () => {
    const up = decided(0), home = decided(1); expect(up.g.p.shop()[0]!.price).toBeGreaterThan(up.was.forge); expect(up.g.p.chestPrice()).toBeGreaterThan(up.was.chest); expect(home.g.p.shop()[0]!.price).toBeLessThan(home.was.forge); expect(home.g.p.chestPrice()).toBeLessThan(home.was.chest);
    up.g.p.startRun('brenna'); expect(up.g.p.mods().respite).toBeCloseTo(COUNCIL.respite[0]); expect(up.g.p.table).toBeNull(); home.g.p.startRun('brenna'); expect(home.g.p.mods().respite).toBeCloseTo(COUNCIL.respite[1]);
    const none = game(); none.p.startRun('brenna'); expect(none.p.mods().respite).toBe(1); expect(wooded(none.p.mods(), undefined)).toBe(none.p.mods());
  });
  it('près du feu, le répit rend un dixième de la vie, pas plus, et seulement pendant le répit', () => {
    const { ctx } = fakeWorld(), level = flatLevel(), notes: string[] = [], hero = { alive: true, hp: 40, position: new THREE.Vector3(1, 0, 0), heal(n: number) { this.hp += n; } }; level.interactables.push({ id: 'feu', label: '', position: new THREE.Vector3(), radius: 3 });
    ctx.level = () => level; ctx.player = () => hero as never; const max = ctx.stats().maxHp, f = new Flambee(ctx), run = (s: number): void => { for (let i = 0; i < s * 60; i++) f.step(1 / 60); }; hero.hp = max * 0.4; ctx.bus.on('village:note', (e) => { notes.push(e.title); });
    f.start(false); ctx.bus.emit('wave:end', { index: 0 }); run(5); expect(hero.hp).toBeCloseTo(max * 0.4); f.start(true); run(5); expect(hero.hp).toBeCloseTo(max * 0.4);
    ctx.bus.emit('wave:end', { index: 0 }); expect(notes).toEqual([VOTE.fire]); hero.position.x = 9; run(3); expect(hero.hp).toBeCloseTo(max * 0.4); expect(f.lit).toBe(true); hero.position.x = 1; run(FLAMBEE.over + 3); expect(hero.hp).toBeCloseTo(max * (0.4 + FLAMBEE.share)); expect(f.lit).toBe(false);
    ctx.bus.emit('wave:end', { index: 1 }); expect(notes).toHaveLength(1); ctx.bus.emit('wave:start', { index: 2, total: 3, title: '', line: '' }); run(3); expect(hero.hp).toBeCloseTo(max * (0.4 + FLAMBEE.share)); f.stop(); ctx.bus.emit('wave:end', { index: 2 }); expect(f.lit).toBe(false);
  });
  it('Lise et Brémond en reparlent une fois chacun, selon ce qui s’est passé', () => {
    const texts = new Set<string>(); for (const c of [{ turn: 1, vote: 0, out: 0 }, { turn: 1, vote: 1, out: 1 }, { turn: 1, vote: 1, out: 0, forced: true }] as const) for (const w of ['lise', 'bremond'] as const) { const x = { ...c }; texts.add(councilWord(x, w)!); expect(councilWord(x, w)).toBeNull(); }
    expect(texts.size).toBe(6); expect(councilWord({ turn: 1 }, 'lise')).toBeNull(); expect(councilWord({ turn: 1, vote: 0, out: 0 }, 'maud')).toBeNull();
  });
  it('la sauvegarde le garde, et refuse ce qui n’a pas de sens', () => {
    const g = game(4), [a] = g.lean(0); g.help(a!); g.turn(a!); g.vote(1); const back = loadSave(g.store).village.tale.conseil!; expect(back).toEqual(g.p.village.tale.conseil); expect(leanOf(back, g.p.village.lot, a!)).toBe(1); expect(councilOpen(back, 5)).toBe(false);
    for (const bad of [null, 3, {}, { turn: -1 }, { turn: 0.5 }]) expect(cleanCouncil(bad)).toBeNull();
    expect(cleanCouncil({ turn: 2, tries: ['lise', 'x', 'maud', 'odile'], swayed: ['odile', 'maud'], vote: 1, forced: true })).toEqual({ turn: 2, tries: ['maud', 'lise'], swayed: ['maud'] }); expect(cleanCouncil({ turn: 2, vote: 1, out: 1, forced: true, said: ['lise'] })).toEqual({ turn: 2, vote: 1, out: 1, said: ['lise'] });
    expect(councilLine(undefined)).toBeNull(); expect(woodOf({ turn: 1, vote: 1, out: 0, forced: true })).toBe(1);
  });
});

describe('la table', () => {
  it('elle est à l’écart de tout le monde, et l’on en fait le tour', () => {
    for (const [x, z] of [...Object.values(NPC_AT), ...Object.values(ROUTINE).flatMap((r) => r.map((s) => s.at)), ...HOUSES.map((_h, i) => doorstep(i)), ...BENCHES.map((b) => [b[0], b[1]] as const), ...MARBLES_AT]) expect(Math.hypot(x - COUNCIL_AT.x, z - COUNCIL_AT.z), `${x} ${z}`).toBeGreaterThan(3);
    const s = solids(true, councilSolids()); s.seal(); for (let a = 0; a < 12; a++) { const p = new THREE.Vector3(COUNCIL_AT.x + Math.sin(a * 0.52) * 1.5, 0, COUNCIL_AT.z + Math.cos(a * 0.52) * 1.5), q = p.clone(); s.push(q, 0.35); expect(q.distanceTo(p)).toBeLessThan(0.02); }
  });
  it('les cailloux tombent un à un, autant que de voix, puis la table s’en va', async () => {
    const { ctx } = fakeWorld(); let n: [number, number] | null = [0, 0], fell = 0; ctx.won = () => 3; ctx.council = () => n; await realModels(ctx, [...modelsOf('village'), ...councilModels]); const spawn = ctx.assets.spawn.bind(ctx.assets), stones: THREE.Object3D[] = []; ctx.assets.spawn = (id) => { const m = spawn(id); if (id === 'p_caillou') stones.push(m.root); return m; };
    ctx.bus.on('village:act', (e) => { if (e.what === 'pebble') fell++; }); const l = await createVillage(ctx), seen = (): number => stones.filter((s) => s.visible).length; expect(l.interactables.some((i) => i.id === 'conseil')).toBe(true); expect(stones).toHaveLength(14); l.update(1 / 60, 1); expect(seen()).toBe(0);
    n = [3, 4]; let t = 1; const run = (s: number): void => { for (let i = 0; i < s * 60; i++) l.update(1 / 60, t += 1 / 60); }; run(0.5); expect(seen()).toBeLessThan(4); run(3); expect(seen()).toBe(7); expect(fell).toBe(7); expect(l.stale!()).toBe(false); for (const s of stones) expect(s.position.y).toBeLessThan(0.78);
    n = null; expect(l.stale!()).toBe(true); l.dispose(); stones.length = 0; n = [3, 4]; const again = await createVillage(ctx); expect(seen()).toBe(7); again.dispose(); n = null; const gone = await createVillage(ctx); expect(gone.interactables.some((i) => i.id === 'conseil')).toBe(false); gone.dispose();
  }, 60000);
});
