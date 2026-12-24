/** Chaque geste que l'écran demande marche avec la commande naturelle : riposte garde tenue, coup après la bourrade,
 * arc de Sifa, esquive parfaite contre un bond, cloche de Vorgar, plaque du cuirassé. Vrai héros, vrais Sourds, vrais appuis. */
import * as THREE from 'three';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type { GameEvents } from '../src/core/events';
import type { AttackKind, Dir, EliteId, Foe, FoeKind, HeroId, HeroStats, IncomingHit, OutgoingHit } from '../src/core/types';
import { createFoes } from '../src/foes';
import { begin } from '../src/foes/attacks';
import type { FoeUnit } from '../src/foes/unit';
import { BOSS, PACK, SPECS } from '../src/foes/specs';
import { HERO_BASE } from '../src/game/balance';
import { createPlayer } from '../src/player';
import { arrowReach, arrowSpeed } from '../src/player/bow';
import { BOW, CHASE, EXECUTE, GUARD, MOVE, SHOVE } from '../src/player/tuning';
import { FakeFoe, fakeWorld } from './aide';

const win = new EventTarget(), FRAME = 1 / 60, HEROES = ['brenna', 'oric', 'sifa', 'ilse'] as const;
const close: (() => void)[] = [];
beforeAll(() => { vi.stubGlobal('window', win); });
afterEach(() => { for (const f of close.splice(0)) f(); });
afterAll(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

const key = (code: string, on = true): void => { win.dispatchEvent(Object.assign(new Event(on ? 'keydown' : 'keyup', { cancelable: true }), { code })); };
const button = (n: 0 | 2, on = true): void => { win.dispatchEvent(Object.assign(new Event(on ? 'mousedown' : 'mouseup'), { button: n })); };
const V = (x: number, z: number): THREE.Vector3 => new THREE.Vector3(x, 0, z);

interface Unit extends Foe { state: string; plated: boolean; heading: number; rest: number; knock: THREE.Vector3; attack: unknown }
interface Pop { spawn(kind: FoeKind, at: THREE.Vector3, hardness?: number, elite?: EliteId): Unit; daze(s: number): void }

/** `real` : vrais Sourds, avec leur cerveau ; sinon des mannequins. */
function arena(id: HeroId, real = false, stats: Partial<HeroStats> = {}) {
  const { ctx, foes } = fakeWorld(), seen: { k: string; e: unknown }[] = [], st = { ...HERO_BASE[id], ...stats } as HeroStats;
  ctx.stats = () => st;
  for (const k of ['player:swing', 'player:perfect', 'player:execute', 'player:shove', 'player:refused', 'player:draw', 'player:dodge', 'player:exhausted', 'player:hurt', 'foe:hit', 'projectile'] as const) ctx.bus.on(k, (e) => { seen.push({ k, e }); });
  const hero = createPlayer(ctx, new EventTarget() as unknown as HTMLElement); hero.setHero(id); ctx.player = () => hero;
  const system = createFoes(ctx); if (real) ctx.foes = () => system;
  let t = 0;
  const step = (): void => { hero.update(FRAME, t += FRAME); if (real) system.update(FRAME, t); };
  const run = (s: number, each?: () => void): void => { for (let i = 0; i < Math.round(s * 60); i++) { step(); each?.(); } };
  const of = <K extends keyof GameEvents>(k: K): GameEvents[K][] => seen.filter((s) => s.k === k).map((s) => s.e as GameEvents[K]);
  const dummy = (z: number, hp = 1e5): FakeFoe => { const f = new FakeFoe(ctx.bus, 0, -z, hp); foes.push(f); return f; };
  const hurt = (kind: AttackKind = 'light', dir: Dir = 'left'): IncomingHit => ({ amount: 10, dir, kind, from: V(0, -1.5), sourceId: 77 });
  const end = (): void => { for (const c of ['KeyW', 'KeyS', 'KeyA', 'KeyD', 'KeyF', 'Space', 'KeyE']) key(c, false); button(0, false); button(2, false); hero.dispose(); };
  close.push(end); run(0.05);
  return { ctx, hero, run, of, dummy, hurt, system, pop: system as unknown as Pop };
}
type Arena = ReturnType<typeof arena>;
const tap = (a: Arena, hold = 0.05): void => { button(0); a.run(hold); button(0, false); };
/** Parade franche ; la garde reste tenue. */
const parry = (a: Arena): void => { button(2); a.run(0.05); expect(a.hero.receiveHit(a.hurt('light', a.hero.guard.dir))).toBe('parried'); };
/** Esquive parfaite, garde tenue pendant et après. */
const perfect = (a: Arena): void => { button(2); a.run(0.05); key('Space'); a.run(0.05); key('Space', false); expect(a.hero.receiveHit(a.hurt())).toBe('dodged'); expect(a.of('player:perfect')).toHaveLength(1); };
const home = (a: Arena): void => { a.hero.position.set(0, 0, 0); a.hero.velocity.set(0, 0, 0); };

describe('riposte garde tenue', () => {
  const dist = (id: HeroId): number => id === 'sifa' ? 5 : id === 'ilse' ? 2.4 : 1.6;
  /** Un coup ordinaire, garde baissée : la référence. */
  const plain = (id: HeroId): number => { const a = arena(id); a.hero.pitch = id === 'sifa' ? -0.1 : 0; const f = a.dummy(dist(id)); a.run(0.3); tap(a); a.run(1.2); return f.hits[0]!.amount; };
  it.each(HEROES)('%s : parade ou esquive parfaite, clic 0,2 s après, garde tenue : un seul coup, à ×1,5', (id) => {
    const base = plain(id);
    for (const open of [parry, perfect]) {
      const a = arena(id), f = a.dummy(dist(id)); a.hero.pitch = id === 'sifa' ? -0.1 : 0;
      open(a); a.run(0.2, () => home(a)); const before = a.hero.stamina; tap(a); const paid = before - a.hero.stamina; a.run(0.95, () => home(a));
      expect(f.hits, open.name).toHaveLength(1); expect(f.hits[0]!.amount / base).toBeCloseTo(GUARD.riposteBonus, 1); expect(f.hits[0]!.crit).toBe(true);
      expect(a.of('player:shove')).toEqual([]); expect(paid).toBeLessThan(SHOVE.cost);
      // La garde remonte d'elle-même, sans parade offerte.
      expect(a.hero.guard.up).toBe(true); expect(a.hero.receiveHit(a.hurt('light', a.hero.guard.dir))).toBe('blocked');
      // Riposte dépensée : le clic suivant pousse de nouveau.
      a.run(0.1); tap(a); a.run(0.3); expect(a.of('player:shove')).toHaveLength(1); expect(f.hits.filter((h) => h.crit)).toHaveLength(1);
      close.splice(0).forEach((c) => c());
    }
  });
  it('sans riposte, le clic en garde reste une bourrade', () => {
    for (const id of HEROES) { const a = arena(id); a.dummy(1.6); button(2); a.run(0.1); tap(a); a.run(0.5); expect(a.of('player:shove')).toHaveLength(1); expect(a.of('player:swing')).toEqual([]); close.splice(0).forEach((c) => c()); }
  });
  it('le clic donné à temps garde sa riposte, même si le délai expire pendant le geste ; un clic trop tard ne l’a plus', () => {
    for (const id of HEROES) for (const late of [false, true]) {
      const a = arena(id), f = a.dummy(dist(id)); a.hero.pitch = id === 'sifa' ? -0.1 : 0; parry(a); button(2, false);
      a.run(GUARD.riposteWindow + (late ? FRAME : -2 * FRAME)); if (id === 'sifa') tap(a, 0.8); else tap(a); a.run(1);
      expect(f.hits, id).toHaveLength(1); expect(f.hits[0]!.crit, `${id} ${late}`).toBe(!late); tap(a); a.run(1.2); expect(f.hits[1]!.crit).toBe(false); close.splice(0).forEach((c) => c());
    }
  });
  it('annuler le geste ne prolonge pas la riposte', () => {
    for (const how of ['garde', 'esquive'] as const) {
      const a = arena('brenna'), f = a.dummy(1.6); parry(a); button(2, false); a.run(GUARD.riposteWindow - 2 * FRAME); tap(a, FRAME);
      if (how === 'garde') { button(2); a.run(0.1); button(2, false); } else { key('Space'); a.run(0.4); key('Space', false); }
      a.run(0.3); expect(f.hits, how).toEqual([]); home(a); tap(a); a.run(0.8); expect(f.hits, how).toHaveLength(1); expect(f.hits[0]!.crit, how).toBe(false); close.splice(0).forEach((c) => c());
    }
  });
});

describe('coup après la bourrade', () => {
  const kinds = ['rodeur', 'piocheur'] as const, ranges = [1.2, 1.5, 1.8, 2.1], waits = [0.14, 0.19, 0.24, 0.29, 0.34, 0.39, 0.44];
  it('touche presque toujours, héros immobile, quel que soit l’instant du second clic', () => {
    const missed: string[] = []; let top = 0;
    for (const kind of kinds) for (const z of ranges) for (const wait of waits) {
      const a = arena('brenna', true), f = a.pop.spawn(kind, V(0, -z)); f.hp = 9; vi.spyOn(a.hero, 'receiveHit').mockReturnValue('ignored');
      const fast = (): void => { top = Math.max(top, Math.hypot(a.hero.velocity.x, a.hero.velocity.z)); };
      button(2); a.run(0.1); button(0); a.run(0.1); button(0, false); button(2, false); a.run(wait - 0.1); button(0); a.run(0.05, fast); button(0, false); a.run(0.6, fast);
      if (!a.of('foe:hit').some((h) => h.source === 'hero')) missed.push(`${kind} ${z} ${wait}`);
      expect([a.hero.yaw, a.hero.pitch]).toEqual([0, 0]); close.splice(0).forEach((c) => c());
    }
    expect(56 - missed.length, missed.join(' ; ')).toBeGreaterThanOrEqual(48); expect(top).toBeLessThan(MOVE.dodgeSpeed);
  });
  /** Mannequin à `z`, repoussé puis posé en `to` ; renvoie le pas fait vers lui par le coup qui suit. */
  const step = (o: { z?: number; to: number; x?: number; kind?: FoeKind; wait?: number; back?: boolean; wall?: boolean; walk?: boolean }): { moved: number; top: number } => {
    const a = arena('brenna'), f = a.dummy(o.z ?? 1.5); Object.assign(f, { kind: o.kind ?? 'rodeur' }); let top = 0;
    button(2); a.run(0.1); tap(a, 0.1); button(2, false); a.run(0.2 + (o.wait ?? 0)); f.position.set(o.x ?? 0, 0, -o.to);
    if (o.wall) a.ctx.level().lineOfSight = () => false; if (o.back) key('KeyS'); if (o.walk) { key('KeyW'); a.run(0.1); f.position.z = a.hero.position.z - o.to; }
    const from = a.hero.position.z; button(0); a.run(0.05); button(0, false); a.run(0.5, () => { top = Math.max(top, Math.hypot(a.hero.velocity.x, a.hero.velocity.z)); });
    expect([a.hero.yaw, a.hero.pitch]).toEqual([0, 0]); const moved = from - a.hero.position.z; close.splice(0).forEach((c) => c()); return { moved, top };
  };
  it('le pas s’allonge vers celui qu’elle a fait chanceler, et vers lui seul', () => {
    const reach = HERO_BASE.brenna.reach + 0.4, plain = step({ to: 9 }).moved, far = step({ to: reach + 0.8 });
    expect(far.moved).toBeGreaterThan(plain + 0.6); expect(far.moved).toBeLessThan(plain + CHASE.step + 0.15); expect(far.top).toBeLessThan(MOVE.dodgeSpeed);
    expect(step({ to: reach + 0.8, walk: true }).top).toBeLessThan(MOVE.dodgeSpeed);
    // Trop tard, trop loin, de côté, derrière un mur, lourd insensible, ou jamais touché : rien de plus.
    for (const o of [{ to: reach + 0.8, wait: SHOVE.chase }, { to: reach + CHASE.beyond + 0.1 }, { to: reach + 0.6, x: 1.6 }, { to: reach + 0.8, wall: true }, { to: reach + 0.8, kind: 'enclume' }, { to: reach + 0.8, z: 4 }] as const) expect(step(o).moved, JSON.stringify(o)).toBeCloseTo(plain, 2);
    expect(step({ to: reach + 0.8, back: true }).moved).toBeCloseTo(step({ to: 9, back: true }).moved, 5);
  });
});

describe('arc de Sifa', () => {
  const shot = (o: { shove?: boolean; hp?: number; volley?: boolean; heal?: boolean }) => {
    const a = arena('sifa', true), f = a.pop.spawn('piocheur', V(0, -1.4)); f.hp = o.hp ?? 12; a.hero.hp = 40; a.hero.stamina = 60; a.hero.pitch = -0.1; vi.spyOn(a.hero, 'receiveHit').mockReturnValue('ignored');
    let gain = 0, last = 0, reeling = true; a.ctx.bus.on('player:execute', () => { gain = a.hero.stamina - last; reeling = f.finishable === true; });
    if (o.shove !== false) { button(2); a.run(0.1); tap(a); button(2, false); a.run(0.05); expect(f.finishable).toBe(true); }
    if (o.volley) { key('KeyE'); a.run(0.6); return { a, f, gain, reeling }; }
    button(0); a.run(0.35); if (o.heal) f.hp = f.maxHp; button(0, false); a.run(0.5, () => { last = a.hero.stamina; }); return { a, f, gain, reeling };
  };
  it('bourrade puis tir immédiat : mise à mort, vie et souffle rendus', () => {
    const { a, f, gain } = shot({}); expect(f.alive).toBe(false); expect(a.of('player:execute')).toHaveLength(1); expect(a.hero.hp).toBe(40 + EXECUTE.heal); expect(gain).toBeCloseTo(EXECUTE.stamina, 0);
  });
  it('le chancellement peut finir pendant que l’arc se bande, pas la faiblesse', () => {
    const go = (weak: boolean, hp: number) => { const a = arena('sifa'), f = a.dummy(8, 9000); a.hero.pitch = -0.05; f.hp = 3000; Object.assign(f, { finishable: weak }); button(0); a.run(0.4); Object.assign(f, { finishable: false }); f.hp = hp; button(0, false); a.run(0.6); expect(f.hits).toHaveLength(1); return { a, f }; };
    const done = go(true, 3000); expect(done.f.alive).toBe(false); expect(done.a.of('player:execute')).toHaveLength(1);
    // La flèche suivante, reprise au bassin, n'a rien retenu.
    const next = done.a.dummy(8, 9000); next.hp = 3000; tap(done.a, 0.4); done.a.run(0.6); expect(next.hits).toHaveLength(1); expect(next.alive).toBe(true);
    for (const r of [go(false, 3000), go(true, 4000)]) { expect(r.f.alive).toBe(true); expect(r.a.of('player:execute')).toEqual([]); }
  });
  it('jamais chancelant, jamais achevé ; la Volée ne retient rien', () => {
    expect(shot({ shove: false }).a.of('player:execute')).toEqual([]);
    const a = arena('sifa'), f = a.dummy(8, 9000); f.hp = 3000; a.hero.pitch = -0.05; Object.assign(f, { finishable: true }); key('KeyE'); a.run(FRAME); Object.assign(f, { finishable: false }); a.run(0.6);
    expect(f.hits.length).toBeGreaterThan(0); expect(f.alive).toBe(true); expect(a.of('player:execute')).toEqual([]);
  });
  it('l’allonge accélère les traits sans toucher aux dégâts ; sans bonus, rien ne change', () => {
    expect(BOW.reach).toBe(HERO_BASE.sifa.reach); expect(arrowReach(HERO_BASE.sifa.reach)).toBe(1);
    const fly = (k: number) => { const a = arena('sifa', false, { reach: HERO_BASE.sifa.reach * k }), f = a.dummy(12); let at = 0, t = 0, low = 9; a.hero.pitch = 0.02; button(0); a.run(0.8); button(0, false); a.run(1, () => { t += FRAME; if (!at && f.hits.length) { at = t; low = f.hits[0]!.point.y; } }); return { at, low, amount: f.hits[0]!.amount }; };
    const base = fly(1), long = fly(1.4); expect(arrowSpeed(1) * arrowReach(1.9 * 1.4)).toBeCloseTo(BOW.speedMax * 1.4, 6);
    expect(long.at).toBeLessThan(base.at); expect(long.low).toBeGreaterThan(base.low); expect(long.amount).toBeCloseTo(base.amount, 6);
  });
});

describe('esquive parfaite contre bond et charge', () => {
  /** Un vrai bond lancé de `z` ; `lead` : esquive entamée tant de secondes avant l'impact qu'elle évite. */
  const leap = (kind: 'fouisseur' | 'sonneur', z: number, o: { lead?: number; keys?: string[]; aside?: number; at?: number } = {}) => {
    const a = arena('brenna', true), u = a.pop.spawn(kind, V(0, -z)) as unknown as FoeUnit; u.heading = 0; const seen = vi.spyOn(a.hero, 'receiveHit');
    begin(u, kind === 'sonneur' ? SPECS.sonneur.attacks.charge! : SPECS.fouisseur.attacks.bond!);
    if (o.aside) a.hero.position.x = o.aside;
    let n = 0, hit = 0; const press = o.at === undefined ? -1 : o.at - Math.round(o.lead! * 60);
    for (; n < 140 && u.state !== 'recover'; n++) { if (n === press) { for (const k of o.keys ?? []) key(k); key('Space'); } a.run(FRAME); if (!hit && a.of('player:hurt').length) hit = n; if (o.at === undefined && hit) break; }
    const r = { hit, calls: seen.mock.calls.length, perfect: a.of('player:perfect').length, told: a.of('player:hurt').map((e) => e.result), hp: a.hero.hp }; close.splice(0).forEach((c) => c()); return r;
  };
  it.each([['fouisseur', 2.4], ['fouisseur', 3.2], ['fouisseur', 4], ['sonneur', 5], ['sonneur', 7]] as const)('%s à %f m : de côté ou en arrière, 0,04 à 0,15 s avant l’impact', (kind, z) => {
    const plain = leap(kind, z); expect(plain.told).toEqual(['hit']); const bad: string[] = [];
    for (const keys of [['KeyD'], ['KeyA'], ['KeyS']]) for (const lead of [0.04, 0.08, 0.12, 0.15]) {
      const r = leap(kind, z, { at: plain.hit, lead, keys });
      // Reculer dans l'axe ne fait que retarder : le même bond peut rattraper le héros une fois l'esquive finie, comme avant. De côté, jamais.
      const clean = r.calls === 1 && r.hp === HERO_BASE.brenna.maxHp, caught = keys[0] === 'KeyS' && r.calls === 2 && r.told[1] === 'hit';
      if (r.perfect !== 1 || r.told.filter((x) => x === 'dodged').length !== 1 || !(clean || caught)) bad.push(`${keys} ${lead} ${JSON.stringify(r)}`);
    }
    expect(bad).toEqual([]);
    // Bien trop tôt : pas de cadeau.
    expect(leap(kind, z, { at: plain.hit, lead: 0.26, keys: ['KeyD'] }).perfect).toBe(0);
  });
  it('sans esquive, un bond qui passe à 1,5 m ne blesse ni n’annonce rien', () => {
    for (const [kind, z] of [['fouisseur', 3.2], ['sonneur', 6]] as const) { const r = leap(kind, z, { aside: 1.5 }); expect([r.calls, r.told, r.perfect]).toEqual([0, [], 0]); expect(r.hp).toBe(HERO_BASE.brenna.maxHp); }
  });
  it('frôler n’est pas toucher : le même bond peut encore blesser', () => {
    const { ctx } = fakeWorld(), calls: boolean[] = [], hero = { position: V(1.3, 0), velocity: V(0, 0), eye: V(0, 0), yaw: 0, stamina: 100, hp: 100, alive: true, evading: true, fled: V(1.3, 0) as THREE.Vector3 | null, receiveHit: () => { calls.push(hero.evading); return hero.evading ? 'dodged' : 'hit'; } };
    ctx.player = () => hero as never; const system = createFoes(ctx); ctx.foes = () => system;
    const u = system.spawn('fouisseur', V(0, -3)) as unknown as FoeUnit; hero.position.set(0, 0, 0); begin(u, SPECS.fouisseur.attacks.bond!); hero.position.set(1.3, 0, 0);
    for (let i = 0; i < 120 && u.state !== 'recover'; i++) { system.update(FRAME, i * FRAME); if (calls.length === 1) { hero.evading = false; hero.position.copy(u.position); } }
    expect(calls).toEqual([true, false]); expect(PACK.leapHit).toBeLessThan(PACK.leapGraze);
  });
});

describe('souffle coupé par la cloche', () => {
  const daze = (id: HeroId = 'brenna') => { const a = arena(id, true); a.run(0.1); return a; };
  it('coup, esquive et garde refusés tant qu’il dure, puis rendus ; annoncé une seule fois', () => {
    for (const id of HEROES) {
      const a = daze(id); button(2); a.run(0.1); expect(a.hero.guard.up).toBe(true); a.pop.daze(BOSS.daze); a.run(FRAME * 2);
      expect([a.hero.exhausted, a.hero.guard.up], id).toEqual([true, false]);
      a.run(0.1); expect(a.hero.guard.up).toBe(false); button(2, false); tap(a); key('Space'); a.run(0.05); key('Space', false); key('KeyF'); a.run(0.05); key('KeyF', false); button(2); a.run(0.1); button(2, false);
      expect(a.hero.guard.up).toBe(false); for (const k of ['player:swing', 'player:draw', 'player:dodge', 'player:shove'] as const) expect(a.of(k), k).toEqual([]);
      expect(a.of('player:refused').length).toBeGreaterThan(2); a.run(BOSS.daze - 0.2); expect(a.of('player:exhausted')).toHaveLength(1);
      expect(a.hero.exhausted).toBe(false); expect(a.hero.stamina).toBeGreaterThanOrEqual(30); expect([a.of('player:swing'), a.of('player:draw')]).toEqual([[], []]);
      tap(a); a.run(0.1); expect(a.of('player:swing').length + a.of('player:draw').length, id).toBe(1); close.splice(0).forEach((c) => c());
    }
  });
  it('un appui en attente est lâché, le Cri de ralliement passe outre', () => {
    const a = daze(); tap(a, 0.02); a.run(0.3); button(0); a.run(0.02); button(0, false); a.pop.daze(BOSS.daze); a.run(0.5); expect(a.of('player:swing')).toHaveLength(1);
    key('KeyE'); a.run(0.05); expect(a.hero.exhausted).toBe(false); tap(a); a.run(0.6); expect(a.of('player:swing')).toHaveLength(2); expect(a.of('player:exhausted')).toHaveLength(1);
  });
  it('déjà à bout de souffle : rien n’est annoncé deux fois', () => {
    const a = daze(); a.hero.stamina = 5; key('Space'); a.run(0.05); expect(a.of('player:exhausted')).toHaveLength(1); a.pop.daze(BOSS.daze); a.run(BOSS.daze + 0.1); expect(a.of('player:exhausted')).toHaveLength(1); expect(a.hero.exhausted).toBe(false);
  });
  it('nettoyage, mort et relevée pendant l’étourdissement : rien ne reste bloqué', () => {
    const a = daze(); a.pop.daze(BOSS.daze); a.run(0.2); a.system.clear(); expect(a.hero.exhausted).toBe(false); expect(a.hero.stamina).toBeGreaterThanOrEqual(30); a.run(0.2); expect(a.hero.exhausted).toBe(false);
    a.pop.daze(BOSS.daze); a.run(0.2); expect(a.hero.exhausted).toBe(true); a.hero.receiveHit({ ...a.hurt(), amount: 999 }); expect(a.hero.alive).toBe(false); a.run(0.1);
    a.hero.teleport(V(0, 0), 0); a.run(0.1); expect([a.hero.alive, a.hero.exhausted]).toEqual([true, false]); expect(a.hero.stamina).toBe(100); tap(a); a.run(0.1); expect(a.of('player:swing')).toHaveLength(1);
    // Relevé avant même que les Sourds aient bougé.
    a.pop.daze(BOSS.daze); a.run(0.2); a.hero.receiveHit({ ...a.hurt(), amount: 999 }); a.hero.teleport(V(0, 0), 0); a.run(BOSS.daze + 0.1); expect(a.hero.exhausted).toBe(false);
  });
});

describe('plaque du cuirassé', () => {
  const hit = (o: Partial<OutgoingHit>): Unit => { const a = arena('brenna', true), u = a.pop.spawn('enclume', V(0, -3), 1, 'cuirasse'); u.heading = 0; u.takeHit({ amount: 10, dir: 'left', kind: 'light', point: u.position.clone(), push: V(0, -1), source: 'hero', ...o }); return u; };
  it('cède à la riposte et au trait au visage, qui en profitent ; pas à un coup ordinaire ni à l’arsenal', () => {
    for (const o of [{ crit: true }, { crit: true, kind: 'arrow' as const }]) { const u = hit(o); expect(u.plated).toBe(false); expect(u.maxHp - u.hp).toBeCloseTo(10, 5); }
    for (const o of [{}, { kind: 'arrow' as const }, { crit: true, source: 'arsenal' as const }]) { const u = hit(o); expect(u.plated).toBe(true); expect(u.maxHp - u.hp).toBeCloseTo(4, 5); }
  });
  it.each(['brenna', 'sifa'] as const)('%s : esquive parfaite du bloc, riposte, puis de face : au plus 1,4 fois le temps de l’enragé', (id) => {
    const fight = (elite: EliteId): number => {
      const a = arena(id, true), z = id === 'sifa' ? 6 : 2.2, u = a.pop.spawn('enclume', V(0, -z), 1, elite); u.heading = 0;
      key('Space'); a.run(0.05); key('Space', false); expect(a.hero.receiveHit({ ...a.hurt('slam'), unblockable: true, sourceId: u.id })).toBe('dodged'); expect(a.of('player:perfect')).toHaveLength(1);
      vi.spyOn(a.hero, 'receiveHit').mockReturnValue('ignored'); a.run(0.25);
      // Face à face, souffle constant : seul compte ce que les coups enlèvent.
      let t = 0; const still = (): void => { t += FRAME; home(a); a.hero.stamina = 100; if (u.alive) { u.position.set(0, 0, -z); u.heading = 0; u.knock.set(0, 0, 0); } };
      while (u.alive && t < 60) { button(0); a.run(id === 'sifa' ? 0.6 : 0.1, still); button(0, false); a.run(id === 'sifa' ? 0.3 : 0.4, still); }
      expect(u.alive).toBe(false); close.splice(0).forEach((c) => c()); return t;
    };
    const plate = fight('cuirasse'), mad = fight('enrage'); expect(plate / mad, `${plate.toFixed(1)} s contre ${mad.toFixed(1)} s`).toBeLessThanOrEqual(1.4);
  });
});
