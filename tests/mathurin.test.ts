/** Mathurin : il entre les mains vides, se chauffe et s'en va. L'épargner ouvre une suite sur la route ; l'abattre laisse une marque. */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { ORIGIN } from '../src/core/route';
import type { HeroStats, LevelId, OutgoingHit, NightPlace, RoadSpot } from '../src/core/types';
import { createDirector, createFoes, NIGHTS } from '../src/foes';
import { GUEST } from '../src/foes/specs';
import type { Foes } from '../src/foes/system';
import { ArsenalKit } from '../src/game/arsenal/common';
import type { Band } from '../src/game/band';
import { createGameProgress } from '../src/game/progress';
import { createRoadLife, SPOTS } from '../src/game/road';
import { PLACES_OF } from '../src/game/road/mathurin';
import { surpriseOf } from '../src/game/surprises';
import { cleanTale, guestDue, LEAVES, SWAP, taleLines } from '../src/game/tale';
import * as road from '../src/world/chemin/plan';
import { bareLevel, PLANS } from '../src/world/plans';
import { fakeWorld, flatLevel, MemoryStore } from './aide';

type Unit = Foes['units'][number];
const PLACES = Object.keys(PLANS) as NightPlace[];
const world = async (place: NightPlace = 'forge') => {
  const { ctx } = fakeWorld(7), level = bareLevel(ctx, await PLANS[place]()), foes = createFoes(ctx) as Foes, [ox, oz] = ORIGIN[place];
  ctx.level = () => level; ctx.foes = () => foes; ctx.player().position.set(ox, 0, oz + 7); (ctx.player() as { eye: THREE.Vector3 }).eye = new THREE.Vector3(ox, 1.6, oz + 7); level.rule?.start();
  let t = 0; const run = (s: number, each?: () => void): void => { for (let i = Math.round(s * 30); i > 0; i--) { t += 1 / 30; each?.(); foes.update(1 / 30, t); } };
  return { ctx, level, foes, run };
};
const strike = (f: Unit, source: OutgoingHit['source'] = 'hero', amount = 1e5): number => f.takeHit({ amount, dir: 'left', kind: 'light', point: f.position.clone(), push: new THREE.Vector3(0, 0, -1), source, stagger: 1 });

describe('il ne se bat pas', () => {
  it.each(PLACES)('%s : il va au feu, s’y chauffe, et ressort une fois la vague tenue', async (place) => {
    const w = await world(place), u = w.foes.guest(1) as Unit, fire = w.foes.hearth()?.position ?? w.level.spawn.position; w.ctx.bus.on('foe:windup', () => { throw new Error('il attaque'); });
    expect(u).toMatchObject({ mild: true, alive: true }); expect(u.body.guise).toBe('n_mathurin'); expect(w.foes.aliveCount()).toBe(0); let fast = 0, s = 0; const from = u.position.clone();
    while (u.warmed < 0 && s < 90) { const p = u.position.clone(); w.run(0.5); fast = Math.max(fast, p.distanceTo(u.position) / 0.5); s += 0.5; }
    expect(s, 'secondes de marche').toBeLessThan(60); expect(from.distanceTo(u.position)).toBeGreaterThan(8); expect(fast).toBeLessThan(GUEST.walk * 1.35); expect(Math.hypot(u.position.x - fire.x, u.position.z - fire.z)).toBeLessThan(GUEST.near + 1.6);
    w.run(20); expect(u.alive).toBe(true); expect(u.warmed).toBeGreaterThan(15); const to = Math.atan2(fire.x - u.position.x, fire.z - u.position.z); expect(Math.cos(u.heading - to)).toBeGreaterThan(0.95);
    const spared: number[] = []; w.ctx.bus.on('foe:spared', ({ foe }) => { spared.push(foe.id); }); w.ctx.bus.emit('wave:end', { index: 1 }); w.ctx.bus.emit('wave:end', { index: 2 }); expect(spared).toEqual([u.id]); w.run(70); expect(w.foes.units).not.toContain(u);
  });
  it('seule la main du héros le blesse, et les armes seules ne le visent pas', async () => {
    const w = await world(), u = w.foes.guest(1) as Unit; expect(strike(u, 'arsenal')).toBe(0); expect(u.alive).toBe(true);
    expect(new ArsenalKit(w.ctx).nearest(u.position, 50, [], false)).toBeNull(); strike(u, 'hero', 1); expect(u.state).toBe('rout'); expect(strike(u)).toBeGreaterThan(0); expect(u.alive).toBe(false);
  });
  it('à l’aube il sort sans attendre, et son corps ne sert pas à un piocheur', async () => {
    const w = await world(), u = w.foes.guest(1) as Unit; w.foes.rout(); expect(u.leaving).toBe(true); w.foes.clear(); expect((w.foes.spawn('piocheur', new THREE.Vector3()) as Unit).body.guise).toBe('f_piocheur');
  });
});

