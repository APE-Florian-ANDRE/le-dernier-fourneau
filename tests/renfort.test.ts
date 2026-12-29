/** Mathurin près du héros : il retient, on frappe. Personne ne vient : le coup est pour lui, et à la seconde chute il ne se relève pas. */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { ORIGIN } from '../src/core/route';
import type { FoeKind, NightPlace } from '../src/core/types';
import { Companion, createFoes, type HoldNews } from '../src/foes';
import { HOLD } from '../src/foes/specs';
import type { Foes } from '../src/foes/system';
import { askers } from '../src/game/logis';
import { createGameProgress } from '../src/game/progress';
import { HOLDS } from '../src/game/renfort';
import { createRoadLife } from '../src/game/road';
import { PLACES_OF } from '../src/game/road/mathurin';
import { cleanTale, guestDue, SIDE, sideDue, taleLines, type Doux } from '../src/game/tale';
import { voicesOf } from '../src/game/veillee';
import { NIGHTS, VIGIL_SPEC } from '../src/foes';
import { bareLevel, PLANS } from '../src/world/plans';
import { fakeWorld, flatLevel, MemoryStore } from './aide';

type Unit = Foes['units'][number];
const field = async (place: NightPlace = 'forge', frail = false) => {
  const { ctx } = fakeWorld(7), level = bareLevel(ctx, await PLANS[place]()), foes = createFoes(ctx) as Foes, [ox, oz] = ORIGIN[place], news: HoldNews[] = [], hero = ctx.player();
  ctx.level = () => level; ctx.foes = () => foes; const at = level.spawn.position; hero.position.copy(at); (hero as { eye: THREE.Vector3 }).eye = new THREE.Vector3(at.x, 1.6, at.z); hero.receiveHit = () => 'ignored';
  const mate = new Companion(ctx, (w) => { news.push(w); }); mate.start(frail); let t = 0;
  const run = (s: number, each?: () => void): void => { for (let i = Math.round(s * 30); i > 0; i--) { t += 1 / 30; foes.update(1 / 30, t); mate.step(1 / 30, t); each?.(); } };
  const add = (kind: FoeKind = 'piocheur', dx = 4): Unit => foes.spawn(kind, new THREE.Vector3(at.x + dx, 0, at.z - 3)) as Unit;
  const hit = (f: Unit, source: 'hero' | 'arsenal' = 'hero', amount = 1): number => f.takeHit({ amount, dir: 'left', kind: 'light', point: f.position.clone(), push: new THREE.Vector3(), source });
  /** Jusqu'à ce qu'il en tienne un. */ const until = (ok: () => boolean, max = 40): boolean => { for (let s = 0; s < max * 5; s++) { if (ok()) return true; run(0.2); } return ok(); };
  return { ctx, level, foes, hero, mate, news, run, add, hit, until, ox, oz };
};

