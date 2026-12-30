/** La cloche qui marche : espacer les coups la fait sonner et la fend, les serrer la sauve, et l'on peut la laisser passer. */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { Level } from '../src/core/types';
import { Foes } from '../src/foes/system';
import type { FoeUnit } from '../src/foes/unit';
import { BELL, BELL_SAID, bellDue, bellFrom, bellLine, bellWord, cleanBell, pealed, type BellEnd } from '../src/game/clarine';
import { Porteur } from '../src/game/porteur';
import { createGameProgress } from '../src/game/progress';
import { cleanTale } from '../src/game/tale';
import { crossing } from '../src/game/traversee';
import { fakeWorld, flatLevel, MemoryStore } from './aide';

const lots = Array.from({ length: 200 }, (_, i) => i + 1), FRAME = 1 / 30, ENDS = ['entiere', 'fendue', 'partie'] as const;
function scene() {
  const w = fakeWorld(), { ctx } = w, { bus } = ctx, level = flatLevel(400) as Level, did: BellEnd[] = [], notes: string[] = [], peals: boolean[] = [];
  (level as { gates: Level['gates'] }).gates = { galerie: [new THREE.Vector3(20, 0, -20)], corniche: [new THREE.Vector3(-20, 0, -20)], col: [new THREE.Vector3(0, 0, -30)] } as Level['gates']; ctx.level = () => level;
  const hero = ctx.player(); hero.position.set(0, 0, 8); Object.assign(hero, { velocity: new THREE.Vector3(), eye: new THREE.Vector3(0, 1.7, 8), receiveHit: () => 'hit' }); const foes = new Foes(ctx); ctx.foes = () => foes; let t = 0;
  const p = new Porteur(ctx, { bells: (n) => n === 3, settleBell: (d) => { did.push(d); } }); bus.on('village:note', (e) => { notes.push(e.title); }); bus.on('night:peal', (e) => { peals.push(e.split); });
  const run = (s: number): void => { for (let i = 0; i < Math.round(s * 30); i++) { foes.update(FRAME, t += FRAME); p.step(FRAME); } }, go = (index: number, total = 6): void => { bus.emit('wave:start', { index, total, title: '', line: '' }); };
  const porter = (): FoeUnit | undefined => foes.list.find((f) => f.alive && f.tag === 'cloche') as FoeUnit | undefined; let last: FoeUnit;
  const enter = (): FoeUnit => { p.start(3, 1); go(1); run(BELL.after + 3); return (last = porter()!); }, hit = (amount = 1, source: 'hero' | 'arsenal' = 'hero'): number => last.takeHit({ amount, dir: 'left', kind: 'light', source, point: last.position.clone(), push: new THREE.Vector3() });
  const bell = (): THREE.Object3D | undefined => { let out: THREE.Object3D | undefined; last.body.root.traverse((o) => { if (o.name === 'cloche') out = o; }); return out; };
  return { ...w, level, foes, hero, p, did, notes, peals, run, go, porter, enter, hit, bell };
}

