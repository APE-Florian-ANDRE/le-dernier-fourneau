/** L'arme refaite : on n'adopte que ce que l'on a essayé, une seule fois, et jamais deux formes à la fois. */
import { describe, expect, it } from 'vitest';
import type { ArmId, Ctx, HeroId, Profile } from '../src/core/types';
import { duelSheet } from '../src/game/arena';
import { ARM_IDS } from '../src/game/errands';
import { cleared } from '../src/game/hivers';
import { cleanSave, loadSave } from '../src/game/profile';
import { createGameProgress } from '../src/game/progress';
import { cleanRefaites, formOf, formsOf, inHand, REFONTE, reforge, refonteLine, tried } from '../src/game/refonte';
import { fakeWorld, MemoryStore } from './aide';

const IDS: HeroId[] = ['brenna', 'oric', 'sifa', 'ilse'], book = (): Pick<Profile, 'refaites'> => ({ refaites: {} });
describe('ce que Maud propose', () => {
  it('rien avant deux nuits ; puis les deux dernières essayées, la plus fraîche d’abord', () => {
    const p = book(); tried(p, 'brenna', ['eau']); expect(p.refaites).toEqual({}); expect(refonteLine(p, 'brenna')).toBeNull();
    tried(p, 'brenna', ['eau', 'arme_lourde']); expect(formsOf(p, 'brenna')).toEqual([]); expect(refonteLine(p, 'brenna')!.text).toBe(REFONTE.half);
    tried(p, 'brenna', ['arme_lourde']); expect(formsOf(p, 'brenna')).toEqual(['arme_lourde']); expect(refonteLine(p, 'brenna')!.text).toBe(REFONTE.where);
    tried(p, 'brenna', ['arme_longue']); tried(p, 'brenna', ['arme_limee']); expect(formsOf(p, 'brenna')).toEqual(['arme_limee', 'arme_longue']); expect(formsOf(p, 'oric')).toEqual([]);
  });
  it('une seule fois, et seulement une forme offerte', () => {
    const p = book(); tried(p, 'ilse', ['arme_longue']); tried(p, 'ilse', ['arme_longue']); expect(reforge(p, 'ilse', 'arme_lourde')).toBe(false); expect(reforge(p, 'ilse', 'arme_longue')).toBe(true); expect(formOf(p, 'ilse')).toBe('arme_longue');
    tried(p, 'ilse', ['arme_lourde']); expect(p.refaites.ilse!.tried).toEqual(['arme_longue']); expect(formsOf(p, 'ilse')).toEqual([]); expect(refonteLine(p, 'ilse')).toBeNull();
  });
  it('l’arme trouvée passe devant, les deux ne s’ajoutent pas', () => { const p: Pick<Profile, 'refaites'> = { refaites: { oric: { n: 2, tried: ['arme_longue'], kept: 'arme_longue' } } }; expect(inHand(p, 'oric', ['eau'])).toEqual(['eau', 'arme_longue']); expect(inHand(p, 'oric', ['arme_lourde'])).toEqual(['arme_lourde']); expect(inHand(p, 'sifa', ['eau'])).toEqual(['eau']); });
});
describe('au fil de la partie', () => {
  const night = (arm: ArmId | null, won = true) => {
    const { ctx } = fakeWorld(), store = new MemoryStore(), p = createGameProgress(ctx as Ctx, store); p.setHero('oric');
    const go = (a: ArmId | null, w: boolean): void => { p.village.road.taken.length = 0; if (a) expect(p.takeArm('arme', a)).toBe(true); p.startRun('oric'); p.run.kills = 30; p.endRun(w, 1); p.comeHome(); }; go(arm, won); return { p, store, go };
  };
  it('seule une nuit tenue compte, et seulement avec une arme trouvée', () => { expect(night(null).p.profile.refaites).toEqual({}); expect(night('arme_longue', false).p.profile.refaites).toEqual({}); expect(night('arme_longue').p.profile.refaites).toEqual({ oric: { n: 1, tried: ['arme_longue'] } }); });
  it('refaite, elle change les valeurs et la silhouette pour toutes les nuits, et s’enregistre', () => {
    const { p, store, go } = night('arme_longue'); expect(p.recast('arme_longue')).toBe(false); go('arme_limee', true); expect(p.tale().some((l) => l.text === REFONTE.where)).toBe(true); const { reach, damage } = p.stats(); expect(p.stats().arm).toBeUndefined();
    p.startRun('oric'); expect(p.recast('arme_longue')).toBe(false); p.endRun(false, 1); p.comeHome(); expect(p.recast('arme_longue')).toBe(true); expect(p.stats().arm).toBe('arme_longue'); expect(p.stats().reach).toBeCloseTo(reach * 1.1); expect(loadSave(store).profile.refaites.oric!.kept).toBe('arme_longue');
    p.village.road.taken.length = 0; p.takeArm('arme', 'arme_lourde'); p.startRun('oric'); expect(p.stats().arm).toBe('arme_lourde'); expect(p.stats().reach).toBeCloseTo(reach); expect(p.stats().damage).toBeCloseTo(damage * 1.08); p.endRun(true, 1); p.comeHome(); expect(p.stats().arm).toBe('arme_longue');
    p.setHero('brenna'); expect(p.stats().arm).toBeUndefined(); for (const h of IDS) expect(duelSheet(h).arm).toBeUndefined();
  });
  it('refermer l’hiver : elle suit les affaires, pas les mains', () => { expect(cleared('mains').refaites).toEqual({}); expect('refaites' in cleared('affaires')).toBe(false); });
});
it('la mémoire se relit, et ce qui n’a pas de sens s’oublie', () => {
  const ok = { sifa: { n: 3, tried: ['arme_longue', 'arme_limee'], kept: 'arme_limee' } }; expect(cleanRefaites(ok, IDS)).toEqual(ok);
  for (const v of [null, 4, { sifa: 3 }, { sifa: { n: 2 } }, { sifa: { n: 0, tried: ['arme_longue'] } }, { sifa: { n: 2, tried: ['eau', 4] } }, { maud: ok.sifa }]) expect(cleanRefaites(v, IDS)).toEqual({});
  expect(cleanRefaites({ sifa: { n: 2, tried: ['arme_longue', 'arme_longue'], kept: 'arme_lourde' } }, IDS)).toEqual({ sifa: { n: 2, tried: ['arme_longue'] } }); const s = cleanSave({ version: 1, refaites: ok }).profile; expect(cleanSave(JSON.parse(JSON.stringify(s))).profile).toEqual(s); expect(ARM_IDS).toHaveLength(4);
});
