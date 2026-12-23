/** Reçu de veille, refonte d'Anselin, conseil de la nuit 4 et serment annoncé. */
import { describe, expect, it } from 'vitest';
import { vigilShards } from '../src/game/challenge';
import { CHEST_GEAR, GEAR_MAX, REFORGE_COST } from '../src/game/economy';
import { loadSave } from '../src/game/profile';
import { ProgressImpl } from '../src/game/progress';
import { defeatHint, emptyLog } from '../src/game/report';
import { fakeWorld, makeRun, MemoryStore } from './aide';

const open = (store = new MemoryStore()) => { const { ctx } = fakeWorld(), p = new ProgressImpl(ctx, store); p.profile.nightsWon = 5; p.save(); return { ctx, p, store }; };
function vigil(w: ReturnType<typeof open>, waves: number, from = 0): void {
  if (!from) w.p.startRun('brenna');
  for (let i = from; i < waves; i++) { w.ctx.bus.emit('wave:start', { index: i, total: 0, title: '', line: '' }); w.p.addGold(10); w.ctx.bus.emit('wave:end', { index: i }); }
}

describe('reçu de veille', () => {
  it('jeu tué en pleine veille : payé au retour comme si l’on était parti, une seule fois', () => {
    const calm = open(); vigil(calm, 6); calm.p.endRun(false, 6);
    const w = open(); vigil(w, 6);
    const back = new ProgressImpl(w.ctx, w.store); expect(back.profile).toMatchObject({ gold: calm.p.profile.gold, shards: vigilShards(6), bestVigil: 6 }); expect(calm.p.profile.shards).toBe(vigilShards(6));
    expect(new ProgressImpl(w.ctx, w.store).profile.gold).toBe(calm.p.profile.gold); expect(loadSave(w.store).profile.shards).toBe(vigilShards(6));
  });
  it('la ferveur majore le reçu comme le bilan', () => {
    const [a, b] = [open(), open()]; for (const w of [a, b]) { w.p.setOath('fonte', 3); vigil(w, 5); } a.p.endRun(false, 6);
    expect(new ProgressImpl(b.ctx, b.store).profile.gold).toBe(a.p.profile.gold);
  });
  it('ni avant la troisième vague, ni après un bilan, ni pour une nuit écrite', () => {
    const short = open(); vigil(short, 2); expect(new ProgressImpl(short.ctx, short.store).profile.gold).toBe(0);
    const done = open(); vigil(done, 4); done.p.endRun(false, 6); const { gold } = done.p.profile; expect(new ProgressImpl(done.ctx, done.store).profile.gold).toBe(gold);
    const night = open(); night.p.startRun('brenna'); for (let i = 0; i < 5; i++) { night.ctx.bus.emit('wave:start', { index: i, total: 5, title: '', line: '' }); night.p.addGold(10); night.ctx.bus.emit('wave:end', { index: i }); }
    expect(new ProgressImpl(night.ctx, night.store).profile.gold).toBe(0);
  });
  it('deux onglets : une veille déjà encaissée n’écrit plus de reçu', () => {
    const w = open(); vigil(w, 4); const first = new ProgressImpl(fakeWorld().ctx, w.store).profile.gold; expect(first).toBeGreaterThan(0);
    vigil(w, 8, 4); expect(new ProgressImpl(fakeWorld().ctx, w.store).profile.gold).toBe(first);
  });
  it('un reçu abîmé ou gonflé ne casse rien', () => {
    for (const t of ['{', '7', '{"id":"x"}', '{"id":5,"waves":-3,"gold":1e99}']) { const store = new MemoryStore(); store.setItem('fourneau.v1.veille', t); expect(open(store).p.profile.gold).toBe(0); }
  });
});

describe('père Anselin', () => {
  it('collection complète : chaque coffre rend une pièce portée un niveau plus haut, puis les autres, puis l’ordinaire', () => {
    const { p } = open(); for (const g of CHEST_GEAR) p.profile.gear.push(g.id);
    const worn = CHEST_GEAR.find((g) => g.slot === 'pieds')!; p.profile.equipped = { pieds: worn.id }; p.profile.gold = 1e6;
    expect(p.chestPrice()).toBe(REFORGE_COST);
    for (let l = 2; l <= GEAR_MAX; l++) { const loot = p.openChest()!; expect(loot.id).toBe(worn.id); expect(loot.shards).toBeUndefined(); expect(loot.text).toContain(`Niveau ${l}`); expect(p.profile.gearLevels[worn.id]).toBe(l); }
    expect(p.openChest()!.id).not.toBe(worn.id);
    for (const g of CHEST_GEAR) p.profile.gearLevels[g.id] = GEAR_MAX;
    expect(p.chestPrice()).toBeLessThan(REFORGE_COST); expect(p.openChest()!.shards).toBeGreaterThan(0);
  });
  it('tant qu’il manque une pièce, rien ne change', () => { const { p } = open(); for (const g of CHEST_GEAR.slice(1)) p.profile.gear.push(g.id); p.profile.gold = 1e4; p.openChest(); expect(p.profile.gearLevels).toEqual({}); });
});

describe('conseil et serment', () => {
  it('la nuit 4 a son conseil, après les fautes avérées et la cause de la mort', () => {
    const l = { ...emptyLog(), blocked: 5, parried: 2 }, run = makeRun();
    expect(defeatHint(l, run, 4)).toContain('Piocheurs'); expect(defeatHint(l, run, 3)).not.toContain('Piocheurs');
    expect(defeatHint({ ...l, killer: 'enclume' }, run, 4)).toContain('cercle rouge'); expect(defeatHint({ ...l, exhausted: 5 }, run, 4)).toContain('souffle');
  });
  it('un serment ne s’annonce que s’il change', () => {
    const { ctx, p } = open(), heard: string[] = []; ctx.bus.on('oath:set', (e) => heard.push(`${e.id}${e.rank}`));
    p.setOath('hate', 1); p.setOath('hate', 1); p.setOath('hate', 9); p.setOath('hate', 0); p.setOath('fonte', 0); expect(heard).toEqual(['hate1', 'hate2', 'hate0']);
  });
});
