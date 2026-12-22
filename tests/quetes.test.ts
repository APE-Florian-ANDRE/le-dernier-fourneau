/** Quêtes des personnages : suites faisables, comptes justes, dialogues qui ne cachent rien. */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { EliteId, FoeKind, NpcId, Screen, Ui } from '../src/core/types';
import { VIGIL_SPEC } from '../src/foes/nights';
import { defaultProfile } from '../src/game/profile';
import { createGameProgress } from '../src/game/progress';
import { QUEST_NPCS, QuestBook, QUESTS, rewardText, type QuestNight } from '../src/game/quests';
import { VillageTalk } from '../src/game/village';
import { maudLine } from '../src/game/villagers';
import { FakeFoe, fakeWorld, MemoryStore } from './aide';

function setup(won = 5) {
  const { bus } = fakeWorld().ctx, profile = defaultProfile(); profile.nightsWon = won;
  let run = false; const book = new QuestBook(bus, profile, () => run), ticks: { count: number; ready: boolean }[] = [];
  bus.on('quest:progress', (e) => ticks.push({ count: e.count, ready: e.ready }));
  /** Place la suite d'un personnage à une étape donnée, quête acceptée. */
  const at = (npc: NpcId, step: number, count = 0): void => { profile.quests[npc] = { step, count, accepted: true }; };
  const start = (): void => { run = true; book.begin(); };
  const stop = (o: Partial<QuestNight> = {}) => { const r = book.end({ won: true, night: 1, heat: 0, kills: 50, hp01: 1, ...o }); run = false; return r; };
  const kill = (kind: FoeKind, n = 1, elite?: EliteId): void => { for (let i = 0; i < n; i++) bus.emit('foe:death', { foe: Object.assign(new FakeFoe(bus, 0, 0, 1, kind), { elite }), point: new THREE.Vector3() }); };
  const strike = (up: number, source: 'hero' | 'arsenal' = 'hero', killed = true): void => bus.emit('foe:hit', { foe: new FakeFoe(bus, 0, 0), amount: 1, point: new THREE.Vector3(0, 1.8 * up, 0), push: new THREE.Vector3(), dir: 'up', kind: 'light', crit: false, killed, source });
  return { bus, profile, book, ticks, at, start, stop, kill, strike, view: (id: string) => book.views().find((q) => q.id === id)! };
}

