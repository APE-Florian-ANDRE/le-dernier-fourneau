/** La dette : celui qui a fait tomber le héros revient avec son arme, attend qu'on le défie, et repart plus fort si on le laisse. */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { ORIGIN } from '../src/core/route';
import type { FoeKind, HeroStats, NightPlace, OutgoingHit } from '../src/core/types';
import { createFoes } from '../src/foes';
import { CLAIM, SPECS } from '../src/foes/specs';
import type { Foes } from '../src/foes/system';
import { ArsenalKit } from '../src/game/arsenal/common';
import { AWAY, cleanDebt, debtDue, debtLine, DEBTORS, fell, HOARD, letGo, QUITS, type Debt } from '../src/game/dette';
import { createGameProgress } from '../src/game/progress';
import { surpriseOf } from '../src/game/surprises';
import { cleanTale, taleLines } from '../src/game/tale';
import { bareLevel, PLANS } from '../src/world/plans';
import { fakeWorld, MemoryStore } from './aide';

type Unit = Foes['units'][number];
const world = async (place: NightPlace = 'forge') => {
  const { ctx } = fakeWorld(7), level = bareLevel(ctx, await PLANS[place]()), foes = createFoes(ctx) as Foes, [ox, oz] = ORIGIN[place];
  ctx.level = () => level; ctx.foes = () => foes; ctx.player().position.set(ox, 0, oz + 7); (ctx.player() as { eye: THREE.Vector3 }).eye = new THREE.Vector3(ox, 1.6, oz + 7); Object.assign(ctx.player(), { velocity: new THREE.Vector3(), receiveHit: () => 'hit' }); level.rule?.start();
  let t = 0; const run = (s: number): void => { for (let i = Math.round(s * 30); i > 0; i--) foes.update(1 / 30, t += 1 / 30); };
  return { ctx, level, foes, run };
};
const strike = (f: Unit, source: OutgoingHit['source'] = 'hero', amount = 1e5): number => f.takeHit({ amount, dir: 'left', kind: 'light', point: f.position.clone(), push: new THREE.Vector3(0, 0, -1), source });
const D: Debt = { kind: 'piocheur', rank: 1, turn: 4 };

describe('la règle', () => {
  it('on ne doit qu’à celui qui sait attendre, et une dette en cours ne change pas de main', () => {
    expect(fell(undefined, 'piocheur', 4, null)).toEqual(D); for (const k of ['fouisseur', 'lanterne', 'sonneur', 'fondeuse'] as FoeKind[]) expect(fell(undefined, k, 4, null)).toBeNull(); expect(fell(undefined, null, 4, null)).toBeNull();
    expect(fell(D, 'rodeur', 6, null)).toBeNull(); expect(fell({ ...D, end: 'reprise' }, 'rodeur', 6, null)).toEqual({ kind: 'rodeur', rank: 1, turn: 6 }); expect(fell(D, 'piocheur', 6, D)).toEqual({ kind: 'piocheur', rank: 2, turn: 6 });
  });
  it('laissé en paix, il s’absente, grandit, puis renonce', () => {
    const b = letGo(D, 4); expect(b).toEqual({ kind: 'piocheur', rank: 2, turn: 4 + AWAY }); expect(debtDue(b, 5)).toBe(false); expect(debtDue(b, 6)).toBe(true); const c = letGo(b, 6), e = letGo(c, 8); expect(c.rank).toBe(3); expect(e.end).toBe('quitte'); expect(debtDue(e, 99)).toBe(false);
    const sum = (r: 1 | 2 | 3): number => Object.values(HOARD[r]).reduce((a, n) => a + n, 0); expect(sum(1)).toBeLessThan(sum(2)); expect(sum(2)).toBeLessThan(sum(3));
  });
  it('le journal le dit, et la sauvegarde refuse ce qui n’en est pas une', () => {
    expect(debtLine(undefined)).toBeNull(); expect(debtLine(D)?.state).toBe('encours'); expect(debtLine({ ...D, end: 'quitte' })?.state).toBe('unique'); expect(taleLines({ dette: { oric: D } }, 1, 'brenna')).toEqual([]); expect(taleLines({ dette: { oric: D } }, 1, 'oric')).toHaveLength(1);
    expect(cleanTale({ dette: { oric: D, lui: D, sifa: { ...D, rank: 7 } } })).toEqual({ dette: { oric: D } }); for (const v of [null, 3, { ...D, kind: 'sonneur' }, { ...D, turn: NaN }]) expect(cleanDebt(v)).toBeNull(); expect(cleanDebt({ ...D, turn: -3.5, end: 'x' })).toEqual({ ...D, turn: 0 });
  });
});

