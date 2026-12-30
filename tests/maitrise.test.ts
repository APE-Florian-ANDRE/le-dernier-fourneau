/** Maîtrise : chaque geste fait ce qu'il dit, se paie, et n'existe ni sans choix, ni pendant qu'on n'y a pas droit, ni dans l'arène. */
import * as THREE from 'three';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type { GameEvents } from '../src/core/events';
import type { ArtId, Dir, HeroId, HeroStats, IncomingHit, OutgoingHit, VoieId } from '../src/core/types';
import { duelSheet } from '../src/game/arena';
import { ART_WAVES, ARTS, openTiers, TWIN_WAVES, twinOf, unpicked, wornArts } from '../src/game/arts';
import { HERO_BASE, HERO_IDS } from '../src/game/balance';
import { TAUGHT } from '../src/game/lecons';
import { cleanSave, loadSave } from '../src/game/profile';
import { createGameProgress } from '../src/game/progress';
import { leaning, VOIES } from '../src/game/voies';
import { createPlayer } from '../src/player';
import { ART, MOVE, SHOVE, SKILL, STAMINA, WEAPONS } from '../src/player/tuning';
import { FakeFoe, fakeWorld, MemoryStore } from './aide';

const win = new EventTarget(), FRAME = 1 / 60, close: (() => void)[] = [];
beforeAll(() => { vi.stubGlobal('window', win); });
afterEach(() => { for (const f of close.splice(0)) f(); });
afterAll(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });
const key = (code: string, on = true): void => { win.dispatchEvent(Object.assign(new Event(on ? 'keydown' : 'keyup', { cancelable: true }), { code })); };
const button = (n: 0 | 2, on = true): void => { win.dispatchEvent(Object.assign(new Event(on ? 'mousedown' : 'mouseup'), { button: n })); };
const nudge = (x: number, y: number): void => { win.dispatchEvent(Object.assign(new Event('mousemove'), { movementX: x, movementY: y })); };
const WAY: Record<Dir, [number, number]> = { left: [-40, 0], right: [40, 0], up: [0, -40], down: [0, 40] };

function arena(id: HeroId, ...arts: ArtId[]) {
  const { ctx, foes } = fakeWorld(), st: HeroStats = { ...HERO_BASE[id], ...(arts.length ? { arts } : {}) }, seen: { k: string; e: unknown }[] = [];
  ctx.stats = () => st;
  for (const k of ['player:art', 'player:execute', 'player:shove', 'foe:hit', 'projectile', 'player:swing'] as const) ctx.bus.on(k, (e) => { seen.push({ k, e }); });
  const hero = createPlayer(ctx, new EventTarget() as unknown as HTMLElement); hero.setHero(id); ctx.player = () => hero;
  let t = 0; const run = (s: number): void => { for (let i = 0; i < Math.round(s * 60); i++) hero.update(FRAME, t += FRAME); };
  const of = <K extends keyof GameEvents>(k: K): GameEvents[K][] => seen.filter((s) => s.k === k).map((s) => s.e as GameEvents[K]);
  const at = (x: number, z: number, hp = 1e5): FakeFoe => { const f = new FakeFoe(ctx.bus, x, z, hp); foes.push(f); return f; };
  const hurt = (o: Partial<IncomingHit> = {}): IncomingHit => ({ amount: 10, dir: hero.guard.dir, kind: 'light', from: new THREE.Vector3(0, 0, -1.5), sourceId: 77, ...o });
  close.push(() => { for (const c of ['KeyW', 'KeyS', 'KeyF', 'Space', 'KeyE']) key(c, false); button(0, false); button(2, false); hero.dispose(); });
  run(0.2);
  const hits = (f: FakeFoe): OutgoingHit[] => f.hits;
  const guard = (s: number): void => { button(2); run(s); };
  const shove = (forward: boolean): void => { if (forward) key('KeyW'); guard(0.3); button(0); run(0.02); button(0, false); run(0.6); key('KeyW', false); button(2, false); };
  const slash = (dir: Dir): void => { nudge(...WAY[dir]); button(0); run(0.05); button(0, false); run(1); };
  return { ctx, hero, st, run, of, at, hurt, hits, guard, shove, slash, arts: () => of('player:art').map((e) => e.id) };
}
const gone = (a: ReturnType<typeof arena>): number => a.hero.position.z;

