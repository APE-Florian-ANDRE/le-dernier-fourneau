/** Le tour de main : chaque moment, chaque effet, un seul par retour, et jamais dans l'arène. */
import * as THREE from 'three';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type { FoeKind, HeroStats, IncomingHit, TourWhat, TourWhen, Ui } from '../src/core/types';
import { duelSheet } from '../src/game/arena';
import { HERO_BASE, HERO_IDS } from '../src/game/balance';
import { cleanSave } from '../src/game/profile';
import { createGameProgress } from '../src/game/progress';
import { learnTour, TOUR as SAYS, TOUR_WAVES, tourFree, tourLine, WHAT_IDS, WHATS, WHEN_IDS } from '../src/game/tour';
import { VillageTalk } from '../src/game/village';
import { createPlayer } from '../src/player';
import { TOUR } from '../src/player/tuning';
import { FakeFoe, fakeWorld, flatLevel, MemoryStore } from './aide';

const win = new EventTarget(), close: (() => void)[] = [];
beforeAll(() => { vi.stubGlobal('window', win); });
afterEach(() => { for (const f of close.splice(0)) f(); });
afterAll(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });
const press = (type: string, o: object): void => { win.dispatchEvent(Object.assign(new Event(type, { cancelable: true }), o)); };

describe('apprendre', () => {
  it('pas avant assez de vagues, un seul par retour, et un autre ensuite', () => {
    const p = { tours: {}, held: { brenna: TOUR_WAVES - 1 } }; expect(learnTour(p, 'brenna', 'parade', 'ecart', 4)).toBe(false); expect(tourLine(p, 'brenna')).toBeNull();
    p.held.brenna = TOUR_WAVES; expect(tourLine(p, 'brenna')).not.toBeNull(); expect(learnTour(p, 'brenna', 'parade', 'ecart', 4)).toBe(true); expect(tourLine(p, 'brenna')).toBeNull();
    expect(tourFree(p, 'brenna', 4)).toBe(false); expect(learnTour(p, 'brenna', 'coup', 'elan', 4)).toBe(false); expect(learnTour(p, 'brenna', 'parade', 'ecart', 5)).toBe(false);
    expect(learnTour(p, 'brenna', 'coup', 'elan', 5)).toBe(true); expect(p.tours).toEqual({ brenna: { on: 'coup', what: 'elan', turn: 5 } }); expect(tourFree(p, 'oric', 5)).toBe(false);
  });
  it('chaque effet a un prix et n’améliore aucune valeur', () => {
    for (const id of WHAT_IDS) { const b = HERO_BASE.oric, s = { ...b }; WHATS[id].apply(s); expect(s, id).not.toEqual(b); for (const k of ['damage', 'maxHp', 'guardEfficiency', 'staminaRegen', 'maxStamina'] as const) expect(s[k], id).toBeLessThanOrEqual(b[k]); }
  });
  it('porté de nuit, montré au village seulement ; l’arène l’ignore', () => {
    const { ctx } = fakeWorld(), p = createGameProgress(ctx, new MemoryStore()), h = p.profile.hero; expect(p.tourOpen).toBeNull();
    p.profile.held[h] = TOUR_WAVES; expect(p.tourOpen).toBe(true); expect(p.tale().some((l) => l.title === SAYS.title)).toBe(true);
    expect(p.learnTour('coup', 'braises')).toBe(true); expect(p.tourOpen).toBe(false); expect(p.stats().tour?.what).toBe('braises');
    p.startRun(h); expect(p.stats().tour?.on).toBe('coup'); expect(p.tourOpen).toBeNull(); expect(p.learnTour('coup', 'elan')).toBe(false);
    for (const id of HERO_IDS) expect(duelSheet(id).tour).toBeUndefined();
  });
  it('une sauvegarde ancienne ou abîmée se charge', () => {
    expect(cleanSave({}).profile.tours).toEqual({});
    expect(cleanSave({ tours: { brenna: { on: 'parade', what: 'elan', turn: 3 }, oric: { on: 'autre', what: 'elan' }, sifa: 4, ilse: { on: 'coup', what: 'ecart', turn: 'x' } } }).profile.tours)
      .toEqual({ brenna: { on: 'parade', what: 'elan', turn: 3 }, ilse: { on: 'coup', what: 'ecart', turn: -1 } });
  });
});

