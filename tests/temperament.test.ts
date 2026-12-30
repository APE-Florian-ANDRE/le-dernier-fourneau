/** Le tempérament : les gestes pris vont dans un sens, et le héros l'assume ou le prend à rebours, une fois pour toutes. */
import * as THREE from 'three';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type { HeroStats, Profile, TemperRule } from '../src/core/types';
import { duelSheet } from '../src/game/arena';
import { HERO_BASE, HERO_IDS } from '../src/game/balance';
import { cleared } from '../src/game/hivers';
import { marksOn } from '../src/game/portrait';
import { loadSave } from '../src/game/profile';
import { createGameProgress } from '../src/game/progress';
import { cleanTempers, signs, temperDue, temperNear, temperOf, TEMPER as TEXT, TEMPER_IDS, TEMPERS, wornTemper } from '../src/game/temperament';
import { createPlayer } from '../src/player';
import { Temperament } from '../src/player/temperament';
import { GUARD, STAMINA, TEMPER } from '../src/player/tuning';
import { FakeFoe, fakeWorld, MemoryStore } from './aide';

const win = new EventTarget(), close: (() => void)[] = [], FRAME = 1 / 60;
beforeAll(() => { vi.stubGlobal('window', win); });
afterEach(() => { for (const f of close.splice(0)) f(); });
afterAll(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });
/** Quatre gestes ardents pour ce héros. */
const burn = (p: Profile): void => { p.appuis.oric = { n: { avant: 40 }, on: 'avant' }; p.elans.oric = { n: { sommet: 40 }, on: 'sommet' }; p.fins.oric = { n: { suite: 20 }, on: 'suite' }; p.attentes.oric = { n: { appel: 20 }, on: 'appel' }; };

