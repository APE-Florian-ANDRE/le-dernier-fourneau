/** Ils écoutent : en pleine vague, les Sourds s'arrêtent. Frapper, écouter aussi, ou souffler. */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { Level } from '../src/core/types';
import { Foes } from '../src/foes/system';
import { FoeUnit } from '../src/foes/unit';
import { cleanHark, HARK, HARK_SAID, harkDue, harked, harkFrom, harkLine, harkWord, type HarkEnd } from '../src/game/ecoute';
import { Oreille } from '../src/game/oreille';
import { createGameProgress } from '../src/game/progress';
import { cleanTale } from '../src/game/tale';
import { fakeWorld, flatLevel, MemoryStore } from './aide';

const FRAME = 1 / 30, lots = Array.from({ length: 200 }, (_, i) => i + 1), ENDS = ['frappe', 'ecoute', 'repos'] as const, GATE = new THREE.Vector3(0, 0, -40);
function scene(count = 4) {
  const w = fakeWorld(), { ctx } = w, { bus } = ctx, level = flatLevel(400) as Level, did: HarkEnd[] = [], notes: string[] = [], tolls: THREE.Vector3[] = [];
  (level as { gates: Level['gates'] }).gates = { col: [GATE.clone()] } as Level['gates']; ctx.level = () => level;
  const hero = ctx.player(); hero.position.set(0, 0, 0); let hurt = 0; Object.assign(hero, { velocity: new THREE.Vector3(0, 0, 3), eye: new THREE.Vector3(0, 1.7, 0), receiveHit: () => { hurt++; return 'hit'; } });
  const foes = new Foes(ctx); ctx.foes = () => foes; const inner = foes as unknown as { units: FoeUnit[]; pool: { take(k: string): never } };
  const add = (kind: 'rodeur' | 'arbaletrier' = 'rodeur'): FoeUnit => { const i = inner.units.length, u = new FoeUnit(kind, new THREE.Vector3(-9 + i * 5, 0, 12), 1, inner.pool.take(kind), foes as never); inner.units.push(u); return u; }; for (let i = 0; i < count; i++) add();
  const ear = new Oreille(ctx, { harkens: (n) => n === 3, settleHark: (d) => { did.push(d); } }); bus.on('village:note', (e) => { notes.push(e.title); }); bus.on('night:hark', (e) => { tolls.push(e.at.clone()); }); let t = 0;
  const run = (s: number): void => { for (let i = 0; i < Math.round(s * 30); i++) { foes.update(FRAME, t += FRAME); ear.step(FRAME); } }, go = (index = 1, total = 6): void => { bus.emit('wave:start', { index, total, title: '', line: '' }); }, end = (): void => { bus.emit('wave:end', { index: 1 } as never); };
  /** Jusqu'à l'instant où ils s'arrêtent. */ const hush = (): boolean => { ear.start(3); go(); for (let i = 0; i < 40 && !notes.length; i++) run(0.5); return notes[0] === HARK_SAID.title; };
  const hit = (u: FoeUnit, source: 'hero' | 'arsenal' = 'hero'): number => u.takeHit({ amount: 3, dir: 'left', kind: 'light', source, point: u.position.clone(), push: new THREE.Vector3(0, 0, 1) });
  return { ...w, foes, hero, ear, did, notes, tolls, run, go, end, hush, hit, add, units: inner.units, hurt: () => hurt };
}
const stopped = (s: ReturnType<typeof scene>): number => s.units.filter((u) => u.hark > 0).length;

