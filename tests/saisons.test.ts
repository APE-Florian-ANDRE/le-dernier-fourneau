/** Quel hiver revient : la question n'est posée qu'une fois, et chaque hiver rend d'un côté ce qu'il prend de l'autre. */
import { describe, expect, it, vi } from 'vitest';
import { NEUTRAL } from '../src/core/mods';
import type { Ui } from '../src/core/types';
import { whiteAt } from '../src/core/weather';
import { cleanSave } from '../src/game/profile';
import { createGameProgress } from '../src/game/progress';
import { ASK, isSaison, SAISON_IDS, SAISONS, seasoned } from '../src/game/saisons';
import { VillageTalk } from '../src/game/village';
import { fakeWorld, flatLevel, MemoryStore } from './aide';

const past = { hero: 'brenna', name: 'veille', tale: {}, chosen: {}, vigil: 0 } as const;
function next(weather = true) {
  const { ctx } = fakeWorld(), level = flatLevel(400), store = new MemoryStore(); ctx.level = () => level;
  const p = createGameProgress(ctx, store); ctx.settings.weather = weather; p.village.winters.push({ ...past });
  const said: { text: string; choices?: string[]; onChoice?: (i: number) => void }[] = [];
  const talk = new VillageTalk(ctx, p, { show: vi.fn((s: string, d: (typeof said)[number]) => { if (s === 'dialog') said.push(d); }) } as unknown as Ui, () => undefined, () => undefined);
  return { ctx, store, p, talk, said, last: () => said.at(-1)! };
}

describe('les règles', () => {
  it('chacun prend et rend ; les serments s’y ajoutent', () => {
    expect(seasoned(NEUTRAL, null)).toEqual(NEUTRAL); expect(seasoned(NEUTRAL, 'blanc')).toEqual(NEUTRAL);
    const gel = seasoned(NEUTRAL, 'gel'); expect(gel.food).toBeLessThan(1); expect(gel.foeSpeed).toBeLessThan(1);
    const m = seasoned({ ...NEUTRAL, eliteChance: 0.21, gold: 1.35 }, 'masques'); expect(m.eliteChance).toBeCloseTo(0.28); expect(m.gold).toBeCloseTo(1.62);
    const court = seasoned(NEUTRAL, 'court'); expect(court.count).toBeLessThan(1); expect(court.respite).toBeLessThan(1); expect(NEUTRAL.food).toBe(1);
    for (const id of SAISON_IDS) expect(seasoned(NEUTRAL, id).heat).toBe(0);
  });
  it('l’hiver blanc n’a que la neige et la brume', () => { expect([0, 1, 2, 3].map((n) => whiteAt(n))).toEqual(['neige', 'brume', 'neige', 'brume']); expect([0, 1].map((n) => whiteAt(n, 0))).toEqual(['neige', 'neige']); expect([0, 1].map((n) => whiteAt(n, 1))).toEqual(['brume', 'brume']); });
  it('la nuit suit l’hiver, le défi du jour non', () => {
    const t = next(); expect(t.p.setSeason('gel')).toBe(true); t.p.startRun('brenna'); expect(t.p.mods().food).toBe(0.5); t.p.endRun(false, 1);
    t.p.startRun('brenna', { day: 1, night: 1, oaths: {}, seed: 5 }); expect(t.p.mods().food).toBe(1);
  });
  it('une première partie n’a pas d’hiver, même écrite à la main', () => {
    expect(cleanSave({ village: { saison: 'gel' } }).village.saison).toBeNull(); expect(cleanSave({ village: { winters: [past], saison: 'gel' } }).village.saison).toBe('gel'); expect(cleanSave({ village: { winters: [past], saison: 'x' } }).village.saison).toBeNull(); expect(isSaison('toString')).toBe(false);
    const p = createGameProgress(fakeWorld().ctx, new MemoryStore()); expect(p.seasonDue).toBe(false); expect(p.setSeason('gel')).toBe(false); expect(p.saison()).toBeNull();
  });
});

describe('la question de Lise', () => {
  it('se lit avant de se décider, et se garde', () => {
    const t = next(); t.talk.arrive(); expect(t.last().choices).toEqual([...SAISON_IDS.map((id) => SAISONS[id].name), ASK.plain]);
    t.last().onChoice!(1); expect(t.last().text).toBe(SAISONS.masques.text); expect(t.p.saison()).toBeNull(); t.last().onChoice!(1); expect(t.last().text).toBe(ASK.text);
    t.last().onChoice!(0); t.last().onChoice!(0); expect(t.last().text).toBe(SAISONS.gel.said); expect(t.p.saison()!.name).toBe(SAISONS.gel.name); expect(t.p.setSeason('blanc')).toBe(false);
    expect(createGameProgress(fakeWorld().ctx, t.store).saison()!.name).toBe(SAISONS.gel.name);
    t.p.profile.nightsWon = 5; t.p.village.tale.noms = { brenna: 'col' }; t.p.turnPage('mains'); expect(t.p.past().map((w) => w.saison)).toEqual([null, SAISONS.gel.name]); expect(t.p.saison()).toBeNull(); t.p.setSeason('gel'); const n = t.said.length; t.talk.arrive(); expect(t.said).toHaveLength(n);
  });
  it('sans météo, l’hiver blanc ne se propose pas ; une nuit tenue, plus aucun', () => {
    const t = next(false); t.talk.arrive(); expect(t.last().choices).not.toContain(SAISONS.blanc.name);
    const u = next(); u.p.profile.nightsWon = 1; u.talk.arrive(); expect(u.said.some((d) => d.text.includes(ASK.text))).toBe(false);
  });
});
