/** Les imprévus de lieu : tenus avec les vraies règles de chaque arène, et jamais proposés quand la nuit a déjà tout usé. */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { OutgoingHit } from '../src/core/types';
import { NIGHTS } from '../src/foes';
import { Lieu, PEAL, PLACE_CHANCES, PLACE_LOST, type PlaceId } from '../src/game/lieux';
import { createGameProgress } from '../src/game/progress';
import { chanceOf, surpriseOf } from '../src/game/surprises';
import { BELLS, PLAN as CLOCHE } from '../src/world/cloche/plan';
import { PITS, PLAN as FONTE } from '../src/world/fonte/plan';
import { PLAN as FORGE } from '../src/world/forge/plan';
import { DROP } from '../src/world/forge/rule';
import { PLAN as NEIGE, WALLS } from '../src/world/neige/plan';
import { PLAN as SAPE } from '../src/world/sape/plan';
import { bareLevel } from '../src/world/plans';
import { FakeFoe, fakeWorld, MemoryStore } from './aide';

const PLANS = { forge: FORGE, neige: NEIGE, sape: SAPE, fonte: FONTE, cloche: CLOCHE }, IDS = Object.keys(PLANS) as PlaceId[];
/** Une nuit dans ce lieu, arrêtée au début de la vague où son imprévu se présente. */
function play(id: PlaceId, before?: (n: { hit(i?: number): void; act: (what: never, k: 0 | 1) => void; run(s: number): void }) => void) {
  const { ctx, foes } = fakeWorld(), level = bareLevel(ctx, PLANS[id]); ctx.level = () => level; ctx.player().position.set(level.spawn.position.x, 0, level.spawn.position.z);
  const p = createGameProgress(ctx, new MemoryStore()), v = p.village as { turn: number }, seen: string[] = [], counts: number[] = [], total = NIGHTS.find((n) => n.place === id)!.waves.length; p.setHero('brenna'); p.profile.nightsWon = 4;
  ctx.bus.on('quest:surprise', (e) => { seen.push(e.state === 'offre' ? `${e.title}${e.hold ? '+' : ''}` : e.state === 'passee' ? e.title + (e.text && ' !') : e.state); }); ctx.bus.on('quest:progress', (e) => { if (e.id === 'imprevu') counts.push(e.count); });
  const probe = new Lieu(() => undefined), due = (): number => { const s = surpriseOf(p.fate, total, 'brenna'); return s && s.what.goal.on !== 'thief' && probe.offer(p.fate, id, s.wave) ? s.wave : 0; }; while (!due()) v.turn++; const wave = due();
  p.startRun('brenna'); level.rule!.start();
  const run = (s: number): void => { for (let i = Math.round(s * 60); i > 0; i--) { level.rule!.step(1 / 60, 0); p.update(1 / 60, 0); } }, start = (i: number): void => { ctx.bus.emit('wave:start', { index: i, total, title: '', line: '' }); level.rule!.wave?.(i); };
  const hit = (i = 0): void => level.targets![i]!.struck(), act = (what: never, k: 0 | 1): void => ctx.bus.emit('place:act', { what, at: new THREE.Vector3(), k });
  const kill = (n = 1): void => { for (let i = 0; i < n; i++) { const f = new FakeFoe(ctx.bus, 3, 3, 10); foes.push(f); f.takeHit({ amount: 99, point: f.position } as OutgoingHit); foes.length = 0; } };
  for (let i = 0; i < wave; i++) start(i); before?.({ hit, act, run }); start(wave); return { p, seen, counts, run, hit, act, kill, end: () => ctx.bus.emit('wave:end', { index: wave } as never), matter: () => ({ ...p.profile.matter }), shards: () => p.profile.shards };
}

