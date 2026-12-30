/** La voie qui se partage : trente vagues à la suivre, un choix sans retour, et rien d'inventé à la relecture. */
import { describe, expect, it, vi } from 'vitest';
import type { HeroId, VoieId } from '../src/core/types';
import { ARTS } from '../src/game/arts';
import { FORK, FORK_WAVES, forkDue, forkOn, FORKS, takeFork, walked } from '../src/game/fourches';
import { marksOn } from '../src/game/portrait';
import { cleanSave } from '../src/game/profile';
import { createGameProgress } from '../src/game/progress';
import { pickVoie, VOIES } from '../src/game/voies';
import { fakeWorld, MemoryStore } from './aide';

const setup = () => {
  const { ctx } = fakeWorld(), store = new MemoryStore(), g = createGameProgress(ctx, store), p = g.profile, note = vi.fn(); ctx.bus.on('village:note', note); ctx.bus.on('toast' as never, note);
  p.held.oric = 60; p.arts.oric = ARTS.oric.map((t) => t.arts[0].id); p.voies.oric = { open: ['seisme'], worn: 'seisme' }; g.setHero('oric');
  const hold = (n: number): void => { g.startRun('oric'); for (let i = 0; i < n; i++) ctx.bus.emit('wave:end', { index: i } as never); g.endRun(false, 1); };
  return { g, p, store, hold };
};
describe('la voie qui se partage', () => {
  it('seize façons distinctes, chacune avec son prix, sans un chiffre', () => {
    const all = (Object.values(VOIES).flat().map((v) => v.id) as VoieId[]).flatMap((id) => FORKS[id]); expect(new Set(all.map((f) => f.name)).size).toBe(16); expect(new Set(all.map((f) => f.text)).size).toBe(16);
    const taken = new Set([...Object.values(ARTS).flatMap((l) => l.flatMap((t) => t.arts.map((a) => a.name))), ...Object.values(VOIES).flat().map((v) => v.name)]);
    for (const f of all) { expect(f.name + f.text + f.cost).not.toMatch(/[\d%—–']/); expect(f.cost.length).toBeGreaterThan(10); expect(taken.has(f.name), f.name).toBe(false); }
  });
  it('trente vagues en la suivant, pas une de moins ; endormie, elle ne compte pas', () => {
    const { g, p, hold } = setup(); hold(FORK_WAVES - 1); expect(forkDue(p, 'oric')).toBeNull(); expect(g.setFork('oric', 0)).toBe(false); expect(walked(p, 'oric', 'seisme')).toBe(29);
    const arts = p.arts.oric; p.arts.oric = []; hold(3); expect(walked(p, 'oric', 'seisme')).toBe(29); p.arts.oric = arts; hold(1); expect(forkDue(p, 'oric')).toBe('seisme'); expect(forkDue(p, 'brenna')).toBeNull();
  });
  it('un seul choix, jamais en pleine nuit, porté aussitôt et relu tel quel', () => {
    const { g, p, store, hold } = setup(); hold(FORK_WAVES); expect(g.stats().fork).toBeUndefined(); g.startRun('oric'); expect(g.setFork('oric', 1)).toBe(false); g.endRun(false, 1);
    expect(g.setFork('oric', 1)).toBe(true); expect(g.stats()).toMatchObject({ voie: 'seisme', fork: 1 }); expect(g.setFork('oric', 0)).toBe(false); expect(forkOn(p, 'oric', 'seisme')).toBe(1);
    expect(marksOn(p, 'oric').find((m) => m.what === 'Voie')!.names).toEqual(['Séisme', FORKS.seisme[1].name]);
    const again = createGameProgress(fakeWorld().ctx, store).profile.voies.oric; expect(again).toEqual({ open: ['seisme'], worn: 'seisme', n: { seisme: 30 }, fork: { seisme: 1 } });
    pickVoie(p, 'oric', 'seisme'); g.setHero('oric'); expect(g.stats().fork).toBeUndefined(); expect(forkOn(p, 'oric', 'seisme')).toBe(1);
  });
  it('une vieille partie n’y gagne aucun champ, une partie trafiquée n’en garde rien d’impossible', () => {
    const read = (v: unknown): unknown => cleanSave({ version: 1, voies: { oric: v } }).profile.voies.oric; expect(read({ open: ['seisme'], worn: 'seisme' })).toEqual({ open: ['seisme'], worn: 'seisme' });
    expect(read({ open: ['seisme'], n: { seisme: 999, enclume: 5, x: 3 }, fork: { seisme: 2, enclume: 1 } })).toEqual({ open: ['seisme'], n: { seisme: 30 } }); expect(read({ open: ['seisme'], n: { seisme: 4 }, fork: { seisme: 1 } })).toEqual({ open: ['seisme'], n: { seisme: 4 } });
    const { p } = setup(); for (const h of ['brenna', 'sifa', 'ilse'] as HeroId[]) expect(takeFork(p, h, 0)).toBe(false); expect(FORK.news).toMatch(/qu’une/);
  });
});
