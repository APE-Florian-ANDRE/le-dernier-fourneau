/** Le dernier debout : une fois le nom du héros connu, le dernier d'une vague peut s'arrêter. Le frapper ou non change la vague suivante. */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { ORIGIN } from '../src/core/route';
import type { NightSpec, OutgoingHit, Renown } from '../src/core/types';
import { createDirector, createFoes, NIGHTS } from '../src/foes';
import { YIELD } from '../src/foes/specs';
import type { Foes } from '../src/foes/system';
import { KNOWN, NAME_IDS, RENOWN } from '../src/game/noms';
import { createGameProgress } from '../src/game/progress';
import { bareLevel, PLANS } from '../src/world/plans';
import { fakeWorld, MemoryStore } from './aide';

type Unit = Foes['units'][number];
const strike = (f: Unit, source: OutgoingHit['source'] = 'hero'): number => f.takeHit({ amount: 1e5, dir: 'left', kind: 'light', point: f.position.clone(), push: new THREE.Vector3(0, 0, -1), source, stagger: 1 });
const NIGHT: NightSpec = { ...NIGHTS[2]!, boss: undefined, hardness: 1, waves: Array.from({ length: 4 }, () => ({ title: '', line: '', gates: ['col', 'galerie'] as ('col' | 'galerie')[], groups: [{ kind: 'piocheur' as const, count: 8, delay: 0 }] })) } as NightSpec;
/** Une nuit où tout tombe, sauf ce que `spare` laisse debout. */
async function night(known: Renown | null, spec: NightSpec = NIGHT) {
  const { ctx } = fakeWorld(5), level = bareLevel(ctx, await PLANS.forge()), foes = createFoes(ctx) as Foes, [ox, oz] = ORIGIN.forge, hero = ctx.player(); ctx.level = () => level; ctx.foes = () => foes; ctx.renown = () => known;
  hero.position.set(ox, 0, oz + 7); Object.assign(hero, { receiveHit: () => 'hit' }); (hero as { eye: THREE.Vector3 }).eye = new THREE.Vector3(ox, 1.6, oz + 7);
  const dir = createDirector(ctx), said: string[] = [], waves: number[] = [], warned: number[] = []; let count = 0, t = 0, ended = 0; const ages = new Map<Unit, number>();
  ctx.bus.on('foe:yield', (e) => { said.push(e.state); }); ctx.bus.on('foe:spawn', () => { count++; }); ctx.bus.on('wave:warn', (e) => { warned.push(e.gates.length); }); ctx.bus.on('wave:end', () => { waves.push(count); count = 0; ended++; });
  const quitter = (): Unit | undefined => foes.units.find((u) => u.yielded && u.alive);
  const step = (): void => {
    dir.update(0.05); foes.update(0.05, t += 0.05); hero.hp = 100; const up = foes.units.filter((u) => u.alive && !u.mild);
    // Le tout dernier garde sa chance de s'arrêter, une demi-minute.
    up.forEach((u, k) => { if (k < up.length - 1) { strike(u); return; } const age = (ages.get(u) ?? 0) + 0.05; ages.set(u, age); if (age > 30) strike(u); });
  };
  dir.start(spec); return { ctx, foes, dir, said, waves, warned, quitter, step, ended: () => ended, until: (ok: () => boolean, s = 400): boolean => { for (let i = 0; i < s * 20; i++) { if (ok()) return true; step(); } return false; } };
}

