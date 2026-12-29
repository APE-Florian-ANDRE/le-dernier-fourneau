/** L'hiver d'après : l'aventure nommée se referme, une moitié reste, l'autre s'en va, et rien ne se perd en relisant. */
import { describe, expect, it, vi } from 'vitest';
import type { Ui } from '../src/core/types';
import { HERO_IDS } from '../src/game/balance';
import { cleanWinters, KEEPS, PAGE, WINTERS, type Keep } from '../src/game/hivers';
import { NAMES } from '../src/game/noms';
import { ASK, SAISON_IDS } from '../src/game/saisons';
import { cleanSave, defaultProfile, defaultVillage, type VillageMemory } from '../src/game/profile';
import { createGameProgress } from '../src/game/progress';
import { VillageTalk } from '../src/game/village';
import { DEEDS, deedsOf, obstacles, PAST } from '../src/world/village/deeds';
import { BARRELS, BENCHES, BOARD, CHEST, doorstep, HOUSES, MANNEQUIN, MARBLES_AT, NPC_AT, spawn, WELL } from '../src/world/village/plan';
import { fakeWorld, flatLevel, MemoryStore } from './aide';

function told(store = new MemoryStore()) {
  const { ctx } = fakeWorld(), level = flatLevel(400); ctx.level = () => level; ctx.lot = () => 4321;
  const p = createGameProgress(ctx, store), { profile: me } = p, v = p.village as VillageMemory, h = me.hero;
  me.nightsWon = 5; me.gold = 300; me.shards = 9; me.matter.fer = 4; me.held = { brenna: 70, oric: 30 }; me.arts = { brenna: ['renvoi'] }; me.plis = { brenna: { n: { parade: 50 }, on: 'parade' } }; me.traits = ['sang_froid']; me.bent = { brenna: 'sang_froid' };
  me.scars = { oric: { kind: 'rodeur', way: 1 } }; me.tours = { brenna: { on: 'coup', what: 'elan', turn: 1 } }; me.best = { 1: 90 }; me.bestVigil = 12; me.feats = { x: h }; me.quests = { maud: { step: 3, count: 0, accepted: false } }; me.foes = { rodeur: { slain: 40, learned: true } };
  v.turn = 14; v.risen = 5; v.chosen = { odile_1: 1, glas: 0 }; v.tale = { aubin: { did: 1, turn: 2 }, noms: { [h]: 'veille' } }; v.marbles = [1, 2]; v.lot = 77;
  return { ctx, p, me, v, h, store };
}