describe('gestes appris', () => {
  it('chacun des sept agit dans les mains des trois autres héros', () => {
    for (const by of HERO_IDS) for (const id of TAUGHT[by]) for (const h of HERO_IDS) {
      if (h === by) continue; const a = arena(h, id), f = a.at(0, id === 'renvoi' ? -14 : id === 'moulinet' ? 1.5 : -1.5), what = `${id} chez ${h}`;
      if (id === 'renvoi') { a.guard(0.08); expect(a.hero.receiveHit(a.hurt({ kind: 'arrow', from: f.position, sourceId: f.id })), what).toBe('parried'); a.run(1); expect(a.hits(f), what).toHaveLength(1); }
      else if (id === 'herisson') { a.guard(0.6); expect(a.hero.receiveHit(a.hurt({ sourceId: f.id })), what).toBe('blocked'); expect(a.hits(f), what).toHaveLength(1); }
      else if (id === 'contrecoup') { const blow = (g: boolean): number => { const b = arena(h, ...(g ? [id] : [])), t = b.at(0, -1.5); b.guard(0.6); b.hero.receiveHit(b.hurt()); button(2, false); b.run(0.05); button(0); b.run(h === 'sifa' ? 1.2 : 0.05); button(0, false); b.run(1); return b.hits(t)[0]!.amount; }; expect(blow(true), what).toBeGreaterThan(blow(false) * 1.2); }
      else if (id === 'belier') { Object.defineProperty(f, 'kind', { value: 'enclume' }); const s = vi.spyOn(f, 'stagger'); a.shove(false); expect(s, what).toHaveBeenCalled(); }
      else { a.shove(id === 'percee'); expect(a.arts(), what).toEqual([id]); if (id === 'moulinet') expect(a.of('player:shove')[0]!.hits, what).toBe(1); else if (id === 'bond') expect(gone(a), what).toBeGreaterThan(0.5); else expect(a.hits(f), what).toHaveLength(1); }
    }
  });
});

describe('Brenna', () => {
  it('Renvoi : le carreau paré touche le tireur ; gardé, il ne repart pas', () => {
    for (const [art, late] of [[true, false], [true, true], [false, false]] as const) {
      const a = arena('brenna', ...(art ? ['renvoi' as const] : [])), f = a.at(0, -14); a.guard(late ? 0.6 : 0.08);
      expect(a.hero.receiveHit(a.hurt({ kind: 'arrow', from: f.position, sourceId: f.id }))).toBe(late ? 'blocked' : 'parried'); a.run(1);
      expect(a.hits(f)).toHaveLength(art && !late ? 1 : 0);
    }
  });
  it('Percée : elle avance et heurte tout le long, sans dépasser l’esquive ; sur place, rien ne change', () => {
    const plain = arena('brenna'), far = plain.at(0, -3.4); plain.shove(true); const near = gone(plain); expect(plain.of('player:shove')[0]!.hits).toBe(0); expect(plain.hits(far)).toHaveLength(0);
    const a = arena('brenna', 'percee'), f = a.at(0, -3.4); let top = 0, last = a.hero.position.z; const step = a.hero.update.bind(a.hero);
    a.hero.update = (d, t) => { step(d, t); top = Math.max(top, (last - a.hero.position.z) / d); last = a.hero.position.z; };
    a.shove(true); expect(gone(a)).toBeLessThan(near - 0.5); expect(a.of('player:shove')).toEqual([{ hits: 1 }]); expect(a.hits(f)).toHaveLength(1); expect(top).toBeLessThanOrEqual(MOVE.dodgeSpeed);
    const b = arena('brenna', 'percee'); b.shove(false); expect(Math.abs(gone(b))).toBeLessThan(0.05); expect(b.arts()).toEqual([]);
  });
  it('Ronde : la riposte de côté atteint le dos, le coup ordinaire et l’estoc non', () => {
    for (const [arts, parry, back] of [[['ronde'], true, 1], [['ronde'], false, 0], [[], true, 0]] as const) {
      const a = arena('brenna', ...arts), front = a.at(0, -1.5), behind = a.at(0, 1.6);
      if (parry) { a.guard(0.08); expect(a.hero.receiveHit(a.hurt())).toBe('parried'); button(2, false); a.run(0.05); }
      a.slash('left'); expect(a.hits(front)).toHaveLength(1); expect(a.hits(behind)).toHaveLength(back);
    }
  });
  it('Fente : l’estoc va plus loin et coûte davantage', () => {
    const go = (...arts: ArtId[]) => { const a = arena('brenna', ...arts), had = a.hero.stamina; key('KeyF'); a.run(0.05); key('KeyF', false); a.run(0.3); const cost = had - a.hero.stamina; a.run(0.6); return { z: gone(a), cost }; };
    const p = go(), f = go('fente'); expect(f.z).toBeLessThan(p.z - 0.6); expect(f.z).toBeGreaterThan(-2); expect(f.cost).toBeGreaterThan(p.cost + 3); expect(p.cost).toBeGreaterThanOrEqual(WEAPONS.brenna.thrustCost - 1);
  });
  it('Cri de défi et Serment', () => {
    const time = (...arts: ArtId[]) => { const a = arena('brenna', ...arts); const f = a.at(0, -5), far = a.at(0, -9), s = vi.spyOn(f, 'stagger'), s2 = vi.spyOn(far, 'stagger'); key('KeyE'); a.run(0.05); key('KeyE', false); return { a, left: a.hero.skill.active, near: s.mock.calls.length, far: s2.mock.calls.length }; };
    expect(time().left).toBeCloseTo(SKILL.rallyTime, 0); expect(time().near).toBe(0); const d = time('defi'); expect(d.left).toBeLessThan(4.01); expect([d.near, d.far]).toEqual([1, 0]);
    const s = time('serment'); expect(s.left).toBeLessThan(5.01); const prey = s.a.at(0, -1.5, 10); Object.defineProperty(prey, 'finishable', { get: () => prey.alive });
    s.a.slash('down'); expect(s.a.of('player:execute')).toHaveLength(1); expect(s.a.hero.skill.active).toBeGreaterThan(5 - 1.05 + 1.2); expect(s.a.hero.skill.active).toBeLessThanOrEqual(ART.serment.most);
  });
});

