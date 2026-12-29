/** Logique pure du héros et des Sourds (modules des autres agents). */
import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../src/core/math';
import type { AttackKind, Dir } from '../src/core/types';
import { NIGHTS } from '../src/foes/nights';
import { Tokens } from '../src/foes/shared';
import { BOSS, PACK, SPECS } from '../src/foes/specs';
import { XP_BY_KIND, xpToNext } from '../src/game/balance';
import { directionOf, fallbackDirection, MouseTrail } from '../src/player/direction';
import { afterArmor, bearing, resolveDefense, type Defense, type DefenseState } from '../src/player/guard';
import { Stamina } from '../src/player/stamina';
import { sweepHits, SwingMachine, type Sweep } from '../src/player/swing';
import { STAMINA, WEAPONS } from '../src/player/tuning';

describe('direction de frappe', () => {
  it('lit la dominante du geste', () => {
    expect(directionOf(-20, 3, 7)).toBe('left'); expect(directionOf(20, 3, 7)).toBe('right');
    expect(directionOf(2, -20, 7)).toBe('up'); expect(directionOf(2, 20, 7)).toBe('down'); expect(directionOf(2, 2, 7)).toBeNull();
  });
  it('n’écoute que la fenêtre récente', () => {
    const t = new MouseTrail(); t.push(0, -50, 0); t.push(950, 12, 0);
    expect(t.direction(1000, 90, 7)).toBe('right'); expect(t.direction(1200, 90, 7)).toBeNull();
    expect(fallbackDirection('left')).toBe('right'); expect(fallbackDirection('right')).toBe('left');
  });
});

describe('garde', () => {
  const out: Defense = { result: 'hit', damage: 0, stamina: 0, sameSide: false };
  const s = (o: Partial<DefenseState> = {}): DefenseState => ({ dodging: false, guardUp: true, guardDir: 'left', guardAge: 1, parryWindow: 0.2, guardEfficiency: 1, armor: 0, ...o });
  const hit = (st: DefenseState, dir: Dir = 'left', kind: AttackKind = 'heavy', angle = 0, un = false) => ({ ...resolveDefense(st, 20, dir, kind, angle, un, out) });
  it('bon côté 100 %, mauvais côté 50 %, avec un coût en endurance', () => {
    expect(hit(s())).toMatchObject({ result: 'blocked', damage: 0 }); expect(hit(s(), 'up')).toMatchObject({ result: 'blocked', damage: 10 }); expect(hit(s()).stamina).toBeGreaterThan(0);
  });
  it('parade dans la fenêtre et du bon côté seulement', () => {
    expect(hit(s({ guardAge: 0.19 }))).toMatchObject({ result: 'parried', damage: 0, stamina: 4 }); expect(hit(s({ guardAge: 0.21 })).result).toBe('blocked'); expect(hit(s({ guardAge: 0.1 }), 'right').result).toBe('blocked');
  });
  it('dans le dos ou imparable : touché ; esquive : rien', () => {
    expect(hit(s(), 'left', 'heavy', Math.PI)).toMatchObject({ result: 'hit', damage: 20 }); expect(hit(s(), 'left', 'slam', 0, true).result).toBe('hit'); expect(hit(s({ dodging: true }), 'left', 'slam', 0, true)).toMatchObject({ result: 'dodged', damage: 0 });
  });
  it('armure et relèvement', () => { expect(afterArmor(20, 0.25)).toBe(15); expect(bearing(0, 0, 0, 0, -5)).toBeCloseTo(0); expect(Math.abs(bearing(0, 0, 0, 0, 5))).toBeCloseTo(Math.PI); });
});

describe('endurance', () => {
  it('à zéro : épuisé jusqu’à 25', () => {
    const e = new Stamina(); e.reset(100); expect(e.spend(99)).toBe(false); expect(e.spend(5)).toBe(true); expect(e.canAct).toBe(false);
    e.update(0.4, 12, false); expect(e.value).toBe(0);
    let t = 0; while (!e.canAct && t < 10) { e.update(0.05, 12, false); t += 0.05; }
    expect(e.value).toBeGreaterThanOrEqual(STAMINA.recoverAt); expect(t).toBeLessThan(2.6);
  });
  it('cri de ralliement : gratuite', () => { const e = new Stamina(); e.reset(100); e.free = true; e.spend(80); expect(e.value).toBe(100); });
});