describe('ils écoutent', () => {
  it('une seule fois, à partir de la troisième, quatrième ou cinquième nuit', () => {
    expect([...new Set(lots.map(harkFrom))].sort()).toEqual([3, 4, 5]); const n = harkFrom(7); expect([harkDue(undefined, 7, n - 1), harkDue(undefined, 7, n), harkDue(undefined, 7, 6), harkDue({ did: 'repos', turn: 0 }, 7, 5)]).toEqual([false, true, false, false]);
  });
  it('en milieu de nuit, et seulement quand ils sont assez sur la place', () => {
    for (const [night, wave, count, on] of [[3, 1, 4, true], [3, 0, 4, false], [3, 5, 4, false], [2, 1, 4, false], [3, 1, HARK.least - 1, false]] as const) { const s = scene(count); s.ear.start(night); s.go(wave); s.run(HARK.after + 6); expect(s.notes.length > 0, `${night} ${wave} ${count}`).toBe(on); }
    const f = scene(); for (const u of f.units) u.position.z = 90; f.ear.start(3); f.go(); f.run(HARK.after + 1); expect(f.notes).toEqual([]);
    const s = scene(2); s.ear.start(3); s.go(); s.run(HARK.after + 2); expect(s.notes).toEqual([]); s.add(); s.add(); s.run(6); expect(s.notes[0]).toBe(HARK_SAID.title);
  });
  it('tous s’arrêtent, tournés vers la porte la plus éloignée, et aucun ne frappe ; la montagne donne ses coups', () => {
    const s = scene(); expect(s.hush()).toBe(true); s.run(2); expect(stopped(s)).toBe(4); const at = s.units.map((u) => u.position.clone()), hurt = s.hurt(); s.run(6);
    s.units.forEach((u, i) => { expect(u.position.distanceTo(at[i])).toBeLessThan(0.3); expect(Math.cos(u.heading - Math.atan2(GATE.x - u.position.x, GATE.z - u.position.z))).toBeGreaterThan(0.95); }); expect(s.hurt()).toBe(hurt); expect(s.tolls.length).toBeGreaterThanOrEqual(3); expect(s.tolls[0].z).toBeLessThan(-20); expect(s.did).toEqual([]);
  });
  it('l’arsenal n’y touche pas ; le premier coup du héros porte, et rompt le silence pour tous', () => {
    const s = scene(); s.hush(); s.run(1); expect(s.hit(s.units[0], 'arsenal')).toBe(0); expect(s.did).toEqual([]); expect(s.hit(s.units[0])).toBeGreaterThan(0); expect(s.did).toEqual(['frappe']); expect(stopped(s)).toBe(0); expect(s.notes.at(-1)).toBe(HARK_SAID.end.frappe); s.hit(s.units[1]); expect(s.did).toHaveLength(1);
    const far = s.units[3].position.clone(); s.run(3); expect(s.units[3].position.distanceTo(far)).toBeGreaterThan(0.5); s.go(2); s.run(HARK.after + 4); expect(s.did).toHaveLength(1);
  });
  it('ne plus bouger, et l’on entend ; un pas ou un coup dans le vide recommence l’attente', () => {
    const s = scene(); s.hush(); s.hero.velocity.set(0, 0, 0); s.run(HARK.grace + 2); s.hero.velocity.set(0, 0, 3); s.run(0.1); s.hero.velocity.set(0, 0, 0); s.run(2); s.ctx.bus.emit('player:swing', { dir: 'left', kind: 'light', chain: 0, way: 'taille' } as never); s.run(HARK.still - 0.5); expect(s.did).toEqual([]);
    s.run(0.7); expect(s.did).toEqual(['ecoute']); s.run(HARK.last + 0.2); expect(stopped(s)).toBe(0); expect(s.did).toHaveLength(1); const k = scene(); k.hush(); k.hero.velocity.set(0, 0, 0); k.run(HARK.still); expect(k.did).toEqual([]); k.run(HARK.grace + 0.3); expect(k.did).toEqual(['ecoute']); expect(stopped(k)).toBe(4); k.hit(k.units[0]); expect(k.did).toEqual(['ecoute']); expect(stopped(k)).toBe(0);
  });
  it('ni l’un ni l’autre, et ils se remettent en marche ; la fin de la vague ou de la nuit les libère aussi', () => {
    const s = scene(); s.hush(); s.run(HARK.time + 0.3); expect(s.did).toEqual(['repos']); expect(stopped(s)).toBe(0); expect(s.notes.at(-1)).toBe(HARK_SAID.end.repos); const e = scene(); e.hush(); e.end(); expect(e.did).toEqual(['repos']); expect(stopped(e)).toBe(0);
    const x = scene(); x.hush(); x.ear.stop(); expect(stopped(x)).toBe(0); expect(x.did).toEqual([]); x.run(20); expect(x.did).toEqual([]);
  });
});

describe('ce qu’il en reste', () => {
  it('dans la partie : après les autres surprises de nuit ; chaque fin joue dans les deux sens', () => {
    const lot = 4, p = createGameProgress(fakeWorld().ctx, new MemoryStore()); Object.assign(p.village, { lot }); p.profile.nightsWon = 5; p.startRun('oric'); Object.assign(p.village.tale, { sac: { did: 'laisse', turn: 0 }, feu: { did: 'noir', turn: 0 }, captif: { did: 'blesse', turn: 0 } }); expect(p.harkens(5)).toBe(false);
    p.village.tale.eleve = { did: 'lame', turn: 0 }; expect(p.harkens(5)).toBe(true); expect(p.harkens(harkFrom(lot) - 1)).toBe(false); const plain = { ...p.mods() }; p.settleHark('ecoute'); p.settleHark('frappe'); expect(p.village.tale.ecoute?.did).toBe('ecoute'); expect(p.harkens(5)).toBe(false); p.endRun(true, 5); p.dispose();
    expect(harked(plain, undefined)).toBe(plain); const of = (did: HarkEnd) => harked(plain, { did, turn: 0 }); expect(of('frappe').foeHp).toBeLessThan(plain.foeHp); expect(of('frappe').foeSpeed).toBeGreaterThan(plain.foeSpeed); expect(of('ecoute').respite).toBeGreaterThan(plain.respite); expect(of('repos').stamina).toBeGreaterThan(plain.stamina); expect(of('repos').foeDamage).toBeGreaterThan(plain.foeDamage);
  });
  it('le carnet, Brémond une fois, et une sauvegarde abîmée', () => {
    for (const did of ENDS) { const h = { did, turn: 1 }; expect(harkLine(h)!.text).toBe(HARK_SAID.told[did]); expect(harkWord(h, 'lise')).toBeNull(); expect(harkWord(h, 'bremond')).toBe(HARK_SAID.bremond[did]); expect(harkWord(h, 'bremond')).toBeNull(); expect(cleanHark(h)).toEqual({ did, turn: 1, said: true }); } expect(harkLine(undefined)).toBeNull();
    for (const bad of [null, 3, {}, { did: 'toString', turn: 1 }, { did: 'frappe', turn: -1 }, { did: 'frappe', turn: 1.5 }]) expect(cleanHark(bad)).toBeNull(); expect(cleanTale({ ecoute: { did: 'repos', turn: 2 } }).ecoute).toEqual({ did: 'repos', turn: 2 }); expect(JSON.stringify(HARK_SAID)).not.toMatch(/[\d—–']/);
  });
});