describe('suites', () => {
  it('16 à 20 quêtes, ouvertes dans un ordre faisable, une pièce unique au bout de chacune', () => {
    const all = QUEST_NPCS.flatMap((n) => QUESTS[n]); expect(all.length).toBeGreaterThanOrEqual(16); expect(all.length).toBeLessThanOrEqual(20);
    expect(new Set(all.map((q) => q.id)).size).toBe(all.length);
    expect(QUEST_NPCS.map((n) => QUESTS[n].at(-1)!.reward.gear)).toEqual(['trempe_perdue', 'manteau_absents', 'longue_vue_lise', 'bille_du_pere']);
    /** Nuits à avoir tenues pour croiser chaque type. */
    const from: Record<FoeKind, number> = { rodeur: 0, piocheur: 0, arbaletrier: 1, fouisseur: 2, enclume: 3, sonneur: 4 };
    for (const n of QUEST_NPCS) QUESTS[n].forEach((q, i) => {
      const g = q.goal, need = Math.max(g.kind ? from[g.kind] : 0, g.night ? g.night - 1 : 0, g.heat || g.on === 'elite' ? 1 : 0, g.on === 'bell' ? 4 : 0, g.on === 'vigil' ? 5 : 0);
      expect(q.need, q.id).toBeGreaterThanOrEqual(need); if (i) { expect(q.need).toBeGreaterThanOrEqual(QUESTS[n][i - 1]!.need); expect(q.reward.gear && i < QUESTS[n].length - 1).toBeFalsy(); }
      expect(`${q.title}${q.text}${q.goalText}${q.thanks}`).not.toMatch(/[—–']/); if (n === 'tobin') expect(q.text + q.thanks).not.toMatch(/vous/i); else expect(q.text + q.thanks).not.toMatch(/(^|[^\p{L}])(tu|te|toi|ton|ta|tes)([^\p{L}]|$)/iu);
    });
    expect(rewardText({ gold: 5, shards: 1, chests: 1 })).toBe('5 or, 1 éclat, un coffre offert');
  });
  it('scellée, offerte, active, prête, faite', () => {
    const s = setup(0); expect(s.view('maud_1').state).toBe('scellee'); expect(s.view('maud_1').goalText).toContain('nuit 1'); expect(s.book.accept('maud_1')).toBe(false);
    s.profile.nightsWon = 1; expect(s.view('maud_1').state).toBe('offerte'); expect(s.book.accept('maud_2')).toBe(false); expect(s.book.accept('maud_1')).toBe(true); expect(s.book.accept('maud_1')).toBe(false);
    expect(s.view('maud_1').state).toBe('active'); expect(s.book.claim('maud_1')).toBeNull();
    s.at('maud', 0, 6); expect(s.view('maud_1').state).toBe('prete'); expect(s.book.claim('maud_1')!.reward).toEqual({ gold: 25 }); expect(s.book.claim('maud_1')).toBeNull();
    expect(s.view('maud_1').state).toBe('faite'); expect(s.view('maud_2').state).toBe('offerte'); s.at('maud', 5); expect(s.book.views().filter((q) => q.npc === 'maud').every((q) => q.state === 'faite')).toBe(true);
  });
  it('sauvegarde aberrante : rien ne casse', () => {
    const s = setup(); s.profile.quests = { maud: { step: NaN, count: -4, accepted: true }, lise: { step: 99, count: 1e9, accepted: true }, tobin: 3 } as never;
    expect(s.view('maud_1')).toMatchObject({ state: 'active', count: 0 }); expect(s.view('lise_5').state).toBe('faite'); expect(s.view('tobin_1').state).toBe('offerte'); s.start(); s.kill('piocheur'); s.stop();
    (s.profile as { quests: unknown }).quests = undefined; expect(s.book.accept('maud_1')).toBe(true);
  });
});

describe('avancement', () => {
  it('compte le bon type, seulement la nuit, garde le compte et n’annonce que les changements', () => {
    const s = setup(); s.at('anselin', 0); s.kill('rodeur'); expect(s.ticks).toEqual([]);
    s.start(); s.kill('rodeur', 12); s.kill('piocheur', 5); expect(s.view('anselin_1').count).toBe(12); expect(s.ticks).toHaveLength(12);
    expect(s.stop({ won: false })).toEqual([{ title: QUESTS.anselin[0]!.title, count: 12, goal: 20, ready: false }]);
    s.start(); s.kill('rodeur', 30); expect(s.ticks).toHaveLength(20); expect(s.ticks.at(-1)).toEqual({ count: 20, ready: true }); s.stop(); expect(s.profile.quests.anselin!.count).toBe(20);
    s.start(); s.kill('rodeur'); expect(s.stop()).toEqual([]);
  });
  it('nuit abandonnée avant 10 Sourds : rien n’est gardé', () => {
    const s = setup(); s.at('anselin', 0, 3); s.start(); s.kill('rodeur', 9); expect(s.stop({ won: false, kills: 9 })).toEqual([]); expect(s.view('anselin_1').count).toBe(3);
  });
  it('« en une nuit » repart de zéro, sauf objectif atteint', () => {
    const s = setup(), go = (n: number): void => { for (let i = 0; i < n; i++) s.bus.emit('player:execute', { foe: new FakeFoe(s.bus, 0, 0), point: new THREE.Vector3(), heal: 4 }); };
    s.at('anselin', 2); s.start(); go(4); expect(s.stop()[0]).toMatchObject({ count: 4, ready: false }); expect(s.view('anselin_3').count).toBe(0);
    s.start(); go(5); s.stop(); s.start(); s.stop(); expect(s.view('anselin_3').state).toBe('prete');
  });
  it('visage, bourrade, élan, élite et cloche', () => {
    const s = setup(); s.at('maud', 1); s.at('tobin', 0); s.start(); s.strike(0.95); s.strike(0.6); s.strike(0.95, 'arsenal'); s.strike(0.95, 'hero', false); s.bus.emit('player:shove', { hits: 0 }); s.bus.emit('player:shove', { hits: 3 });
    expect([s.view('maud_2').count, s.view('tobin_1').count]).toEqual([1, 3]); s.stop();
    s.at('maud', 2); s.at('anselin', 3); s.start(); for (const [tier, lost] of [[1, false], [2, false], [3, false], [2, true]] as const) s.bus.emit('player:combo', { count: 0, tier, lost }); s.kill('rodeur', 1, 'ardent'); s.kill('rodeur');
    expect([s.view('maud_3').count, s.view('anselin_4').count]).toEqual([1, 1]); s.stop();
    s.at('maud', 4); s.start(); const foe = new FakeFoe(s.bus, 0, 0); s.bus.emit('boss:open', { foe, time: 1, why: 'miss' }); expect(s.view('maud_5').state).toBe('active'); s.bus.emit('boss:open', { foe, time: 1, why: 'bell' }); expect(s.view('maud_5').state).toBe('prete');
  });
  it('tenir : la nuit dite, la ferveur, la moitié des PV', () => {
    const s = setup(), tries = (npc: NpcId, step: number, ...n: Partial<QuestNight>[]): boolean[] => n.map((o) => { s.at(npc, step); s.start(); return s.stop(o).length > 0; });
    expect(tries('lise', 1, { night: 1 }, { night: 2, won: false }, { night: 2 })).toEqual([false, false, true]);
    expect(tries('lise', 3, { heat: 2 }, { heat: 3 })).toEqual([false, true]);
    expect(tries('anselin', 4, { hp01: 0.49 }, { night: 6 }, { hp01: 0.5 })).toEqual([false, false, true]);
  });
  it('veille : la plus haute vague atteinte, jamais celles des nuits ordinaires', () => {
    const s = setup(), wave = (i: number): void => s.bus.emit('wave:start', { index: i, total: 0, title: '', line: '' }); s.at('lise', 4);
    s.start(); s.bus.emit('night:start', { name: 'Neige rouge', intro: '' }); wave(5); expect(s.view('lise_5').count).toBe(0); s.stop();
    s.start(); s.bus.emit('night:start', { name: VIGIL_SPEC.name, intro: '' }); for (let i = 0; i < 4; i++) wave(i); s.stop({ won: false, night: 6 }); expect(s.view('lise_5').count).toBe(4);
    s.start(); s.bus.emit('night:start', { name: VIGIL_SPEC.name, intro: '' }); s.ticks.length = 0; for (let i = 0; i < 6; i++) wave(i); expect(s.ticks.map((t) => t.count)).toEqual([5, 6]);
  });
});

describe('au village', () => {
  type Talk = { choices: string[]; text: string; note?: string; nights?: { index: number }[]; onChoice(i: number): void };
  const village = (won: number) => {
    const { ctx } = fakeWorld(), p = createGameProgress(ctx, new MemoryStore()), shown: { s: Screen; d: Talk }[] = []; p.profile.nightsWon = won;
    const talk = new VillageTalk(ctx, p, { show: (s: Screen, d: unknown) => { shown.push({ s, d: d as Talk }); } } as unknown as Ui, () => undefined, () => undefined), last = () => shown.at(-1)!;
    return { p, talk, last, choose: (re: RegExp) => { const i = last().d.choices.findIndex((c) => re.test(c)); expect(i, String(re)).toBeGreaterThanOrEqual(0); last().d.onChoice(i); } };
  };
  it('Maud : proposer, rappeler, payer, et toujours la forge à portée', () => {
    const { p, talk, last, choose } = village(1), q = QUESTS.maud[0]!;
    talk.use('maud'); expect(last()).toMatchObject({ s: 'dialog', d: { text: maudLine(1, false) } }); choose(/Voir la forge/); expect(last()).toMatchObject({ s: 'shop', d: { note: maudLine(1, false) } });
    talk.use('maud'); choose(/demander/); expect(last().d.text).toContain(q.goalText); choose(/Pas maintenant/); expect(last().s).toBe('shop'); expect(p.profile.quests.maud).toBeUndefined();
    talk.use('maud'); choose(/demander/); choose(/charge/); expect(last().s).toBe('shop'); talk.use('maud'); expect(last().s).toBe('shop'); expect(last().d.note).toContain(`« ${q.title} » : 0 sur 6`);
    p.profile.quests.maud = { step: 0, count: 6, accepted: true }; talk.use('maud'); choose(/C’est fait/); expect(last().d.text).toContain(q.thanks); choose(/Merci/); choose(/demander/); expect(last().d.text).toContain(QUESTS.maud[1]!.goalText);
  });
  it('Lise et Tobin gardent leurs sujets', () => {
    const { p, talk, last, choose } = village(0); talk.use('anselin'); expect(last().s).toBe('chest');
    talk.use('lise'); choose(/demander/); choose(/Comptez/); expect(last().d.choices).toEqual(expect.arrayContaining(['Voir le registre des nuits', 'Et « Le poste du bas » ?', 'Qui sont les Sourds ?'])); choose(/poste du bas/); expect(last().d.text).toContain('0 sur 3');
    talk.use('tobin'); expect(last().d.choices).toContain('Et tes billes ?'); choose(/demander/); choose(/Promis/); expect(p.profile.quests.tobin?.accepted).toBe(true);
  });
  it('mannequin et page de la veille', () => {
    for (const won of [4, 5]) { const { talk, last } = village(won); talk.use('mannequin'); expect(last().s).toBe('gear'); talk.use('portail'); expect(last().d.nights!.some((n) => n.index === 6)).toBe(won === 5); }
  });
});