describe('sur le terrain', () => {
  it.each(Object.keys(PLANS) as NightPlace[])('%s : il vient à découvert, attend face au héros, et repart avec la vague', async (place) => {
    const w = await world(place), u = w.foes.claim('piocheur', 1, 'w_epee') as Unit; w.ctx.bus.on('foe:windup', () => { throw new Error('il attaque'); });
    expect(u).toMatchObject({ mild: true, claims: true }); expect(w.foes.aliveCount()).toBe(0); let s = 0; while (u.warmed < 0 && s < 90) { w.run(0.5); s += 0.5; } expect(s, 'secondes de marche').toBeLessThan(60);
    w.run(4); const h = w.ctx.player().position; expect(Math.cos(u.heading - Math.atan2(h.x - u.position.x, h.z - u.position.z))).toBeGreaterThan(0.95);
    const seen: boolean[] = []; w.ctx.bus.on('foe:spared', ({ foe }) => { seen.push(!!foe.claims); }); w.ctx.bus.emit('wave:end', { index: 1 }); expect(seen).toEqual([true]); w.run(80); expect(w.foes.units).not.toContain(u);
  });
  it.each(DEBTORS)('%s : défié, il se bat, et la vague l’attend', async (kind) => {
    const w = await world(), u = w.foes.claim(kind, 2, 'w_marteau') as Unit; expect(u.maxHp).toBe(Math.round(Math.max(CLAIM.least, SPECS[kind].hp) * CLAIM.hp[2])); w.run(3); expect(strike(u, 'arsenal')).toBe(0); expect(new ArsenalKit(w.ctx).nearest(u.position, 50, [], false)).toBeNull();
    strike(u, 'hero', 1); expect(u.mild).toBe(false); expect(u.state).not.toBe('rout'); expect(w.foes.aliveCount()).toBe(1); expect(w.foes.yieldLast()).toBeNull(); let hits = 0; w.ctx.bus.on('foe:windup', () => { hits++; }); w.run(25); expect(hits).toBeGreaterThan(0);
  });
  it('l’arme quitte le corps quand il resservira à un autre', async () => {
    const w = await world(), u = w.foes.claim('piocheur', 1, 'w_epee') as Unit, find = (b: Unit['body']): THREE.Object3D | undefined => { let o: THREE.Object3D | undefined; b.root.traverse((c) => { if (c.name === 'arme_prise' && c.visible) o = c; }); return o; };
    expect(find(u.body)).toBeDefined(); u.body.reset(); expect(find(u.body)).toBeUndefined(); u.body.bear('w_lance'); expect(find(u.body)).toBeDefined();
  });
});

