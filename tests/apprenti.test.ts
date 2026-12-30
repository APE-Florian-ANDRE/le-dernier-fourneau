/** Celui qui regarde : un Sourd vient refaire les gestes du héros, en emporte un, ou s'enfuit sous un coup. */
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import type { Level } from '../src/core/types';
import { Foes } from '../src/foes/system';
import { PUPIL_AT } from '../src/foes/specs';
import type { FoeUnit } from '../src/foes/unit';
import { cleanPupil, PUPIL, PUPIL_SAID, pupilDue, pupilFrom, pupilLine, pupilWord, taught, type PupilEnd, type Shown } from '../src/game/apprenti';
import { captiveDue } from '../src/game/captif';
import { Miroir } from '../src/game/miroir';
import { createGameProgress } from '../src/game/progress';
import { cleanTale } from '../src/game/tale';
import { NIGHT_PLACES, ORIGIN } from '../src/core/route';
import { FIRE as CLOCHE_FIRE } from '../src/world/cloche/plan';
import { bareLevel, PLANS } from '../src/world/plans';
import { fakeWorld, flatLevel, MemoryStore } from './aide';

/** Où brûle le feu de veille, en local de chaque arène ; comme dans `nuit.test.ts`. */
const HEARTHS = { forge: [0, 3], neige: [0, 0], sape: [0, 11.4], fonte: [0, 6], cloche: [CLOCHE_FIRE.x, CLOCHE_FIRE.z] } as const;
const FRAME = 1 / 30, lots = Array.from({ length: 200 }, (_, i) => i + 1);
function scene() {
  const w = fakeWorld(), { ctx } = w, { bus } = ctx, level = flatLevel(400) as Level, did: PupilEnd[] = [], notes: string[] = [], shown: Shown[] = [], spared = vi.fn(); level.interactables = [{ id: 'feu', label: '', position: new THREE.Vector3(), radius: 3, hidden: true }];
  (level as { gates: Level['gates'] }).gates = { galerie: [new THREE.Vector3(18, 0, -18)], col: [new THREE.Vector3(0, 0, -24)] } as Level['gates']; ctx.level = () => level;
  const hero = ctx.player(); hero.position.set(0, 0, 4); Object.assign(hero, { velocity: new THREE.Vector3(), eye: new THREE.Vector3(0, 1.7, 4), receiveHit: () => 'hit' }); const foes = new Foes(ctx); ctx.foes = () => foes; let t = 0;
  const miroir = new Miroir(ctx, { watches: (n) => n === 3, settlePupil: (d) => { did.push(d); } }); bus.on('village:note', (e) => { notes.push(e.title); }); bus.on('foe:mimic', (e) => { shown.push(e.what); }); bus.on('foe:spared', spared);
  const run = (s: number): void => { for (let i = 0; i < Math.round(s * 30); i++) { foes.update(FRAME, t += FRAME); miroir.step(FRAME); } }, go = (index: number, total = 6): void => { bus.emit('wave:start', { index, total, title: '', line: '' }); }, end = (): void => { bus.emit('wave:end', { index: 1 }); };
  const him = (): FoeUnit | undefined => foes.list.find((f) => f.alive && f.tag === 'eleve') as FoeUnit | undefined, show = (what: Shown): void => { if (what === 'lame') bus.emit('player:swing', { dir: 'left', kind: 'light', chain: 0, way: 'taille' } as never); else if (what === 'garde') bus.emit('player:guard', { up: true, dir: 'up' }); else bus.emit('player:dodge', { way: 'cote' } as never); };
  const teach = (...list: Shown[]): void => { for (const x of list) { show(x); run(1.8); } }, come = (): void => { miroir.start(3, 1); go(1); run(PUPIL.after + 25); }; return { ...w, foes, hero, miroir, did, notes, shown, spared, run, go, end, him, show, teach, come };
}

