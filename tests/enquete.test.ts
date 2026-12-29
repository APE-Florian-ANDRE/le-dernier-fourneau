/** La caisse des avis : un coupable par partie, des indices qui tiennent, une seule accusation, et ce que chaque issue change. */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { FolkId, NeighbourId, Ui } from '../src/core/types';
import { modelsOf } from '../src/game/places';
import { CASE, caseLine, cleanCase, CLUES, culprit, hushed, PEOPLE, readClue, REFILL, SULK, SUSPECTS, THEFT_FROM, type Suspect } from '../src/game/enquete';
import { CONTRACTS } from '../src/game/errands';
import { loadSave } from '../src/game/profile';
import { createGameProgress } from '../src/game/progress';
import { VillageTalk } from '../src/game/village';
import { createVillage } from '../src/world/village';
import { CLUE_LABELS, TRACES, tracesModels } from '../src/world/village/indices';
import { BENCHES, doorstep, HOUSES, MARBLES_AT, NPC_AT, snowAt, solids } from '../src/world/village/plan';
import { OUT } from '../src/world/village/revival';
import { fakeWorld, flatLevel, MemoryStore } from './aide';
import { realModels } from './modeles';

interface Said { speaker: string; text: string; choices?: string[]; onChoice?: (i: number) => void }
/** Un tirage qui désigne cette personne. */
const lotOf = (who: Suspect): number => { for (let l = 1; ; l++) if (culprit(l) === who) return l; };
function game(who: Suspect = 'odile', won = THEFT_FROM, store = new MemoryStore()) {
  const { ctx } = fakeWorld(), said: Said[] = [], notes: { title: string; line: string }[] = [], level = flatLevel(400); ctx.level = () => level; ctx.won = () => won;
  const p = createGameProgress(ctx, store); p.profile.nightsWon = won; (p.village as { lot: number }).lot = lotOf(who); p.profile.gold = 100; p.takeRisen(); ctx.bus.on('village:note', (e) => { notes.push(e); });
  const ui = { show: (s: string, d?: unknown) => { if (s === 'dialog') said.push(d as Said); } } as unknown as Ui, talk = new VillageTalk(ctx, p, ui, () => undefined, () => undefined);
  const last = (): Said => said.at(-1)!, pick = (t: string): void => { const i = last().choices!.indexOf(t); expect(i, `${t} dans ${last().choices!.join(', ')}`).toBeGreaterThanOrEqual(0); last().onChoice!(i); };
  const next = (): void => { (p.village as { turn: number }).turn++; p.comeHome(); }, open = (): void => { talk.use('lise'); pick(CASE.about); pick(CASE.look); };
  const accuse = (w: Suspect): void => { talk.use(w); pick(CASE.where); expect(last().text).toBe(PEOPLE[w].alibi); pick(CASE.accuse); expect(last().text).toBe(CASE.sure); pick(CASE.yes); };
  return { ctx, p, talk, said, notes, last, pick, next, open, accuse, store };
}