describe('la nuit', () => {
  const night = async (won = 2, doux?: unknown) => {
    const w = await world(), p = createGameProgress(w.ctx, new MemoryStore()), notes: string[] = [], v = p.village as { turn: number }; w.ctx.bus.on('village:note', (e) => { notes.push(e.title); }); p.setHero('brenna'); p.profile.nightsWon = won; w.ctx.stats = (): HeroStats => p.stats();
    if (doux) p.village.tale.doux = doux as never; while (surpriseOf(v.turn, 3, 'brenna')?.wave === 1) v.turn++; p.startRun('brenna');
    return { ...w, p, notes, guest: (): Unit | undefined => w.foes.units.find((u) => u.mild), wave: (index: number, total = 3): void => { w.ctx.bus.emit('wave:start', { index, total, title: '', line: '' }); } };
  };
  it('il entre à la deuxième vague, après deux nuits tenues ; ni avant, ni en veille', async () => {
    const a = await night(1); a.wave(1); expect(a.guest()).toBeUndefined(); const b = await night(); b.wave(0); expect(b.guest()).toBeUndefined(); b.wave(1, 0); expect(b.guest()).toBeUndefined(); b.wave(1); expect(b.guest()).toBeDefined(); expect(b.notes).toEqual(['Les mains vides']);
  });
  it('il laisse sa vague à la quête surprise', async () => { const w = await night(), v = w.p.village as { turn: number }; while (surpriseOf(v.turn, 3, 'brenna')?.wave !== 1) v.turn++; w.wave(1); expect(w.guest()).toBeUndefined(); w.wave(2); expect(w.guest()).toBeDefined(); });
  it('la vague n’attend pas qu’il soit mort', async () => {
    const w = await night(), dir = createDirector(w.ctx); let ended = 0; w.ctx.bus.on('wave:end', () => { ended++; }); dir.start(NIGHTS[2]!); let t = 0;
    for (let i = 0; i < 9000 && !w.guest(); i++) { dir.update(0.1); w.foes.update(0.1, t += 0.1); for (const u of w.foes.units) if (u.alive && !u.mild) strike(u); } expect(w.guest()).toBeDefined(); const was = ended;
    for (let i = 0; i < 9000 && ended === was; i++) { dir.update(0.1); w.foes.update(0.1, t += 0.1); for (const u of w.foes.units) if (u.alive && !u.mild) strike(u); } expect(ended).toBe(was + 1); expect(w.p.village.tale.doux?.step).toBe('epargne');
  });
  it('épargné : il attendra sur le chemin ; abattu : la main reste lourde', async () => {
    const a = await night(); a.wave(1); a.ctx.bus.emit('wave:end', { index: 1 }); expect(a.p.village.tale.doux).toMatchObject({ step: 'epargne' }); expect(a.p.profile.traits).toEqual([]); a.wave(1); expect(a.foes.units.filter((u) => u.mild)).toHaveLength(1);
    const b = await night(); b.wave(1); strike(b.guest()!); expect(b.p.village.tale.doux).toMatchObject({ step: 'abattu' }); expect(b.p.profile.traits).toEqual(['main_lourde']); b.ctx.bus.emit('wave:end', { index: 1 }); expect(b.p.village.tale.doux!.step).toBe('abattu'); expect(b.notes.at(-1)).toBe('Trait : Main lourde');
  });
  it('redescendu, il repasse un tour sur deux et laisse de quoi forger', async () => {
    const d = { step: 'dit', did: 2, turn: 4 } as const; expect([4, 5, 6, 7].map((t) => guestDue(d, 3, t))).toEqual([false, true, false, true]); expect(guestDue({ ...d, did: 1 }, 5, 5)).toBe(false); expect(guestDue({ step: 'abattu', turn: 1 }, 5, 6)).toBe(false);
    const w = await night(3, { ...d, turn: -1 }), sum = (): number => Object.values(w.p.profile.matter).reduce((a, b) => a + b, 0), was = sum(); w.wave(1); expect(w.guest()).toBeDefined(); w.ctx.bus.emit('wave:end', { index: 1 }); expect(sum()).toBe(was + 2); expect(w.p.village.tale.doux!.step).toBe('dit'); expect(LEAVES).toHaveLength(3);
  });
});