describe('la nuit', () => {
  const night = async (debt?: Debt) => {
    const w = await world(), store = new MemoryStore(), p = createGameProgress(w.ctx, store), notes: string[] = []; w.ctx.bus.on('village:note', (e) => { notes.push(e.title); }); w.ctx.stats = (): HeroStats => p.stats(); p.setHero('brenna'); if (debt) p.village.tale.dette = { brenna: debt };
    const wave = (index: number, total = 5): void => { w.ctx.bus.emit('wave:start', { index, total, title: '', line: '' }); }, die = (by: FoeKind, source: number, kills = 20): ReturnType<typeof p.endRun> => {
      p.run.kills = kills; const h = w.ctx.player() as { alive: boolean }; w.ctx.bus.emit('player:hurt', { amount: 9, from: new THREE.Vector3(), dir: 'left', result: 'hit', source }); w.ctx.bus.emit('player:death', { by }); h.alive = false; const r = p.endRun(false, 1); h.alive = true; return r; };
    return { ...w, p, store, notes, wave, die, owed: () => p.village.tale.dette?.brenna, him: (): Unit | undefined => w.foes.units.find((u) => u.claims) };
  };
  it('tomber laisse une dette ; elle entre dès la nuit suivante, à la deuxième vague', async () => {
    const n = await night(); n.p.startRun('brenna'); n.wave(1); expect(n.him()).toBeUndefined(); expect(n.die('rodeur', 3).dette).toBe('prise'); expect(n.owed()).toMatchObject({ kind: 'rodeur', rank: 1 });
    n.p.startRun('brenna'); n.wave(0); expect(n.him()).toBeUndefined(); n.wave(1, 0); expect(n.him()).toBeUndefined(); n.wave(1); expect(n.him()?.kind).toBe('rodeur'); n.wave(2); expect(n.foes.units.filter((u) => u.claims)).toHaveLength(1); expect(n.notes).toContain('Il porte votre arme');
  });
  it('une nuit à peine entamée ne compte pas, et un autre héros ne le croise pas', async () => {
    const n = await night(); n.p.startRun('brenna'); expect(n.die('rodeur', 3, 2).dette).toBeUndefined(); expect(n.owed()).toBeUndefined(); const o = await night({ ...D, turn: 0 }); o.p.startRun('oric'); o.wave(1); expect(o.him()).toBeUndefined();
  });
  it('l’abattre rend l’arme et la matière, une fois', async () => {
    const n = await night({ ...D, rank: 2, turn: 0 }), was = { ...n.p.profile.matter }; n.p.startRun('brenna'); n.wave(1); strike(n.him()!); expect(n.owed()?.end).toBe('reprise'); expect(n.p.profile.matter.resine - was.resine).toBe(HOARD[2].resine); expect(n.p.village.tale.doux).toBeUndefined(); expect(n.notes).toContain('Trait : Arme reprise'); expect(n.p.profile.traits).toEqual(['arme_reprise']);
    const m = await night({ ...D, turn: 0 }); m.p.profile.traits.push('arme_reprise'); m.p.startRun('brenna'); m.wave(1); strike(m.him()!); expect(m.notes).toContain('Votre arme est reprise'); expect(m.p.profile.traits).toEqual(['arme_reprise']);
    expect(createGameProgress(n.ctx, n.store).village.tale.dette).toEqual(n.p.village.tale.dette);
  });
  it('le laisser repartir le rend plus fort ; la dernière fois, il renonce', async () => {
    const n = await night({ ...D, turn: 0 }); n.p.startRun('brenna'); n.wave(1); n.ctx.bus.emit('wave:end', { index: 1 }); expect(n.owed()).toMatchObject({ rank: 2, turn: n.p.village.turn + AWAY });
    const e = await night({ ...D, rank: 3, turn: 0 }), was = e.p.profile.shards; e.p.startRun('brenna'); e.wave(1); e.ctx.bus.emit('wave:end', { index: 1 }); expect(e.owed()?.end).toBe('quitte'); expect(e.p.profile.shards - was).toBe(QUITS); expect(e.p.profile.traits).toEqual(['arme_laissee']); expect(n.p.profile.traits).toEqual([]);
  });
  it('tomber encore sous ses coups le rend plus fort ; sous ceux d’un autre, rien ne change', async () => {
    const n = await night({ ...D, turn: 0 }); n.p.startRun('brenna'); n.wave(1); const id = n.him()!.id; expect(n.die('piocheur', id).dette).toBe('gardee'); expect(n.owed()?.rank).toBe(2);
    const o = await night({ ...D, turn: 0 }); o.p.startRun('brenna'); o.wave(1); expect(o.die('piocheur', 9999).dette).toBeUndefined(); expect(o.owed()?.rank).toBe(1);
  });
  it('sa vague n’a pas de quête surprise', async () => {
    const n = await night({ ...D, turn: 0 }); n.p.profile.nightsWon = 1; while (surpriseOf(n.p.fate, 5, 'brenna')?.wave !== 1) (n.p.village as { turn: number }).turn++; let asked = 0; n.ctx.bus.on('quest:surprise', () => { asked++; }); n.p.startRun('brenna'); n.wave(1); expect(n.him()).toBeDefined(); expect(asked).toBe(0);
  });
});
