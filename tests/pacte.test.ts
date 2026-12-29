/** La lettre sous les pierres : quand elle attend, ce qu'elle rappelle, et ce qu'une promesse tenue laisse. */
import { describe, expect, it, vi } from 'vitest';
import type { Ui } from '../src/core/types';
import { CHOICE_IDS, CHOICES, type Chosen } from '../src/game/choices';
import { cleanPact, LETTER, letterDue, letterText, PACT_NEED, PACT_TRAIT, pactKept, pactLine, RECALL, tally } from '../src/game/pacte';
import { createGameProgress } from '../src/game/progress';
import { cleanTale } from '../src/game/tale';
import { TRAITS } from '../src/game/traits';
import { VillageTalk } from '../src/game/village';
import { fakeWorld, flatLevel, MemoryStore } from './aide';

const BEFORE: Chosen = { maud_4: 0, maud_6: 1, anselin_4: 0, lise_2: 1, tobin_2: 0 };
function winter(before: Chosen = BEFORE) {
  const { ctx } = fakeWorld(), level = flatLevel(400), store = new MemoryStore(); ctx.level = () => level;
  const p = createGameProgress(ctx, store); p.village.winters.push({ hero: 'sifa', name: 'col', tale: {}, chosen: { ...before }, vigil: 0 }); p.profile.nightsWon = 1;
  // Chaque quête est rendue : tous les personnages ont leur question à poser.
  p.quests = () => CHOICE_IDS.map((id) => ({ id, npc: CHOICES[id].npc, state: 'faite' })) as unknown as ReturnType<typeof p.quests>;
  const said: { speaker: string; text: string; choices?: string[]; onChoice?: (i: number) => void }[] = [], notes: { title: string; line: string }[] = []; ctx.bus.on('village:note', (e) => { notes.push(e); });
  const talk = new VillageTalk(ctx, p, { show: vi.fn((s: string, d: (typeof said)[number]) => { if (s === 'dialog') said.push(d); }) } as unknown as Ui, () => undefined, () => undefined);
  const answer = (way: 0 | 1, n: number): void => { for (let k = 0; k < n; k++) for (const who of ['maud', 'anselin', 'lise', 'tobin'] as const) { const id = p.asking(who); if (!id || before[id] === undefined) continue; p.choose(id, (before[id]! ^ way) as 0 | 1); break; } };
  return { p, store, talk, said, notes, answer, last: () => said.at(-1)! };
}

describe('le compte', () => {
  it('ne regarde que ce qui a été tranché les deux hivers', () => {
    expect(tally(BEFORE, { maud_4: 0, maud_6: 0, glas: 1 }, 0)).toEqual({ held: 1, left: ['anselin_4', 'lise_2', 'tobin_2'] }); expect(tally(BEFORE, { maud_4: 0, maud_6: 0 }, 1).held).toBe(1);
    expect(pactKept(BEFORE, { maud_4: 0, maud_6: 1, lise_2: 1 }, { way: 0 })).toBe(true); expect(pactKept(BEFORE, { maud_4: 0, maud_6: 1, lise_2: 1 }, { way: 0, kept: true })).toBe(false); expect(pactKept(undefined, {}, { way: 0 })).toBe(false);
  });
  it('la lettre n’attend que si la promesse peut encore se tenir', () => {
    expect(letterDue(BEFORE, {}, undefined)).toBe(true); expect(letterDue(BEFORE, {}, { way: 1 })).toBe(false); expect(letterDue({ maud_4: 0, glas: 1 }, {}, undefined)).toBe(false); expect(letterDue(BEFORE, { maud_4: 0, maud_6: 0, lise_2: 1 }, undefined)).toBe(false); expect(letterDue(undefined, {}, undefined)).toBe(false);
  });
  it('rappelle trois choix encore devant, tels qu’on les avait faits', () => {
    const t = letterText(BEFORE, { maud_4: 1 }); expect(t).toContain(RECALL.maud_6[1]); expect(t).toContain(RECALL.anselin_4[0]); expect(t).toContain(RECALL.lise_2[1]); expect(t).not.toContain(RECALL.maud_4[0]); expect(t.split('\n')).toHaveLength(PACT_NEED + 2);
    for (const id of CHOICE_IDS) expect(RECALL[id][0]).not.toBe(RECALL[id][1]);
  });
  it('se relit, et ne garde rien d’étrange', () => {
    expect(cleanTale({ pacte: { way: 1, kept: true } }).pacte).toEqual({ way: 1, kept: true }); expect(cleanPact({ way: 2 })).toBeUndefined(); expect(cleanPact(null)).toBeUndefined(); expect(cleanPact({ way: 0, kept: 'oui' })).toEqual({ way: 0 });
  });
});

describe('sous les pierres', () => {
  it('annoncée une fois, relue tant qu’on ne promet rien', () => {
    const t = winter(); t.talk.arrive(); t.said.length = 0; t.notes.length = 0; for (let i = 0; i < 8; i++) t.talk.rise(20); expect(t.notes.filter((n) => n.title === LETTER.who)).toHaveLength(1);
    t.talk.use('oeuvre:hivers'); expect(t.last().choices).toEqual([...LETTER.answers]); t.last().onChoice!(2); expect(t.p.village.tale.pacte).toBeUndefined();
    t.talk.use('oeuvre:hivers'); t.last().onChoice!(1); expect(t.last().text).toBe(LETTER.said[1]); expect(t.p.letter).toBeNull(); expect(t.p.promise(0)).toBe(false); t.notes.length = 0; t.talk.use('oeuvre:hivers'); expect(t.notes).toHaveLength(1);
  });
  it('trois choix tenus laissent le trait de la promesse, une seule fois', () => {
    for (const way of [0, 1] as const) {
      const t = winter(); t.talk.arrive(); t.p.promise(way); t.answer(way, PACT_NEED - 1); expect(t.p.profile.traits).toEqual([]); expect(t.p.tale()[0]).toMatchObject({ state: 'encours', text: `${LETTER.goal[way]} 2 sur 3.` });
      t.answer(way, 1); expect(t.p.profile.traits).toEqual([PACT_TRAIT[way]]); expect(t.p.tale()[0]).toMatchObject({ state: 'unique', text: LETTER.kept[way] }); t.answer(way, 1); expect(t.p.profile.traits).toHaveLength(1);
      t.notes.length = 0; for (let i = 0; i < 8; i++) t.talk.rise(20); expect(t.notes.filter((n) => n.title === TRAITS[PACT_TRAIT[way]].name)).toHaveLength(1);
      expect(createGameProgress(fakeWorld().ctx, t.store).village.tale.pacte).toEqual({ way, kept: true });
    }
  });
  it('se perd quand on répond trop souvent dans l’autre sens', () => {
    const t = winter(); t.p.promise(0); t.answer(1, 3); expect(t.p.profile.traits).toEqual([]); expect(pactLine(BEFORE, t.p.village.chosen, t.p.village.tale.pacte)).toMatchObject({ state: 'manquee', text: LETTER.lost });
  });
  it('jamais avant la première nuit, ni pendant', () => { const t = winter(); expect(t.p.letter).not.toBeNull(); t.p.profile.nightsWon = 0; expect(t.p.letter).toBeNull(); t.p.profile.nightsWon = 1; t.p.startRun('brenna'); expect(t.p.letter).toBeNull(); });
});