function field(on: TourWhen, what: TourWhat) {
  const { ctx, foes } = fakeWorld(), st: HeroStats = { ...HERO_BASE.brenna, tour: { on, what, turn: 0 } }, arts: string[] = []; ctx.stats = () => st; ctx.bus.on('player:art', (e) => { arts.push(e.id); });
  const hero = createPlayer(ctx, new EventTarget() as unknown as HTMLElement); hero.setHero('brenna'); ctx.player = () => hero; let t = 0;
  const run = (s: number): void => { for (let i = 0; i < Math.round(s * 60); i++) hero.update(1 / 60, t += 1 / 60); };
  close.push(() => { press('mouseup', { button: 0 }); press('mouseup', { button: 2 }); for (const code of ['Space', 'KeyW']) press('keyup', { code }); hero.dispose(); }); run(0.2);
  const foe = (x: number, z: number, kind: FoeKind = 'rodeur', hp = 1e5): FakeFoe => { const f = new FakeFoe(ctx.bus, x, z, hp, kind); foes.push(f); return f; };
  const hit = (o: Partial<IncomingHit> = {}) => hero.receiveHit({ amount: 10, dir: hero.guard.dir, kind: 'light', from: new THREE.Vector3(0, 0, -1.5), sourceId: 77, ...o });
  return { hero, run, foe, hit, arts };
}
type Field = ReturnType<typeof field>;
/** Chaque moment, joué pour de vrai. */
const MOMENT: Record<TourWhen, (a: Field) => void> = {
  parade: (a) => { press('mousedown', { button: 2 }); a.run(0.08); expect(a.hit()).toBe('parried'); press('mouseup', { button: 2 }); },
  esquive: (a) => { press('keydown', { code: 'Space' }); a.run(0.05); expect(a.hit()).toBe('dodged'); press('keyup', { code: 'Space' }); },
  bourrade: (a) => { a.foe(0, -1.4); press('mousedown', { button: 2 }); a.run(0.3); press('mousedown', { button: 0 }); a.run(0.02); press('mouseup', { button: 0 }); a.run(0.4); press('mouseup', { button: 2 }); },
  coup: (a) => { const f = a.foe(0, -1.6, 'rodeur', 10); Object.defineProperty(f, 'finishable', { get: () => f.alive }); press('mousedown', { button: 0 }); a.run(0.05); press('mouseup', { button: 0 }); a.run(1); expect(f.alive).toBe(false); },
  blessure: (a) => { expect(a.hit()).toBe('hit'); },
};