describe('Oric', () => {
  it('Contrecoup : garder du bon côté ouvre une riposte, pas du mauvais, pas une flèche', () => {
    const go = (o: Partial<IncomingHit>, ...arts: ArtId[]): boolean => { const a = arena('oric', ...arts), f = a.at(0, -1.6); a.guard(0.8); expect(a.hero.receiveHit(a.hurt(o))).toBe('blocked'); button(2, false); a.run(0.02); a.slash('left'); return a.hits(f)[0]!.crit === true; };
    expect(go({}, 'contrecoup')).toBe(true); expect(go({})).toBe(false); expect(go({ kind: 'arrow' }, 'contrecoup')).toBe(false);
    const a = arena('oric'); a.guard(0.8); const wrong: Dir = a.hero.guard.dir === 'left' ? 'right' : 'left'; expect(go({ dir: wrong }, 'contrecoup')).toBe(false);
  });
  it('Bélier : le porte-enclume chancelle, pas le chef ; souffle et attente doublés', () => {
    const go = (kind: string, ...arts: ArtId[]) => { const a = arena('oric', ...arts), f = a.at(0, -1.5); Object.defineProperty(f, 'kind', { value: kind }); const s = vi.spyOn(f, 'stagger'); const had = a.hero.stamina; a.guard(0.3); button(0); a.run(0.05); const cost = had - a.hero.stamina; button(0, false); a.run(0.4); return { n: s.mock.calls.length, cost }; };
    expect(go('enclume').n).toBe(0); expect(go('enclume', 'belier').n).toBe(1); expect(go('sonneur', 'belier').n).toBe(0); expect(go('rodeur', 'belier').cost - go('rodeur').cost).toBeCloseTo(SHOVE.cost, 0);
  });
  it('Fracas : de haut en bas seulement, jamais deux fois le même Sourd', () => {
    const go = (dir: Dir, ...arts: ArtId[]) => { const a = arena('oric', ...arts), f = a.at(0, -1.6), side = a.at(1.9, -1.8); a.slash(dir); return [a.hits(f).length, a.hits(side).length]; };
    expect(go('down', 'fracas')).toEqual([1, 1]); expect(go('down')).toEqual([1, 0]); expect(go('up', 'fracas')).toEqual([1, 0]);
  });
  it('Crochet : l’estoc ramène', () => {
    const go = (...arts: ArtId[]): number => { const a = arena('oric', ...arts), f = a.at(0, -2); key('KeyF'); a.run(0.05); key('KeyF', false); a.run(1); return a.hits(f)[0]!.push.z; };
    expect(go()).toBeLessThan(0); expect(go('crochet')).toBeGreaterThan(0);
  });
  it('Faille et Appel : l’onde change de forme', () => {
    const go = (...arts: ArtId[]) => { const a = arena('oric', ...arts), l = [a.at(0, -10), a.at(3.5, -0.9), a.at(0, -4)]; key('KeyE'); a.run(0.05); key('KeyE', false); a.run(1.5); return { n: l.map((f) => a.hits(f).length), push: a.hits(l[2]!)[0]!.push.z }; };
    expect(go().n).toEqual([0, 1, 1]); expect(go().push).toBeLessThan(0); expect(go('faille').n).toEqual([1, 0, 1]); const p = go('appel'); expect(p.n).toEqual([0, 1, 1]); expect(p.push).toBeGreaterThan(0);
  });
});

