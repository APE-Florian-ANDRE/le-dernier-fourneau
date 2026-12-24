/** Élan, mise à mort, esquive parfaite, bourrade, fluidité : vrai héros, vrais appuis. */
import * as THREE from 'three';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { EventBus, type GameEvents } from '../src/core/events';
import { NEUTRAL } from '../src/core/mods';
import type { AttackKind, Dir, HeroId, HeroStats, IncomingHit } from '../src/core/types';
import { createFoes } from '../src/foes';
import { HERO_BASE } from '../src/game/balance';
import { createPlayer } from '../src/player';
import { Momentum } from '../src/player/combo';
import { SwingMachine } from '../src/player/swing';
import { COMBO, EXECUTE, GUARD, HITSTOP_MAX, SHOVE, SKILL, STAMINA } from '../src/player/tuning';
import { ViewModel, type ViewState } from '../src/player/viewmodel';
import { FakeFoe, fakeWorld } from './aide';
import { realModels } from './modeles';

const win = new EventTarget(), FRAME = 1 / 60;
beforeAll(() => { vi.stubGlobal('window', win); });
afterAll(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

const key = (code: string, on = true): void => { win.dispatchEvent(Object.assign(new Event(on ? 'keydown' : 'keyup', { cancelable: true }), { code })); };
const button = (n: 0 | 2, on = true): void => { win.dispatchEvent(Object.assign(new Event(on ? 'mousedown' : 'mouseup'), { button: n })); };

function arena(id: HeroId = 'brenna') {
  const world = fakeWorld(), { ctx, foes } = world, seen: { k: string; e: unknown }[] = [];
  ctx.stats = () => HERO_BASE[id] as HeroStats;
  for (const k of ['player:swing', 'player:combo', 'player:perfect', 'player:execute', 'player:shove', 'player:refused', 'player:draw', 'player:skill', 'player:dodge', 'slowmo', 'hitstop', 'shake'] as const) ctx.bus.on(k, (e) => { seen.push({ k, e }); });
  const hero = createPlayer(ctx, new EventTarget() as unknown as HTMLElement); hero.setHero(id);
  let t = 0;
  const run = (seconds: number): void => { for (let i = 0; i < Math.round(seconds * 60); i++) hero.update(FRAME, t += FRAME); };
  const of = <K extends keyof GameEvents>(k: K): GameEvents[K][] => seen.filter((s) => s.k === k).map((s) => s.e as GameEvents[K]);
  const foe = (z: number, o: { hp?: number; kind?: FakeFoe['kind']; finishable?: boolean; x?: number } = {}): FakeFoe => {
    const f = new FakeFoe(ctx.bus, o.x ?? 0, -z, o.hp ?? 1e5, o.kind); foes.push(f); return Object.assign(f, { finishable: o.finishable ?? false });
  };
  const hurt = (amount = 10, kind: AttackKind = 'light', dir: Dir = 'left'): IncomingHit => ({ amount, dir, kind, from: new THREE.Vector3(0, 0, -1.5), sourceId: 77 });
  run(0.05);
  return { ctx, hero, run, of, foe, hurt, end: () => { for (const c of ['KeyW', 'KeyS', 'KeyF', 'Space', 'KeyE', 'ShiftLeft']) key(c, false); button(0, false); button(2, false); hero.dispose(); } };
}

describe('élan', () => {
  it('paliers, perte d’un palier, expiration', () => {
    const log: string[] = [], m: Momentum = new Momentum((lost) => { log.push(`${m.tier}${lost ? '-' : '+'}`); });
    for (let i = 0; i < 26; i++) m.gain(1);
    expect(log).toEqual(['1+', '2+', '3+']); expect([m.damage, m.regen]).toEqual([1.12, 1.15]);
    m.wound(); expect([m.count, m.tier]).toEqual([14, 2]);
    m.update(COMBO.hold - 0.1); expect(m.tier).toBe(2); m.gain(1); expect(m.left).toBe(1);
    m.update(COMBO.hold + 0.1); expect([m.count, m.tier, m.left]).toEqual([0, 0, 0]); expect(log.slice(3)).toEqual(['2-', '0-']);
    m.gain(3); m.wound(); expect(m.count).toBe(0); expect(log).toHaveLength(5);
  });
  it('un coup compte une fois, même s’il touche deux Sourds ; les dégâts suivent le palier', () => {
    const a = arena(), f = a.foe(1.6); a.foe(1.6, { x: 0.5 });
    button(0); a.run(0.05); button(0, false); a.run(0.8);
    expect(a.hero.combo!.count).toBe(1); const plain = f.hits[0]!;
    (a.hero.combo as Momentum).gain(26); button(0); a.run(0.05); button(0, false); a.run(0.8);
    expect(f.hits[1]!.amount / plain.amount).toBeCloseTo(1.12, 5);
    a.hero.receiveHit(a.hurt()); expect(a.hero.combo!.tier).toBe(2); expect(a.of('player:combo').at(-1)!.lost).toBe(true); a.end();
  });
  it('le marteau compte double au premier contact, le coup d’enclume non', () => {
    const a = arena('oric'); a.foe(1.6); a.foe(1.6, { x: 0.5 }); button(0); a.run(0.05); button(0, false); a.run(1.2);
    expect(a.hero.combo!.count).toBe(COMBO.heavy); a.end();
    const b = arena('oric'); b.foe(1.6); key('KeyE'); b.run(SKILL.anvilWindup + 0.5); expect(b.hero.combo!.count).toBe(COMBO.hit); b.end();
  });
});

describe('élan au répit', () => {
  const start = { index: 1, total: 5, title: '', line: '' };
  const hot = () => { const a = arena(), m = a.hero.combo as Momentum; m.gain(26); a.run(1); return { a, m, left: m.left }; };
  it('tient tout le répit, jauge figée, puis se perd si l’on fuit les Sourds', () => {
    const { a, m, left } = hot(); expect(left).toBeLessThan(1);
    a.ctx.bus.emit('wave:end', { index: 0 }); a.run(9); expect([m.tier, m.left]).toEqual([3, left]);
    a.ctx.bus.emit('wave:start', start); a.run(COMBO.grace - 0.1); expect([m.tier, m.left]).toEqual([3, left]);
    a.run(COMBO.hold * left - 0.2); expect(m.tier).toBe(3); a.run(0.5); expect(m.count).toBe(0); a.end();
  });
  it('le premier coup porté relance l’usure', () => {
    const { a, m } = hot(); a.ctx.bus.emit('wave:end', { index: 0 }); a.run(9); a.ctx.bus.emit('wave:start', start);
    m.gain(1); a.run(COMBO.hold + 0.1); expect(m.count).toBe(0); a.end();
  });
  it('une blessure coûte un palier même suspendu', () => {
    const { a, m, left } = hot(); a.ctx.bus.emit('wave:end', { index: 0 }); a.hero.receiveHit(a.hurt());
    expect([m.count, m.tier]).toEqual([COMBO.steps[2], 2]); a.run(9); expect([m.tier, m.left]).toEqual([2, left]); a.end();
  });
  it('le chef qui vient seul compte comme une arrivée ; en pleine vague, il ne change rien', () => {
    const chief = { foe: new FakeFoe(new EventBus(), 0, -20, 100, 'sonneur'), name: 'Vorgar' };
    const { a, m } = hot(); a.ctx.bus.emit('wave:end', { index: 5 }); a.run(9); a.ctx.bus.emit('boss:start', chief);
    a.run(COMBO.grace - 0.1); expect(m.tier).toBe(3); a.run(COMBO.hold); expect(m.count).toBe(0); a.end();
    const b = hot(); b.a.ctx.bus.emit('boss:start', chief); b.a.run(COMBO.hold); expect(b.m.count).toBe(0); b.a.end();
    // Suspension déjà comptée : le chef ne la prolonge pas.
    const c = hot(); c.a.ctx.bus.emit('wave:end', { index: 8 }); c.a.ctx.bus.emit('wave:start', start); c.a.run(3); c.a.ctx.bus.emit('boss:start', chief);
    c.a.run(COMBO.grace - 3 + COMBO.hold); expect(c.m.count).toBe(0); c.a.end();
  });
  it('la remise à neuf oublie la suspension', () => {
    const { a, m } = hot(); a.ctx.bus.emit('wave:end', { index: 0 }); a.hero.teleport(new THREE.Vector3(), 0); expect(m.count).toBe(0);
    m.update(1); (m as unknown as { count: number }).count = 6; (m as unknown as { left: number }).left = 1; m.update(COMBO.hold); expect(m.count).toBe(0); a.end();
  });
});

describe('aube', () => {
  it('une nuit tenue ne peut plus abattre le héros, jusqu’à sa remise à neuf', () => {
    const a = arena(); a.hero.hp = 5; a.ctx.bus.emit('night:dawn', {}); expect(a.hero.receiveHit(a.hurt(50))).toBe('ignored');
    expect([a.hero.hp, a.hero.alive]).toEqual([5, true]);
    a.hero.teleport(new THREE.Vector3(), 0); expect(a.hero.receiveHit(a.hurt(10))).toBe('hit'); a.end();
  });
});

describe('commandes tenues', () => {
  const speed = (a: ReturnType<typeof arena>): number => Math.hypot(a.hero.velocity.x, a.hero.velocity.z);
  const cut = (a: ReturnType<typeof arena>, during: () => void = () => undefined): void => { a.hero.setControl(false); a.run(0.5); during(); a.run(0.5); a.hero.setControl(true); };
  it('marche et course reprennent sans nouvel appui', () => {
    const a = arena(); key('KeyW'); key('ShiftLeft'); a.run(0.8); const full = speed(a); expect(full).toBeGreaterThan(4);
    cut(a, () => { expect(speed(a)).toBeLessThan(0.2); }); a.run(0.8); expect(speed(a)).toBeCloseTo(full, 1); a.end();
  });
  it('touche relâchée ou enfoncée pendant la coupure : l’état réel compte', () => {
    const a = arena(); key('KeyW'); a.run(0.5); cut(a, () => key('KeyW', false)); a.run(0.5); expect(speed(a)).toBeLessThan(0.05);
    cut(a, () => key('KeyW')); a.run(0.5); expect(speed(a)).toBeGreaterThan(2); a.end();
  });
  it('la garde tenue remonte, sans parade gratuite', () => {
    const a = arena(); button(2); a.run(0.5); expect(a.hero.guard.up).toBe(true);
    cut(a, () => { expect(a.hero.guard.up).toBe(false); }); a.run(0.02); expect(a.hero.guard.up).toBe(true);
    expect(a.hero.receiveHit(a.hurt(10, 'light', a.hero.guard.dir))).toBe('blocked');
    cut(a, () => button(2, false)); a.run(0.1); expect(a.hero.guard.up).toBe(false);
    // Bouton pressé pendant la coupure : même règle.
    cut(a, () => button(2)); a.run(0.02); expect(a.hero.guard.up).toBe(true); expect(a.hero.receiveHit(a.hurt(10, 'light', a.hero.guard.dir))).toBe('blocked'); a.end();
  });
  it('le clic d’attaque ne repart jamais seul', () => {
    for (const id of ['brenna', 'sifa'] as const) {
      const a = arena(id), acts = (): number => a.of('player:swing').length + a.of('player:draw').length;
      a.hero.setControl(false); button(0); a.run(0.2); a.hero.setControl(true); a.run(1); expect(acts(), id).toBe(0); button(0, false);
      button(0); a.run(0.01); a.hero.setControl(false); a.run(1.5); const n = acts(); a.hero.setControl(true); a.run(1); expect(acts(), id).toBe(n); a.end();
    }
  });
  it('Espace, E, F et C pressés pendant la coupure ne déclenchent rien', () => {
    const a = arena(); cut(a, () => { for (const c of ['Space', 'KeyE', 'KeyF', 'KeyC']) key(c); }); a.run(0.6);
    for (const k of ['player:dodge', 'player:skill', 'player:swing', 'player:refused'] as const) expect(a.of(k), k).toEqual([]);
    expect(a.hero.position.y).toBe(0); key('KeyC', false); a.end();
  });
  it('hors de la fenêtre, tout est oublié ; Cmd relâchée ne laisse aucune touche collée', () => {
    const a = arena(); key('KeyW'); button(2); a.run(0.3); win.dispatchEvent(new Event('blur')); a.run(0.6);
    expect(speed(a)).toBeLessThan(0.05); expect(a.hero.guard.up).toBe(false);
    key('KeyW', false); key('KeyW'); a.run(0.4); expect(speed(a)).toBeGreaterThan(2); key('MetaLeft', false); a.run(0.6); expect(speed(a)).toBeLessThan(0.05); a.end();
  });
  it('Ctrl et Cmd restent au navigateur, et le défaut n’est retenu qu’en jeu', () => {
    const a = arena(), press = (o: object): Event => { const e = Object.assign(new Event('keydown', { cancelable: true }), { code: 'KeyW', ...o }); win.dispatchEvent(e); return e; };
    expect(press({ metaKey: true }).defaultPrevented).toBe(false); expect(press({ ctrlKey: true }).defaultPrevented).toBe(false); a.run(0.3); expect(speed(a)).toBe(0);
    a.hero.setControl(false); expect(press({}).defaultPrevented).toBe(false); a.hero.setControl(true); expect(press({ repeat: true }).defaultPrevented).toBe(true); a.end();
  });
  it('boutons intervertis garde tenue : la relâcher suffit', () => {
    const a = arena(); button(2); a.run(0.1); a.ctx.settings.swapMouse = true; button(2, false); a.run(0.1); expect(a.hero.guard.up).toBe(false); a.end();
  });
});

describe('mise à mort', () => {
  it('achève à l’épée, d’un estoc de près et à la flèche ; rend souffle et vie', () => {
    for (const [id, thrust] of [['brenna', false], ['oric', false], ['sifa', true], ['sifa', false]] as const) {
      const a = arena(id), f = a.foe(1.5, { hp: 900, finishable: true }); a.hero.hp = 40; a.hero.stamina = 50;
      if (thrust) key('KeyF'); else button(0); a.run(0.5); button(0, false); a.run(0.6);
      expect(f.alive, id).toBe(false); const [e] = a.of('player:execute'); expect(e!.foe).toBe(f); expect(e!.heal).toBe(4); expect(a.hero.hp).toBe(44);
      expect(a.hero.stamina).toBeGreaterThan(50); expect(Math.max(...a.of('hitstop').map((h) => h.ms))).toBe(HITSTOP_MAX); a.end();
    }
  });
  it('un Sourd ordinaire n’est pas achevé', () => { const a = arena(), f = a.foe(1.5, { hp: 900 }); button(0); a.run(0.6); expect(f.alive).toBe(true); expect(a.of('player:execute')).toEqual([]); a.end(); });
  /** Bourrade sur un vrai Rôdeur, garde lâchée et clic aussitôt. */
  const bash = (id: HeroId, part: number, shove = true) => {
    const a = arena(id), system = createFoes(a.ctx); a.ctx.foes = () => system; a.ctx.player = () => a.hero;
    const f = system.spawn('rodeur', new THREE.Vector3(0, 0, -1.4)); f.hp = f.maxHp * part; a.hero.hp = 40; a.hero.stamina = 60;
    // Désarmé : seul le geste du héros compte ici.
    vi.spyOn(a.hero, 'receiveHit').mockReturnValue('ignored');
    let reeling = true, t = 0; a.ctx.bus.on('player:execute', () => { reeling = f.finishable === true; });
    const both = (s: number): void => { for (let i = 0; i < Math.round(s * 60); i++) { a.run(FRAME); system.update(FRAME, t += FRAME); } };
    if (shove) { button(2); both(0.1); button(0); both(0.1); expect(f.finishable, id).toBe(part < EXECUTE.below); button(0, false); button(2, false); } else both(0.1);
    const before = a.hero.stamina; button(0); both(0.05); button(0, false); both(1); a.end(); return { a, f, before, reeling };
  };
  it('après une bourrade, le marteau d’Oric arrive à temps, comme l’épée', () => {
    const { a, f } = bash('oric', 0.3); expect(f.alive).toBe(false);
    const [e] = a.of('player:execute'); expect(e!.foe).toBe(f); expect(e!.heal).toBe(EXECUTE.heal); expect(a.hero.hp).toBe(40 + EXECUTE.heal);
    expect(a.of('player:execute')).toHaveLength(1); expect(bash('brenna', 0.3).a.of('player:execute')).toHaveLength(1);
  });
  it('le chancellement peut finir avant l’impact, pas la faiblesse ; jamais chancelant, jamais achevé', () => {
    const swing = (o: { weak?: boolean; heal?: boolean }) => {
      const a = arena('oric'), f = a.foe(1.5, { hp: 9000, finishable: o.weak ?? true }); f.hp = 3000; a.hero.hp = 40; a.hero.stamina = 50;
      button(0); a.run(0.1); button(0, false); const paid = a.hero.stamina; Object.assign(f, { finishable: false }); if (o.heal) f.hp = 4000;
      let back = 0; a.ctx.bus.on('player:execute', () => { back = a.hero.stamina - paid; }); a.run(0.9); a.end(); return { a, f, back };
    };
    const done = swing({}); expect(done.f.alive).toBe(false); expect(done.a.hero.hp).toBe(44); expect(done.back).toBeCloseTo(EXECUTE.stamina, 5);
    for (const o of [{ weak: false }, { heal: true }]) { const r = swing(o); expect(r.f.hits).toHaveLength(1); expect(r.f.alive).toBe(true); expect(r.a.of('player:execute')).toEqual([]); }
  });
});

describe('riposte à l’arc', () => {
  /** Vise le torse : jamais la tête, qui a son propre bonus. */
  const archer = () => { const a = arena('sifa'); a.hero.pitch = -0.1; return a; };
  /** Bande et lâche une flèche ; renvoie le coup reçu par la cible. */
  const loose = (a: ReturnType<typeof arena>, f: FakeFoe) => { const n = f.hits.length; button(0); a.run(0.4); button(0, false); a.run(0.6); expect(f.hits).toHaveLength(n + 1); return f.hits[n]!; };
  const parry = (a: ReturnType<typeof arena>): void => { button(2); a.run(0.05); expect(a.hero.receiveHit(a.hurt(10, 'light', a.hero.guard.dir))).toBe('parried'); button(2, false); a.run(0.02); };
  it('après une parade ou une esquive parfaite : un trait renforcé, un seul', () => {
    for (const how of ['parade', 'esquive'] as const) {
      const a = archer(), f = a.foe(6), plain = loose(a, f); a.hero.stamina = 100;
      if (how === 'parade') parry(a); else { key('Space'); a.run(0.1); expect(a.hero.receiveHit(a.hurt())).toBe('dodged'); expect(a.of('player:perfect')).toHaveLength(1); key('Space', false); a.run(0.25); a.hero.position.set(0, 0, 0); a.hero.velocity.set(0, 0, 0); }
      const quiet = a.of('hitstop').length, strong = loose(a, f); expect(strong.amount / plain.amount, how).toBeCloseTo(GUARD.riposteBonus, 5); expect([plain.crit, strong.crit]).toEqual([false, true]);
      // L'arrêt sur image reste celui d'un trait ordinaire.
      expect(a.of('hitstop').slice(quiet).map((h) => h.ms)).toEqual([24]);
      const after = loose(a, f); expect(after.amount).toBeCloseTo(plain.amount, 5); expect(after.crit).toBe(false); a.end();
    }
  });
  it('un trait qui traverse ne la porte qu’à sa première cible', () => {
    const a = archer(), first = a.foe(4, { hp: 1 }), second = a.foe(7); parry(a);
    button(0); a.run(0.9); button(0, false); a.run(0.6); expect(first.alive).toBe(false); expect(first.hits[0]!.crit).toBe(true);
    expect(second.hits[0]!.crit).toBe(false); expect(second.hits[0]!.amount / first.hits[0]!.amount).toBeCloseTo(0.75 / GUARD.riposteBonus, 5); a.end();
  });
  it('la Volée ne la prend ni ne la consomme', () => {
    const a = archer(), f = a.foe(6), plain = loose(a, f); a.hero.stamina = 100; const n = f.hits.length; parry(a);
    key('KeyE'); a.run(0.3); const volley = f.hits.slice(n); expect(volley.length).toBeGreaterThan(0); expect(volley.every((h) => h.crit === false)).toBe(true);
    expect(loose(a, f).amount / plain.amount).toBeCloseTo(GUARD.riposteBonus, 5); a.end();
  });
  it('Brenna et Oric : inchangée', () => {
    for (const id of ['brenna', 'oric'] as const) {
      const a = arena(id), f = a.foe(1.6), hit = () => { const n = f.hits.length; button(0); a.run(0.05); button(0, false); a.run(1.2); return f.hits[n]!; };
      const plain = hit(); a.hero.stamina = 100; parry(a); const strong = hit();
      expect(strong.amount / plain.amount, id).toBeCloseTo(GUARD.riposteBonus, 5); expect(strong.crit).toBe(true); expect(hit().crit).toBe(false); a.end();
    }
  });
});

describe('soins', () => {
  it('les serments les réduisent, pas la remise à neuf', () => {
    const a = arena(); a.ctx.mods = () => ({ ...NEUTRAL, healing: 0.5 }); a.hero.hp = 40;
    a.hero.heal(20); expect(a.hero.hp).toBe(50); a.hero.heal(1e4); expect(a.hero.hp).toBe(110); a.end();
  });
});

describe('esquive parfaite', () => {
  const dodge = (wait: number) => { const a = arena(); key('Space'); a.run(wait); const r = a.hero.receiveHit(a.hurt()); a.hero.receiveHit({ ...a.hurt(), sourceId: 78 }); return { a, r }; };
  it('au dernier instant : ralenti, souffle rendu, une seule fois', () => {
    const { a, r } = dodge(0.1); expect(r).toBe('dodged'); expect(a.of('player:perfect')).toHaveLength(1); expect(a.of('slowmo')).toEqual([{ rate: 0.45, time: 0.22 }]);
    expect(a.hero.stamina).toBe(100); expect(a.hero.combo!.count).toBe(2);
    // Riposte ouverte : le coup suivant est renforcé.
    const f = a.foe(1.6); a.run(0.3); a.hero.position.set(0, 0, 0); button(0); a.run(0.6); expect(f.hits[0]!.crit).toBe(true); a.end();
  });
  it('trop tôt : une esquive ordinaire', () => { const { a, r } = dodge(0.2); expect(r).toBe('dodged'); expect(a.of('player:perfect')).toEqual([]); expect(a.hero.stamina).toBeCloseTo(100 - STAMINA.dodge, 5); a.end(); });
  it('ne laisse pas à bout de souffle', () => {
    const a = arena(); a.hero.stamina = 10; key('Space'); a.run(0.05); expect(a.hero.exhausted).toBe(true);
    a.hero.receiveHit(a.hurt()); expect(a.hero.exhausted).toBe(false); expect(a.hero.stamina).toBeCloseTo(10, 5); a.end();
  });
});

describe('bourrade', () => {
  it('pousse de face les légers, à peine les lourds, sans frapper en plus', () => {
    const a = arena(), near = a.foe(1.5), heavy = a.foe(1.6, { kind: 'enclume', x: 0.6 }), behind = a.foe(-1.5), weak = a.foe(1.5, { finishable: true, x: -0.5 });
    const reeled = [near, heavy].map((f) => vi.spyOn(f, 'stagger'));
    button(2); a.run(0.1); button(0); a.run(0.05); button(0, false); a.run(0.6);
    expect(a.of('player:shove')).toEqual([{ hits: 3 }]); expect(a.of('player:swing')).toEqual([]); expect(a.of('shake')).toEqual([]); expect(a.hero.guard.up).toBe(true);
    expect(near.hits).toHaveLength(1); expect(near.hits[0]!.push.z).toBeLessThan(0); expect(reeled[0]).toHaveBeenCalledWith(0.5);
    expect(heavy.hits).toHaveLength(1); expect(reeled[1]).not.toHaveBeenCalled();
    expect(behind.hits).toEqual([]); expect(weak.alive).toBe(true); expect(a.hero.stamina).toBeLessThan(100 - SHOVE.cost + 0.1);
    // Trop tôt pour recommencer : refus, toujours aucun coup.
    button(0); a.run(0.05); button(0, false); a.run(0.3); expect(a.of('player:shove')).toHaveLength(1); expect(a.of('player:refused')).toHaveLength(1);
    a.run(0.5); button(0); a.run(0.2); expect(a.of('player:shove')).toHaveLength(2); expect(a.of('player:swing')).toEqual([]); a.end();
  });
  it('le clic tenu enchaîne quand la garde se baisse, arc compris', () => {
    for (const id of ['brenna', 'oric', 'sifa', 'ilse'] as const) {
      const a = arena(id), acts = (): number => a.of('player:swing').length + a.of('player:draw').length;
      button(2); a.run(0.1); button(0); a.run(1); expect(a.of('player:shove'), id).toHaveLength(1); expect(acts(), id).toBe(0);
      button(2, false); a.run(0.2); expect(acts(), id).toBe(1); a.end();
    }
  });
  it('fait chanceler et reculer un vrai Rôdeur', () => {
    const a = arena(), system = createFoes(a.ctx); a.ctx.foes = () => system; a.ctx.player = () => a.hero;
    const f = system.spawn('rodeur', new THREE.Vector3(0, 0, -1.4)), stagger = vi.spyOn(f, 'stagger'), hp = f.hp;
    button(2); a.run(0.1); button(0); a.run(0.1); for (let i = 0; i < 20; i++) system.update(FRAME, i * FRAME);
    expect(stagger).toHaveBeenCalledWith(0.5); expect(f.hp).toBe(hp); expect(f.position.z).toBeLessThan(-1.8); a.end();
  });
});

describe('fluidité', () => {
  it('l’esquive demandée lame en vol part dès qu’elle a fini ; la garde aussi', () => {
    const a = arena('oric'); button(0); a.run(0.42); button(0, false); key('Space'); a.run(0.05); expect(a.of('player:dodge')).toHaveLength(0); a.run(0.25); expect(a.of('player:dodge')).toHaveLength(1); a.end();
    const b = arena('oric'); button(0); b.run(0.42); button(0, false); button(2); b.run(0.05); expect(b.hero.guard.up).toBe(false); b.run(0.22); expect(b.hero.guard.up).toBe(true); b.end();
  });
  it('la compétence demandée en plein coup est retenue', () => { const a = arena('oric'); button(0); a.run(0.42); button(0, false); key('KeyE'); a.run(0.3); expect(a.of('player:skill')).toHaveLength(1); expect(a.of('player:refused')).toEqual([]); a.end(); });
  const advance = (z: number | null, back = false, wall = false, x = 0): number => {
    const a = arena(); if (z !== null) a.foe(z, { x }); if (wall) a.ctx.level().lineOfSight = () => false;
    if (back) key('KeyS'); button(0); a.run(0.05); button(0, false); a.run(0.5); const d = -a.hero.position.z; expect([a.hero.yaw, a.hero.pitch]).toEqual([0, 0]); a.end(); return d;
  };
  it('l’appel du pied n’attire que vers une cible centrée, juste hors d’allonge', () => {
    const plain = advance(null), reach = HERO_BASE.brenna.reach + 0.4;
    expect(advance(reach + 0.4)).toBeGreaterThan(plain + 0.25); expect(advance(reach + 0.4)).toBeLessThan(plain + 0.6);
    for (const same of [advance(reach - 0.5), advance(reach + 1.2), advance(reach + 0.3, false, true), advance(reach, false, false, 1.6)]) expect(same).toBeCloseTo(plain, 2);
    expect(advance(reach + 0.4, true)).toBeCloseTo(advance(null, true), 5);
  });
});

describe('vue de la bourrade', () => {
  it('rien de plus devant le point de visée, pour les trois héros et les quatre gardes', async () => {
    const bad: string[] = [];
    for (const id of ['brenna', 'oric', 'sifa', 'ilse'] as const) for (const dir of ['up', 'down', 'left', 'right'] as const) {
      const { ctx } = fakeWorld(); await realModels(ctx, ['fps_arms', 'w_epee', 'w_bouclier', 'w_marteau', 'w_dague', 'w_arc', 'w_fleche']);
      const cam = ctx.camera; cam.fov = 80; cam.aspect = 16 / 9; cam.updateProjectionMatrix();
      const view = new ViewModel(ctx); view.setHero(id);
      const s: ViewState = { swing: new SwingMachine(), guardUp: true, guardDir: dir, running: false, pace: 0, stride: 0, lookX: 0, lookY: 0, drawing: false, draw: 0, vy: 0, lowered: false, bare: false, nearWall: false, flaming: false, boosted: false };
      const { weapon, off } = view as unknown as { weapon: { root: THREE.Object3D }; off: { root: THREE.Object3D } | null }, ray = new THREE.Raycaster(), at = new THREE.Vector2();
      const seen = (): boolean => {
        cam.updateMatrixWorld(true);
        for (const x of [-1, 0, 1]) for (const y of [-1, 0, 1]) { ray.setFromCamera(at.set(x * 2 / 113, y * 2 / 65), cam); for (const o of [weapon.root, off?.root]) if (o && ray.intersectObject(o, true).length) return true; }
        return false;
      };
      for (let i = 0; i < 90; i++) view.update(FRAME, s);
      if (seen()) bad.push(`${id} ${dir}, garde seule`);
      view.shove(); for (let i = 0; i < 40; i++) { view.update(FRAME, s); if (seen()) { bad.push(`${id} ${dir}, image ${i}`); break; } }
    }
    expect(bad).toEqual([]);
  });
});