describe('le dernier debout', () => {
  it('sans nom, personne ne s’arrête', async () => { const n = await night(null); expect(n.until(() => n.ended() >= 4)).toBe(true); expect(n.said).toEqual([]); expect(n.waves).toEqual([8, 8, 8, 8]); }, 60000);
  it('il s’arrête, tourné vers le héros ; la vague l’attend, puis il sort à pied', async () => {
    const n = await night('partage'); n.ctx.bus.on('foe:windup', ({ foe }) => { if (foe.yielded) throw new Error('il attaque'); }); expect(n.until(() => !!n.quitter())).toBe(true); expect(n.ended()).toBe(1);
    const q = n.quitter()!, hero = n.ctx.player().position, d = Math.hypot(q.position.x - hero.x, q.position.z - hero.z); expect(d).toBeGreaterThanOrEqual(YIELD.near - 0.1); expect(n.foes.aliveCount()).toBe(1); expect(strike(q, 'arsenal')).toBe(0);
    for (let i = 0; i < 60; i++) n.step(); expect(n.ended()).toBe(1); expect(Math.cos(q.heading - Math.atan2(hero.x - q.position.x, hero.z - q.position.z))).toBeGreaterThan(0.95); expect(q.position.distanceTo(hero)).toBeGreaterThan(2);
    expect(n.until(() => n.ended() === 2, YIELD.wait + 1)).toBe(true); expect(n.said).toEqual(['pose', 'parti']); expect(q.alive).toBe(true); n.until(() => q.gone, 90); expect(q.gone).toBe(true);
  }, 60000);
  it('clémence : la vague d’après est moins nombreuse ; crainte : une seule porte', async () => {
    const a = await night('clemence'); expect(a.until(() => a.ended() >= 4)).toBe(true); expect(a.waves).toEqual([8, 8, 8 - YIELD.held, 8]); expect(a.said).toEqual(['pose', 'parti']);
    const b = await night('crainte'); expect(b.until(() => b.ended() >= 4)).toBe(true); expect(b.waves).toEqual([8, 8, 8, 8]); expect(b.warned).toEqual([2, 2, 1, 2]);
  }, 60000);
  it('abattu, même de dos : plus aucun ne s’arrête, et la vague suivante est entière', async () => {
    for (const late of [false, true]) { const n = await night('clemence', { ...NIGHT, waves: [...NIGHT.waves, ...NIGHT.waves] }); n.until(() => !!n.quitter()); const q = n.quitter()!; expect(strike(q), 'un coup déjà parti').toBe(0); for (let i = 0; i < 26; i++) n.step(); if (late) n.until(() => q.leaving, 9); strike(q); expect(q.alive).toBe(false); expect(n.said.at(-1)).toBe('abattu'); expect(n.until(() => n.ended() >= 8)).toBe(true); expect(n.waves).toEqual(Array(8).fill(8)); expect(n.said.filter((s) => s === 'pose')).toHaveLength(1); }
  }, 120000);
  it('leurs morts enterrés : on en abat un, et un autre s’arrête plus tard', async () => {
    const n = await night('clemence', { ...NIGHT, waves: [...NIGHT.waves, ...NIGHT.waves] }); n.ctx.forgiven = () => true; n.until(() => !!n.quitter()); const q = n.quitter()!; for (let i = 0; i < 26; i++) n.step(); strike(q); expect(n.said).toEqual(['pose', 'abattu']);
    expect(n.until(() => n.said.length === 3)).toBe(true); expect(n.said[2]).toBe('pose'); expect(n.waves.slice(0, 3)).toEqual([8, 8, 8]);
  }, 60000);
  it('en veille aussi, plus rarement', async () => { const n = await night('clemence', { ...NIGHT, waves: [], next: () => NIGHT.waves[0]! }); expect(n.until(() => n.ended() >= 6, 600)).toBe(true); expect(n.said.filter((s) => s === 'pose')).toHaveLength(2); }, 120000);
});

describe('le renom', () => {
  const town = () => { const { ctx } = fakeWorld(), p = createGameProgress(ctx, new MemoryStore()), notes: string[] = []; ctx.stats = () => p.stats(); ctx.bus.on('village:note', (e) => { notes.push(e.title); }); p.profile.nightsWon = 5; const foe = { mild: true, yielded: true, kind: 'piocheur', alive: false } as never; return { ctx, p, notes, foe, matter: () => Object.values(p.profile.matter).reduce((a, b) => a + b, 0) }; };
  it('chaque nom en a un, et les trois existent', () => { expect(Object.keys(RENOWN).sort()).toEqual([...NAME_IDS].sort()); expect(new Set(Object.values(RENOWN))).toEqual(new Set(Object.keys(KNOWN))); });
  it('il ne vaut que la nuit, pour le héros nommé', () => { const t = town(); expect(t.p.renown).toBeNull(); const id = t.p.veillee!.names[0]; t.p.christen(id); expect(t.p.renown).toBeNull(); t.p.startRun(t.p.profile.hero); expect(t.p.renown).toBe(RENOWN[id]); t.p.endRun(false, 5); t.p.startRun('sifa'); expect(t.p.renown).toBeNull(); });
  it('partage : il laisse de quoi forger, une fois parti ; l’abattre n’a rien à voir avec Mathurin', () => {
    const t = town(); t.p.village.tale.noms = { brenna: 'chante' }; t.p.startRun('brenna'); const was = t.matter(); t.ctx.bus.emit('foe:yield', { foe: t.foe, state: 'pose' }); expect(t.matter()).toBe(was); t.ctx.bus.emit('foe:yield', { foe: t.foe, state: 'parti' }); expect(t.matter()).toBe(was + 2); expect(t.notes).toEqual(['Il a reconnu votre nom', KNOWN.partage.title]);
    t.ctx.bus.emit('foe:death', { foe: t.foe, point: new THREE.Vector3() }); expect(t.p.village.tale.doux).toBeUndefined(); expect(t.p.profile.traits).toEqual([]); expect(t.p.tale().map((l) => l.title)).toContain('Ils connaissent votre nom');
  });
});
