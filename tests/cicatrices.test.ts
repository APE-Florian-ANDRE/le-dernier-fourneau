/** La cicatrice : une chute laisse une blessure, la rebouteuse la ferme une fois pour toutes, et les Sourds de cette sorte s'en ressentent dans les deux sens. */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { ORIGIN } from '../src/core/route';
import type { FoeKind, HeroStats, Profile, Ui } from '../src/core/types';
import { createFoes } from '../src/foes';
import { SPECS } from '../src/foes/specs';
import type { Foes } from '../src/foes/system';
import { duelSheet } from '../src/game/arena';
import { HERO_IDS } from '../src/game/balance';
import { cleanScars, MARKS_LEFT, MEND, mend, MENDS, REBOUTEUSE, scarOf, scarStat, wound, woundLine, woundOf } from '../src/game/cicatrices';
import { loadSave } from '../src/game/profile';
import { createGameProgress } from '../src/game/progress';
import { DOORS } from '../src/game/errands';
import { VillageTalk } from '../src/game/village';
import { bareLevel, PLANS } from '../src/world/plans';
import { HOUSES, PORTAL } from '../src/world/village/plan';
import { fakeWorld, flatLevel, MemoryStore } from './aide';

const book = (): Pick<Profile, 'scars'> => ({ scars: {} });
interface Said { speaker: string; text: string; choices?: string[]; onChoice?: (i: number) => void }
function game(store = new MemoryStore()) {
  const { ctx } = fakeWorld(), p = createGameProgress(ctx, store), said: Said[] = [], notes: string[] = [], level = flatLevel(400); ctx.level = () => level; ctx.bus.on('village:note', (e) => { notes.push(e.title); });
  const ui = { show: (s: string, d?: unknown) => { if (s === 'dialog') said.push(d as Said); } } as unknown as Ui, talk = new VillageTalk(ctx, p, ui, () => undefined, () => undefined);
  const pick = (t: string): void => { const d = said.at(-1)!, i = d.choices!.indexOf(t); expect(i).toBeGreaterThanOrEqual(0); d.onChoice!(i); };
  /** Une nuit perdue sous les coups de cette sorte de Sourd. */
  const fall = (by: FoeKind | null, kills = 60) => { p.startRun('brenna'); p.run.kills = kills; (ctx.player() as { alive: boolean }).alive = false; ctx.bus.emit('player:death', { by }); const r = p.endRun(false, 1); (ctx.player() as { alive: boolean }).alive = true; return r; };
  return { ctx, p, said, notes, talk, pick, fall, store };
}

describe('la règle', () => {
  it('la dernière chute compte, tant que rien n’est fermé ; ensuite plus rien ne change', () => {
    const p = book(); expect(mend(p, 'oric', 0)).toBe(false); expect(wound(p, 'oric', 'rodeur')).toBe('rodeur'); expect(wound(p, 'oric', 'enclume')).toBe('enclume'); expect(woundOf(p, 'oric')).toBe('enclume'); expect(scarStat(p, 'oric')).toBeUndefined();
    expect(mend(p, 'oric', 1)).toBe(true); expect(mend(p, 'oric', 0)).toBe(false); expect(wound(p, 'oric', 'rodeur')).toBeNull(); expect(p.scars).toEqual({ oric: { kind: 'enclume', way: 1 } }); expect(woundOf(p, 'oric')).toBeNull(); expect(woundLine(p, 'oric')).toBeNull(); expect(scarOf(p, 'brenna')).toBeNull();
  });
  it('un chef, ou une chute sans coupable, ne laisse rien', () => { const p = book(); for (const k of ['sonneur', 'fondeuse', null] as const) expect(wound(p, 'ilse', k)).toBeNull(); expect(p.scars).toEqual({}); for (const k of Object.keys(SPECS) as FoeKind[]) expect(!!MARKS_LEFT[k]).toBe(k !== 'sonneur' && k !== 'fondeuse'); });
  it('chaque façon donne d’un côté et prend de l’autre, et le dit en chiffres justes', () => {
    const [tight, open] = MENDS; expect(tight.hurts).toBeLessThan(1); expect(tight.deals).toBeLessThan(1); expect(open.hurts).toBeGreaterThan(1); expect(open.deals).toBeGreaterThan(1);
    const pc = (k: number): string => `${Math.round(Math.abs(k - 1) * 100)} %`; for (const m of MENDS) { const [gain, price] = m === tight ? [m.hurts, m.deals] : [m.deals, m.hurts]; expect(m.text).toContain(pc(gain)); expect(m.cost).toContain(pc(price)); expect(m.rule).toContain(pc(gain)); expect(m.rule).toContain(pc(price)); }
  });
  it('une sauvegarde abîmée ne laisse passer que ce qui tient', () => {
    expect(cleanScars({ brenna: { kind: 'rodeur', way: 1 }, oric: { kind: 'sonneur' }, sifa: { kind: 'lanterne', way: 7 }, ilse: 3 }, HERO_IDS)).toEqual({ brenna: { kind: 'rodeur', way: 1 }, sifa: { kind: 'lanterne' } });
    for (const v of [null, 4, 'x', { brenna: { kind: 'toString' } }]) expect(cleanScars(v, HERO_IDS)).toEqual({});
  });
});

