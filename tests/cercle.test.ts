/** Le cercle : un Sourd veut le héros seul à seul, les autres attendent. Trois issues, décidées par les gestes. */
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import type { FoeKind, WaveSpec } from '../src/core/types';
import { createDirector, createFoes, Ring } from '../src/foes';
import { RING, SALUTE } from '../src/foes/specs';
import type { FoeUnit } from '../src/foes/unit';
import { CIRCLE, CIRCLE_SAID, circleFrom, circleWave, cleanCircle } from '../src/game/cercle';
import { cleanTale, taleLines } from '../src/game/tale';
import { createGameProgress } from '../src/game/progress';
import { fakeWorld, flatLevel, MemoryStore } from './aide';

const DT = 1 / 60;
function scene(kinds: FoeKind[] = ['rodeur', 'piocheur', 'rodeur', 'arbaletrier', 'rodeur'], z = -9) {
  const w = fakeWorld(), { ctx } = w, level = flatLevel(60); level.gates = { col: [new THREE.Vector3(0, 0, -30)], galerie: [new THREE.Vector3(30, 0, 0)], corniche: [] }; ctx.level = () => level;
  const foes = createFoes(ctx), hero = { ...ctx.player(), alive: true, position: new THREE.Vector3(), velocity: new THREE.Vector3(), eye: new THREE.Vector3(0, 1.65, 0), receiveHit: () => 'hit' } as unknown as ReturnType<typeof ctx.player>; ctx.foes = () => foes; ctx.player = () => hero;
  const said: string[] = [], ring = new Ring(ctx); ctx.bus.on('night:circle', (e) => { said.push(e.state); });
  const units = kinds.map((k, i) => foes.spawn(k, new THREE.Vector3((i - 2) * 2, 0, z - (i % 2)), 1) as FoeUnit); let t = 0;
  const run = (s: number): void => { for (let i = 0; i < Math.round(s / DT); i++) { ring.step(DT); foes.update(DT, t += DT); } };
  const hit = (f: FoeUnit, amount = 5, source: 'hero' | 'arsenal' = 'hero', kind: 'light' | 'arrow' = 'light'): number => f.takeHit({ amount, dir: 'left', kind, source, point: f.position.clone(), push: new THREE.Vector3() });
  run(0.2); return { ctx, foes, units, ring, said, run, hit, hero, open: () => ring.open(1) };
}

describe('le cercle se forme', () => {
  it('un Piocheur s’avance de préférence ; les autres se rangent autour, sans se battre, et la vague attend', () => {
    const s = scene(), blow = vi.spyOn(s.hero, 'receiveHit'); expect(s.open()).toBe(true); const { rival, center } = s.ring, [, pick] = s.units; expect(rival).toBe(pick); expect(rival!.tag).toBe('duel'); expect(rival!.hp).toBe(Math.round(rival!.spec.hp * RING.hp)); expect(s.said).toEqual(['offre']);
    s.run(RING.settle + 0.5); expect(blow).not.toHaveBeenCalled(); expect(s.foes.aliveCount()).toBe(5);
    for (const u of s.units) { expect(u.mild).toBe(true); expect(u.warmed).toBeGreaterThanOrEqual(0); if (u !== rival) expect(Math.abs(Math.hypot(u.position.x - center.x, u.position.z - center.z) - RING.radius)).toBeLessThan(1.6); }
    for (const [i, u] of s.units.entries()) for (const o of s.units.slice(i + 1)) expect(u.position.distanceTo(o.position)).toBeGreaterThan(1);
  });
  it('pas à trois, pas trop loin, pas avec un pillard ou un homme désigné parmi eux', () => {
    expect(scene(['piocheur', 'rodeur', 'rodeur']).open()).toBe(false); expect(scene(undefined, -26).open()).toBe(false); expect(scene(['arbaletrier', 'enclume', 'arbaletrier', 'enclume']).open()).toBe(false);
    const a = scene(); a.units[0]!.tag = 'temoin'; expect(a.open()).toBe(false); a.units[0]!.tag = undefined; expect(a.open()).toBe(true); expect(a.open()).toBe(false);
  });
});