describe('coup', () => {
  const sweep = (o: Partial<Sweep> = {}): Sweep => ({ kind: 'cut', dir: 'left', from: 0, to: 1, yawDelta: 0, pitch: 0, reach: 2.4, sideArc: 1.2, verticalArc: 1.05, ...o });
  const body = { distance: 1.8, angle: 0, radius: 0.4, feet: -1.66, head: 0.2 };
  it('touche devant, à portée ; ni derrière ni trop loin', () => {
    expect(sweepHits(sweep(), body)).toBe(true); expect(sweepHits(sweep(), { ...body, distance: 4 })).toBe(false); expect(sweepHits(sweep(), { ...body, angle: 3 })).toBe(false);
  });
  it('s’engage une fois, puis se termine', () => {
    const m = new SwingMachine(); m.begin('cut', 'left', 0.55, WEAPONS.brenna, false); m.redirect('up'); let n = 0; for (let i = 0; i < 60; i++) if (m.advance(1 / 60)) n++;
    expect(n).toBe(1); expect(m.busy).toBe(false); expect(m.dir).toBe('up');
  });
});

describe('poids du coup', () => {
  const run = (bite: boolean) => {
    const m = new SwingMachine(); m.begin('cut', 'left', 0.55, WEAPONS.brenna, false);
    let t = 0, active = 0; while (m.busy && t < 3) { m.advance(1 / 240); t += 1 / 240; if (m.phase === 'active') { active += 1 / 240; if (bite && m.to > 0.5) { bite = false; m.bite(0.075, 0.2); } } }
    return { t, active, to: m.to };
  };
  it('la lame ralentit dans la cible puis finit son arc', () => { const a = run(false), b = run(true); expect(b.active).toBeGreaterThan(a.active + 0.04); expect(b.to).toBe(1); });
  it('rater coûte plus de temps que toucher', () => { expect(run(false).t - run(false).active).toBeGreaterThan(run(true).t - run(true).active + 0.05); });
});

describe('Sourds', () => {
  it('valeurs du document de conception', () => {
    expect(Object.values(SPECS).map((s) => s.hp)).toEqual([30, 48, 34, 40, 66, 36, 150, 2800, SPECS.fondeuse.hp]); expect(BOSS.calls).toEqual([0.66, 0.33]);
    for (const s of Object.values(SPECS)) for (const a of Object.values(s.attacks)) expect(a.windup, `${s.name} ${a.name}`).toBeGreaterThanOrEqual(0.5);
  });
  it('le chef ne se laisse pas figer par l’arsenal, et ses grands coups s’évitent tous', () => {
    const c = SPECS.sonneur.attacks; for (const k of ['charge', 'masse', 'cercle'] as const) { expect(c[k]!.unblockable).toBe(true); expect(c[k]!.windup).toBeGreaterThanOrEqual(0.9); }
    expect(BOSS.fallAt).toBeLessThan(BOSS.silence); expect(BOSS.openDamage).toBeGreaterThan(1); expect(BOSS.bellArsenal).toBeLessThan(1);
  });
  it('au plus trois attaquants, une place réservée au chef', () => {
    const t = new Tokens(); t.setBoss(9); expect([1, 2, 3].map((i) => t.request(i))).toEqual([true, true, false]); expect(t.request(9)).toBe(true); expect(PACK.attackers).toBe(3);
    t.release(1); expect(t.request(3)).toBe(true);
  });
  it('cinq nuits, vagues prévues, chef à la dernière', () => {
    expect(NIGHTS.map((n) => n.waves.length)).toEqual([5, 6, 6, 6, 6]); expect(NIGHTS.map((n) => n.index)).toEqual([1, 2, 3, 4, 5]); expect(NIGHTS.map((n) => n.boss)).toEqual([undefined, undefined, undefined, undefined, 'sonneur']);
  });
  it('la renommée d’une nuit donne un nombre de niveaux raisonnable et croissant', () => {
    const levels = NIGHTS.map((n) => {
      let xp = 0; for (const w of n.waves) for (const g of w.groups) xp += XP_BY_KIND[g.kind] * g.count;
      let l = 1; while (xp >= xpToNext(l)) xp -= xpToNext(l++); return l;
    });
    expect(levels[0]).toBeGreaterThanOrEqual(6); expect(levels[4]).toBeLessThanOrEqual(20);
    for (let i = 1; i < 5; i++) expect(levels[i]).toBeGreaterThanOrEqual(levels[i - 1] as number);
    expect(mulberry32(1)()).toBeLessThan(1);
  });
});
