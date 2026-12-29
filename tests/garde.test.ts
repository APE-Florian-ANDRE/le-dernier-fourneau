/** Un trait gardé pour toujours : la constance l'ouvre, rien ne le défait, il laisse la place d'un second, et l'arène l'ignore. */
import { describe, expect, it } from 'vitest';
import type { TraitId } from '../src/core/types';
import { duelSheet } from '../src/game/arena';
import { cleanSave, loadSave } from '../src/game/profile';
import { createGameProgress } from '../src/game/progress';
import { canKeep, keepTrait, pickTrait, ROOT, rootOf, wear, wornFor, wornTrait } from '../src/game/traits';
import { fakeWorld, MemoryStore } from './aide';

const book = (...traits: TraitId[]) => { const { profile: p } = loadSave(null); p.traits = traits; return p; };
const waves = (p: ReturnType<typeof book>, n: number): number => { let told = 0; for (let i = 0; i < n; i++) if (wear(p, 'oric')) told++; return told; };

describe('la constance', () => {
  it('vingt vagues avec le même trait, annoncées une seule fois', () => {
    const p = book('fer_brise'); expect(waves(p, 5)).toBe(0); expect(p.roots).toEqual({});
    pickTrait(p, 'oric', 'fer_brise'); expect(waves(p, ROOT - 1)).toBe(0); expect(canKeep(p, 'oric')).toBe(false); expect(keepTrait(p, 'oric')).toBe(false);
    expect(waves(p, 30)).toBe(1); expect(wornFor(p, 'oric')).toBe(ROOT); expect(canKeep(p, 'sifa')).toBe(false);
  });
  it('en changer, ou l’ôter, repart de zéro', () => {
    const p = book('fer_brise', 'dos_tourne'); pickTrait(p, 'oric', 'fer_brise'); waves(p, 12); pickTrait(p, 'oric', 'dos_tourne'); expect(wornFor(p, 'oric')).toBe(0);
    waves(p, 12); pickTrait(p, 'oric', 'dos_tourne'); pickTrait(p, 'oric', 'dos_tourne'); expect(wornFor(p, 'oric')).toBe(0);
  });
  it('gardé, il ne s’ôte plus et laisse la place d’un second, qui ne se garde pas', () => {
    const p = book('fer_brise', 'dos_tourne'); pickTrait(p, 'oric', 'fer_brise'); waves(p, ROOT); expect(keepTrait(p, 'oric')).toBe(true);
    expect([rootOf(p, 'oric'), wornTrait(p, 'oric')]).toEqual(['fer_brise', null]); expect(pickTrait(p, 'oric', 'fer_brise')).toBe(false);
    expect(pickTrait(p, 'oric', 'dos_tourne')).toBe(true); expect(waves(p, 40)).toBe(0); expect(keepTrait(p, 'oric')).toBe(false); pickTrait(p, 'oric', 'dos_tourne');
    expect(rootOf(p, 'oric')).toBe('fer_brise'); expect(rootOf(p, 'brenna')).toBeNull();
  });
});

describe('en jeu', () => {
  it('chaque vague tenue compte ; les deux prix se paient ; jamais pendant une nuit, ni en arène', () => {
    const { ctx } = fakeWorld(), store = new MemoryStore(), p = createGameProgress(ctx, store), notes: string[] = []; ctx.bus.on('village:note', (e) => notes.push(e.title)); p.setHero('oric'); const bare = { ...p.stats() }, sheet = JSON.stringify(duelSheet('oric'));
    p.profile.traits.push('dos_tourne', 'fer_brise'); p.setTrait('oric', 'dos_tourne'); p.startRun('oric');
    for (let i = 1; i <= ROOT; i++) ctx.bus.emit('wave:end', { index: i } as never);
    expect(wornFor(p.profile, 'oric')).toBe(ROOT); expect(p.keepTrait('oric')).toBe(false); p.endRun(true, 60);
    expect(p.keepTrait('oric')).toBe(true); expect(p.keepTrait('oric')).toBe(false); expect(p.stats().damage).toBeCloseTo(bare.damage * 1.05); p.setTrait('oric', 'fer_brise');
    const s = p.stats(); expect(s.damage).toBeCloseTo(bare.damage * 1.05); expect(s.guardEfficiency).toBeCloseTo(bare.guardEfficiency * 0.88); expect(s.swingTime).toBeCloseTo(bare.swingTime * 0.95); expect(s.maxStamina).toBe(bare.maxStamina - 6); expect(JSON.stringify(duelSheet('oric'))).toBe(sheet);
    const again = createGameProgress(fakeWorld().ctx, store); expect([rootOf(again.profile, 'oric'), wornTrait(again.profile, 'oric')]).toEqual(['dos_tourne', 'fer_brise']);
  });
  it('une sauvegarde d’avant n’a rien gardé, une abîmée se répare', () => {
    expect(cleanSave({ version: 1, traits: ['fer_brise'], bent: { oric: 'fer_brise' } }).profile.roots).toEqual({});
    const s = cleanSave({ version: 1, traits: ['fer_brise', 'marque_tenue'], bent: { oric: 'fer_brise', sifa: 'fer_brise', ilse: 'fer_brise' }, roots: { oric: { n: 3, kept: 'fer_brise' }, sifa: { n: 900, kept: 'marque_tenue' }, brenna: { n: 4 }, ilse: { n: 2.5 } } }).profile;
    expect(s.roots).toEqual({ oric: { n: ROOT, kept: 'fer_brise' }, sifa: { n: ROOT } }); expect(s.bent).toEqual({ sifa: 'fer_brise', ilse: 'fer_brise' });
  });
});