describe('Sifa', () => {
  const shoot = (a: ReturnType<typeof arena>, s = 1): void => { button(0); a.run(s); button(0, false); a.run(1.2); };
  it('Bond : en arrière si l’on n’avance pas', () => {
    const go = (fwd: boolean, ...arts: ArtId[]): number => { const a = arena('sifa', ...arts); a.shove(fwd); return gone(a); };
    expect(go(false, 'bond')).toBeGreaterThan(1); expect(go(false, 'bond')).toBeLessThan(3.2); expect(go(false)).toBeCloseTo(0, 1); expect(go(true, 'bond')).toBeCloseTo(go(true), 5);
  });
  it('Encoche vive : deux fois plus vite après une esquive, jamais autrement', () => {
    const go = (dodge: boolean, ...arts: ArtId[]): number => { const a = arena('sifa', ...arts); if (dodge) { key('Space'); a.run(0.02); key('Space', false); a.run(0.4); } button(0); a.run(0.2); return a.hero.draw; };
    expect(go(true, 'encoche')).toBeGreaterThan(go(true) + 0.15); expect(go(false, 'encoche')).toBeCloseTo(go(false), 5);
  });
  it('Trait clouant : la tête, pas le corps', () => {
    const go = (up: number, ...arts: ArtId[]): number => { const a = arena('sifa', ...arts), f = a.at(0, -5), s = vi.spyOn(f, 'stagger'); a.hero.pitch = up; shoot(a); expect(a.hits(f)).toHaveLength(1); return s.mock.calls.length; };
    const head = Math.atan2(new FakeFoe(arena('sifa').ctx.bus, 0, 0, 1).height * 0.93 - 1.5, 5); expect(go(head, 'cloue')).toBe(1); expect(go(head)).toBe(0); expect(go(-0.12, 'cloue')).toBe(0);
  });
  it('Ricochet : plein arc, un seul rebond, vers un autre', () => {
    const go = (s: number, ...arts: ArtId[]): number[] => { const a = arena('sifa', ...arts), l = [a.at(0, -6), a.at(3, -8), a.at(-3, -14)]; a.hero.pitch = -0.08; shoot(a, s); a.run(1); return l.map((f) => a.hits(f).length); };
    expect(go(1.2, 'ricochet')).toEqual([1, 1, 0]); expect(go(0.35, 'ricochet')).toEqual([1, 0, 0]); expect(go(1.2)).toEqual([1, 0, 0]);
  });
  it('Faisceau et Couronne', () => {
    const go = (...arts: ArtId[]) => { const a = arena('sifa', ...arts), l = [a.at(0, -9), a.at(0, 4)]; key('KeyE'); a.run(0.05); key('KeyE', false); a.run(1.5); return { n: l.map((f) => a.hits(f).length), shot: a.of('projectile').length }; };
    expect(go()).toMatchObject({ shot: 5 }); expect(go().n[0]).toBeLessThan(3); expect(go('faisceau')).toEqual({ n: [5, 0], shot: 5 }); const c = go('couronne'); expect(c.shot).toBe(10); expect(c.n[1]).toBeGreaterThan(0);
  });
});

