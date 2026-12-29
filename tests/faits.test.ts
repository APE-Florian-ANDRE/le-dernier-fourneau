/** Faits d'armes : ce qui les inscrit, celui que l'on vise, et la sauvegarde. */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { HitResult } from '../src/core/types';
import { FEATS } from '../src/game/feats';
import { cleanSave } from '../src/game/profile';
import { createGameProgress } from '../src/game/progress';
import { fakeWorld, MemoryStore } from './aide';

const setup = () => {
  const { ctx } = fakeWorld(), store = new MemoryStore(), p = createGameProgress(ctx, store), said: string[] = [];
  ctx.bus.on('feat:news', (e) => said.push(`${e.name}${e.done ? '' : ' rompu'}`));
  const hurt = (result: HitResult, amount = 0): void => ctx.bus.emit('player:hurt', { amount, from: new THREE.Vector3(), dir: 'up', result });
  return { ctx, store, p, said, hurt, tick: () => p.update(0.3, 0) };
};

describe('faits d’armes', () => {
  it('textes : identifiants uniques, ni tiret long ni apostrophe droite', () => {
    expect(new Set(FEATS.map((f) => f.id)).size).toBe(FEATS.length); expect(FEATS.map((f) => f.name + f.text).join()).not.toMatch(/[—–']/);
  });
  it('dix parades de suite : une blessure recommence, un blocage non, et l’annonce est unique', () => {
    const w = setup(); w.p.startRun('oric');
    for (let i = 0; i < 9; i++) w.hurt('parried'); w.hurt('hit', 5); for (let i = 0; i < 9; i++) w.hurt('parried'); w.tick(); expect(w.said).toEqual([]);
    w.hurt('blocked'); w.hurt('parried'); w.tick(); w.hurt('parried'); w.tick(); expect(w.said).toEqual(['Mur de fonte']); expect(w.p.profile.feats).toEqual({ dix_parades: 'oric' });
    // Inscrit aussitôt : perdre ou quitter la nuit ne le reprend pas.
    expect(createGameProgress(fakeWorld().ctx, w.store).profile.feats).toEqual({ dix_parades: 'oric' }); expect(w.p.endRun(false, 1).feats).toEqual(['Mur de fonte']);
  });
  it('une nuit entière compte tenue, à partir de la troisième ; l’arc de Sifa ne vaut pas « sans rempart »', () => {
    const w = setup(); w.p.startRun('sifa'); w.ctx.bus.emit('player:dodge', { way: 'cote' }); w.hurt('hit', 3); expect(w.p.endRun(false, 3).feats).toBeUndefined();
    w.p.startRun('sifa'); expect(w.p.endRun(true, 2).feats).toBeUndefined();
    w.p.startRun('sifa'); w.ctx.bus.emit('player:dodge', { way: 'cote' }); expect(w.p.endRun(true, 3).feats).toEqual(['À voix basse', 'Long souffle', 'Un seul outil']);
    w.p.startRun('brenna'); expect(w.p.endRun(true, 3).feats).toEqual(['Pied ferme', 'Sans rempart']); expect(w.p.profile.feats['voix_basse']).toBe('sifa');
  });
  it('le fait visé se dit rompu une seule fois, se vise hors nuit, et s’efface une fois inscrit', () => {
    const w = setup(); w.p.aim('inconnu'); expect(w.p.profile.aim).toBeNull(); w.p.aim('pied_ferme');
    w.p.startRun('brenna'); w.p.aim(null); expect(w.p.profile.aim).toBe('pied_ferme'); w.tick(); expect(w.said).toEqual([]);
    w.ctx.bus.emit('player:dodge', { way: 'cote' }); w.tick(); w.ctx.bus.emit('player:dodge', { way: 'cote' }); w.tick(); expect(w.said).toEqual(['Pied ferme rompu']); w.p.endRun(true, 3); expect(w.p.profile.aim).toBe('pied_ferme');
    w.p.startRun('brenna'); w.tick(); w.p.endRun(true, 3); expect(w.p.profile.aim).toBeNull(); w.p.aim('pied_ferme'); expect(w.p.profile.aim).toBeNull();
  });
  it('sauvegarde : vieux format vide, valeurs folles écartées', () => {
    expect(cleanSave({ version: 1 }).profile).toMatchObject({ feats: {}, aim: null });
    expect(cleanSave({ feats: { pied_ferme: 'brenna', voix_basse: 'dragon', autre: 'oric' }, aim: 'pied_ferme' }).profile).toMatchObject({ feats: { pied_ferme: 'brenna' }, aim: null });
    expect(cleanSave({ aim: 'voix_basse' }).profile.aim).toBe('voix_basse');
  });
});