interface Said { speaker: string; text: string; choices?: string[]; onChoice?: (i: number) => void }
function trip(masque?: 0 | 1 | 2) {
  const { ctx } = fakeWorld(), shown = new Map<RoadSpot, readonly [number, number] | null>(), said: Said[] = [], level = { ...flatLevel(400), id: 'chemin' as LevelId, road: { show: (id: RoadSpot, at: readonly [number, number] | null) => { shown.set(id, at); } } };
  ctx.level = () => level; ctx.won = () => 3; const p = createGameProgress(ctx, new MemoryStore()), v = p.village as { turn: number }; /* Deux nuits : il ne propose pas encore de monter (`renfort.test.ts`). */ p.profile.nightsWon = 2; p.village.road.turn = v.turn = 5; p.village.tale.doux = { step: 'epargne', turn: 4 }; if (masque !== undefined) p.village.tale.masque = masque;
  const foes = createFoes(ctx); ctx.foes = () => foes; const life = createRoadLife({ ctx, progress: p, band: () => ({ foes }) as unknown as Band, open: (d) => { said.push(d); } }), [ox, oz] = ORIGIN.chemin; ctx.player().position.set(ox, 0, oz + 26);
  const enter = (): void => { life.enter(NIGHTS[3]!, 'village'); for (let i = 1; i < 8; i++) { foes.update(1 / 60, i / 60); life.step(1 / 60, i / 60); } }, next = (): void => { life.leave(); foes.clear(); p.village.road.turn = ++v.turn; enter(); };
  const talk = (n = 1): Said => { for (let i = 0; i < n; i++) life.use('passant:mathurin'); return said.at(-1)!; }, units = (): number => foes.list.filter((f) => f.alive && SPOTS.foes.some(([x, z]) => Math.hypot(f.position.x - ox - x, f.position.z - oz - z) < 6)).length;
  const send = (i: number): void => { talk(3).onChoice!(i); }; enter(); return { p, tale: p.village.tale, shown, said, next, talk, send, units, at: () => shown.get('passant:mathurin') };
}
describe('sur la route', () => {
  it('il se souvient de ce que l’on a fait du masque', () => { const lines = ([undefined, 0, 1, 2] as const).map((m) => trip(m).talk(2).text); expect(new Set(lines).size).toBe(4); expect(lines[1]).toContain('brisé'); expect(lines[3]).toContain('manteau'); });
  it('on peut le faire attendre : il est là au tour suivant', () => { const j = trip(); expect(j.at()).toEqual(PLACES_OF.wait); j.send(3); expect(j.tale.doux!.step).toBe('epargne'); j.next(); expect(j.at()).toEqual(PLACES_OF.wait); expect(j.talk(3).choices).toHaveLength(4); });
  it('le portail : deux mesures contre une, jamais sans les avoir', () => {
    const j = trip(); j.send(0); expect(j.at()).toEqual(PLACES_OF.wait); expect(j.talk().choices).toBeUndefined(); j.next(); expect(j.at()).toEqual(PLACES_OF.gate); j.p.profile.matter = { fer: 5, cuir: 0, resine: 1 };
    j.talk().onChoice!(1); expect(j.p.profile.matter).toEqual({ fer: 5 - SWAP, cuir: 1, resine: 1 }); j.talk().onChoice!(3); expect(j.p.profile.matter.fer).toBe(3); j.talk().onChoice!(0); expect(j.p.profile.matter).toEqual({ fer: 3, cuir: 1, resine: 1 }); expect(j.said.at(-1)!.text).toContain('secoue la tête');
  });
  it('le chemin : il écarte les dormeurs au tour d’après, et seulement si on le lui demande', () => {
    const j = trip(); expect(j.units()).toBeGreaterThan(0); j.send(1); j.next(); expect(j.at()).toEqual(PLACES_OF.wait); j.talk().onChoice!(1); j.next(); expect(j.units()).toBeGreaterThan(0); j.talk().onChoice!(0); expect(j.talk().choices).toBeUndefined();
    j.next(); expect(j.units()).toBe(0); expect(j.shown.get('butin:bourse')).toEqual(SPOTS.alone); expect(j.talk().choices).toBeUndefined(); j.next(); expect(j.units()).toBeGreaterThan(0); expect(j.talk().choices).toHaveLength(2);
  });
  it('la mine : il s’en va ; et un mort n’attend personne', () => { const j = trip(); j.send(2); j.next(); expect(j.at()).toBeNull(); const k = trip(); k.tale.doux = { step: 'abattu', turn: 4 }; k.next(); expect(k.at()).toBeNull(); });
  it('ses places : au sol, hors des murs, à l’écart des autres', () => {
    const s = road.solids(); s.seal(); const others = [SPOTS.hughes, SPOTS.thecle, SPOTS.lise, SPOTS.tobin, SPOTS.alone, ...SPOTS.foes, ...SPOTS.purse, ...SPOTS.mark];
    for (const [x, z] of Object.values(PLACES_OF)) { const p = new THREE.Vector3(x, 0, z); s.push(p, 0.45); expect(Math.hypot(p.x - x, p.z - z), `${x}`).toBeLessThan(0.02); for (const [a, b] of others) expect(Math.hypot(a - x, b - z), `${x} ${a},${b}`).toBeGreaterThan(2); }
  });
  it('la mémoire se relit, et se raconte', () => {
    for (const d of [{ step: 'epargne', turn: 3 }, { step: 'abattu', turn: 3 }, { step: 'dit', did: 1, turn: 3, lead: 6 }] as const) { expect(cleanTale({ doux: d }).doux).toEqual(d); expect(taleLines({ doux: d }, 3, 'brenna').map((l) => l.title)).toContain('Les mains vides'); }
    for (const d of [{ step: 'dit', turn: 3 }, { step: 'x' }, 4, null]) expect(cleanTale({ doux: d }).doux).toBeUndefined();
  });
});
