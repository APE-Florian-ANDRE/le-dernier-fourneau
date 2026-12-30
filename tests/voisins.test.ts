/** Odile et Brémond : quand ils sortent, ce qu'ils disent, et que ce qu'ils disent est vrai. */
import { describe, expect, it } from 'vitest';
import type { FoeKind, GateId, Interactable, Screen, Ui } from '../src/core/types';
import { NIGHTS } from '../src/foes/nights';
import { CHOICES } from '../src/game/choices';
import { DOOR_GIFT, DOORS, doorLine, giftDoor } from '../src/game/errands';
import { BREMOND_DONE, bremondLine, MINE_ASK, mineAnswer, odileLine, outLine } from '../src/game/neighbours';
import { MODELS, modelsOf, neededAt } from '../src/game/places';
import { cleanSave, loadSave } from '../src/game/profile';
import { createGameProgress } from '../src/game/progress';
import { VillageTalk } from '../src/game/village';
import { neighbours } from '../src/world/village/revival';
import { Villagers } from '../src/world/village/npcs';
import { fakeWorld, MemoryStore } from './aide';

type Talk = { speaker: string; text: string; choices: string[]; onChoice(i: number): void };
function village(won: number) {
  const { ctx } = fakeWorld(), store = new MemoryStore(), p = createGameProgress(ctx, store), shown: Talk[] = [], notes: string[] = []; p.profile.nightsWon = won; p.village.tale.conseil = { turn: 0, vote: 0, out: 0, said: ['lise', 'bremond'] }; ctx.bus.on('village:note', (e) => notes.push(e.line));
  const talk = new VillageTalk(ctx, p, { show: (_s: Screen, d: unknown) => { shown.push(d as Talk); } } as unknown as Ui, () => undefined, () => undefined), last = () => shown.at(-1)!;
  return { ctx, store, p, notes, last, use: (id: string) => talk.use(id as Interactable['id']), choose: (re: RegExp) => { const i = last().choices.findIndex((c) => re.test(c)); expect(i, String(re)).toBeGreaterThanOrEqual(0); last().onChoice(i); } };
}

describe('sortie', () => {
  it('Brémond sort après la première nuit, Odile avec son étal ; avant, leur modèle n’est pas chargé', () => {
    expect([0, 1, 2, 3, 5].map((w) => neighbours(w).join())).toEqual(['', 'bremond', 'bremond', 'bremond,odile', 'bremond,odile']);
    expect(MODELS.village).toEqual(expect.arrayContaining(['n_odile', 'n_bremond', 'p_fournee']));
    expect(neededAt('village', 0)).not.toContain('n_bremond'); expect(neededAt('village', 1)).toContain('n_bremond'); expect(neededAt('village', 1)).not.toContain('n_odile'); expect(neededAt('village', 3)).toEqual(modelsOf('village')); expect(neededAt('neige', 0)).toEqual(modelsOf('neige'));
    for (const [won, n] of [[0, 4], [1, 5], [3, 6]] as const) { const { ctx } = fakeWorld(); ctx.won = () => won; expect(new Villagers(ctx, (_f, t, out) => out.copy(t)).interactables).toHaveLength(n); }
  });
  it('leur porte le dit, et le cadeau attend sur le seuil', () => {
    expect(outLine(2, 0)).toBeNull(); expect(outLine(0, 2)).toBeNull(); expect(outLine(5, 5)).toBeNull();
    for (const [i, won] of [[0, 3], [2, 1]] as const) { expect(doorLine(i, won).line).toBe(outLine(i, won)); expect(DOORS[i]!.lines).not.toContain(doorLine(i, won).line); }
    const v = village(1); (v.p.village as { turn: number }).turn = Array.from({ length: 9 }, (_, t) => t).find((t) => giftDoor(t) === 2)!; const { gold } = v.p.profile;
    v.use('porte:2'); expect(v.p.profile.gold).toBe(gold + DOOR_GIFT); expect(v.notes.at(-1)).toMatch(/seuil/); v.use('porte:2'); expect(v.notes.at(-1)).toContain('Brémond est dehors');
  });
});

