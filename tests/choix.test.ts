/** Choix de quête : posés une fois, jamais perdus, sans gain chiffré, visibles au village sans gêner le passage. */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { Interactable, NpcId, Screen, Ui } from '../src/core/types';
import { CHOICE_IDS, CHOICES } from '../src/game/choices';
import { cleanSave, loadSave } from '../src/game/profile';
import { createGameProgress } from '../src/game/progress';
import { QUEST_NPCS, QUESTS } from '../src/game/quests';
import { VillageTalk } from '../src/game/village';
import { Nav } from '../src/world/build/nav';
import { DEEDS, deedsOf, obstacles } from '../src/world/village/deeds';
import { BARRELS, BENCHES, BOARD, CHEST, doorstep, HALF, HOUSES, local, MANNEQUIN, MARBLES_AT, NPC_AT, PORCH, PORTAL, solids, SMITHY, spawn, STALL, WELL } from '../src/world/village/plan';
import { fakeWorld, MemoryStore } from './aide';

type Talk = { choices: string[]; text: string; onChoice(i: number): void };
function village(won = 4) {
  const { ctx } = fakeWorld(), store = new MemoryStore(), p = createGameProgress(ctx, store), shown: { s: Screen; d: Talk }[] = [], notes: string[] = [], acts: string[] = []; p.profile.nightsWon = won;
  ctx.bus.on('village:note', (e) => notes.push(e.line)); ctx.bus.on('village:act', (e) => acts.push(e.what));
  const talk = new VillageTalk(ctx, p, { show: (s: Screen, d: unknown) => { shown.push({ s, d: d as Talk }); } } as unknown as Ui, () => undefined, () => undefined), last = () => shown.at(-1)!;
  return { ctx, p, store, talk, last, notes, acts, choose: (re: RegExp) => { const i = last().d.choices.findIndex((c) => re.test(c)); expect(i, String(re)).toBeGreaterThanOrEqual(0); last().d.onChoice(i); } };
}
/** Ceux qu'une quête amène ; Odile demande dès que son étal est monté, et Lise parle de la grande cloche une fois les cinq nuits tenues. */
const LINKED = CHOICE_IDS.filter((id): id is Exclude<typeof id, 'odile_1' | 'glas'> => id !== 'odile_1' && id !== 'glas'), npcOf = (id: (typeof LINKED)[number]): NpcId => CHOICES[id].npc as NpcId;
const stepOf = (id: string, npc: NpcId): number => QUESTS[npc].findIndex((q) => q.id === id);
/** Maud ne pose sa seconde question qu'après la première. */
const before = (id: string): { maud_4?: 0 } => (id === 'maud_6' ? { maud_4: 0 } : {});
const ready = (id: string, npc: NpcId) => { const step = stepOf(id, npc); return { step, count: QUESTS[npc][step]!.goal.n, accepted: true }; };

