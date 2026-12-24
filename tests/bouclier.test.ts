/** Bouclier de fonte : de face rien ne passe, et chaque réponse promise par le carnet marche. Vrai héros, vrais Sourds. */
import * as THREE from 'three';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type { AttackKind, Foe, HeroId, OutgoingHit } from '../src/core/types';
import { createFoes, VIGIL_SPEC } from '../src/foes';
import { begin } from '../src/foes/attacks';
import { NIGHTS } from '../src/foes/nights';
import { DOOR, SPECS } from '../src/foes/specs';
import type { FoeUnit } from '../src/foes/unit';
import { HERO_BASE } from '../src/game/balance';
import { createPlayer } from '../src/player';
import { fakeWorld } from './aide';

const win = new EventTarget(), FRAME = 1 / 60, close: (() => void)[] = [];
beforeAll(() => { vi.stubGlobal('window', win); });
afterEach(() => { for (const f of close.splice(0)) f(); });
afterAll(() => { vi.unstubAllGlobals(); });
const button = (n: 0 | 2, on = true): void => { win.dispatchEvent(Object.assign(new Event(on ? 'mousedown' : 'mouseup'), { button: n })); };
const V = (x: number, z: number): THREE.Vector3 => new THREE.Vector3(x, 0, z);

function scene(id: HeroId = 'brenna', at = 1.7) {
  const { ctx } = fakeWorld(); let clangs = 0, wounds = 0;
  ctx.stats = () => ({ ...HERO_BASE[id] });
  ctx.bus.on('world:clang', () => { clangs++; }); ctx.bus.on('foe:hit', (e) => { if (e.amount > 0) wounds++; });
  const hero = createPlayer(ctx, new EventTarget() as unknown as HTMLElement); hero.setHero(id); ctx.player = () => hero;
  const foes = createFoes(ctx); ctx.foes = () => foes;
  const u = foes.spawn('bouclier', V(0, -at)) as Foe as FoeUnit; u.heading = 0; u.rest = 99;
  let t = 0; const run = (s: number, each?: () => void): void => { for (let i = 0; i < Math.round(s * 60); i++) { hero.update(FRAME, t += FRAME); foes.update(FRAME, t); each?.(); } };
  close.push(() => { button(0, false); button(2, false); hero.dispose(); });
  const hit = (kind: AttackKind = 'light', o: Partial<OutgoingHit> = {}): number => u.takeHit({ amount: 10, dir: 'left', kind, point: V(0, -1), push: V(0, -1), source: 'hero', ...o });
  return { ctx, hero, u, run, hit, clangs: () => clangs, wounds: () => wounds };
}

describe('porte fermée', () => {
  it('ni lame, ni marteau, ni trait, ni arsenal de face ; un choc de métal, pas de sang', () => {
    const s = scene(); for (const k of ['light', 'heavy', 'thrust', 'arrow'] as const) expect(s.hit(k, { stagger: 0.45 }), k).toBe(0);
    expect(s.hit('arrow', { source: 'arsenal' })).toBe(0); expect(s.u.hp).toBe(s.u.maxHp); expect(s.u.state).toBe('move'); expect(s.clangs()).toBe(5); expect(s.wounds()).toBe(0);
  });
  it('le dos, le visage, le feu et les grands gestes passent', () => {
    for (const o of [{ push: V(0, 1) }, { kind: 'arrow', crit: true }, { kind: 'area' }, { kind: 'slam', stagger: 0.5 }] as const) expect(scene().hit('light', o), JSON.stringify(o)).toBeCloseTo(10, 5);
  });
});

describe('réponses du carnet', () => {
  it.each(['brenna', 'oric', 'sifa', 'ilse'] as const)('%s : la bourrade ouvre assez longtemps pour frapper', (id) => {
    const s = scene(id, 1.6); s.run(0.05); button(2); s.run(0.1); button(0); s.run(0.05); button(0, false); s.run(0.25);
    expect(s.u.state).toBe('stagger'); expect(s.u.span).toBeGreaterThanOrEqual(DOOR.open); expect(s.u.closed).toBe(false); expect(s.hit()).toBeCloseTo(10, 5);
    s.u.t = s.u.span; s.run(0.1); expect(s.u.closed).toBe(true); expect(s.hit()).toBe(0);
  });
  it('la parade de sa poussée l’ouvre', () => { const s = scene(); s.u.stagger(1.5); expect(s.u.span).toBeCloseTo(1.5 * SPECS.bouclier.staggerK, 5); expect(s.hit()).toBeCloseTo(10, 5); });
  it('porte levée pour l’écrasement : ventre nu ; pendant la poussée, toujours fermé', () => {
    const { poussee, ecrasement } = SPECS.bouclier.attacks, a = scene(), b = scene();
    begin(a.u, ecrasement!); expect(a.hit()).toBeCloseTo(10, 5); begin(b.u, poussee!); expect(b.hit()).toBe(0);
  });
  it('un bon tour prend son dos : il pivote moins vite que le héros ne le contourne', () => {
    const s = scene(); let a = 0; s.run(2, () => { a += FRAME * 2.6; s.hero.position.set(Math.sin(a) * 1.8 + s.u.position.x, 0, s.u.position.z + Math.cos(a) * 1.8); });
    const p = s.hero.position, u = s.u; expect(s.hit('light', { push: V(u.position.x - p.x, u.position.z - p.z) })).toBeGreaterThan(0);
  });
});

describe('place dans le jeu', () => {
  it('jamais dans les cinq nuits ; dans la première dizaine de la veille, annoncé avec sa réponse', () => {
    expect(JSON.stringify(NIGHTS)).not.toContain('bouclier');
    const at = Array.from({ length: 10 }, (_, i) => VIGIL_SPEC.next!(i)).filter((w) => w.groups.some((g) => g.kind === 'bouclier'));
    expect(at).toHaveLength(1); expect(at[0]!.line).toContain('bourrade');
  });
});