describe('la cloche qui marche', () => {
  it('une seule fois, à partir de la deuxième, troisième, quatrième ou cinquième nuit', () => {
    expect([...new Set(lots.map(bellFrom))].sort()).toEqual([2, 3, 4, 5]); for (const lot of lots.slice(0, 20)) { const n = bellFrom(lot); expect(bellDue(undefined, lot, n - 1)).toBe(false); expect(bellDue(undefined, lot, n)).toBe(true); expect(bellDue(undefined, lot, 6)).toBe(false); expect(bellDue({ did: 'partie', turn: 1 }, lot, 5)).toBe(false); }
  });
  it('il entre en pleine vague, ni la première ni la dernière ; la cloche est sur son dos et bat quand il marche', () => {
    for (const [i, on] of [[0, false], [1, true], [4, true], [5, false]] as const) { const s = scene(); s.p.start(3, 1); s.go(i); s.run(BELL.after + 0.2); expect(s.porter() !== undefined).toBe(on); }
    const no = scene(); no.p.start(2, 1); no.go(1); no.run(20); expect(no.porter()).toBeUndefined(); const cut = scene(); cut.p.start(3, 1); cut.go(1); cut.run(2); cut.ctx.bus.emit('wave:end', { index: 1 }); cut.run(20); expect(cut.porter()).toBeUndefined();
    const s = scene(); s.enter(); expect(s.notes).toEqual([BELL_SAID.title]); const b = s.bell()!; expect(b.visible).toBe(true); const q = b.quaternion.clone(); s.run(0.2); expect(q.angleTo(b.quaternion)).toBeGreaterThan(0.005); s.p.stop(); expect(b.visible).toBe(false);
  });
  it('espacés, les coups la font sonner et ébranlent les Sourds autour ; le dernier la fend', () => {
    const s = scene(), c = s.enter(), near = s.foes.spawn('rodeur', c.position.clone().add(new THREE.Vector3(2, 0, 0)), 1), far = s.foes.spawn('rodeur', c.position.clone().add(new THREE.Vector3(0, 0, BELL.radius + 9)), 1); expect(s.hit(50, 'arsenal')).toBe(0); expect(s.peals).toEqual([]);
    s.hit(); expect([near, far].map((f) => (f as FoeUnit).state)).toEqual(['stagger', 'move']); s.hit(); expect(s.peals).toHaveLength(1); for (let i = 1; i < BELL.bears; i++) { s.run(BELL.gap + 0.1); s.hit(); }
    expect(s.peals).toEqual([...Array.from({ length: BELL.bears - 1 }, () => false), true]); expect(s.did).toEqual(['fendue']); expect(s.notes).toEqual([BELL_SAID.title, BELL_SAID.rung, BELL_SAID.last, BELL_SAID.end.fendue]); expect(s.bell()!.visible).toBe(false); expect([c.bearer, c.tag]).toEqual([false, undefined]);
    expect(c.alive).toBe(true); s.run(2); s.hit(1e4); expect(c.alive).toBe(false); s.run(1); expect(s.did).toEqual(['fendue']); expect(s.peals).toHaveLength(BELL.bears);
  });
  it('serrés, ils l’abattent avant elle : elle reste où il est tombé, jusqu’à la fin de la nuit', () => {
    const s = scene(), c = s.enter(), n = s.ctx.scene.children.length; for (let i = 1; i < BELL.blows; i++) { s.hit(1e4); expect(c.alive).toBe(true); s.run(0.25); } expect(s.peals).toEqual([false]); s.hit(1e4); expect(s.did).toEqual(['entiere']); expect(c.alive).toBe(false); expect(s.bell()!.visible).toBe(false); expect(s.ctx.scene.children.length).toBe(n + 1);
    s.ctx.bus.emit('wave:end', { index: 1 }); s.go(2); s.run(20); expect(s.porter()).toBeUndefined(); s.p.stop(); expect(s.ctx.scene.children.length).toBeLessThanOrEqual(n);
  });
  it('même à grands coups, on a le temps de la fendre', () => { const s = scene(); s.enter(); for (let i = 0; i < BELL.bears; i++) { s.hit(1e4); s.run(BELL.gap + 0.1); } expect(s.did).toEqual(['fendue']); });
  it('laissé passer, il sort', () => { const s = scene(); s.enter(); s.hero.position.set(0, 0, 150); s.run(BELL.span); expect(s.did).toEqual(['partie']); expect(s.notes.at(-1)).toBe(BELL_SAID.end.partie); });
  it('sans deux portes, personne ne passe ; trop court, on fait un détour', () => {
    const level = flatLevel(400) as Level, at = new THREE.Vector3(), gates = (...g: THREE.Vector3[]): Level => Object.assign(level, { gates: { col: g } }); expect(crossing(gates(new THREE.Vector3(9, 0, 0)), at, 40)).toBeNull(); const a = new THREE.Vector3(30, 0, 0), b = new THREE.Vector3(-20, 0, 0), c = new THREE.Vector3(0, 0, 12);
    expect(crossing(gates(a, b, c), at, 40)).toEqual({ from: a, way: [b] }); expect(crossing(gates(a, b, c), at, 60)!.way).toEqual([b, c]);
  });
});

describe('ce qui en reste', () => {
  it('chaque fin donne et prend, se raconte, et le père Anselin en parle une fois', () => {
    const base = { gold: 1, windup: 1, respite: 1, foeSpeed: 1, foeDamage: 1 } as never; expect(pealed(base, undefined)).toBe(base); expect(new Set(ENDS.map((did) => JSON.stringify(pealed(base, { did, turn: 0 })))).size).toBe(3); expect(bellLine(undefined)).toBeNull();
    for (const did of ENDS) { const p = { did, turn: 2 }; expect(bellLine(p)!.text).toBe(BELL_SAID.told[did]); expect(bellWord(p, 'lise')).toBeNull(); expect(bellWord(p, 'anselin')).toBe(BELL_SAID.anselin[did]); expect(bellWord(p, 'anselin')).toBeNull(); }
    expect(JSON.stringify(BELL_SAID)).not.toMatch(/[\d—–']/);
  });
  it('se relit sans se laisser abîmer', () => { for (const bad of [null, 3, {}, { did: 'autre', turn: 1 }, { did: 'toString', turn: 1 }, { did: 'partie', turn: -1 }]) expect(cleanBell(bad)).toBeNull(); expect(cleanTale({ clarine: { did: 'entiere', turn: 4, said: true, x: 1 } }).clarine).toEqual({ did: 'entiere', turn: 4, said: true }); });
  it('une seule surprise par nuit, et rien au défi du jour', () => {
    const { ctx } = fakeWorld(), g = createGameProgress(ctx, new MemoryStore()), t = g.village.tale, lot = lots.find((l) => bellFrom(l) === 2)!; Object.assign(g.village, { lot }); g.profile.nightsWon = 1; expect(g.bells(5)).toBe(false); expect(g.belled).toBe(true); g.startRun('brenna'); expect(g.bells(5)).toBe(false);
    t.sac = { did: 'laisse', turn: 0 } as never; t.feu = { did: 'noir', turn: 0 }; t.captif = { did: 'laisse', turn: 0 }; t.eleve = { did: 'lame', turn: 0 }; expect(g.bells(5)).toBe(false); t.ecoute = { did: 'repos', turn: 0 }; expect(g.bells(5)).toBe(true); g.settleBell('fendue'); g.settleBell('partie'); expect(t.clarine!.did).toBe('fendue'); expect([g.bells(5), g.belled]).toEqual([false, false]); g.dispose();
  });
});
