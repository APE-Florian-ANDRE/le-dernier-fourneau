/** Le rendez-vous : un billet, une heure, une personne tirée au sort de la partie, et une seule soirée pour y aller. */
import { describe, expect, it } from 'vitest';
import type { Ui } from '../src/core/types';
import { CONTRACTS } from '../src/game/errands';
import { cleanTale, LEFT } from '../src/game/tale';
import { loadSave } from '../src/game/profile';
import { createGameProgress } from '../src/game/progress';
import { BILL, billDue, billFrom, cleanMeeting, HOSTS, hostOf, MEET, meetHour, meetLine, STORIES, type Host } from '../src/game/rendezvous';
import { VillageTalk } from '../src/game/village';
import { WELL } from '../src/world/village/plan';
import { meetAt, stopAt } from '../src/world/village/routine';
import { fakeWorld, flatLevel, MemoryStore } from './aide';

interface Said { speaker: string; text: string; choices?: string[]; onChoice?: (i: number) => void }
const lotOf = (who: Host): number => { for (let l = 1; ; l++) if (hostOf(l) === who && billFrom(l) === 2) return l; };
function game(who: Host = 'lise', won = 2) {
  const { ctx } = fakeWorld(), store = new MemoryStore(), said: Said[] = [], notes: string[] = [], waits: number[] = [], level = flatLevel(400); ctx.level = () => level; ctx.won = () => won; ctx.settings.hours = true;
  const p = createGameProgress(ctx, store), v = p.village as { lot: number; hour: number; turn: number }; p.profile.nightsWon = won; v.lot = lotOf(who); v.hour = 9; p.takeRisen(); ctx.hour = () => v.hour; ctx.bus.on('village:note', (e) => { notes.push(e.title || e.line); });
  const ui = { show: (s: string, d?: unknown) => { if (s === 'dialog') said.push(d as Said); } } as unknown as Ui, talk = new VillageTalk(ctx, p, ui, () => undefined, () => undefined, () => undefined, (h) => { waits.push(h); });
  const pick = (t: string): void => { const l = said.at(-1)!, i = l.choices!.indexOf(t); expect(i, t).toBeGreaterThanOrEqual(0); l.onChoice!(i); }, quiet = (): void => { for (let i = 0; i < 12; i++) talk.rise(10); };
  return { ctx, p, v, store, talk, said, notes, waits, pick, quiet };
}
describe('qui, et quand', () => {
  it('chacun des trois peut l’écrire, après deux ou trois nuits tenues, toujours le même dans une partie', () => {
    const n = { lise: 0, maud: 0, tobin: 0 }, from = new Set<number>(); for (let l = 1; l <= 3000; l++) { n[hostOf(l)]++; from.add(billFrom(l)); } for (const w of HOSTS) expect(n[w], w).toBeGreaterThan(850); expect([...from].sort()).toEqual([2, 3]);
    const l = lotOf('maud'); expect([0, 1, 2, 4, 5].map((won) => billDue(undefined, won, l))).toEqual([false, false, true, true, false]); expect(billDue({ turn: 1, missed: true }, 3, l)).toBe(false);
  });
  it('à cette heure les autres sont au feu, et la personne a sa place au puits', () => {
    for (const h of [MEET.from, 23.5, 0, 2.9]) { expect(meetHour(h)).toBe(true); for (const id of ['maud', 'lise', 'tobin', 'anselin', 'odile', 'bremond'] as const) expect(stopAt(id, h).fire, `${id} ${h}`).toBe(true); } expect(meetHour(12)).toBe(false); expect(meetHour(MEET.to)).toBe(false);
    for (const w of HOSTS) { const s = meetAt(w)!; expect(Math.hypot(s.at[0] - WELL.x, s.at[1] - WELL.z)).toBeLessThan(4); }
  });
  it('les textes suivent les règles de la maison, et le billet ne nomme personne', () => {
    for (const t of JSON.stringify([STORIES, BILL]).match(/"[^"]+"/g)!) expect(t).not.toMatch(/[—–']/); for (const w of HOSTS) for (const a of STORIES[w].answers) expect(a.say).not.toMatch(/\d/); expect(`${BILL.news}${BILL.where}${BILL.well}`).not.toMatch(/Lise|Maud|Tobin/); expect(new Set(HOSTS.map((w) => STORIES[w].trait)).size).toBe(3); expect(LEFT.aubin).not.toContain(STORIES.lise.trait);
  });
});
describe('au village', () => {
  it('le billet se lit une fois ; au puits, on attend l’heure, ou l’on boit', () => {
    const g = game(); g.quiet(); expect(g.notes.filter((n) => n === BILL.title)).toHaveLength(1); expect(g.p.invited).toBe(true); expect(g.p.meeting).toBeNull(); expect(g.p.tale().some((l) => l.text === BILL.where)).toBe(true);
    g.talk.use('puits'); g.pick(BILL.drink); expect(g.p.village.used).toContain('puits'); g.talk.use('puits'); g.pick(BILL.wait); expect(g.waits).toEqual([MEET.from]); g.v.hour = 22; g.quiet(); expect(g.notes).toContain(BILL.here); expect(g.p.meeting).toBe('lise');
  });
  it.each(HOSTS)('%s : la première réponse laisse un trait, une seule fois', (who) => {
    const g = game(who); g.quiet(); g.v.hour = 22; g.talk.use(who); expect(g.said.at(-1)!.text).toContain(STORIES[who].ask[1]); g.pick(BILL.think); expect(g.p.invited).toBe(true); g.talk.use('puits'); g.pick(STORIES[who].answers[0].say); expect(g.said.at(-1)!.text).toBe(STORIES[who].answers[0].reply);
    expect(g.p.profile.traits).toEqual([STORIES[who].trait]); expect(g.p.meeting).toBeNull(); expect(g.p.answerMeeting(1)).toBe(false); expect(loadSave(g.store).village.tale.billet).toMatchObject({ did: 0 }); expect(meetLine(g.p.village.tale.billet, g.v.lot)!.text).toBe(STORIES[who].answers[0].told);
  });
  const later = (who: Host) => { const g = game(who); g.quiet(); g.v.hour = 22; const before = g.p.shop().map((i) => i.price); g.talk.use(who); g.pick(STORIES[who].answers[1].say); expect(g.p.profile.traits).toEqual([]); return { ...g, before }; };
  it('Maud et Tobin : la forge coûte moins', () => { const g = later('maud'), now = g.p.shop().map((i) => i.price); expect(now.every((c, i) => (c ?? 0) <= (g.before[i] ?? 0))).toBe(true); expect(now).not.toEqual(g.before); });
  it('Lise : un avis tenu rapporte un éclat ; Tobin : une mesure de résine après chaque nuit', () => {
    const run = (who: Host | null): [number, number] => { const g = who ? later(who) : game(); const c = Object.keys(CONTRACTS)[0] as keyof typeof CONTRACTS; (g.p.village as { contract: unknown }).contract = c; const old = CONTRACTS[c].done; CONTRACTS[c].done = () => true; g.p.startRun('brenna'); g.p.run.kills = 40; const { shards } = g.p.profile, { resine } = g.p.profile.matter; g.p.endRun(true, 2); CONTRACTS[c].done = old; return [g.p.profile.shards - shards, g.p.profile.matter.resine - resine]; };
    const [s, r] = run(null); expect(run('lise')).toEqual([s + 1, r]); expect(run('tobin')).toEqual([s, r + 1]);
  });
  it('une nuit passe sans que l’on vienne : personne ne le redemande', () => {
    const g = game('tobin'); g.quiet(); g.p.startRun('brenna'); g.p.run.kills = 40; g.p.endRun(false, 2); g.p.comeHome(); g.v.hour = 22; expect(g.p.invited).toBe(false); expect(g.p.billed).toBe(false); expect(g.p.meeting).toBeNull(); expect(g.p.tale().some((l) => l.text === STORIES.tobin.missed)).toBe(true); g.talk.use('puits'); expect(g.said).toHaveLength(0);
  });
  it('sans l’heure qui passe, la personne attend tout de suite', () => { const g = game('maud'); g.ctx.settings.hours = false; g.quiet(); expect(g.p.meeting).toBe('maud'); });
});
it('la mémoire se relit, et ce qui n’a pas de sens s’oublie', () => {
  for (const ok of [{ turn: 3 }, { turn: 3, did: 1 }, { turn: 4, missed: true }]) { expect(cleanMeeting(ok)).toEqual(ok); expect(cleanTale({ billet: ok }).billet).toEqual(ok); } for (const v of [null, 4, {}, { turn: -1 }, { turn: 1.5 }]) expect(cleanMeeting(v)).toBeNull(); expect(cleanMeeting({ turn: 2, did: 1, missed: true })).toEqual({ turn: 2, did: 1 }); expect(cleanMeeting({ turn: 2, did: 5 })).toEqual({ turn: 2 });
});