describe('au village', () => {
  it('la chute s’écrit au bilan et au journal, la rebouteuse la ferme, et tout se relit', () => {
    const g = game(); expect(g.fall('piocheur').wound).toBe('piocheur'); expect(g.p.wounded).toBe('piocheur'); expect(g.p.tale()[0]).toEqual({ title: MEND.title, text: `${MARKS_LEFT.piocheur} ${MEND.where}`, state: 'encours' }); expect(g.p.stats().scar).toBeUndefined();
    g.talk.use(`porte:${REBOUTEUSE}`); const d = g.said.at(-1)!; expect(d.speaker).toBe(MEND.who); expect(d.text).toContain(MARKS_LEFT.piocheur); expect(d.choices).toEqual([MENDS[0].say, MENDS[1].say, MEND.later]);
    g.pick(MEND.later); expect(g.p.wounded).toBe('piocheur'); g.talk.use(`porte:${REBOUTEUSE}`); g.pick(MENDS[0].say); expect(g.said.at(-1)!.text).toBe(MENDS[0].reply); expect(g.p.wounded).toBeNull(); expect(g.p.stats().scar).toEqual({ kind: 'piocheur', hurts: 0.8, deals: 0.9 });
    const n = g.said.length; g.talk.use(`porte:${REBOUTEUSE}`); expect(g.said).toHaveLength(n); expect(g.notes).toHaveLength(1);
    expect(loadSave(g.store).profile.scars).toEqual({ brenna: { kind: 'piocheur', way: 0 } }); expect(g.fall('rodeur').wound).toBeUndefined();
    g.p.setHero('oric'); expect(g.p.stats().scar).toBeUndefined(); g.p.setHero('brenna'); expect(g.p.stats().scar?.kind).toBe('piocheur');
  });
  it('rien ne se ferme pendant une nuit, et l’abandon ne blesse pas', () => {
    const g = game(); g.fall('rodeur'); g.p.startRun('brenna'); g.p.run.kills = 60; expect(g.p.wounded).toBeNull(); expect(g.p.mend(0)).toBe(false); expect(g.p.endRun(false, 1).wound).toBeUndefined();
    expect(game().fall('rodeur', 0).wound).toBeUndefined();
  });
  it('l’arène n’en sait rien', () => { for (const h of HERO_IDS) expect(duelSheet(h).scar).toBeUndefined(); });
  it('la maison est bien celle de la rebouteuse, à droite du portail quand on lui fait face', () => { expect(DOORS[REBOUTEUSE]!.name).toBe(MEND.who); const h = HOUSES[REBOUTEUSE]!; expect(h.x).toBeGreaterThan(PORTAL.x); expect(Math.abs(h.z - PORTAL.z)).toBeLessThan(8); });
});

describe('au combat', () => {
  const band = async (scar: HeroStats['scar']) => {
    const { ctx } = fakeWorld(7), level = bareLevel(ctx, await PLANS.forge()), foes = createFoes(ctx) as Foes, [ox, oz] = ORIGIN.forge, st = { ...ctx.stats(), scar }; ctx.level = () => level; ctx.foes = () => foes; ctx.stats = () => st; ctx.player().position.set(ox, 0, oz + 7);
    const at = (k: FoeKind) => { foes.spawn(k, new THREE.Vector3(ox, 0, oz)); return foes.units.at(-1)!; };
    const hit = (f: Foes['units'][number], source: 'hero' | 'arsenal'): number => f.takeHit({ amount: 10, dir: 'left', kind: 'light', point: f.position.clone(), push: new THREE.Vector3(0, 0, -1), source });
    return { at, hit };
  };
  it('cette sorte de Sourds, elle seule, frappe et encaisse autrement ; les armes automatiques n’en savent rien', async () => {
    for (const m of MENDS) {
      const b = await band({ kind: 'piocheur', hurts: m.hurts, deals: m.deals }), bare = await band(undefined), one = b.at('piocheur'), ref = bare.at('piocheur'), other = b.at('rodeur'), same = bare.at('rodeur');
      expect(one.damageK).toBeCloseTo(ref.damageK * m.hurts); expect(other.damageK).toBeCloseTo(same.damageK); expect(b.hit(one, 'hero')).toBeCloseTo(bare.hit(ref, 'hero') * m.deals); expect(b.hit(one, 'arsenal')).toBeCloseTo(bare.hit(ref, 'arsenal')); expect(b.hit(other, 'hero')).toBeCloseTo(bare.hit(same, 'hero'));
    }
  });
});
