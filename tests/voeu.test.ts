/** Le vœu : se passer d'un geste, tenir ou céder, et ce que rapporte un vœu accompli. */
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type { HeroStats, VowId } from '../src/core/types';
import { duelSheet } from '../src/game/arena';
import { HERO_BASE, HERO_IDS } from '../src/game/balance';
import { cleared } from '../src/game/hivers';
import { marksOn } from '../src/game/portrait';
import { cleanSave } from '../src/game/profile';
import { createGameProgress } from '../src/game/progress';
import { cleanVows, setVow, VOW, VOW_IDS, VOW_TEXT, vowed, VOWS, vowsLeft, wornFruit, wornVow } from '../src/game/voeu';
import { createPlayer } from '../src/player';
import { VOEU } from '../src/player/tuning';
import { Voeu } from '../src/player/voeu';
import { FakeFoe, fakeWorld, MemoryStore } from './aide';

const win = new EventTarget(), close: (() => void)[] = [];
beforeAll(() => { vi.stubGlobal('window', win); });
afterEach(() => { for (const f of close.splice(0)) f(); });
afterAll(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe('jurer', () => {
  it('un héros aguerri, un seul vœu à la fois, au village ; s’en délier perd les nuits tenues', () => {
    const { ctx } = fakeWorld(), g = createGameProgress(ctx, new MemoryStore()), p = g.profile; g.setHero('oric'); p.held.oric = VOW.waves - 1; expect(g.setVow('oric', 'garde')).toBe(false); p.held.oric = VOW.waves; expect(vowsLeft(p, 'oric')).toEqual(VOW_IDS); expect(vowsLeft(p, 'ilse')).toEqual([]);
    expect(g.setVow('oric', null)).toBe(false); g.startRun('oric'); expect(g.setVow('oric', 'garde')).toBe(false); g.endRun(false, 1); expect(g.setVow('oric', 'garde')).toBe(true); expect(g.setVow('oric', 'esquive')).toBe(false); expect(g.stats().voeu).toBe('garde'); expect(marksOn(p, 'oric').find((m) => m.what === 'Vœu')!.names).toEqual([VOWS.garde.name]);
    p.voeux.oric!.n = 2; expect(g.setVow('oric', null)).toBe(true); expect(g.stats().voeu).toBeUndefined(); expect(g.setVow('oric', 'garde')).toBe(true); expect(p.voeux.oric!.n).toBeUndefined(); p.renonces.oric = { what: 'garde' }; expect(wornVow(p, 'oric')).toBeNull(); expect(vowsLeft(p, 'oric')).not.toContain('garde'); g.dispose();
  });
  it('trois nuits entières l’accomplissent ; rompu, la nuit ne compte pas, sans effacer les autres', () => {
    const { profile: p } = cleanSave({}); p.held.sifa = 50; expect(vowed(p, 'sifa', 9, false)).toBeNull(); setVow(p, 'sifa', 'esquive'); const night = (waves: number = VOW.least, broken = false) => vowed(p, 'sifa', waves, broken)?.how ?? null;
    expect([night(), night(VOW.least - 1), night(9, true), night(), night()]).toEqual(['tenu', null, 'rompu', 'tenu', 'accompli']); expect(p.voeux.sifa).toEqual({ done: ['esquive'], fruit: 'esquive' }); expect(night()).toBeNull(); expect(vowsLeft(p, 'sifa')).toEqual(['garde', 'competence']); expect(setVow(p, 'sifa', 'esquive')).toBe(false);
  });
  it('dans la partie : le geste fait pendant la nuit se lit au bilan, et l’on prévient aussitôt', () => {
    const { ctx } = fakeWorld(), g = createGameProgress(ctx, new MemoryStore()), p = g.profile, notes: string[] = []; ctx.bus.on('village:note', (e) => { notes.push(e.title); }); p.held.oric = 40; g.setHero('oric'); g.setVow('oric', 'garde');
    const night = (broken: boolean) => { g.startRun('oric'); ctx.bus.emit('wave:start', { index: 0, total: 6, title: '', line: '' }); expect(notes).toContain(VOW_TEXT.title); if (broken) ctx.bus.emit('player:vow', { what: 'garde' }); for (let i = 0; i < 5; i++) ctx.bus.emit('wave:end', { index: i }); return g.endRun(true, 1).voeu; };
    expect(night(true)).toEqual({ what: 'garde', how: 'rompu' }); expect(notes).toContain(VOW_TEXT.broken); expect(night(false)?.how).toBe('tenu'); night(false); expect(night(false)?.how).toBe('accompli'); const eff = g.stats().guardEfficiency; expect(g.stats().fruit).toBe('garde'); expect(g.setFruit('oric', 'garde')).toBe(false); expect(g.setFruit('oric', 'esquive')).toBe(false);
    p.voeux.oric!.done!.push('esquive'); expect(g.setFruit('oric', 'esquive')).toBe(true); expect(g.stats().guardEfficiency).toBeGreaterThan(eff); expect(wornFruit(p, 'oric')).toBe('esquive'); g.dispose();
  });
  it('l’arène l’ignore, l’hiver l’efface, une sauvegarde ancienne ou abîmée se charge', () => {
    for (const id of HERO_IDS) { expect(duelSheet(id).voeu).toBeUndefined(); expect(duelSheet(id).fruit).toBeUndefined(); } expect(cleared('affaires').voeux).toEqual({}); expect(cleanSave({}).profile.voeux).toEqual({}); expect(cleanVows(null, HERO_IDS)).toEqual({});
    expect(cleanVows({ oric: { on: 'garde', n: 2, done: ['esquive', 'rien'], fruit: 'garde' }, sifa: { on: 'garde', done: ['garde'] }, ilse: { on: 'rien' }, brenna: { on: 'competence', n: 3 } }, HERO_IDS)).toEqual({ oric: { on: 'garde', n: 2, done: ['esquive'], fruit: 'esquive' }, sifa: { done: ['garde'], fruit: 'garde' }, brenna: { on: 'competence' } });
    expect(JSON.stringify([VOWS, VOW_TEXT])).not.toMatch(/[\d—–']/);
  });
});

describe('au combat', () => {
  it('chaque vague tenue rend plus fort, jusqu’à un point ; rompu, il affaiblit jusqu’à la nuit suivante', () => {
    let on: VowId | undefined = 'esquive'; const v = new Voeu(() => on, () => undefined); expect(v.power).toBe(1); v.wave(); expect(v.power).toBeCloseTo(1 + VOEU.each.esquive); for (let i = 0; i < 9; i++) v.wave(); expect(v.power).toBeCloseTo(1 + VOEU.most.esquive); expect(v.did('garde')).toBeNull(); expect(v.did('esquive')).toBe('rompu'); expect(v.did('esquive')).toBeNull(); v.wave(); expect(v.power).toBe(VOEU.broken); expect(v.wave()).toBe(0); v.dawn(); expect(v.power).toBe(1); expect(v.wave()).toBe(VOEU.heal.esquive); on = 'competence'; v.dawn(); expect(v.power).toBeCloseTo(1 + VOEU.first.competence); on = undefined; expect(v.wave()).toBe(0); expect(v.power).toBe(1);
  });
  it('le fruit demande un long moment sans le geste', () => {
    const v = new Voeu(() => undefined, () => 'competence'); expect(v.did('competence')).toBeNull(); v.tick(VOEU.long); expect(v.did('garde')).toBeNull(); expect(v.did('competence')).toBe('fruit'); expect(v.bite()).toBe(VOEU.edge.more); expect(v.bite()).toBe(1); v.tick(VOEU.long - 1); expect(v.did('competence')).toBeNull(); v.tick(VOEU.long); v.did('competence'); v.tick(VOEU.edge.keep); expect(v.bite()).toBe(1);
  });
  function field(own: { voeu?: VowId; fruit?: VowId }, foe = true) {
    const { ctx, foes } = fakeWorld(), st = { ...HERO_BASE.brenna, critChance: 0, ...own } as HeroStats, arts: string[] = [], broke: string[] = []; ctx.stats = () => st; const p = createPlayer(ctx, new EventTarget() as unknown as HTMLElement); p.setHero('brenna'); p.setCombat(true); ctx.player = () => p; let t = 0; ctx.bus.on('player:art', (e) => { if (e.id.startsWith('voeu_')) arts.push(e.id); }); ctx.bus.on('player:vow', (e) => { broke.push(e.what); }); close.push(() => p.dispose());
    const near = new FakeFoe(ctx.bus, 0, -2.5, 1e4); if (foe) foes.push(near); const run = (s: number): void => { for (let i = 0; i < Math.round(s * 60); i++) p.update(1 / 60, t += 1 / 60); }; run(0.1);
    const send = (type: string, more: object): void => { win.dispatchEvent(Object.assign(new Event(type), more)); run(0.05); }, act: Record<VowId, () => void> = { garde: () => { send('mousedown', { button: 2 }); run(0.1); send('mouseup', { button: 2 }); }, esquive: () => { send('keydown', { code: 'Space' }); send('keyup', { code: 'Space' }); run(0.8); }, competence: () => { send('keydown', { code: 'KeyE' }); send('keyup', { code: 'KeyE' }); run(1); } };
    return { p, arts, broke, near, run, act, end: () => { ctx.bus.emit('wave:end', { index: 1 }); } };
  }
  it('une vague tenue rend un peu de vie au héros', () => { const f = field({ voeu: 'garde' }); f.p.hp = 50; f.end(); expect(f.p.hp).toBeGreaterThan(50); const hp = f.p.hp; f.act.garde(); f.end(); expect(f.p.hp).toBe(hp); });
  it('chacun des trois gestes rompt son vœu, et lui seul ; sans Sourd debout, aucun', () => {
    for (const id of VOW_IDS) { const f = field({ voeu: id }); for (const other of VOW_IDS) if (other !== id) f.act[other](); expect(f.broke, id).toEqual([]); f.act[id](); expect(f.broke).toEqual([id]); expect(f.arts).toEqual(['voeu_rompu']); close.splice(0)[0]!(); const calm = field({ voeu: id }, false); calm.act[id](); expect(calm.broke, id).toEqual([]); close.splice(0)[0]!(); }
  });
  it('mûr, le fruit répond au geste : la garde ébranle, l’esquive rend du souffle, la compétence prépare un coup', () => {
    for (const id of VOW_IDS) { const f = field({ fruit: id }), stun = vi.spyOn(f.near, 'stagger'); f.act[id](); expect(f.arts, id).toEqual([]); f.run(VOEU.long); f.p.skill.cooldown = 0; stun.mockClear(); f.act[id](); expect(f.arts, id).toEqual([`voeu_${id}`]); if (id === 'garde') expect(stun).toHaveBeenCalledWith(VOEU.garde.stagger); if (id === 'esquive') expect(f.p.stamina).toBeGreaterThan(95); f.act[id](); expect(f.arts, id).toHaveLength(1); close.splice(0)[0]!(); }
  });
});