describe('Brémond', () => {
  it('une seule question par retour ; la réponse se relit, se garde, puis se renouvelle', () => {
    const v = village(1); v.use('bremond'); expect(v.last().choices).toEqual([...MINE_ASK, 'Plus tard']); v.choose(/Plus tard/); expect(v.p.mine).toBeNull();
    v.use('bremond'); v.choose(/craindre/); expect(v.last().text).toBe(mineAnswer(1, 1)); expect(v.p.askMine(0)).toBe(false); expect(v.p.mine).toBe(1); expect(loadSave(v.store).village.used).toContain('mine:1');
    v.use('bremond'); expect(v.last().text).toBe(BREMOND_DONE); expect(v.last().choices).not.toContain(MINE_ASK[0]); v.choose(/Redites/); expect(v.last().text).toBe(mineAnswer(1, 1));
    v.p.startRun('brenna'); expect(v.p.mine).toBeNull(); expect(cleanSave({ gold: 0, village: { used: ['mine:9', 'mine:2'] } }).village.used).toEqual(['mine:2']);
  });
  it('après la cinquième nuit, plus rien à demander', () => { const v = village(5); v.use('bremond'); expect(v.last().text).toBe(bremondLine(5)); expect(v.last().choices).toEqual(['Reposez-vous']); expect(mineAnswer(0, 0)).toBeNull(); });
  it('tout ce qu’il dit est vrai', () => {
    const waves = (n: number) => NIGHTS[n - 1]!.waves, gates = (n: number) => waves(n).map((w) => [...w.gates].sort().join()), at = (n: number, g: GateId): number[] => waves(n).flatMap((w, i) => (w.gates.includes(g) ? [i + 1] : []));
    const count = (n: number, k: FoeKind): number[] => waves(n).map((w) => w.groups.reduce((s, g) => s + (g.kind === k ? g.count : 0), 0));
    expect(gates(2)[0]).toBe('col'); expect(at(2, 'corniche')[0]).toBe(2); expect(at(2, 'galerie')[0]).toBe(4); expect(gates(2).at(-1)).toBe('col,corniche,galerie');
    expect(count(2, 'arbaletrier')).toEqual([0, 2, 2, 0, 2, 2]);
    expect(at(3, 'galerie')).toHaveLength(waves(3).length); expect(at(3, 'corniche')).toEqual([3, 6]); expect(Math.min(...count(3, 'fouisseur'))).toBeGreaterThan(0); expect(count(3, 'fouisseur').at(-1)).toBe(7);
    expect(gates(4).slice(0, 2)).toEqual(['col', 'col,galerie']); expect(at(4, 'corniche')[0]).toBe(3); expect(gates(4).map((g, i) => (g === 'col,corniche,galerie' ? i + 1 : 0)).filter(Boolean)).toEqual([5, 6]);
    const anvils = count(4, 'enclume'); expect([anvils[0], anvils[1], anvils[3], anvils[5]]).toEqual([0, 1, 2, 3]);
    expect(gates(5).map((g) => g.split(',').length)).toEqual([2, 2, 2, 3, 3, 3]); expect(NIGHTS[4]!.boss).toBe('sonneur'); expect(waves(5)).toHaveLength(6);
    for (let w = 1; w < 5; w++) for (let i = 0; i < 3; i++) expect(mineAnswer(w, i)).not.toMatch(/[—–'\d]/);
  });
});

describe('Odile', () => {
  it('demande une fois où poser la fournée, sans rien donner', () => {
    expect(village(2).p.asking('odile')).toBeNull();
    for (const a of [0, 1] as const) {
      const v = village(3); expect(v.p.asking('odile')).toBe('odile_1'); v.use('odile'); expect(v.last().speaker).toBe('Odile'); v.choose(/demander/); expect(v.last().text).toBe(CHOICES.odile_1.ask);
      const { gold, shards } = v.p.profile; v.choose(new RegExp(CHOICES.odile_1.answers[a].say)); expect(v.last().text).toBe(CHOICES.odile_1.answers[a].reply); expect([v.p.profile.gold, v.p.profile.shards]).toEqual([gold, shards]);
      expect(loadSave(v.store).village.chosen).toEqual({ odile_1: a }); expect(v.p.asking('odile')).toBeNull(); v.use('odile'); expect(v.last().choices).toEqual(['Bonne fournée']);
    }
  });
  it('ne se répète pas tout de suite', () => { expect(odileLine(3, 0)).not.toBe(odileLine(3, 1)); expect(odileLine(5, 0)).toMatch(/dormi/); });
});