describe('celui qui regarde', () => {
  it('une seule fois, à partir de la deuxième, troisième ou quatrième nuit, en milieu de nuit', () => {
    expect([...new Set(lots.map(pupilFrom))].sort()).toEqual([2, 3, 4]); const n = pupilFrom(7); expect([pupilDue(undefined, 7, n - 1), pupilDue(undefined, 7, n), pupilDue(undefined, 7, 6), pupilDue({ did: 'lame', turn: 0 }, 7, 5)]).toEqual([false, true, false, false]);
    for (const [i, on] of [[0, false], [1, true], [4, true], [5, false]] as const) { const s = scene(); s.miroir.start(3, 1); s.go(i); s.run(PUPIL.after + 0.2); expect(s.him() !== undefined).toBe(on); } const u = scene(); u.miroir.start(2, 1); u.go(1); u.run(10); expect(u.him()).toBeUndefined();
  });
  it('il se poste au bord de la place, tourné vers le héros ; la vague ne l’attend pas, l’arsenal n’y touche pas', () => {
    const s = scene(); s.come(); const h = s.him()!; expect(h.standing).toBe(true); expect(Math.hypot(h.position.x, h.position.z)).toBeCloseTo(PUPIL_AT, 0); expect(s.foes.aliveCount()).toBe(0); expect(Math.cos(h.heading - Math.atan2(s.hero.position.x - h.position.x, s.hero.position.z - h.position.z))).toBeGreaterThan(0.95);
    expect(h.takeHit({ amount: 50, dir: 'left', kind: 'area', source: 'arsenal', point: h.position.clone(), push: new THREE.Vector3() })).toBe(0); s.run(20); expect(h.standing).toBe(true); s.end(); expect(s.spared).not.toHaveBeenCalled();
  });
  it('dans les cinq arènes, il se tient à découvert depuis le feu, et il y arrive à pied', async () => {
    for (const place of NIGHT_PLACES) {
      const { ctx } = fakeWorld(), level = bareLevel(ctx, await PLANS[place]()); ctx.level = () => level; const [x, z] = HEARTHS[place], fire = new THREE.Vector3(ORIGIN[place][0] + x, 0, ORIGIN[place][1] + z); fire.y = level.heightAt(fire.x, fire.z); level.interactables = [{ id: 'feu', label: '', position: fire, radius: 3, hidden: true }]; const hero = ctx.player(); hero.position.copy(fire); Object.assign(hero, { velocity: new THREE.Vector3(), eye: fire.clone(), receiveHit: () => 'hit' });
      const foes = new Foes(ctx), h = foes.pupil(1)!; for (let i = 0; i < 60 * 30 && !h.standing; i++) foes.update(FRAME, i * FRAME); expect(h.standing, place).toBe(true); const d = Math.hypot(h.position.x - fire.x, h.position.z - fire.z); expect(d, place).toBeGreaterThan(PUPIL_AT - 1); expect(d, place).toBeLessThan(PUPIL_AT + 1);
      expect(Math.hypot(h.position.x - h.aim.x, h.position.z - h.aim.z), place).toBeLessThan(1); expect(level.lineOfSight(h.position.clone().lerp(fire, 1 - 3 / d).setY(fire.y + 1.7), h.position.clone().setY(h.position.y + 1.6)), place).toBe(true);
    }
  });
  it('il ne refait que ce qu’il voit', () => { const s = scene(); s.come(); s.ctx.level().lineOfSight = () => false; s.teach('garde'); expect(s.shown).toEqual([]); });
  it('il refait le geste un temps après, jamais deux à la fois ; la garde retient son œil plus que la lame', () => {
    const s = scene(); s.come(); s.show('lame'); expect(s.shown).toEqual([]); s.run(PUPIL.lag + 0.1); expect(s.shown).toEqual(['lame']); s.show('lame'); s.show('garde'); s.show('lame'); s.run(0.3); expect(s.shown).toHaveLength(1); s.run(2); expect(s.shown).toEqual(['lame', 'garde']);
    const at = s.him()!.position.clone(); s.teach('pas'); expect(s.him()!.position.distanceTo(at)).toBeGreaterThan(0.4); s.teach('pas'); expect(s.him()!.position.distanceTo(at)).toBeLessThan(0.4); s.hero.position.set(0, 0, 60); s.teach('lame'); expect(s.shown).toHaveLength(4);
  });
  it('ce qu’il a le plus refait est ce qu’il emporte ; on le prévient avant, et il repart par une porte', () => {
    for (const what of ['lame', 'garde', 'pas'] as const) { const s = scene(), other = what === 'lame' ? 'garde' : 'lame'; s.come(); s.teach(other, what, what, what); expect(s.notes.at(-1)).toBe(PUPIL_SAID.hint[what]); expect(s.did).toEqual([]); s.teach(other, what, what); expect(s.did).toEqual([what]); expect(s.notes.at(-1)).toBe(PUPIL_SAID.learnt); s.run(40); expect(s.him()).toBeUndefined(); s.go(2); s.run(PUPIL.after + 1); expect(s.him()).toBeUndefined(); }
    const early = scene(); early.come(); early.teach('garde', 'pas', 'lame'); early.end(); expect(early.did).toEqual(['lame']);
  });
  it('s’il n’a presque rien vu, il revient à la vague d’après', () => {
    const s = scene(); s.come(); s.teach('garde', 'garde'); s.end(); expect(s.did).toEqual([]); expect(s.notes.at(-1)).toBe(PUPIL_SAID.bored); s.run(40); expect(s.him()).toBeUndefined(); s.go(2); s.run(PUPIL.after + 25); expect(s.him()!.standing).toBe(true); expect(s.miroir.copied).toBe(0); s.miroir.stop(); s.teach('garde'); expect(s.miroir.copied).toBe(0);
  });
  it('un coup, et il s’enfuit sans jamais se battre ; une onde ne compte pas ; abattu d’un coup, c’est la même fin', () => {
    const s = scene(); s.come(); const h = s.him()!, hit = (amount: number, kind: 'light' | 'area', x = h): void => { x.takeHit({ amount, dir: 'left', kind, source: 'hero', stagger: 0.5, point: x.position.clone(), push: new THREE.Vector3(0, 0, -1) }); }; hit(1, 'area'); expect(s.did).toEqual([]); hit(1, 'light'); expect(s.did).toEqual(['chasse']); expect(h.tag).toBeUndefined(); expect(s.notes.at(-1)).toBe(PUPIL_SAID.struck);
    for (let i = 0; i < 40 && h.alive; i++) { expect(h.mild).toBe(true); s.run(0.25); } expect(h.alive).toBe(false); expect(s.did).toEqual(['chasse']); const k = scene(); k.come(); hit(1e4, 'light', k.him()!); k.run(1); expect(k.did).toEqual(['chasse']); expect(k.him()).toBeUndefined();
  });
});