describe('ce que l’on en fait', () => {
  it('le frapper, puis l’abattre : seuls ses coups et ceux du héros comptent, et les autres s’en vont', () => {
    const s = scene(); s.open(); s.run(3); const r = s.ring.rival!, o = s.units[0]!; expect(s.hit(r, 5, 'arsenal')).toBe(0); expect(s.hit(o, 5, 'arsenal')).toBe(0); expect(s.said).toEqual(['offre']);
    expect(s.hit(r)).toBe(5); expect(s.said).toEqual(['offre', 'duel']); expect(r.mild).toBe(false); expect(r.state).toBe('move'); expect(s.hit(r, 5, 'arsenal')).toBe(0); s.run(RING.wait + 1); expect(s.said).toEqual(['offre', 'duel']);
    s.hit(r, 1e4); expect(r.alive).toBe(false); expect(s.said).toEqual(['offre', 'duel', 'tenu']); expect(s.ring.state).toBe('loin'); s.run(0.05); expect(s.foes.aliveCount()).toBe(0); expect(s.hit(o, 1e4)).toBe(0); expect(o.alive).toBe(true);
    s.run(40); expect(s.units.every((u) => !u.alive)).toBe(true); expect(s.said).toHaveLength(3);
  });
  it('frapper les autres : une fois se pardonne, deux fois ils entrent tous, chancelants', () => {
    const s = scene(); s.open(); s.run(3); const o = s.units[0]!; expect(s.hit(o)).toBe(0); s.hit(s.units[2]!); expect(s.said).toEqual(['offre', 'touche']); expect(s.hit(o, 0)).toBe(0);
    s.run(1); s.hit(o); expect(s.said).toEqual(['offre', 'touche', 'trahi']); for (const u of s.units) { expect(u.mild).toBe(false); expect(u.tag).toBeUndefined(); expect(u.state).toBe('stagger'); } expect(s.hit(o)).toBe(5);
    s.run(RING.stun + 1); expect(s.units.some((u) => u.state !== 'stagger')).toBe(true); expect(s.foes.aliveCount()).toBe(5);
  });
  it('trahir pendant le duel : celui qui se bat ne chancelle pas', () => { const s = scene(); s.open(); s.run(3); const r = s.ring.rival!; s.hit(r, 1); s.run(0.6); r.position.set(0, 0, -1.5); s.hit(s.units[0]!); expect(s.said.at(-1)).toBe('duel'); r.position.set(0, 0, -9); s.hit(s.units[0]!, 5, 'hero', 'arrow'); expect(s.said.at(-1)).toBe('duel'); s.hit(s.units[0]!); s.run(1); r.enter('move', 0); r.position.set(0, 0, -9); s.hit(s.units[2]!); expect(s.said.at(-1)).toBe('trahi'); expect(r.state).toBe('move'); expect(r.tag).toBeUndefined(); });
  it('s’éloigner ou attendre : il baisse son arme, reprend sa vie d’avant, et tous se battent', () => {
    const s = scene(); const before = s.units[1]!.maxHp; s.open(); s.run(2); s.hero.position.set(0, 0, 30); s.run(0.1); expect(s.said).toEqual(['offre', 'refus']); expect(s.units[1]!.maxHp).toBe(before); expect(s.units[1]!.hp).toBeLessThanOrEqual(before); expect(s.units.every((u) => !u.mild && u.circle === 0)).toBe(true);
    const b = scene(); b.open(); b.run(RING.wait + 0.2); expect(b.said).toEqual(['offre', 'refus']);
  });
  it('ceux du cercle reculent devant le combat', () => {
    const s = scene(); s.open(); s.run(RING.settle + 0.2); const r = s.ring.rival!, o = s.units[0]!; s.hit(r, 1); s.hero.position.copy(o.position).add(new THREE.Vector3(0, 0, 1.5)); const was = o.position.clone(); r.position.copy(s.hero.position); s.run(1.5); expect(o.mild).toBe(true); expect(o.position.distanceTo(was)).toBeGreaterThan(1); expect(s.said).toEqual(['offre', 'duel']);
  });
  it('pendant ce temps, personne d’autre n’entre ; battu, le reste de la vague repart aussi', () => {
    const wave: WaveSpec = { title: 'v', line: 'l', gates: ['col'], groups: [{ kind: 'piocheur', count: 2, delay: 0 }, { kind: 'rodeur', count: 2, delay: 30 }] }, w = scene([]), d = createDirector(w.ctx); let t = 0; const go = (s: number): void => { for (let i = 0; i < s * 60; i++) d.update(DT, t += DT); };
    d.start({ index: 3, name: 'n', intro: '', place: 'neige', hardness: 1, waves: [wave, wave] } as never); while (w.foes.list.length < 2) go(0.1); expect(d.ripe).toBe(true); d.halted = true; go(60); expect(w.foes.list).toHaveLength(2); expect(d.ahead).toBe(0);
    w.ctx.bus.emit('night:circle', { state: 'tenu', foe: w.foes.list[0]! }); expect(d.halted).toBe(false); w.foes.clear(); go(0.1); expect(d.state).toBe('respite'); expect(d.wave).toBe(1);
  });
  it('un terrain vidé referme le cercle sans rien dire', () => { const s = scene(); s.open(); s.foes.clear(); s.ring.step(DT); expect(s.ring.state).toBe('loin'); expect(s.said).toEqual(['offre']); });
});