describe('choix', () => {
  it('un par personnage, deux pour Maud, sur une vraie quête, dans le ton du jeu, avec une trace pour chaque réponse', () => {
    expect([...new Set(LINKED.map(npcOf))].sort()).toEqual([...QUEST_NPCS].sort()); expect(LINKED.filter((id) => npcOf(id) === 'maud')).toEqual(['maud_4', 'maud_6']); expect(CHOICE_IDS.length).toBe(LINKED.length + 2); expect(Object.keys(DEEDS).sort()).toEqual([...CHOICE_IDS].sort());
    for (const id of CHOICE_IDS) {
      const c = CHOICES[id]; if (id !== 'odile_1' && id !== 'glas') expect(stepOf(id, c.npc as NpcId), id).toBeGreaterThanOrEqual(0);
      const all = [c.ask, ...c.answers.flatMap((a) => [a.say, a.reply, a.name, a.seen])].join(' '); expect(all).not.toMatch(/[—–']/); expect(all).not.toMatch(/\d/);
      if (c.npc === 'tobin') expect(c.ask + c.answers.map((a) => a.reply).join()).not.toMatch(/vous/i);
      c.answers.forEach((a, i) => { const d = DEEDS[id]![i as 0 | 1]; expect(d.works.length).toBeGreaterThan(0); expect(!!d.look, `${id} ${i}`).toBe(a.seen !== ''); });
    }
  });
  it('posée après les remerciements, répondue une fois, sauvée, et rien n’est gagné', () => {
    for (const id of LINKED) for (const a of [0, 1] as const) {
      const { answers, ask } = CHOICES[id], npc = npcOf(id), v = village(); v.p.profile.quests[npc] = ready(id, npc); Object.assign(v.p.village.chosen, before(id));
      expect(v.p.asking(npc)).toBeNull(); expect(v.p.choose(id, a)).toBe(false);
      v.talk.use(npc); v.choose(/C’est fait/); const { gold, shards } = v.p.profile, chests = v.p.village.freeChests, gear = v.p.profile.gear.length;
      v.choose(/Merci/); expect(v.last().d.text).toBe(ask); v.choose(new RegExp(answers[a].say)); expect(v.last().d.text).toBe(answers[a].reply);
      expect([v.p.profile.gold, v.p.profile.shards, v.p.village.freeChests, v.p.profile.gear.length]).toEqual([gold, shards, chests, gear]);
      expect(v.p.asking(npc)).toBeNull(); expect(v.p.choose(id, a === 0 ? 1 : 0)).toBe(false); expect(loadSave(v.store).village.chosen).toEqual({ ...before(id), [id]: a });
      expect(v.p.quests().find((q) => q.id === id)!.chosen).toBe(answers[a].say);
      v.choose(/Merci/); expect(v.last().d.choices?.some((c) => /réfléchi/.test(c)) ?? false).toBe(false);
      v.p.resetProfile(); expect(v.p.village.chosen).toEqual({});
    }
  });
  it('remise à plus tard, ou quête rendue avant cette version : la question reste à portée', () => {
    for (const id of LINKED) {
      const { ask } = CHOICES[id], npc = npcOf(id), v = village(); v.p.profile.quests[npc] = { step: stepOf(id, npc) + 1, count: 0, accepted: false }; Object.assign(v.p.village.chosen, before(id)); v.p.payMarbles();
      for (let k = 0; k < 3; k++) { v.talk.use(npc); v.choose(/J’ai réfléchi/); expect(v.last().d.text).toBe(ask); v.choose(/y réfléchir/); }
      expect(v.p.asking(npc)).toBe(id); v.talk.use(npc); v.choose(/J’ai réfléchi/); v.last().d.onChoice(1); expect(v.p.village.chosen[id]).toBe(1);
    }
  });
  it('sauvegarde : ancienne vide, valeurs folles écartées', () => {
    expect(cleanSave({ gold: 0 }).village.chosen).toEqual({}); expect(cleanSave({ gold: 0, village: { chosen: { maud_4: 1, lise_2: 7, tobin_2: '0', autre: 1 } } }).village.chosen).toEqual({ maud_4: 1 });
  });
});

describe('au village', () => {
  it('chaque ouvrage dit son mot, et l’enclume de la place sonne', () => {
    const v = village(); v.talk.use('oeuvre:maud_4'); expect(v.notes).toEqual([]);
    for (const id of CHOICE_IDS) for (const a of [0, 1] as const) { v.p.village.chosen[id] = a; v.notes.length = 0; v.talk.use(`oeuvre:${id}` as Interactable['id']); expect(v.notes).toEqual(CHOICES[id].answers[a].seen ? [CHOICES[id].answers[a].seen] : []); }
    expect(v.acts).toEqual(['ring']);
  });
  const combos = [0, 1, 2, 3].map((k) => Object.fromEntries([...CHOICE_IDS.map((id, i) => [id, k < 2 ? k : (i + k) % 2]), ['hivers', 0]]));
  it('aucun ouvrage ne touche autre chose', () => {
    const busy: (readonly [number, number])[] = [...HOUSES.map((_h, i) => doorstep(i)), ...BARRELS, ...BENCHES, ...MARBLES_AT, ...Object.values(NPC_AT), [BOARD.x, BOARD.z], [WELL.x, WELL.z], [MANNEQUIN.x, MANNEQUIN.z], [CHEST.x, CHEST.z], [spawn.x, spawn.z], local(SMITHY, 0.9, 1.7)];
    for (const two of Object.values(DEEDS)) for (const d of two) for (const o of obstacles([{ deed: d }])) {
      for (const [x, z] of busy) expect(Math.hypot(o.x - x, o.z - z), `${o.x},${o.z} contre ${x},${z}`).toBeGreaterThan(o.r + 0.75);
      expect(Math.hypot(o.x - STALL.x, o.z - STALL.z)).toBeGreaterThan(o.r + 1.5);
      // Le chemin du portail garde quatre mètres.
      if (o.z < -4) expect(Math.abs(o.x) - o.r).toBeGreaterThan(1.9);
    }
    for (const c of combos) { const l = obstacles(deedsOf(c)); l.forEach((a, i) => l.slice(i + 1).forEach((b) => expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(a.r + b.r + 0.9))); }
  });
  it('tout reste accessible à pied, ouvrages compris', () => {
    for (const c of combos) {
      const list = deedsOf(c), s = solids(true, obstacles(list)); s.seal(); const nav = new Nav(HALF, s, spawn), dir = new THREE.Vector3();
      const goals: [string, readonly [number, number], number][] = [['maud', NPC_AT.maud, 2.6], ['enclume', local(SMITHY, 0.9, 1.7), 1.5], ['mannequin', [MANNEQUIN.x, MANNEQUIN.z], MANNEQUIN.reach], ['tobin', NPC_AT.tobin, 2.2], ['lise', NPC_AT.lise, 2.6], ['anselin', NPC_AT.anselin, 2.6], ['portail', [PORTAL.x, PORTAL.z + 1.4], 3], ['fosse', local(PORCH, 0, PORCH.mouth), PORCH.reach],
        ...HOUSES.map((_h, i) => [`porte ${i}`, doorstep(i), 1.5] as [string, readonly [number, number], number]), ...list.flatMap(({ id, deed: { look } }) => (look ? [[id, [look.x, look.z], look.radius] as [string, readonly [number, number], number]] : []))];
      for (const [name, [x, z], r] of goals) {
        const at = spawn.clone().setY(0), to = new THREE.Vector3(x, 0, z); let n = 0;
        while (Math.hypot(at.x - x, at.z - z) > r && n++ < 1000) { nav.tick(); nav.steer(at, to, dir); at.addScaledVector(dir, 0.08); s.push(at, 0.36); }
        expect(n, `${name} ${JSON.stringify(c)}`).toBeLessThan(1000);
      }
    }
  });
});