describe('voies', () => {
  const walk = (h: HeroId, v?: VoieId) => { const a = arena(h); if (v) a.st.voie = v; return a; };
  const doomed = (a: ReturnType<typeof arena>, x: number, z: number): FakeFoe => { const f = a.at(x, z, 10); Object.defineProperty(f, 'finishable', { get: () => f.alive }); return f; };
  const shaken = (...l: FakeFoe[]) => { const s = l.map((f) => vi.spyOn(f, 'stagger')); return () => s.map((x) => x.mock.calls.length); };
  it('chacune ajoute un geste sans chiffre, et chiffre son prix', () => {
    for (const v of HERO_IDS.flatMap((h) => VOIES[h])) { expect(v.text).not.toMatch(/[\d%—']/); const s = { ...HERO_BASE.brenna }; v.apply(s); expect(s, v.id).not.toEqual(HERO_BASE.brenna); }
  });
  it('Rempart : la parade ébranle ceux qui serrent, pas les autres ni le chef', () => {
    const go = (v?: VoieId) => { const a = walk('brenna', v), l = [a.at(1.5, -1), a.at(0, -8), a.at(-1.5, -1)]; Object.defineProperty(l[2], 'kind', { value: 'sonneur' }); const n = shaken(...l); a.guard(0.08); expect(a.hero.receiveHit(a.hurt())).toBe('parried'); return n(); };
    expect(go('rempart')).toEqual([1, 0, 0]); expect(go()).toEqual([0, 0, 0]);
  });
  it('Fer de lance : en pleine course seulement', () => {
    const go = (run: boolean, v?: VoieId) => { const a = walk('brenna', v), f = a.at(0, run ? -5.2 : -1.8), n = shaken(f); if (run) { key('KeyW'); key('ShiftLeft'); a.run(0.4); } a.slash('left'); key('KeyW', false); key('ShiftLeft', false); return { n: n()[0], hit: a.hits(f).length > 0, art: a.arts() }; };
    expect(go(true, 'fer_de_lance')).toMatchObject({ n: 1, hit: true, art: ['fer_de_lance'] }); expect(go(false, 'fer_de_lance')).toMatchObject({ n: 0, hit: true }); expect(go(true).n).toBe(0);
  });
  it('Séisme : la mise à mort ébranle autour du corps', () => {
    const go = (v?: VoieId) => { const a = walk('oric', v); doomed(a, 0, -1.6); const n = shaken(a.at(2.5, -3), a.at(0, -9)); a.slash('down'); expect(a.of('player:execute')).toHaveLength(1); return n(); };
    expect(go('seisme')).toEqual([1, 0]); expect(go()).toEqual([0, 0]);
  });
  it('Enclume : gardé du bon côté, il reste sur place et repousse ; le chef tient bon', () => {
    const go = (v?: VoieId, kind = 'rodeur', side = true) => { const a = walk('oric', v), f = a.at(0, -1.5); Object.defineProperty(f, 'kind', { value: kind }); a.guard(0.8); const dir: Dir = side ? a.hero.guard.dir : a.hero.guard.dir === 'left' ? 'right' : 'left'; expect(a.hero.receiveHit(a.hurt({ sourceId: f.id, amount: 24, dir }))).toBe('blocked'); a.run(0.5); return { z: gone(a), n: a.hits(f).length }; };
    const on = go('enclume'), off = go(); expect(on.z).toBeCloseTo(0, 2); expect(on.n).toBe(1); expect(off.z).toBeGreaterThan(0.05); expect(off.n).toBe(0); expect(go('enclume', 'sonneur').n).toBe(0); expect(go('enclume', 'rodeur', false).n).toBe(0);
  });
  it('Franc-tir : un trait au visage hâte le suivant, une seule fois', () => {
    const go = (up: number, v?: VoieId) => { const a = walk('sifa', v); a.at(0, -5); a.hero.pitch = up; const draw = (): number => { button(0); a.run(0.2); const d = a.hero.draw; a.run(0.8); button(0, false); a.run(1.2); a.hero.pitch = -0.12; return d; }; draw(); return [draw(), draw()] as const; };
    const head = Math.atan2(new FakeFoe(arena('sifa').ctx.bus, 0, 0, 1).height * 0.93 - 1.5, 5), face = go(head, 'tireuse'), body = go(-0.12, 'tireuse'), none = go(head);
    expect(face[0]).toBeGreaterThan(face[1] + 0.15); expect(face[1]).toBeCloseTo(body[1], 2); expect(body[0]).toBeCloseTo(body[1], 2); expect(none[0]).toBeCloseTo(none[1], 2);
  });
  it('Pied volant : l’esquive parfaite répond d’un trait, l’esquive en avance non', () => {
    const go = (wait: number, v?: VoieId) => { const a = walk('sifa', v), f = a.at(0, -6); key('Space'); a.run(0.03 + wait); key('Space', false); expect(a.hero.receiveHit(a.hurt({ sourceId: f.id, from: f.position }))).toBe('dodged'); a.run(1.2); return a.hits(f).length; };
    expect(go(0, 'volante')).toBe(1); expect(go(0)).toBe(0); expect(go(0.2, 'volante')).toBe(0);
  });
  it('Fauche : après une mise à mort, un seul tour complet', () => {
    const go = (v?: VoieId) => { const a = walk('ilse', v); doomed(a, 0, -2.2); a.slash('left'); expect(a.of('player:execute')).toHaveLength(1); const back = a.at(0, 2.4); a.slash('left'); const n = a.hits(back).length; a.slash('right'); return [n, a.hits(back).length]; };
    expect(go('faucheuse')).toEqual([1, 1]); expect(go()).toEqual([0, 0]);
  });
  it('Halage : la chaîne tendue ouvre une riposte', () => {
    const go = (v?: VoieId) => { const a = walk('ilse', v), f = a.at(0, -6); key('KeyE'); a.run(0.05); key('KeyE', false); a.run(1); f.position.set(0, 0, -2.4); a.slash('left'); return a.hits(f).at(-1)!.crit === true; };
    expect(go('haleuse')).toBe(true); expect(go()).toBe(false);
  });
});

describe('voies partagées', () => {
  const walk = (h: HeroId, v: VoieId, fork?: 0 | 1) => { const a = arena(h); a.st.voie = v; if (fork !== undefined) a.st.fork = fork; return a; };
  const doomed = (a: ReturnType<typeof arena>, x: number, z: number): FakeFoe => { const f = a.at(x, z, 10); Object.defineProperty(f, 'finishable', { get: () => f.alive }); return f; };
  it('Rempart : plus loin, ou tout contre en repoussant', () => {
    const go = (fork?: 0 | 1) => { const a = walk('brenna', 'rempart', fork), near = a.at(1.2, -1), far = a.at(0, -4.8), s = vi.spyOn(far, 'stagger'); a.guard(0.08); expect(a.hero.receiveHit(a.hurt())).toBe('parried'); return [s.mock.calls.length, a.hits(near).filter((h) => h.push.length() > 3).length]; };
    expect(go()).toEqual([0, 0]); expect(go(0)).toEqual([1, 0]); expect(go(1)).toEqual([0, 1]);
  });
  it('Fer de lance : chanceler ou reprendre son souffle', () => {
    const go = (fork?: 0 | 1) => { const a = walk('brenna', 'fer_de_lance', fork), f = a.at(0, -4.6), n = vi.spyOn(f, 'stagger'); key('KeyW'); key('ShiftLeft'); a.run(0.4); a.slash('left'); key('KeyW', false); key('ShiftLeft', false); return { n: n.mock.calls.length, hit: a.hits(f).length, breath: a.hero.stamina }; };
    const plain = go(), rest = go(1); expect(plain).toMatchObject({ n: 1, hit: 1 }); expect(go(0)).toMatchObject({ n: 1, hit: 1 }); expect(rest).toMatchObject({ n: 0, hit: 1 }); expect(rest.breath).toBeGreaterThan(plain.breath + 5);
  });
  it('Séisme : loin et bref, ou près et long', () => {
    const go = (fork?: 0 | 1) => { const a = walk('oric', 'seisme', fork); doomed(a, 0, -1.6); const l = [a.at(2.2, -2.4), a.at(0, -7.6)].map((f) => vi.spyOn(f, 'stagger')); a.slash('down'); return l.map((s) => (s.mock.calls as unknown as number[][])[0]?.[0] ?? 0); };
    expect(go()).toEqual([1, 0]); expect(go(0)).toEqual([0.6, 0.6]); expect(go(1)).toEqual([2, 0]);
  });
  it('Enclume : il en ébranle d’autres, ou il ouvre une riposte sans reculer', () => {
    const go = (fork?: 0 | 1) => { const a = walk('oric', 'enclume', fork), f = a.at(0, -1.5), by = a.at(1.4, -1.8), s = vi.spyOn(by, 'stagger'); a.guard(0.8); expect(a.hero.receiveHit(a.hurt({ sourceId: f.id, amount: 24, dir: a.hero.guard.dir }))).toBe('blocked'); const push = a.hits(f).map((h) => h.push.length()); button(2, false); a.slash('left'); return { by: s.mock.calls.length, push, crit: a.hits(f).at(-1)?.crit === true }; };
    expect(go()).toMatchObject({ by: 0, push: [6] }); expect(go(0)).toMatchObject({ by: 1, push: [3] }); expect(go(1)).toMatchObject({ by: 0, push: [], crit: true });
  });
  it('Pied volant : deux traits, ou un seul lourd qui se fait attendre', () => {
    const go = (fork?: 0 | 1) => { const a = walk('sifa', 'volante', fork), f = a.at(0, -6), o = a.at(1.5, -7), dodge = (): void => { key('Space'); a.run(0.03); key('Space', false); a.hero.receiveHit(a.hurt({ sourceId: f.id, from: f.position })); a.run(1.6); }; dodge(); const one = [a.hits(f).length, a.hits(o).length, a.hits(f)[0]!.amount] as const; dodge(); return [...one, a.hits(f).length] as const; };
    const plain = go(), two = go(0), big = go(1); expect(plain.slice(0, 2)).toEqual([1, 0]); expect(plain[3]).toBe(2); expect(two.slice(0, 2)).toEqual([1, 1]); expect(two[2]).toBeLessThan(plain[2]); expect(big[2]).toBeCloseTo(plain[2] * 2, 0); expect(big[3]).toBe(1);
  });
  it('Fauche : deux tours au lieu d’un, ou plus de temps', () => {
    const go = (wait: number, fork?: 0 | 1) => { const a = walk('ilse', 'faucheuse', fork); doomed(a, 0, -2.2); a.slash('left'); const back = a.at(0, 1.9); a.run(wait); a.slash('left'); a.slash('right'); return a.hits(back).length; };
    expect(go(0)).toBe(1); expect(go(0, 1)).toBe(2); expect(go(5)).toBe(0); expect(go(5, 0)).toBe(1); expect(go(5, 1)).toBe(0);
  });
  it('Halage : une riposte qui attend, ou ceux d’à côté ébranlés', () => {
    const go = (wait: number, fork?: 0 | 1) => { const a = walk('ilse', 'haleuse', fork), f = a.at(0, -6), by = a.at(2.2, 0.8), s = vi.spyOn(by, 'stagger'); key('KeyE'); a.run(0.05); key('KeyE', false); a.run(1 + wait); f.position.set(0, 0, -2.4); a.slash('left'); return [a.hits(f).at(-1)!.crit === true, s.mock.calls.length]; };
    expect(go(0)).toEqual([true, 0]); expect(go(1.4)).toEqual([false, 0]); expect(go(1.4, 0)).toEqual([true, 0]); expect(go(0, 1)).toEqual([false, 1]);
  });
  it('Franc-tir : deux traits hâtés, ou du souffle', () => {
    const go = (fork?: 0 | 1) => { const a = walk('sifa', 'tireuse', fork); a.at(0, -5); a.hero.pitch = Math.atan2(new FakeFoe(a.ctx.bus, 0, 0, 1).height * 0.93 - 1.5, 5); const draw = (): number => { button(0); a.run(0.2); const d = a.hero.draw; a.run(0.8); button(0, false); a.run(1.2); a.hero.pitch = -0.12; return d; }; draw(); return [draw(), draw(), draw()] as const; };
    const plain = go(), two = go(0), held = go(1); expect(plain[1]).toBeCloseTo(plain[2], 2); expect(two[0]).toBeLessThan(plain[0]); expect(two[1]).toBeGreaterThan(two[2] + 0.08); expect(two[1]).toBeCloseTo(two[0], 2); expect(held[0]).toBeLessThan(plain[0]); expect(held[1]).toBeCloseTo(held[2], 2);
  });
});

describe('règles', () => {
  const setup = () => { const { ctx } = fakeWorld(), store = new MemoryStore(), p = createGameProgress(ctx, store), open = vi.fn(); ctx.bus.on('art:open', open); return { ctx, store, p, open, hold: (h: HeroId, n: number) => { p.startRun(h); for (let i = 0; i < n; i++) ctx.bus.emit('wave:end', { index: i }); p.endRun(false, 1); } }; };
  it('trois paliers de deux, vingt-quatre gestes distincts, une contrepartie chacun, aucun chiffre', () => {
    const all = HERO_IDS.flatMap((h) => ARTS[h].flatMap((t) => t.arts)); expect(new Set(all.map((a) => a.id)).size).toBe(24);
    for (const a of all) { expect(a.cost.length).toBeGreaterThan(10); expect(a.name + a.text + a.cost).not.toMatch(/[\d%—–']/); }
  });
  it('les vagues tenues ouvrent les paliers du seul héros qui les tient', () => {
    const { p, hold, open, store } = setup(); hold('oric', ART_WAVES[0] - 1); expect(openTiers(p.profile, 'oric')).toBe(0); expect(p.setArt('oric', 'belier')).toBe(false); hold('oric', 1);
    expect(open.mock.calls).toEqual([[{ hero: 'oric', tier: 1 }]]); expect(openTiers(p.profile, 'brenna')).toBe(0); expect(unpicked(p.profile, 'oric')).toBe(1);
    expect(p.setArt('oric', 'renvoi')).toBe(false); expect(p.setArt('oric', 'fracas')).toBe(false); expect(p.setArt('oric', 'belier')).toBe(true); expect(p.stats().arts).toEqual(['belier']);
    expect(p.setArt('oric', 'contrecoup')).toBe(true); expect(loadSave(store).profile.arts.oric).toEqual(['contrecoup']); expect(p.setArt('oric', 'contrecoup')).toBe(true); expect(p.stats().arts).toBeUndefined();
  });
  it('rien d’autre ne bouge dans la fiche ; pas de changement en pleine nuit ; pas de vague comptée hors nuit', () => {
    const { p, hold, ctx } = setup(); hold('brenna', 30); const { arts: _, ...bare } = p.stats(); const flat = { ...bare }; for (const id of ['renvoi', 'ronde', 'defi'] as const) p.setArt('brenna', id);
    const { arts, ...now } = p.stats(); expect(arts).toEqual(['renvoi', 'ronde', 'defi']); expect(now).toEqual(flat);
    p.startRun('brenna'); expect(p.setArt('brenna', 'percee')).toBe(false); expect(p.stats().arts).toHaveLength(3); p.endRun(false, 1); const n = p.profile.held.brenna; ctx.bus.emit('wave:end', { index: 0 }); expect(p.profile.held.brenna).toBe(n);
    p.setHero('sifa'); expect(p.stats().arts).toBeUndefined();
  });
  it('sauvegarde : ancienne partie créditée, choix impossibles écartés', () => {
    expect(cleanSave({ gold: 0 }).profile).toMatchObject({ held: {}, arts: {} }); const old = cleanSave({ hero: 'sifa', nightsWon: 3 }).profile; expect(old.held).toEqual({ sifa: 18 }); expect(openTiers(old, 'sifa')).toBe(2);
    const q = cleanSave({ held: { brenna: 14, oric: 'x' }, arts: { brenna: ['renvoi', 'percee', 'fente', 'defi', 'belier'], oric: ['belier'], sifa: 3 } }).profile; expect(q.held).toEqual({ brenna: 14 }); expect(q.arts.brenna).toEqual(['renvoi', 'fente']); expect(wornArts(q, 'oric')).toEqual([]);
  });
  it('palier doublé : les deux gestes, contre le dernier ; on y revient sans rien perdre', () => {
    const { p, hold, store } = setup(); hold('brenna', TWIN_WAVES - 1); for (const id of ['renvoi', 'fente', 'defi'] as const) p.setArt('brenna', id); expect(p.setTwin('brenna', 0)).toBe(false); hold('brenna', 1); p.setHero('brenna');
    expect(p.stats().arts).toEqual(['renvoi', 'fente', 'defi']); expect(p.setTwin('brenna', 0)).toBe(true); expect(p.stats().arts).toEqual(['renvoi', 'percee', 'fente']); expect(unpicked(p.profile, 'brenna')).toBe(0); expect(loadSave(store).profile.twin).toEqual({ brenna: 0 });
    // Ni dans le palier doublé, ni dans le dernier ; l'autre reste libre.
    expect(p.setArt('brenna', 'percee')).toBe(false); expect(p.setArt('brenna', 'serment')).toBe(false); expect(p.setArt('brenna', 'ronde')).toBe(true); expect(leaning(p.profile, 'brenna', 0)).toBe(2); expect(leaning(p.profile, 'brenna', 1)).toBe(1);
    expect(p.setTwin('brenna', 1)).toBe(true); expect(p.stats().arts).toEqual(['renvoi', 'ronde', 'fente']); expect(p.setTwin('brenna', 1)).toBe(true); expect(p.stats().arts).toEqual(['renvoi', 'ronde', 'defi']);
    p.setTwin('brenna', 0); p.startRun('brenna'); expect(p.setTwin('brenna', 0)).toBe(false); expect(p.stats().arts).toHaveLength(3); p.endRun(false, 1); expect(p.setTwin('oric', 0)).toBe(false);
  });
  it('sauvegarde : un double impossible ne sert à rien', () => { const q = cleanSave({ held: { brenna: 99, oric: 5 }, arts: { brenna: ['renvoi'] }, twin: { brenna: 2, oric: 1, sifa: 'x' } }).profile; expect(q.twin).toEqual({ oric: 1 }); expect(twinOf(q, 'oric')).toBeNull(); expect(wornArts(q, 'brenna')).toEqual(['renvoi']); });
  it.each([['brenna', 'percee', 'renvoi'], ['oric', 'belier', 'contrecoup'], ['sifa', 'bond', 'encoche'], ['ilse', 'moulinet', 'herisson']] as const)('%s : porter les deux n’éteint aucun des deux', (h, a, b) => {
    const go = (...arts: ArtId[]): number[] => { const w = arena(h, ...arts), f = w.at(0, -1.6); w.shove(a !== 'bond'); w.guard(0.6); w.hero.receiveHit(w.hurt({ sourceId: f.id })); w.run(0.4); return [w.arts().filter((x) => x === a).length, w.arts().filter((x) => x === b).length]; };
    const both = go(a, b); expect(both[0]).toBe(go(a)[0]); expect(both[1]).toBe(go(b)[1]);
  });
  it('arène : à armes égales', () => { for (const h of HERO_IDS) expect(duelSheet(h).arts).toBeUndefined(); expect(STAMINA.dodge).toBe(22); });
});