describe('le tirage et les indices', () => {
  it('chacun des trois peut l’avoir fait, à parts comparables, et toujours le même dans une partie', () => {
    const n = { odile: 0, bremond: 0, anselin: 0 }; for (let l = 1; l <= 3000; l++) { n[culprit(l)]++; expect(culprit(l)).toBe(culprit(l)); }
    for (const w of SUSPECTS) expect(n[w], w).toBeGreaterThan(850);
  });
  it('les trois lieux écartent les deux autres et ne disent rien de sûr sur le coupable : on peut toujours conclure', () => {
    expect(CLUES.map((c) => c.clears).sort()).toEqual([...SUSPECTS].sort());
    for (const w of SUSPECTS) { const l = lotOf(w), cleared = CLUES.filter((c, i) => readClue(i, l) === c.says).map((c) => c.clears); expect(cleared.sort()).toEqual(SUSPECTS.filter((k) => k !== w).sort()); }
    for (const w of SUSPECTS) if (w !== 'anselin') expect(THEFT_FROM).toBeGreaterThanOrEqual(OUT[w as NeighbourId]);
  });
  it('rien ne nomme quelqu’un avant l’heure, et les textes suivent les règles de la maison', () => {
    for (const c of CLUES) expect(`${c.name} ${c.says} ${c.blurred}`).not.toMatch(/Odile|Brémond|Anselin/);
    for (const t of JSON.stringify([CASE, PEOPLE, CLUES]).match(/"[^"]+"/g)!) expect(t).not.toMatch(/[—–']/);
    for (const w of SUSPECTS) expect(caseLine({ turn: 0, seen: [0, 1, 2], who: w }, lotOf(w))!.text).not.toMatch(/Odile|Brémond|Anselin/);
  });
});

describe('mener l’enquête', () => {
  it('pas avant la quatrième nuit ; ensuite on l’annonce une fois, et Lise raconte', () => {
    const early = game('odile', THEFT_FROM - 1); expect(early.p.theft).toBe(false); early.talk.use('lise'); expect(early.last().choices).not.toContain(CASE.about); early.talk.use('indice:0'); expect(early.p.village.tale.enquete).toBeUndefined();
    const g = game(); for (let i = 0; i < 40; i++) g.talk.rise(1); expect(g.notes.filter((n) => n.title === CASE.title)).toHaveLength(1);
    g.talk.use('odile'); expect(g.last().choices).not.toContain(CASE.where); g.open(); expect(g.p.tale().find((l) => l.title === CASE.title)!.state).toBe('encours');
    for (const w of SUSPECTS) { g.talk.use(w); expect(g.last().choices, w).toContain(CASE.where); }
  });
  it('ce que l’on a regardé se relit au journal, et se garde', () => {
    const g = game('bremond'); g.talk.use('indice:2'); expect(g.last().text).toBe(CLUES[2]!.says); g.talk.use('indice:1'); g.talk.use('indice:1'); expect(g.last().text).toBe(CLUES[1]!.blurred);
    expect(loadSave(g.store).village.tale.enquete).toEqual({ turn: 0, seen: [1, 2] }); const t = g.p.tale().find((l) => l.title === CASE.title)!.text; expect(t).toContain(CLUES[2]!.says); expect(t).toContain(CLUES[1]!.blurred);
  });
  it('se taire devant quelqu’un ne coûte rien ; un aveu laissé en plan attend', () => {
    const g = game('anselin'); g.open(); g.talk.use('odile'); g.pick(CASE.where); g.pick(CASE.accuse); g.pick(CASE.no); expect(g.p.village.tale.enquete!.who).toBeUndefined();
    g.accuse('anselin'); expect(g.last().text).toContain(PEOPLE.anselin.motive); g.pick(CASE.later); expect(g.p.theft).toBe(true); g.talk.use('lise'); expect(g.last().choices).not.toContain(CASE.about); g.talk.use('odile'); expect(g.last().choices).not.toContain(CASE.where);
    g.talk.use('anselin'); g.pick(CASE.about); g.pick(CASE.keep); expect(g.p.village.tale.enquete).toMatchObject({ who: 'anselin', end: 'tu' });
  });
});

describe('ce que chaque issue change', () => {
  const paid = (g: ReturnType<typeof game>): number => { g.p.accept('parades'); return g.p.avisGold('parades'); };
  it('le taire : les avis paient moins, et la personne garde une mesure par retour', () => {
    for (const w of SUSPECTS) {
      const g = game(w); g.open(); g.accuse(w); for (const k of [PEOPLE[w].price, PEOPLE[w].gain, CASE.keepRule, CASE.tellRule]) expect(g.last().text).toContain(k); g.pick(CASE.keep); expect(g.last().text).toBe(PEOPLE[w].kept); expect(paid(g)).toBe(Math.round(CONTRACTS.parades.gold * 0.75)); expect(g.p.theft).toBe(false);
      const had = g.p.profile.matter[PEOPLE[w].got]; g.talk.use(w); g.pick(CASE.share); expect(g.last().text).toBe(PEOPLE[w].share); expect(g.p.profile.matter[PEOPLE[w].got]).toBe(had + 1); g.said.length = 0; g.talk.use(w); expect(g.said.at(-1)?.choices ?? []).not.toContain(CASE.share);
      g.next(); g.talk.use(w); g.pick(CASE.share); expect(g.p.profile.matter[PEOPLE[w].got]).toBe(had + 2);
    }
  });
  it('le dire : les avis paient plus, au tableau comme à l’aube, et la personne ne regarde plus rien', () => {
    for (const w of SUSPECTS) {
      const g = game(w); g.open(); g.accuse(w); g.pick(CASE.tell); const gold = paid(g); expect(gold).toBe(Math.round(CONTRACTS.parades.gold * 1.25)); g.talk.use('tableau'); expect(g.last().text).toContain(`${gold} or`); expect(g.p.ready().join()).toContain(`${gold} or`);
      for (let i = 0; i < 9; i++) g.next(); g.p.profile.curios.push('boussole'); g.said.length = 0; g.talk.use(w); expect(g.said.at(-1)?.choices ?? []).not.toContain('Montrer une trouvaille'); if (w !== 'anselin') expect(g.last().text).toBe(PEOPLE[w].mute);
      if (w === 'bremond') expect(g.last().choices).toEqual(['Reposez-vous']); g.talk.use('tobin'); expect(g.last().choices).toContain('Montrer une trouvaille');
    }
  });
  it('se tromper clôt l’affaire : on boude quelques retours, et la caisse reste maigre', () => {
    const g = game('odile'); g.open(); g.accuse('bremond'); expect(g.last().text).toBe(PEOPLE.bremond.hurt); g.last().onChoice!(0); expect(g.notes.at(-1)!.line).toBe(CASE.wrong); expect(g.p.theft).toBe(false); expect(paid(g)).toBeLessThan(CONTRACTS.parades.gold); expect(g.p.accuse('odile')).toBe(false); expect(g.p.settle('dit')).toBe(false);
    for (let i = 0; i < SULK; i++) { g.talk.use('bremond'); expect(g.last().text, `${i}`).toBe(PEOPLE.bremond.mute); g.next(); } g.talk.use('bremond'); expect(g.last().text).not.toBe(PEOPLE.bremond.mute); expect(hushed(g.p.village.tale.enquete, 0, 'maud' as FolkId)).toBe(false);
  });
  it('payer de sa poche : la somme part, tout redevient comme avant, et il faut l’avoir', () => {
    const g = game(); g.talk.use('lise'); g.pick(CASE.about); g.pick(CASE.refill); expect(g.last().text).toContain(String(REFILL)); g.pick(CASE.refillYes); expect(g.last().text).toBe(CASE.refilled); expect(g.p.profile.gold).toBe(100 - REFILL); expect(paid(g)).toBe(CONTRACTS.parades.gold); expect(g.p.theft).toBe(false); expect(g.p.topUp()).toBe(false);
    const q = game(); q.p.profile.gold = REFILL - 1; q.talk.use('lise'); q.pick(CASE.about); q.pick(CASE.refill); q.pick(CASE.refillYes); expect(q.last().text).toBe(CASE.poor); expect(q.p.theft).toBe(true); expect(q.p.profile.gold).toBe(REFILL - 1);
  });
  it('à l’aube, l’avis tenu verse la somme annoncée', () => {
    const g = game(); g.p.village.tale.enquete = { turn: 0, seen: [], who: 'odile', end: 'dit' }; g.p.accept('souffle'); const gold = g.p.avisGold('souffle'), had = g.p.profile.gold; g.p.startRun('brenna');
    const r = g.p.endRun(true, 1); expect(r.contract).toMatchObject({ done: true, gold }); expect(gold).toBeGreaterThan(CONTRACTS.souffle.gold); expect(g.p.profile.gold).toBe(had + r.gold + gold);
  });
  it('la mémoire se relit, et une fin sans personne n’a pas eu lieu', () => {
    const q = { turn: 4, seen: [0, 2], who: 'bremond' as const, end: 'dit' as const }; expect(cleanCase(JSON.parse(JSON.stringify(q)))).toEqual(q); expect(cleanCase({ turn: 1, seen: [], end: 'paye' })).toEqual({ turn: 1, seen: [], end: 'paye' });
    for (const v of [null, 3, {}, { turn: -1 }, { turn: 1.5 }]) expect(cleanCase(v)).toBeNull(); expect(cleanCase({ turn: 1, seen: [9, 'a', 1], who: 'maud', end: 'tort' })).toEqual({ turn: 1, seen: [1] });
  });
});

describe('au village', () => {
  it('chaque trace est dans la neige, à portée de pas, et loin des autres gestes', () => {
    const s = solids(true, TRACES.filter((t) => t.solid).map((t) => ({ x: t.x, z: t.z, r: t.solid }))); s.seal(); expect(TRACES).toHaveLength(CLUES.length);
    for (const t of TRACES) {
      expect(snowAt(t.x, t.z), t.prop).toBeGreaterThan(0.5); let free = 0; for (let a = 0; a < 12; a++) { const p = new THREE.Vector3(t.x + Math.sin(a * 0.52) * 1.2, 0, t.z + Math.cos(a * 0.52) * 1.2), q = p.clone(); s.push(q, 0.35); if (q.distanceTo(p) < 0.02) free++; } expect(free, t.prop).toBeGreaterThan(8);
      for (const [x, z] of [...Object.values(NPC_AT), ...HOUSES.map((_h, i) => doorstep(i)), ...BENCHES.map((b) => [b[0], b[1]] as const), ...MARBLES_AT]) expect(Math.hypot(x - t.x, z - t.z), t.prop).toBeGreaterThan(3.6);
    }
  });
  it('elles paraissent avec le vol, se taisent quand c’est fini, et le village se refait au retour', async () => {
    const { ctx } = fakeWorld(); let on = true; ctx.won = () => THEFT_FROM; ctx.inquiry = () => on; await realModels(ctx, [...modelsOf('village'), ...tracesModels]); const l = await createVillage(ctx), clues = l.interactables.filter((i) => i.id.startsWith('indice:'));
    expect(clues.map((c) => c.label)).toEqual([...CLUE_LABELS]); l.update(1 / 60, 1); expect(clues.every((c) => !c.hidden)).toBe(true); expect(l.stale!()).toBe(false); on = false; l.update(1 / 60, 2); expect(clues.every((c) => c.hidden)).toBe(true); expect(l.stale!()).toBe(true); l.dispose();
    const before = await createVillage({ ...ctx, inquiry: () => false }); expect(before.interactables.some((i) => i.id.startsWith('indice:'))).toBe(false); before.dispose();
  }, 60000);
});