describe('ce que chaque lieu demande', () => {
  it('le lieu a de quoi : les stocks sont ceux des plans, les vagues existent et amènent qui il faut', () => {
    expect([PLACE_CHANCES.neige.stock, PLACE_CHANCES.fonte.stock, PLACE_CHANCES.cloche.stock]).toEqual([WALLS.length, PITS.length, BELLS.length]); expect(Math.min(...PLACE_CHANCES.forge.waves)).toBe(DROP.wave);
    for (const id of IDS) { const n = NIGHTS.find((x) => x.place === id)!, c = PLACE_CHANCES[id]; expect(c.place).toBe(id); for (const w of c.waves) { expect(w).toBeGreaterThan(0); expect(n.waves[w], `${id} ${w}`).toBeDefined(); } }
    const comes = (id: PlaceId, kind: string): void => { const n = NIGHTS.find((x) => x.place === id)!; for (const w of PLACE_CHANCES[id].waves) expect(n.waves[w]!.groups.some((g) => g.kind === kind), `${id} ${w}`).toBe(true); }; comes('neige', 'arbaletrier'); comes('fonte', 'enclume'); comes('sape', 'fouisseur');
  });
  it('la herse : trois Sourds pendant qu’elle est baissée, et pas avant', () => {
    const k = play('forge'), was = k.matter().fer; expect(k.seen).toEqual(['Porte close']); k.kill(2); expect(k.counts).toEqual([]); k.hit(); k.run(0.1); k.kill(3); expect(k.counts).toEqual([1, 2, 3]); expect(k.seen).toEqual(['Porte close', 'tenue']); expect(k.matter().fer).toBe(was + 3); expect(k.shards()).toBe(1); k.end(); k.run(DROP.time + 1); expect(k.seen).toHaveLength(2);
  });
  it('remontée trop tôt : perdu, et l’on dit pourquoi ; jamais touchée : la vague passe sans un mot', () => {
    const k = play('forge'); k.hit(); k.run(0.1); k.kill(2); k.run(DROP.time + 0.2); expect(k.seen).toEqual(['Porte close', `${PLACE_LOST.forge![0]} !`]); k.kill(3); k.end(); expect(k.seen).toHaveLength(2); const l = play('forge'); l.end(); expect(l.seen).toEqual(['Porte close', 'Porte close']); expect(l.shards()).toBe(0);
  });
  it('le mur de neige : fendu ne suffit pas, tassé c’est gagné', () => { const k = play('neige'); expect(k.seen).toEqual(['À l’abri']); k.act('mur' as never, 0); expect(k.counts).toEqual([]); k.act('mur' as never, 1); expect(k.seen).toEqual(['À l’abri', 'tenue']); const l = play('neige'); l.act('mur' as never, 0); l.end(); expect(l.seen).toEqual(['À l’abri', 'À l’abri']); });
  it('les trappes : trois à faire claquer, la première qui se rouvre ne retire rien', () => { const k = play('sape'); k.hit(0); k.hit(1); k.hit(2); expect(k.counts).toEqual([1, 2, 3]); expect(k.seen).toEqual(['Le tour des trappes', 'tenue']); });
  it('le plancher : il cède, et c’est gagné', () => { const k = play('fonte'); k.act('plancher' as never, 0); expect(k.counts).toEqual([]); k.act('plancher' as never, 1); expect(k.seen).toEqual(['Du bois pourri', 'tenue']); });
  it('la cloche : deux Sourds pendant la même volée ; le glas n’est pas une cloche du lieu', () => {
    const k = play('cloche'); k.act('cloche' as never, 1); k.kill(1); expect(k.counts).toEqual([]); k.hit(0); k.kill(1); k.run(PEAL + 0.1); expect(k.counts).toEqual([1, 0]); k.kill(1); expect(k.counts).toEqual([1, 0]); k.hit(1); k.kill(2); expect(k.counts).toEqual([1, 0, 1, 2]); expect(k.seen).toEqual(['Pour qui elle sonne', 'tenue']);
  });
});
describe('quand il se présente', () => {
  it('jamais quand la nuit a déjà tout usé : un autre imprévu prend la place', () => {
    const none = (id: PlaceId, before: Parameters<typeof play>[1]): void => { const { seen } = play(id, before); expect(seen).toHaveLength(1); expect(seen[0]!.replace('+', '')).not.toBe(PLACE_CHANCES[id].title); };
    none('fonte', (n) => { n.act('plancher' as never, 1); n.act('plancher' as never, 1); }); none('neige', (n) => { for (let i = 0; i < WALLS.length; i++) n.act('mur' as never, 1); }); none('cloche', (n) => { for (let i = 0; i < 3; i++) { n.hit(i); n.run(PEAL + 0.1); } });
    const half = play('fonte', (n) => { n.act('plancher' as never, 1); }); expect(half.seen).toEqual(['Du bois pourri']);
  });
  it('la herse déjà tombée ne se redemande pas ; une nuit neuve remet tout debout', () => {
    const l = new Lieu(() => undefined), t = Array.from({ length: 50 }, (_, i) => i).find((i) => l.offer(i, 'forge', 2))!; l.act({ what: 'herse', k: 0 }); expect(l.offer(t, 'forge', 2)).toBeNull(); l.begin(); expect(l.offer(t, 'forge', 2)).toBe(PLACE_CHANCES.forge); expect(l.offer(t, 'forge', 1)).toBeNull(); expect(l.offer(t, 'village', 2)).toBeNull();
  });
  it('deux sur cinq environ, et les autres imprévus gardent leur part', () => { const l = new Lieu(() => undefined); let n = 0, all = 0; for (let t = 0; t < 1500; t++) { const s = chanceOf(t, 6, 'oric', null); if (!s) continue; all++; if (l.offer(t, 'cloche', s.wave)) n++; } expect(n / all).toBeGreaterThan(0.32); expect(n / all).toBeLessThan(0.48); });
});