describe('ce que les gestes dessinent', () => {
  it('trois : il se dessine ; quatre : on choisit, une seule fois ; il s’endort et se réveille avec eux', () => {
    const { ctx } = fakeWorld(), store = new MemoryStore(), p = createGameProgress(ctx, store), v = p.profile; p.setHero('oric'); expect(signs(v, 'oric')).toEqual({ ardent: 0, tenace: 0, vif: 0 }); expect(temperNear(v, 'oric')).toBeNull();
    burn(v); const call = v.attentes.oric!; delete v.attentes.oric; expect(temperNear(v, 'oric')).toBe('ardent'); expect(temperDue(v, 'oric')).toBeNull(); expect(p.setTemper('oric', 0)).toBe(false);
    v.attentes.oric = call; expect(signs(v, 'oric').ardent).toBe(4); expect(temperNear(v, 'oric')).toBeNull(); expect(temperDue(v, 'oric')).toBe('ardent'); expect(temperDue(v, 'brenna')).toBeNull();
    p.startRun('oric'); expect(p.setTemper('oric', 1)).toBe(false); p.endRun(false, 1); expect(p.setTemper('oric', 1)).toBe(true); expect(p.setTemper('oric', 0)).toBe(false); expect(p.stats().temper).toBe('retenu'); expect(loadSave(store).profile.tempers).toEqual({ oric: { id: 'ardent', side: 1 } });
    expect(p.setWait('oric', null)).toBe(true); expect(wornTemper(v, 'oric')).toBe('retenu'); expect(p.setEnd('oric', null)).toBe(true); expect(p.stats().temper).toBeUndefined(); expect(temperOf(v, 'oric')).toMatchObject({ id: 'ardent', awake: false }); expect(temperNear(v, 'oric')).toBeNull(); expect(p.setEnd('oric', 'suite')).toBe(true); expect(p.stats().temper).toBe('retenu');
    expect(marksOn(v, 'oric').find((m) => m.what === 'Tempérament')!.names).toEqual(['fougueux : Le bras retenu']); for (const id of HERO_IDS) expect(duelSheet(id).temper).toBeUndefined(); expect(cleared('affaires').tempers).toEqual({}); expect('tempers' in cleared('mains')).toBe(false);
  });
  it('à égalité, rien ne domine', () => {
    const { ctx } = fakeWorld(), v = createGameProgress(ctx, new MemoryStore()).profile; burn(v); v.plis.oric = { n: { parade: 60 }, on: 'parade' }; v.accents.oric = { n: { foule: 20 }, on: 'foule' }; v.frappes.oric = { n: { haut: 300 }, on: 'haut' }; v.series.oric = { n: { croix: 200 }, on: 'croix' };
    expect(signs(v, 'oric')).toEqual({ ardent: 4, tenace: 4, vif: 0 }); expect(temperDue(v, 'oric')).toBeNull(); v.sursauts.oric = { n: { mur: 9 }, on: 'mur' }; expect(temperDue(v, 'oric')).toBe('tenace');
  });
  it('la mémoire se relit, ce qui n’a pas de sens s’oublie, et les textes suivent la règle', () => {
    expect(cleanTempers({ oric: { id: 'vif', side: 0 }, sifa: { id: 'x', side: 0 }, ilse: { id: 'vif', side: 2 }, brenna: 4 }, HERO_IDS)).toEqual({ oric: { id: 'vif', side: 0 } }); for (const v of [null, 3, 'a']) expect(cleanTempers(v, HERO_IDS)).toEqual({});
    for (const t of JSON.stringify([TEXT, TEMPERS]).match(/"[^"]+"/g)!) { expect(t).not.toMatch(/[—–']/); expect(t).not.toMatch(/\d/); } expect(new Set(TEMPER_IDS.flatMap((t) => TEMPERS[t].ways.map((w) => w.rule))).size).toBe(6);
  });
});

it('sans tempérament, aucune règle ne joue', () => {
  const t = new Temperament(() => undefined); t.wound(20); expect(t.drink()).toBe(0); t.tick(10, 0); t.held(); t.step(); expect([t.loaded, t.rooted, t.rolls, t.raise()]).toEqual([false, false, false, false]); expect([t.power, t.toll, t.parry, t.guard, t.upkeep, t.swing()]).toEqual([1, 1, 1, 1, 1, 1]);
});

describe('au combat', () => {
  function field(temper?: TemperRule) {
    for (const f of close.splice(0)) f();
    const { ctx, foes } = fakeWorld(), st: HeroStats = { ...HERO_BASE.brenna, armor: 0, ...(temper && { temper }) }, arts: string[] = []; ctx.stats = () => st;
    const p = createPlayer(ctx, new EventTarget() as unknown as HTMLElement); p.setHero('brenna'); p.setCombat(true); ctx.player = () => p; let t = 0; ctx.bus.on('player:art', (e) => { if (e.id.startsWith('temper_')) arts.push(e.id.slice(7)); });
    const send = (type: string, x: object): void => { win.dispatchEvent(Object.assign(new Event(type), x)); }; close.push(() => { send('mouseup', { button: 0 }); send('mouseup', { button: 2 }); p.dispose(); });
    const run = (s: number): void => { for (let i = 0; i < Math.round(s * 60); i++) p.update(FRAME, t += FRAME); }, f = new FakeFoe(ctx.bus, 0, -1.9, 1e6); foes.push(f); run(0.05); const take = f.takeHit.bind(f);
    f.takeHit = (h) => { const amount = take(h); ctx.bus.emit('foe:hit', { ...h, foe: f, amount, killed: false } as never); return amount; };
    const side = (): number => { p.position.set(0, 0, 0); const n = f.hits.length; send('mousedown', { button: 0 }); run(0.05); send('mouseup', { button: 0 }); run(0.8); return f.hits.slice(n).reduce((s, h) => s + h.amount, 0); };
    const hurt = (amount = 20): number => { const hp = p.hp; p.receiveHit({ amount, dir: 'left', kind: 'light', from: new THREE.Vector3(0, 0, -2), sourceId: f.id }); return hp - p.hp; };
    const dodge = (): number => { const had = p.stamina; send('keydown', { code: 'Space' }); run(FRAME); send('keyup', { code: 'Space' }); return had - p.stamina; };
    return { ctx, p, st, f, arts, run, side, hurt, dodge, guard: (up: boolean) => { send(up ? 'mousedown' : 'mouseup', { button: 2 }); run(FRAME * 2); } };
  }
  it('coup pour coup : deux coups rendent la moitié, à temps seulement ; la garde encaisse moins', () => {
    const x = field('rendu'), lost = x.hurt(); expect(lost).toBeGreaterThan(10); const low = x.p.hp; x.run(0.5); x.side(); expect(x.p.hp - low).toBeCloseTo(lost / 4, 1); x.side(); expect(x.p.hp - low).toBeCloseTo(lost / 2, 1); x.side(); expect(x.p.hp - low).toBeCloseTo(lost / 2, 1); expect(x.arts).toEqual(['rendu', 'rendu']);
    x.hurt(); const again = x.p.hp; x.run(TEMPER.rendu.time + 0.1); x.side(); expect(x.p.hp).toBeCloseTo(again, 1);
    const kept = (r?: TemperRule): number => { const y = field(r); y.guard(true); y.run(1); const had = y.p.stamina; y.hurt(30); return had - y.p.stamina; }; expect(kept('rendu')).toBeGreaterThanOrEqual(kept());
  });
  it('le bras retenu : après un temps, le coup frappe comme une riposte ; le suivant coûte plus', () => {
    const b = field(); b.run(TEMPER.retenu.calm); const plain = b.side(), x = field('retenu'); x.run(TEMPER.retenu.calm + 0.2); expect(x.arts).toEqual(['retenu']); expect(x.side() / plain).toBeCloseTo(GUARD.riposteBonus, 1); expect(x.side() / plain).toBeCloseTo(1, 0);
    const t = new Temperament(() => 'retenu'); t.tick(1, 0); expect(t.swing()).toBe(TEMPER.retenu.cost); t.tick(TEMPER.retenu.rush, 0); expect(t.swing()).toBe(1);
  });
  it('pris dans la pierre : sans bouger, les coups pèsent moins ; en marchant, non ; l’esquive coûte plus', () => {
    const x = field('racine'), b = field(); expect(b.hurt()).toBeCloseTo(20, 0); const y = field('racine'); y.run(TEMPER.racine.still + 0.2); expect(y.hurt()).toBeCloseTo(20 * TEMPER.racine.hurt, 0); expect(x.arts).toEqual([]);
    const paid = (r?: TemperRule): number => field(r).dodge(), base = paid(); expect(base).toBeGreaterThan(STAMINA.dodge * 0.8); expect(paid('racine') / base).toBeCloseTo(TEMPER.racine.dodge, 1); const t = new Temperament(() => 'racine'); t.tick(2, 3); expect(t.rooted).toBe(false); t.tick(2, 0); expect(t.rooted).toBe(true);
  });
  it('la pierre qui roule : après un coup gardé, l’esquive est offerte et ouvre une riposte', () => {
    const x = field('delie'); x.guard(true); x.run(1); x.hurt(); expect(x.dodge()).toBeLessThan(1); expect(x.arts).toEqual(['delie']); x.guard(false); const y = field('delie'); y.guard(true); y.run(1); y.hurt(); y.run(TEMPER.delie.time + 0.1); expect(y.dodge()).toBeGreaterThan(STAMINA.dodge * 0.8);
    const t = new Temperament(() => 'delie'); expect(t.upkeep).toBe(TEMPER.delie.upkeep); t.held(); expect(t.rolls).toBe(true); t.step(); expect(t.rolls).toBe(false);
  });
  it('déjà ailleurs : plus lourd après une esquive, plus léger sans bouger', () => {
    const t = new Temperament(() => 'ailleurs'); expect(t.power).toBe(1); t.step(); expect(t.power).toBe(TEMPER.ailleurs.more); t.tick(TEMPER.ailleurs.time, 4); expect(t.power).toBe(1); t.tick(TEMPER.ailleurs.still + 0.1, 0); t.swing(); expect(t.power).toBe(TEMPER.ailleurs.less); t.clear(); expect(t.power).toBe(1);
    const x = field('ailleurs'); x.run(2); const slow = x.side(), b = field(); b.run(2); expect(slow / b.side()).toBeCloseTo(TEMPER.ailleurs.less, 1);
  });
  it('le pied posé : la garde levée juste après une esquive pare plus longtemps ; une seconde esquive coûte plus', () => {
    const t = new Temperament(() => 'pose'); expect(t.raise()).toBe(false); t.step(); expect(t.toll).toBe(TEMPER.pose.cost); expect(t.raise()).toBe(true); expect(t.parry).toBe(TEMPER.pose.parry); t.tick(TEMPER.pose.time, 0); expect(t.raise()).toBe(false); expect(t.parry).toBe(1); t.tick(TEMPER.pose.again, 0); expect(t.toll).toBe(1);
    const x = field('pose'); x.dodge(); x.run(0.5); x.guard(true); expect(x.arts).toEqual(['pose']); x.run(x.st.parryWindow + 0.02); expect(x.hurt()).toBe(0); expect(x.p.stamina).toBeGreaterThan(0);
  });
});
