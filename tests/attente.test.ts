/** L'attente : près du feu, devant la porte, ou en appelant la vague. Où elle trouve le héros finit par compter, et cela se paie. */
import * as THREE from 'three';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type { HeroStats, WaitWay } from '../src/core/types';
import { duelSheet } from '../src/game/arena';
import { cleanWaits, offeredWait, waited, WAIT_RULE, WAIT_WAYS, WAITS } from '../src/game/attente';
import { HERO_BASE, HERO_IDS } from '../src/game/balance';
import { cleared } from '../src/game/hivers';
import { marksOn } from '../src/game/portrait';
import { cleanSave } from '../src/game/profile';
import { createGameProgress } from '../src/game/progress';
import { createPlayer } from '../src/player';
import { Attente } from '../src/player/attente';
import { ATTENTE } from '../src/player/tuning';
import { FakeFoe, fakeWorld, MemoryStore } from './aide';

const win = new EventTarget(), close: (() => void)[] = [], FRAME = 1 / 60, HERE = { x: 0, z: 0 }, FAR = { x: 40, z: 0 };
beforeAll(() => { vi.stubGlobal('window', win); });
afterEach(() => { for (const f of close.splice(0)) f(); });
afterAll(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe('ce que le jeu en retient', () => {
  it('une nuit compte, le village choisit, le portrait le dit, l’arène ignore, l’hiver efface', () => {
    const { ctx } = fakeWorld(), p = createGameProgress(ctx, new MemoryStore()); p.setHero('oric'); p.startRun('oric'); for (let i = 0; i < WAIT_RULE.from; i++) ctx.bus.emit('player:wait', { way: 'porte' });
    expect(p.setWait('oric', 'porte')).toBe(false); expect(p.endRun(true, 1).attente).toBe('porte'); expect(p.setWait('oric', 'feu')).toBe(false); expect(p.setWait('oric', 'porte')).toBe(true); expect(p.stats().attente).toBe('porte');
    expect(marksOn(p.profile, 'oric').find((m) => m.what === 'Attente')!.names).toEqual([WAITS.porte.name]); expect(p.setWait('oric', null)).toBe(true); expect(p.stats().attente).toBeUndefined();
    for (const id of HERO_IDS) expect(duelSheet(id).attente).toBeUndefined(); expect(cleared('affaires').attentes).toEqual({}); expect('attentes' in cleared('mains')).toBe(false);
  });
  it('trop partagée, elle ne s’offre pas ; une sauvegarde ancienne ou abîmée se charge ; les textes tiennent la règle', () => {
    const b = { attentes: {} }; waited(b, 'ilse', { feu: 4, porte: 4, appel: 4 }); expect(offeredWait(b, 'ilse')).toBeNull(); waited(b, 'ilse', { feu: 6, porte: 0, appel: 0 }); expect(offeredWait(b, 'ilse')).toBe('feu');
    expect(cleanSave({}).profile.attentes).toEqual({}); expect(cleanWaits({ brenna: { n: { appel: 9 }, on: 'appel' }, oric: { n: { feu: -2 }, on: 'feu' }, sifa: 4 }, HERO_IDS)).toEqual({ brenna: { n: { appel: 9 }, on: 'appel' } });
    for (const w of WAIT_WAYS) for (const t of Object.values(WAITS[w]) as string[]) expect(t).not.toMatch(/[\d—–']/);
  });
});

describe('la règle', () => {
  it('appelée d’abord, puis la porte, puis le feu ; loin de tout, rien ne compte', () => {
    const w = new Attente(); expect(w.start(HERE, FAR, undefined).did).toBeNull(); expect(w.start(HERE, null, 'feu')).toEqual({ did: null, way: null }); expect(w.start(HERE, HERE, undefined).did).toBe('feu');
    w.warn([FAR, HERE]); expect(w.start(HERE, HERE, undefined).did).toBe('porte'); w.warn([HERE]); w.call(); expect(w.start(HERE, HERE, 'feu')).toEqual({ did: 'appel', way: 'feu' }); expect(w.on('feu')).toBe(true);
    expect(w.start(HERE, HERE, 'porte')).toEqual({ did: 'feu', way: null }); expect(w.on('feu')).toBe(false);
  });
  it('elle dure un temps, et le seuil ne fait chanceler chacun qu’une fois', () => {
    const w = new Attente(); expect(w.first(1)).toBe(false); w.warn([HERE]); w.start(HERE, null, 'porte'); expect([w.first(1), w.first(1), w.first(2)]).toEqual([true, false, true]); w.tick(ATTENTE.porte.time); expect(w.first(3)).toBe(false);
  });
});

describe('au combat', () => {
  function field(attente?: WaitWay, o: { fire?: boolean; gate?: boolean } = {}) {
    for (const f of close.splice(0)) f();
    const { ctx, foes } = fakeWorld(), st: HeroStats = { ...HERO_BASE.brenna, armor: 0, ...(attente && { attente }) }, arts: string[] = [], ways: WaitWay[] = [], lv = ctx.level(); ctx.stats = () => st;
    ctx.level = () => Object.assign(Object.create(lv) as typeof lv, { interactables: [{ id: 'feu', label: '', position: new THREE.Vector3(o.fire ? 2 : 50, 0, 0), radius: 3 }] });
    const p = createPlayer(ctx, new EventTarget() as unknown as HTMLElement); p.setHero('brenna'); p.setCombat(true); ctx.player = () => p; let t = 0;
    ctx.bus.on('player:art', (e) => { if (e.id.startsWith('attente_')) arts.push(e.id); }); ctx.bus.on('player:wait', (e) => { ways.push(e.way); });
    const send = (type: string, x: object): void => { win.dispatchEvent(Object.assign(new Event(type), x)); }; close.push(() => { send('mouseup', { button: 0 }); p.dispose(); });
    const run = (s: number): void => { for (let i = 0; i < Math.round(s * 60); i++) p.update(FRAME, t += FRAME); }, f = new FakeFoe(ctx.bus, 0, -1.9, 1e6); foes.push(f); run(0.05); const take = f.takeHit.bind(f), stagger = vi.spyOn(f, 'stagger');
    f.takeHit = (h) => { const amount = take(h); ctx.bus.emit('foe:hit', { ...h, foe: f, amount, killed: false } as never); return amount; };
    const wave = (): void => { ctx.bus.emit('wave:warn', { gates: ['col'], from: [new THREE.Vector3(o.gate ? 6 : 60, 0, 0)], time: 4 }); ctx.bus.emit('wave:start', { index: 1, total: 3, title: '', line: '' }); };
    return { ctx, st, p, f, arts, ways, run, wave, stagger, side: () => { send('mousedown', { button: 0 }); run(0.05); send('mouseup', { button: 0 }); run(0.8); }, hurt: () => { const hp = p.hp; p.receiveHit({ amount: 20, dir: 'left', kind: 'light', from: new THREE.Vector3(0, 0, -2), sourceId: f.id }); return hp - p.hp; } };
  }
  it('près du feu : la lame brûle, le souffle revient moins vite, puis cela passe', () => {
    const of = (w?: WaitWay) => { const x = field(w, { fire: true }); x.wave(); x.p.stamina = 20; x.run(2); const back = x.p.stamina - 20; x.side(); return { x, back, burn: x.f.hits[0]!.burn }; }, b = of(), a = of('feu');
    expect(b.x.ways).toEqual(['feu']); expect(b.burn).toBeUndefined(); expect(a.burn).toBe(ATTENTE.feu.burn); expect(a.x.arts).toEqual(['attente_feu']); expect(a.back).toBeLessThan(b.back * 0.85); a.x.run(ATTENTE.feu.time); a.x.side(); expect(a.x.f.hits.at(-1)!.burn).toBeUndefined();
    const far = field('feu'); far.wave(); expect([far.ways, far.arts]).toEqual([[], []]);
  });
  it('sur le seuil : le premier coup fait chanceler, pas les suivants, et les coups reçus pèsent plus', () => {
    const x = field('porte', { gate: true }); x.wave(); expect(x.ways).toEqual(['porte']); x.side(); expect(x.stagger).toHaveBeenCalledTimes(1); expect(x.stagger).toHaveBeenCalledWith(ATTENTE.porte.stagger); x.p.position.set(0, 0, 0); x.side(); expect(x.f.hits.length).toBeGreaterThan(1); expect(x.stagger).toHaveBeenCalledTimes(1); expect(x.hurt()).toBeCloseTo(20 * ATTENTE.porte.hurt, 0);
    const y = field(undefined, { gate: true }); y.wave(); expect(y.hurt()).toBeCloseTo(20, 0);
  });
  it('sans attendre : l’appel rend le souffle et la compétence ; sans lui, rien', () => {
    const of = (w?: WaitWay) => { const x = field(w); x.p.stamina = 5; (x.p as unknown as { skill: { cooldown: number } }).skill.cooldown = 9; x.ctx.bus.emit('wave:call', {}); return x; }, a = of('appel'), had = [a.p.stamina, a.p.skill.cooldown]; expect(had).toEqual([a.st.maxStamina, 0]); a.wave(); expect(a.ways).toEqual(['appel']); expect(a.arts).toEqual(['attente_appel']);
    const b = of(); expect(b.p.stamina).toBe(5); expect(b.p.skill.cooldown).toBe(9);
  });
});