describe('ce qui en reste', () => {
  it('le premier entré de chaque vague attend un coup ; rien d’autre ne le blesse, et il tient plus longtemps', () => {
    const wave: WaveSpec = { title: 'v', line: 'l', gates: ['col'], groups: [{ kind: 'piocheur', count: 3, delay: 0 }] }, go = (saluted: boolean): FoeUnit[] => {
      const w = scene([]), d = createDirector(w.ctx); w.ctx.saluted = () => saluted; let t = 0; d.start({ index: 3, name: 'n', intro: '', place: 'neige', hardness: 1, waves: [wave, wave] } as never);
      while (d.state !== 'wave' || w.foes.list.length < 3) { d.update(DT, t += DT); if (t > 200) throw new Error('vague jamais entrée'); } return w.foes.list as FoeUnit[];
    };
    const plain = go(false), polite = go(true); expect(plain.some((u) => u.polite)).toBe(false); expect(polite.map((u) => u.polite)).toEqual([true, false, false]); const [f] = polite as [FoeUnit]; expect(f.maxHp).toBe(Math.round(plain[0]!.maxHp * SALUTE.hp)); expect(f.rest).toBe(Infinity);
    const hit = (source: 'hero' | 'arsenal', amount: number): number => f.takeHit({ amount, dir: 'left', kind: 'light', source, point: f.position.clone(), push: new THREE.Vector3() }); expect(hit('arsenal', 9)).toBe(0); hit('hero', 0); expect(f.polite).toBe(true); expect(hit('hero', 3)).toBe(3); expect(f.polite).toBe(false); expect(f.rest).toBe(SALUTE.rest); expect(hit('arsenal', 3)).toBe(3);
  });
  function night(won = 4) {
    const { ctx } = fakeWorld(), p = createGameProgress(ctx, new MemoryStore()), notes: string[] = []; p.setHero('brenna'); p.profile.nightsWon = won; Object.assign(p.village, { lot: 3 }); ctx.bus.on('village:note', (e) => { notes.push(e.title); });
    p.startRun('brenna'); return { ctx, p, notes, wave: (index: number, total = 6) => ctx.bus.emit('wave:start', { index, total, title: '', line: '' }), circle: (state: 'offre' | 'tenu' | 'trahi' | 'refus') => ctx.bus.emit('night:circle', { state, foe: null as never }) };
  }
  it('une seule fois par partie, à l’avant-dernière vague, jamais dans celle d’un imprévu', () => {
    let seen = 0; for (let lot = 1; lot < 40; lot++) { const n = night(); Object.assign(n.p.village, { lot }); const chance: number[] = []; n.ctx.bus.on('quest:surprise', (e) => { if (e.state === 'offre') chance.push(now); }); let now = 0; for (now = 0; now < 6; now++) { n.wave(now); if (n.p.dared) { seen++; expect(now).toBe(circleWave(6)); expect(chance).not.toContain(now); } n.ctx.bus.emit('wave:end', { index: now }); } } expect(seen).toBeGreaterThan(10);
    expect(circleWave(2)).toBe(-1); expect(new Set(Array.from({ length: 30 }, (_, i) => circleFrom(i)))).toEqual(new Set([CIRCLE.from, CIRCLE.from + 1]));
    const early = night(1); for (let i = 0; i < 6; i++) { early.wave(i); expect(early.p.dared).toBe(false); early.ctx.bus.emit('wave:end', { index: i }); }
  });
  it('tenu, trahi, refusé : l’histoire le garde, et la règle suit', () => {
    const go = (end: 'tenu' | 'trahi' | 'refus') => { const n = night(); n.p.village.tale.noms = { brenna: 'veilleuse' } as never; const shards = n.p.profile.shards; n.circle('offre'); expect(n.p.village.tale.cercle).toBeUndefined(); n.circle(end); expect(n.notes).toEqual([CIRCLE_SAID.offre[0], CIRCLE_SAID[end][0]]); return { ...n, gain: n.p.profile.shards - shards }; };
    const kept = go('tenu'); expect(kept.gain).toBe(CIRCLE.shards); expect(kept.p.saluted).toBe(true); kept.wave(4); expect(kept.p.dared).toBe(false); kept.p.endRun(true, 5); expect(kept.p.saluted).toBe(false);
    const broken = go('trahi'); expect(broken.gain).toBe(0); expect(broken.p.saluted).toBe(false); expect(broken.p.renown).toBeNull(); expect(go('refus').p.saluted).toBe(false);
    for (const did of ['tenu', 'trahi', 'refus'] as const) { const t = cleanTale({ cercle: { did, x: 1 } }); expect(t.cercle).toEqual({ did }); expect(taleLines(t, 0, 'oric').some((l) => l.title === 'Le cercle')).toBe(true); } for (const v of [null, 3, {}, { did: 'toString' }]) expect(cleanCircle(v)).toBeNull();
    for (const [a, b] of Object.values(CIRCLE_SAID)) for (const x of [a, b]) expect(x).not.toMatch(/[\d—–']/);
  });
});