describe('ce qu’il en reste', () => {
  it('dans la partie : jamais au défi, après les autres surprises de nuit ; chaque fin a son prix, dans les deux sens', () => {
    const lot = 4, p = createGameProgress(fakeWorld().ctx, new MemoryStore()); Object.assign(p.village, { lot }); p.profile.nightsWon = 5; p.startRun('oric'); expect(p.watches(5)).toBe(false); p.village.tale.sac = { did: 'laisse', turn: 0 }; p.village.tale.feu = { did: 'noir', turn: 0 }; expect(captiveDue(undefined, lot, 5)).toBe(true); expect(p.watches(5)).toBe(false);
    p.village.tale.captif = { did: 'blesse', turn: 0 }; expect(p.watches(5)).toBe(true); const plain = { ...p.mods() }; p.settlePupil('garde'); p.settlePupil('lame'); expect(p.village.tale.eleve?.did).toBe('garde'); expect(p.watches(5)).toBe(false); p.endRun(true, 5); p.startRun('oric'); expect(p.mods().foeDamage).toBeLessThan(plain.foeDamage); expect(p.mods().foeHp).toBeGreaterThan(plain.foeHp); p.endRun(true, 5); p.dispose();
    expect(taught(plain, undefined)).toBe(plain); const of = (did: PupilEnd) => taught(plain, { did, turn: 0 }); expect(of('lame').foeDamage).toBeGreaterThan(plain.foeDamage); expect(of('lame').foeHp).toBeLessThan(plain.foeHp); expect(of('pas').foeSpeed).toBeGreaterThan(plain.foeSpeed); expect(of('pas').windup).toBeGreaterThan(plain.windup); expect(of('chasse').count).toBeLessThan(plain.count); expect(of('chasse').foeDamage).toBeGreaterThan(plain.foeDamage);
  });
  it('le carnet, Tobin une fois, et une sauvegarde abîmée', () => {
    for (const did of ['lame', 'garde', 'pas', 'chasse'] as const) { const p = { did, turn: 1 }; expect(pupilLine(p)!.text).toBe(PUPIL_SAID.told[did]); expect(pupilWord(p, 'lise')).toBeNull(); expect(pupilWord(p, 'tobin')).toBe(PUPIL_SAID.tobin[did]); expect(pupilWord(p, 'tobin')).toBeNull(); expect(cleanPupil(p)).toEqual({ did, turn: 1, said: true }); } expect(pupilLine(undefined)).toBeNull();
    for (const bad of [null, 3, {}, { did: 'toString', turn: 1 }, { did: 'lame', turn: -1 }, { did: 'lame', turn: 1.5 }]) expect(cleanPupil(bad)).toBeNull(); expect(cleanTale({ eleve: { did: 'pas', turn: 2 } }).eleve).toEqual({ did: 'pas', turn: 2 }); expect(JSON.stringify(PUPIL_SAID)).not.toMatch(/[\d—–']/);
  });
});