describe('refermer', () => {
  it('pas avant le nom, ni pendant une nuit', () => {
    const { p, v, me, h } = told(); expect(p.pageDue).toBe(true); p.startRun(h); expect(p.pageDue).toBe(false); expect(p.turnPage('mains')).toBe(false); p.endRun(false, 1);
    v.tale.noms = {}; expect(p.pageDue).toBe(false); expect(p.turnPage('mains')).toBe(false); expect(me.nightsWon).toBe(5); expect(v.winters).toEqual([]);
  });
  it('le village recommence avec un autre tirage, et l’histoire garde sa voix', () => {
    const { p, me, v } = told(), voices = p.legend()!.voices; expect(p.turnPage('mains')).toBe(true);
    const { winters, lot, ...rest } = v, { winters: _w, lot: _l, ...fresh } = defaultVillage(); expect(rest).toEqual(fresh); expect(lot).toBe(4321); expect(winters).toHaveLength(1); expect(me.nightsWon).toBe(0); expect(me.quests).toEqual({});
    expect(p.past()[0]).toMatchObject({ name: NAMES.veille.name, hero: 'brenna', voices }); expect(p.legend()).toBeNull(); expect(p.pageDue).toBe(false); expect(p.asking('lise')).toBeNull(); expect(p.roadFate).toBe(4321);
  });
  it('ses mains ou ses affaires, jamais les deux ; les records restent', () => {
    for (const keep of ['mains', 'affaires'] as Keep[]) {
      const { p, me } = told(), d = defaultProfile(), hands = ['held', 'arts', 'plis', 'traits', 'bent', 'scars', 'tours'] as const, goods = ['gold', 'shards', 'matter'] as const, was = JSON.parse(JSON.stringify(me)) as typeof me;
      p.turnPage(keep); for (const k of hands) expect(me[k], `${keep} ${k}`).toEqual(keep === 'mains' ? was[k] : d[k]); for (const k of goods) expect(me[k], `${keep} ${k}`).toEqual(keep === 'mains' ? d[k] : was[k]);
      for (const k of ['best', 'bestVigil', 'feats', 'foes', 'looks', 'arena', 'settings', 'hero'] as const) expect(me[k], k).toEqual(was[k]); expect(KEEPS[keep].stays).not.toBe(KEEPS[keep].goes);
      expect(p.stats().tour?.what).toBe(keep === 'mains' ? 'elan' : undefined);
    }
  });
  it('se relit sans perte, et l’on n’en garde que les derniers', () => {
    const a = told(); a.p.turnPage('affaires'); const b = createGameProgress(fakeWorld().ctx, a.store); expect(b.past()).toEqual(a.p.past()); expect(b.village.winters).toEqual(a.v.winters); expect(b.profile.held).toEqual({}); expect(b.profile.gold).toBe(300);
    const one = a.v.winters[0]!; expect(cleanWinters(Array.from({ length: WINTERS + 3 }, () => one), HERO_IDS)).toHaveLength(WINTERS);
    expect(cleanWinters([one, 4, { hero: 'x', name: 'veille' }, { hero: 'oric', name: 'x' }, { hero: 'oric', name: 'fonte', chosen: { glas: 9 }, vigil: 'x' }], HERO_IDS)).toEqual([one, { hero: 'oric', name: 'fonte', tale: {}, chosen: {}, vigil: 0 }]);
    expect(cleanSave({}).village.winters).toEqual([]);
  });
});

describe('au village', () => {
  it('Lise rouvre le registre une fois, et les pierres disent les noms', () => {
    const { ctx, p } = told(), said: string[] = [], notes: string[] = []; let pick: ((i: number) => void) | undefined; ctx.bus.on('village:note', (e) => { notes.push(e.line); });
    const talk = new VillageTalk(ctx, p, { show: vi.fn((s: string, d: { text: string; onChoice?: (i: number) => void }) => { if (s === 'dialog') { said.push(d.text); pick = d.onChoice; } }) } as unknown as Ui, () => undefined, () => undefined);
    p.turnPage('mains'); talk.arrive(); expect(said).toHaveLength(1); expect(said[0]).toContain(PAGE.arrive[0]); expect(said[0]).toContain(NAMES.veille.name);
    // Fermé sans répondre : elle redemande, sans tout redire ; une fois répondu, plus rien.
    talk.arrive(); expect(said[1]).toBe(ASK.text); pick!(SAISON_IDS.length); expect(said.at(-1)).toBe(ASK.said); const n = said.length; talk.arrive(); expect(said).toHaveLength(n); expect(p.saison()).toBeNull();
    talk.use('oeuvre:hivers'); expect(notes.at(-1)).toContain(NAMES.veille.name);
  });
  it('les pierres ne touchent rien', () => {
    expect(deedsOf({})).toEqual([]); expect(deedsOf({ hivers: 0 }).map((d) => d.id)).toEqual(['hivers']); const [o] = obstacles([{ deed: PAST }]);
    for (const [x, z] of [...HOUSES.map((_h, i) => doorstep(i)), ...BARRELS, ...BENCHES, ...MARBLES_AT, ...Object.values(NPC_AT), [BOARD.x, BOARD.z], [WELL.x, WELL.z], [MANNEQUIN.x, MANNEQUIN.z], [CHEST.x, CHEST.z], [spawn.x, spawn.z]] as [number, number][]) expect(Math.hypot(o!.x - x, o!.z - z), `${x},${z}`).toBeGreaterThan(o!.r + 0.75);
    for (const two of Object.values(DEEDS)) for (const d of two) for (const k of obstacles([{ deed: d }])) expect(Math.hypot(o!.x - k.x, o!.z - k.z)).toBeGreaterThan(o!.r + k.r + 0.9);
  });
});