describe('la prise', () => {
  it('il retient un Sourd près du héros, qui ne bouge plus ; le frapper le délivre', async () => {
    const w = await field(), f = w.add(); expect(w.foes.list).toHaveLength(1); expect(w.until(() => w.mate.held === f)).toBe(true); expect(w.news).toEqual(['tient']); expect(f.state).toBe('stagger');
    const p = f.position.clone(); w.run(1); expect(f.position.distanceTo(p)).toBeLessThan(0.4); expect(w.mate.position.distanceTo(f.position)).toBeLessThan(1.6);
    w.hit(f, 'arsenal'); w.run(0.1); expect(w.mate.held).toBe(f); w.hit(f); w.run(0.1); expect(w.mate.held).toBeNull(); expect(w.mate.left).toBe(HOLD.strength); expect(w.mate.fit).toBe(true);
    w.run(HOLD.every - 1); expect(w.news).toHaveLength(1); expect(w.until(() => w.mate.held !== null)).toBe(true);
  });
  it('un Sourd abattu entre ses mains ne lui coûte rien', async () => { const w = await field(), f = w.add(); w.until(() => w.mate.held === f); w.hit(f, 'arsenal', 1e5); w.run(0.1); expect(w.mate.held).toBeNull(); expect(w.mate.left).toBe(HOLD.strength); });
  it('ni chef, ni lourd, ni bête, ni élite, ni homme aux mains vides', async () => {
    const w = await field(); w.add('enclume'); w.add('fouisseur', 5); w.add('bouclier', -4); w.add('sonneur', 6); w.foes.spawn('piocheur', w.hero.position.clone(), 1, 'cuirasse'); w.foes.guest(1); w.run(30); expect(w.news).toEqual([]); expect(w.mate.left).toBe(HOLD.strength);
  });
  it('trois fois seul : il saigne, puis s’en va par une porte', async () => {
    const w = await field(), f = w.add(); expect(w.until(() => w.news.includes('part'), 120)).toBe(true); expect(w.news.filter((n) => n !== 'tient')).toEqual(['saigne', 'part']); expect(f.alive).toBe(true); expect(w.mate.fit).toBe(false);
    const was = w.news.length; w.run(HOLD.leave + 2); expect(w.mate.state).toBe('loin'); expect(w.news).toHaveLength(was);
  });
  it('déjà tombé une fois, il reste au sol', async () => { const w = await field('forge', true); w.add(); expect(w.until(() => w.news.includes('tombe'), 120)).toBe(true); const p = w.mate.position.clone(); w.run(20); expect(w.mate.state).toBe('couche'); expect(w.mate.position.distanceTo(p)).toBe(0); });
  it.each(Object.keys(PLANS) as NightPlace[])('%s : il suit le héros sans jamais le pousser ni se perdre', async (place) => {
    const w = await field(place), g = Object.values(w.level.gates).flat()[0]!; const to = g.clone(); w.level.resolve(to, 0.5); w.hero.position.copy(to); const was = to.clone(); w.run(35);
    expect(w.hero.position.distanceTo(was)).toBe(0); expect(Math.hypot(w.mate.position.x - to.x, w.mate.position.z - to.z)).toBeLessThan(HOLD.follow + 2); expect(Math.hypot(w.mate.position.x - to.x, w.mate.position.z - to.z)).toBeGreaterThan(HOLD.room - 0.1);
  });
  it('à l’aube il salue ; la nuit quittée, il n’en reste rien', async () => {
    const w = await field(); const n = w.ctx.scene.children.length; w.ctx.bus.emit('night:won', {}); expect(w.mate.state).toBe('salue'); w.run(1); w.mate.stop(); expect(w.ctx.scene.children.length).toBe(n - 1); w.ctx.bus.emit('night:won', {}); expect(w.mate.state).toBe('loin'); w.run(1);
  });
});

