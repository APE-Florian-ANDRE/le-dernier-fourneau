/** Les jumeaux et le témoin : des Sourds désignés, dont l'ordre de chute compte. */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { Foe, HeroStats, OutgoingHit } from '../src/core/types';
import { createFoes } from '../src/foes';
import { HERO_BASE } from '../src/game/balance';
import { Cibles, LOST, TWINS, type Aim } from '../src/game/cibles';
import { createGameProgress } from '../src/game/progress';
import { surpriseOf, SURPRISES } from '../src/game/surprises';
import { FakeFoe, fakeWorld, flatLevel, MemoryStore } from './aide';

const foe = (o: Partial<Foe> = {}): Foe => ({ kind: 'rodeur', alive: true, ...o } as Foe);
const drop = (c: Cibles, f: Foe, all: Foe[]) => { f.alive = false; return c.death(f, all); };

describe('les jumeaux', () => {
  it('les deux premiers qui se battent, ni élite ni pillard ni chef', () => {
    const c = new Cibles('jumeaux'), list = [foe({ mild: true }), foe({ elite: 'enrage' }), foe({ bearer: true }), foe({ kind: 'sonneur' }), foe(), foe({ kind: 'piocheur' }), foe()]; for (const f of list) c.spawn(f);
    expect(list.map((f) => f.tag)).toEqual([undefined, undefined, undefined, undefined, 'jumeau', 'jumeau', undefined]); c.clear(); expect(list.every((f) => !f.tag)).toBe(true);
  });
  it('presque ensemble, c’est tenu ; l’autre dit qu’il faut faire vite', () => {
    const c = new Cibles('jumeaux'), [a, b, d] = [foe(), foe(), foe()], all = [a, b, d]; for (const f of all) c.spawn(f); expect(drop(c, d, all)).toBeNull(); expect(c.tick(60)).toBeNull(); expect(drop(c, a, all)).toBeNull(); expect(b.tag).toBe('presse'); expect(c.tick(TWINS - 0.1)).toBeNull(); expect(drop(c, b, all)).toBe('tenue');
  });
  it('trop tard, ou la vague finie : perdu', () => { const c = new Cibles('jumeaux'), a = foe(), b = foe(); c.spawn(a); c.spawn(b); drop(c, a, [a, b]); expect(c.tick(TWINS + 0.1)).toBe('perdue'); expect(new Cibles('jumeaux').end()).toBe('perdue'); });
});
describe('le témoin', () => {
  it('tombé le dernier, ou rendu : tenu à la fin de la vague', () => {
    const c = new Cibles('temoin'), a = foe(), b = foe(); c.spawn(a); c.spawn(b); expect([a.tag, b.tag]).toEqual(['temoin', undefined]); expect(drop(c, b, [a, b])).toBeNull(); expect(drop(c, a, [a, b])).toBeNull(); expect(c.end()).toBe('tenue');
    const d = new Cibles('temoin'); d.spawn(foe()); expect(d.end()).toBe('tenue'); expect(new Cibles('temoin').end()).toBe('perdue');
  });
  it('avant un autre, ou avant un autre qui entre : perdu', () => {
    const c = new Cibles('temoin'), a = foe(), b = foe(); c.spawn(a); c.spawn(b); expect(drop(c, a, [a, b])).toBe('perdue'); const d = new Cibles('temoin'), e = foe(); d.spawn(e); expect(drop(d, e, [e])).toBeNull(); expect(d.spawn(foe({ mild: true }))).toBeNull(); expect(d.spawn(foe())).toBe('perdue');
  });
});
describe('pendant la nuit', () => {
  const play = (aim: Aim) => {
    const { ctx, foes } = fakeWorld(), p = createGameProgress(ctx, new MemoryStore()), seen: string[] = []; p.setHero('brenna'); p.profile.nightsWon = 2; ctx.bus.on('quest:surprise', (e) => { seen.push(e.state === 'offre' ? `offre${e.hold ? '+' : ''}` : e.state === 'passee' ? e.title : e.state); });
    const v = p.village as { turn: number }; while (surpriseOf(p.fate, 5, 'brenna')?.what.aim !== aim) v.turn++; const { wave } = surpriseOf(p.fate, 5, 'brenna')!; p.startRun('brenna'); for (let i = 0; i <= wave; i++) ctx.bus.emit('wave:start', { index: i, total: 5, title: '', line: '' });
    const come = (): FakeFoe => { const f = new FakeFoe(ctx.bus, 3, 3, 10); foes.push(f); ctx.bus.emit('foe:spawn', { foe: f }); return f; }, kill = (f: FakeFoe): void => { f.takeHit({ amount: 99, point: f.position } as OutgoingHit); };
    return { ctx, p, seen, come, kill, tag: (f: FakeFoe) => (f as Foe).tag, end: () => ctx.bus.emit('wave:end', { index: wave } as never) };
  };
  it('les jumeaux paient sur-le-champ, une fois', () => {
    const k = play('jumeaux'), a = k.come(), b = k.come(), was = k.p.profile.shards; expect(k.tag(a)).toBe('jumeau'); k.kill(a); expect(k.tag(b)).toBe('presse'); k.kill(b); k.end(); expect(k.seen).toEqual(['offre+', 'tenue']); expect(k.p.profile.shards).toBe(was + 1); expect(k.tag(b)).toBeUndefined();
  });
  it('le temps d’une nuit qui passe les sépare', () => { const k = play('jumeaux'), a = k.come(), b = k.come(); k.kill(a); for (let i = 0; i < TWINS * 10 + 2; i++) k.p.update(0.1, i / 10); expect(k.seen).toEqual(['offre+', LOST.jumeaux[0]]); expect(k.tag(b)).toBeUndefined(); k.kill(b); expect(k.seen).toHaveLength(2); });
  it('le témoin gardé pour la fin paie à la fin de la vague ; tombé trop tôt, on dit pourquoi', () => {
    const k = play('temoin'), a = k.come(), b = k.come(); k.kill(b); k.kill(a); expect(k.seen).toEqual(['offre+']); k.end(); expect(k.seen).toEqual(['offre+', 'tenue']); const l = play('temoin'), c = l.come(); l.come(); l.kill(c); expect(l.seen).toEqual(['offre+', LOST.temoin[0]]);
  });
  it('chacun a son imprévu dans la liste', () => { for (const aim of ['jumeaux', 'temoin'] as const) expect(SURPRISES.filter((s) => s.aim === aim)).toHaveLength(1); });
});
it('l’arsenal ne blesse ni ne brûle un Sourd désigné ; le héros, si', () => {
  const { ctx } = fakeWorld(), level = flatLevel(400); ctx.level = () => level; ctx.stats = () => HERO_BASE.brenna as HeroStats; const foes = createFoes(ctx); ctx.foes = () => foes;
  const f = foes.spawn('rodeur', new THREE.Vector3(3, 0, 3)) as Foe, hit = (source: 'hero' | 'arsenal', burn?: number): number => f.takeHit({ amount: 5, dir: 'up', kind: 'light', source, burn, point: f.position.clone(), push: new THREE.Vector3() });
  f.tag = 'temoin'; expect(hit('arsenal')).toBe(0); expect(hit('hero', 3)).toBe(5); expect((f as unknown as { burn: number }).burn).toBe(0); f.tag = undefined; expect(hit('arsenal')).toBe(5); foes.clear();
});