describe('en combat', () => {
  it('chacun des cinq moments déclenche le tour choisi, et aucun autre', () => {
    for (const on of WHEN_IDS) for (const other of WHEN_IDS) { const a = field(on, 'reprise'); MOMENT[other](a); expect(a.arts.filter((x) => x === 'tour_reprise').length, `${on} / ${other}`).toBe(on === other ? 1 : 0); }
  });
  it('il lui faut du temps pour revenir', () => {
    const a = field('blessure', 'elan'), n = (): number => a.arts.length; a.hit(); a.run(1); a.hit(); expect(n()).toBe(1); a.run(TOUR.rest.blessure); a.hit(); expect(n()).toBe(2);
  });
  it('les faire reculer : les proches seulement, sans mal, jamais le chef', () => {
    const a = field('blessure', 'ecart'), near = a.foe(1.5, 0), far = a.foe(0, -9), chief = a.foe(-1.5, 0, 'sonneur'); a.hit();
    expect(near.hits).toHaveLength(1); expect(near.hits[0]!.amount).toBe(0); expect(near.hits[0]!.push.x).toBeGreaterThan(0); expect(far.hits).toHaveLength(0); expect(chief.hits).toHaveLength(0);
  });
  it('les braises prennent sur les proches, jamais sur le chef', () => {
    const a = field('blessure', 'braises'), near = a.foe(1.5, 0), chief = a.foe(-1.5, 0, 'sonneur'); a.hit(); expect(near.hits[0]!.burn).toBe(TOUR.braises.burn); expect(chief.hits).toHaveLength(0);
  });
  it('serrer les dents : un coup sans effet, un seul, et pas longtemps', () => {
    const a = field('parade', 'ecorce'); MOMENT.parade(a); a.run(0.4); const hp = a.hero.hp; expect(a.hit()).toBe('ignored'); expect(a.hero.hp).toBe(hp); a.run(0.4); expect(a.hit()).toBe('hit');
    const b = field('parade', 'ecorce'); MOMENT.parade(b); b.run(TOUR.ecorce + 0.2); expect(b.hit()).toBe('hit');
  });
  it('filer : plus vite, puis comme avant', () => {
    const a = field('blessure', 'elan'), go = (): number => { const z = a.hero.position.z; press('keydown', { code: 'KeyW' }); a.run(1); press('keyup', { code: 'KeyW' }); return z - a.hero.position.z; };
    a.run(0.5); const plain = go(); a.hit(); const fast = go(); expect(fast).toBeGreaterThan(plain * 1.1); a.run(TOUR.elan.time); expect(go()).toBeLessThan(plain * 1.1);
  });
  it('reprendre ses forces : la compétence revient plus tôt', () => {
    const wait = (what: TourWhat): number => { const a = field('blessure', what); press('keydown', { code: 'KeyE' }); a.run(0.1); press('keyup', { code: 'KeyE' }); a.run(8); const was = a.hero.skill.cooldown; expect(was).toBeGreaterThan(4); a.hit(); return was - a.hero.skill.cooldown; };
    expect(wait('reprise')).toBeCloseTo(TOUR.reprise, 5); expect(wait('elan')).toBe(0);
  });
});

describe('chez Brémond', () => {
  interface Said { text: string; choices?: string[]; onChoice?: (i: number) => void }
  function gate(waves: number) {
    const { ctx } = fakeWorld(), said: Said[] = [], level = flatLevel(400); ctx.level = () => level; ctx.won = () => 3;
    const p = createGameProgress(ctx, new MemoryStore()); p.profile.nightsWon = 3; p.profile.held[p.profile.hero] = waves; p.takeRisen();
    const ui = { show: (s: string, d?: unknown) => { if (s === 'dialog') said.push(d as Said); } } as unknown as Ui, talk = new VillageTalk(ctx, p, ui, () => undefined, () => undefined);
    const last = (): Said => said.at(-1)!, pick = (t: string): void => { const i = last().choices!.indexOf(t); expect(i, `${t} dans ${last().choices!.join(', ')}`).toBeGreaterThanOrEqual(0); last().onChoice!(i); };
    return { p, talk, last, pick };
  }
  it('il ne montre rien aux débuts', () => { const g = gate(TOUR_WAVES - 1); g.talk.use('bremond'); expect(g.last().choices).not.toContain(SAYS.ask); });
  it('le moment, puis l’effet ; on peut revenir sur le moment, et il faut une nuit pour en changer', () => {
    const g = gate(TOUR_WAVES); g.talk.use('bremond'); g.pick(SAYS.ask); expect(g.last().choices).toHaveLength(WHEN_IDS.length + 1);
    g.pick('Quand je pare'); for (const id of WHAT_IDS) expect(g.last().text).toContain(WHATS[id].cost); g.pick(SAYS.back); g.pick('Quand j’achève un Sourd'); g.pick('Filer');
    expect(g.last().text).toBe(SAYS.done); expect(g.p.profile.tours).toMatchObject({ brenna: { on: 'coup', what: 'elan' } });
    g.talk.use('bremond'); g.pick(SAYS.ask); expect(g.last().text).toBe(SAYS.same);
    (g.p.village as { turn: number }).turn++; g.talk.use('bremond'); g.pick(SAYS.ask); expect(g.last().text).toContain(SAYS.now);
  });
});