describe('quand il propose', () => {
  const dit = (o: Partial<Doux> = {}): Doux => ({ step: 'dit', did: 1, turn: 4, ...o });
  it('deux tours après avoir choisi, trois nuits tenues ; un tour sur deux, plus rarement s’il est blessé, plus jamais ensuite', () => {
    expect([4, 5, 6, 7].map((t) => sideDue(dit(), 3, t))).toEqual([false, false, true, true]); expect(sideDue(dit(), SIDE.won - 1, 9)).toBe(false); expect(sideDue(undefined, 5, 9)).toBe(false); expect(sideDue({ step: 'epargne', turn: 1 }, 5, 9)).toBe(false);
    expect([6, 7, 8].map((t) => sideDue(dit({ avec: 6 }), 5, t))).toEqual([false, false, true]); expect([8, 9, 10].map((t) => sideDue(dit({ avec: 6, chutes: 1 }), 5, t))).toEqual([false, false, true]); expect(sideDue(dit({ avec: 6, chutes: 2 }), 5, 30)).toBe(false);
    expect(guestDue(dit({ did: 2, avec: 5 }), 5, 5)).toBe(false); expect(guestDue(dit({ did: 2 }), 5, 5)).toBe(true); expect(guestDue(dit({ did: 2, chutes: 2 }), 5, 5)).toBe(false); expect(askers({ doux: dit({ chutes: 2 }) }, 5)).not.toContain('mathurin'); expect(askers({ doux: dit() }, 5)).toContain('mathurin');
  });
  it('la partie le retient, et rien de faux n’y entre', () => {
    const d = dit({ avec: 6, tenues: 2, chutes: 1 }); expect(cleanTale({ doux: d }).doux).toEqual(d); expect(cleanTale({ doux: dit() }).doux).toEqual(dit()); expect(cleanTale({ doux: { ...dit(), chutes: 7, tenues: 'x' } }).doux).toEqual(dit());
  });
  const road = (doux: Doux, turn = 8, won = 4) => {
    const { ctx } = fakeWorld(), level = flatLevel(60), p = createGameProgress(ctx, new MemoryStore()), spots = new Map<string, unknown>(), said: { text: string; choices?: string[]; onChoice?: (i: number) => void }[] = [], notes: string[] = []; level.id = 'chemin'; level.road = { show: (id: string, at: unknown) => { spots.set(id, at); } } as never; ctx.level = () => level; ctx.won = () => won;
    ctx.bus.on('village:note', (e) => { notes.push(e.title); }); p.profile.nightsWon = won; p.village.road.turn = turn; (p.village as { turn: number }).turn = turn; p.village.tale.doux = doux;
    const life = createRoadLife({ ctx, progress: p, band: () => ({}) as never, open: (d: never) => { said.push(d); } } as never); return { ctx, p, life, spots, said, notes, talk: () => { life.use('passant:mathurin'); return said.at(-1)!; } };
  };
  it('le faire venir, ou non ; il ne le demande qu’en montant vers une nuit ordinaire', () => {
    const w = road(dit({ did: 2 })); w.life.enter(NIGHTS[3]!, 'village'); expect(w.spots.get('passant:mathurin')).toEqual(PLACES_OF.wait); const d = w.talk(); expect(d.choices).toEqual(['Lui faire signe de venir', 'Lui faire signe de rester']); expect(w.p.beside).toBe(false); expect(w.p.maybeBeside).toBe(true);
    d.onChoice!(1); expect(w.p.beside).toBe(false); expect(w.talk().choices).toBeUndefined(); w.life.enter(NIGHTS[3]!, 'village'); w.talk().onChoice!(0); expect(w.p.beside).toBe(true); expect(w.p.guest).toBe(false); expect(w.p.bring()).toBe(false); expect(w.talk().text).toMatch(/entendu/); w.life.enter(NIGHTS[3]!, 'village'); expect(w.spots.get('passant:mathurin')).toBeNull();
    // Refusé, il reprend son affaire ordinaire.
    const keep = road(dit()); keep.life.enter(NIGHTS[3]!, 'village'); keep.talk().onChoice!(1); expect(keep.talk().choices).toHaveLength(2); expect(keep.said.at(-1)!.text).toMatch(/emmener marcher/);
    for (const goal of [VIGIL_SPEC, null]) { const v = road(dit()); v.life.enter(goal, 'village'); expect(v.talk().text).not.toMatch(/Il retiendra/); }
    const hurt = road(dit({ avec: 2, chutes: 1 })); hurt.life.enter(NIGHTS[3]!, 'village'); expect(hurt.talk().text).toMatch(/ne se relèvera pas/);
  });
  it('sa nuit laisse une trace, bonne ou mauvaise', () => {
    const w = road(dit({ avec: 8 })), m = w.p.profile.matter, sum = (): number => m.fer + m.cuir + m.resine, was = sum(); w.p.startRun('brenna'); w.p.holds('aube'); expect(sum()).toBe(was + 2); expect(w.p.village.tale.doux!.tenues).toBe(1); expect(w.notes.at(-1)).toBe(HOLDS.aube[0]);
    const say = (): string => voicesOf({ tale: w.p.village.tale, chosen: {}, hero: 'oric', vigil: 0 }).find((v) => v.who === 'odile')!.text; expect(say()).toMatch(/souriait/); w.p.holds('part'); expect(w.p.village.tale.doux!.chutes).toBe(1); expect(taleLines(w.p.village.tale, 8, 'oric').find((l) => l.title === 'Les mains vides')!.text).toMatch(/tombé une fois/);
    w.p.holds('tombe'); expect(w.p.village.tale.doux!.chutes).toBe(2); expect(say()).toMatch(/resté là-haut/); w.life.enter(NIGHTS[3]!, 'village'); expect(w.spots.get('passant:mathurin')).toBeNull(); expect(w.p.offersHold).toBe(false);
    const other = road(dit({ avec: 7 })); other.p.holds('tombe'); expect(other.p.village.tale.doux!.chutes).toBeUndefined();
  });
});
