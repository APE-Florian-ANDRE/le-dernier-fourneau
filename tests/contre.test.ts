/** Le contre : ce qu'un héros répond à chaque espèce, le seul qu'il garde, et ce qu'il en fait au combat. */
import * as THREE from 'three';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type { CounterId, FoeKind, HeroStats, IncomingHit } from '../src/core/types';
import { duelSheet } from '../src/game/arena';
import { HERO_BASE, HERO_IDS } from '../src/game/balance';
import { cleanCounters, COUNTER, COUNTER_KINDS, COUNTER_TEXT, COUNTER_WAYS, countered, countersLeft, foeName, readCounter, setCounter, STURDY_KINDS, wornCounter } from '../src/game/contre';
import { cleared } from '../src/game/hivers';
import { marksOn } from '../src/game/portrait';
import { cleanSave } from '../src/game/profile';
import { createGameProgress } from '../src/game/progress';
import { FoeUnit } from '../src/foes/unit';
import { Foes } from '../src/foes/system';
import { createPlayer } from '../src/player';
import { Contre } from '../src/player/contre';
import { CONTRE } from '../src/player/tuning';
import { FakeFoe, fakeWorld, flatLevel, MemoryStore } from './aide';

const win = new EventTarget(), close: (() => void)[] = [];
beforeAll(() => { vi.stubGlobal('window', win); });
afterEach(() => { for (const f of close.splice(0)) f(); });
afterAll(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe('apprendre', () => {
  it('une réponse assez répétée s’offre, la plus fréquente d’abord ; on n’en garde qu’une et l’on en change', () => {
    const { profile: p } = cleanSave({}); expect(countered(p, 'sifa', {})).toBe(false); expect(p.contres).toEqual({}); expect(countered(p, 'sifa', { 'rodeur:garde': COUNTER.from.garde - 1 })).toBe(false); expect(setCounter(p, 'sifa', 'rodeur:garde')).toBe(false);
    expect(countered(p, 'sifa', { 'rodeur:garde': 1, 'enclume:arret': 40, 'piocheur:arret': COUNTER.from.arret - 1 })).toBe(true); expect(countered(p, 'sifa', { 'piocheur:arret': 5 })).toBe(false); expect(countersLeft(p, 'sifa')).toEqual(['enclume:arret', 'piocheur:arret', 'rodeur:garde']);
    expect(setCounter(p, 'sifa', 'rodeur:garde')).toBe(true); expect(setCounter(p, 'sifa', 'rodeur:garde')).toBe(false); expect(countersLeft(p, 'sifa')).toEqual(['enclume:arret', 'piocheur:arret']); expect(setCounter(p, 'sifa', 'enclume:arret')).toBe(true); expect(wornCounter(p, 'sifa')).toBe('enclume:arret'); expect(setCounter(p, 'sifa', null)).toBe(true); expect(setCounter(p, 'sifa', null)).toBe(false); expect(setCounter(p, 'ilse', null)).toBe(false);
    countered(p, 'ilse', Object.fromEntries(COUNTER_KINDS.map((k) => [`${k}:garde`, 500]))); expect(countersLeft(p, 'ilse')).toHaveLength(COUNTER.most); expect(p.contres.ilse!.n['rodeur:garde']).toBe(COUNTER.keep);
  });
  it('dans la partie : la nuit se compte, le bilan l’annonce une fois, et rien ne change en pleine nuit', () => {
    const { ctx } = fakeWorld(), g = createGameProgress(ctx, new MemoryStore()); g.setHero('oric'); const night = (n: number) => { g.startRun('oric'); for (let i = 0; i < n; i++) ctx.bus.emit('player:counter', { id: 'rodeur:esquive' }); expect(g.setCounter('oric', 'rodeur:esquive')).toBe(false); return g.endRun(true, 1).contre; };
    expect([night(4), night(8), night(8)]).toEqual([undefined, true, undefined]); expect(g.setCounter('oric', 'rodeur:esquive')).toBe(true); expect(g.stats().contre).toBe('rodeur:esquive'); expect(marksOn(g.profile, 'oric').find((m) => m.what === 'Contre')!.names).toEqual(['Rôdeur · Le pas su']); g.setCounter('oric', null); expect(g.stats().contre).toBeUndefined(); g.dispose();
  });
  it('l’arène l’ignore, l’hiver l’efface, une sauvegarde ancienne ou abîmée se charge', () => {
    for (const id of HERO_IDS) expect(duelSheet(id).contre).toBeUndefined(); expect(cleared('affaires').contres).toEqual({}); expect(cleanSave({}).profile.contres).toEqual({}); expect(cleanCounters(null, HERO_IDS)).toEqual({});
    for (const bad of [4, '', 'rodeur', 'sonneur:garde', 'rodeur:rien', 'rodeur:garde:x', 'rodeur:arret']) expect(readCounter(bad)).toBeNull(); for (const k of COUNTER_KINDS) expect(foeName(k)).not.toBe('');
    expect(cleanCounters({ oric: { n: { 'rodeur:garde': 900, 'fondeuse:garde': 20, 'piocheur:arret': 3, 'lanterne:garde': -1 }, on: 'rodeur:garde' }, sifa: { n: { 'piocheur:arret': 3 }, on: 'piocheur:arret' }, ilse: { on: 'rodeur:garde' }, brenna: 3 }, HERO_IDS)).toEqual({ oric: { n: { 'rodeur:garde': COUNTER.keep, 'piocheur:arret': 3 }, on: 'rodeur:garde' }, sifa: { n: { 'piocheur:arret': 3 } } });
    expect(JSON.stringify([COUNTER_WAYS, COUNTER_TEXT])).not.toMatch(/[\d—–']/);
  });
});

describe('au combat', () => {
  it('il ne joue que contre son espèce, et le coup d’arrêt se fait attendre', () => {
    let own: CounterId | undefined = 'piocheur:arret'; const c = new Contre(() => own); expect(c.plays('rodeur', 'arret')).toBe(false); expect(c.plays('piocheur', 'garde')).toBe(false); expect(c.plays('piocheur', 'arret')).toBe(true); expect(c.plays('piocheur', 'arret')).toBe(false); c.tick(CONTRE.arret.wait); expect(c.plays('piocheur', 'arret')).toBe(true);
    expect([c.hurt('piocheur'), c.hurt('rodeur'), c.hurt(undefined)]).toEqual([1, CONTRE.others, CONTRE.others]); own = 'rodeur:garde'; expect(c.plays('rodeur', 'garde')).toBe(true); own = undefined; expect(c.plays('rodeur', 'garde')).toBe(false); expect(c.hurt('rodeur')).toBe(1); expect(c.note('sonneur', 'garde')).toBeNull(); expect(c.note(undefined, 'garde')).toBeNull(); c.clear();
  });
  function field(contre?: CounterId, kind: FoeKind = 'rodeur') {
    const { ctx, foes } = fakeWorld(), st = { ...HERO_BASE.brenna, critChance: 0, armor: 0, ...(contre && { contre }) } as HeroStats, arts: string[] = [], seen: string[] = [], staggers: number[] = []; ctx.stats = () => st; const p = createPlayer(ctx, new EventTarget() as unknown as HTMLElement); p.setHero('brenna'); p.setCombat(true); ctx.player = () => p; let t = 0;
    ctx.bus.on('player:art', (e) => { if (e.id.startsWith('contre_')) arts.push(e.id); }); ctx.bus.on('player:counter', (e) => { seen.push(e.id); }); close.push(() => p.dispose()); const f = new FakeFoe(ctx.bus, 0, -2.5, 1e4, kind); (f as { stagger(s: number): void }).stagger = (s) => { staggers.push(s); }; foes.push(f); const run = (s: number): void => { for (let i = 0; i < Math.round(s * 60); i++) p.update(1 / 60, t += 1 / 60); }; run(0.1);
    const send = (type: string, more: object, wait = 0.05): void => { win.dispatchEvent(Object.assign(new Event(type), more)); run(wait); }, blow = (): IncomingHit => ({ amount: 10, dir: p.guard.dir, kind: 'light', from: new THREE.Vector3(0, 0, -2.5), sourceId: f.id });
    const strike = (arming: boolean): void => { Object.assign(f, { arming }); ctx.bus.emit('foe:hit', { foe: f, amount: 5, point: f.position.clone(), push: new THREE.Vector3(), dir: 'left', kind: 'light', crit: false, killed: false, source: 'hero' }); run(0.05); };
    return { p, arts, seen, staggers, send, run, blow, strike };
  }
  it('la garde : parer celui que l’on connaît le laisse chanceler plus longtemps', () => {
    const parry = (c?: CounterId, k?: FoeKind) => { const f = field(c, k); f.send('mousedown', { button: 2 }); expect(f.p.receiveHit(f.blow())).toBe('parried'); f.send('mouseup', { button: 2 }); const out = { s: f.staggers[0]!, arts: f.arts, seen: f.seen }; close.splice(0)[0]!(); return out; };
    const plain = parry(), own = parry('rodeur:garde'), other = parry('rodeur:garde', 'piocheur'); expect(plain.seen).toEqual(['rodeur:garde']); expect(own.s).toBeCloseTo(plain.s * CONTRE.garde.stagger); expect(own.arts).toEqual(['contre_garde']); expect(other.s).toBeCloseTo(plain.s); expect(other.arts).toEqual([]); expect(other.seen).toEqual(['piocheur:garde']); expect(parry(undefined, 'sonneur').seen).toEqual([]);
  });
  it('l’esquive : une seule réponse par coup, et la riposte s’ouvre', () => {
    const f = field('rodeur:esquive'); f.send('keydown', { code: 'Space' }); expect(f.p.receiveHit(f.blow())).toBe('dodged'); expect(f.p.receiveHit(f.blow())).toBe('dodged'); f.send('keyup', { code: 'Space' }); expect(f.seen).toEqual(['rodeur:esquive']); expect(f.arts).toEqual(['contre_esquive']);
  });
  it('le coup d’arrêt : seulement pendant qu’il lève son arme, puis il faut attendre', () => {
    const light = field('rodeur:garde'); light.strike(true); expect(light.seen).toEqual([]); const f = field('piocheur:arret', 'piocheur'); f.strike(false); expect(f.seen).toEqual([]); f.strike(true); expect(f.staggers).toEqual([CONTRE.arret.stagger]); f.strike(true); expect(f.staggers).toHaveLength(1); expect(f.seen).toHaveLength(2); f.run(CONTRE.arret.wait); f.strike(true); expect(f.staggers).toHaveLength(2); expect(f.arts).toEqual(['contre_arret', 'contre_arret']);
  });
  it.each(STURDY_KINDS)('un vrai Sourd, %s : touché pendant qu’il lève son arme, il chancelle ; en marche, non', (kind) => {
    const { ctx } = fakeWorld(), level = flatLevel(400), st = { ...HERO_BASE.brenna, critChance: 0, contre: `${kind}:arret` } as HeroStats; ctx.level = () => level; ctx.stats = () => st; const p = createPlayer(ctx, new EventTarget() as unknown as HTMLElement); p.setHero('brenna'); p.setCombat(true); ctx.player = () => p; close.push(() => p.dispose());
    const foes = new Foes(ctx); ctx.foes = () => foes; const inner = foes as unknown as { units: FoeUnit[]; pool: { take(k: string): never } }, u = new FoeUnit(kind, new THREE.Vector3(0, 0, -2), 1, inner.pool.take(kind), foes as never); inner.units.push(u);
    const hit = (): void => { u.takeHit({ amount: 1, dir: 'left', kind: 'light', source: 'hero', point: u.position.clone(), push: new THREE.Vector3(0, 0, 1) }); p.update(1 / 60, 1); }; hit(); expect(u.state).toBe('move'); let t = 0; for (let i = 0; i < 900 && !u.arming; i++) { p.hp = 100; foes.update(1 / 30, t += 1 / 30); } expect(u.arming).toBe(true); hit(); expect(u.state).toBe('stagger');
  });
  it('les autres espèces font un peu plus mal', () => { const hurt = (k: FoeKind) => { const f = field('rodeur:garde', k), hp = f.p.hp; f.p.receiveHit(f.blow()); const lost = hp - f.p.hp; close.splice(0)[0]!(); return lost; }; expect(hurt('piocheur')).toBeCloseTo(hurt('rodeur') * CONTRE.others); });
});
