/** Élan, mise à mort, esquive parfaite, bourrade, fluidité : vrai héros, vrais appuis. */
import * as THREE from 'three';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { GameEvents } from '../src/core/events';
import { NEUTRAL } from '../src/core/mods';
import type { AttackKind, Dir, HeroId, HeroStats, IncomingHit } from '../src/core/types';
import { createFoes } from '../src/foes';
import { HERO_BASE } from '../src/game/balance';
import { createPlayer } from '../src/player';
import { Momentum } from '../src/player/combo';
import { SwingMachine } from '../src/player/swing';
import { COMBO, HITSTOP_MAX, SHOVE, STAMINA } from '../src/player/tuning';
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
  return { ctx, hero, run, of, foe, hurt, end: () => { for (const c of ['KeyW', 'KeyS', 'KeyF', 'Space', 'KeyE']) key(c, false); button(0, false); button(2, false); hero.dispose(); } };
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
    for (const id of ['brenna', 'oric', 'sifa'] as const) {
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
    for (const id of ['brenna', 'oric', 'sifa'] as const) for (const dir of ['up', 'down', 'left', 'right'] as const) {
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
