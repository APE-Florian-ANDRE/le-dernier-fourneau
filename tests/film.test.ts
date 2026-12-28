/** Le film d'un duel : ce qui s'enregistre, ce qui se relit, et ce que l'écran en dit. */
import { afterAll, describe, expect, it, vi } from 'vitest';
import type { DuelHit, FilmBlow } from '../src/core/duel';
import type { Dir } from '../src/core/types';
import { Film, FILM, Reel } from '../src/duel/film';
import { newPose } from '../src/duel/rules';
import en from '../src/langue/lexique';

// L'écran lit le réglage « mouvement réduit » en arrivant.
vi.stubGlobal('window', { matchMedia: () => ({ matches: true }), addEventListener: () => undefined }); afterAll(() => { vi.unstubAllGlobals(); });
const { tellBlow } = await import('../src/ui/screens/replay');
const hit = (o: Partial<DuelHit> = {}): DuelHit => ({ n: 1, amount: 20, dir: 'up', kind: 'light', from: [0, 0, 2], push: [1, 0, -2], ...o });
const blow = (o: Partial<FilmBlow> = {}): FilmBlow => ({ t: 1, mine: false, dir: 'left', kind: 'light', shove: false, result: 'hit', damage: 9, guard: null, push: [0, 1], ...o });

describe('la pellicule', () => {
  it('rend la position entre deux images, sans faire un tour complet sur lui-même', () => {
    const r = new Reel(1), me = newPose(), him = newPose(), a = newPose(), b = newPose();
    for (let i = 0; i < 120; i++) { me.x = i / 60; me.yaw = 3.1 + i * 0.001; if (me.yaw > Math.PI) me.yaw -= Math.PI * 2; him.z = -i / 60; r.frame(1 / 60, me, him, 0.25); }
    expect(r.span).toBeCloseTo(119 / 60, 4); expect(r.count).toBeLessThan(70);
    const tell = r.read(1.01, a, b); expect(tell).toBeCloseTo(0.25); expect(a.x).toBeCloseTo(1.01, 3); expect(b.z).toBeCloseTo(-1.01, 3); expect(Math.abs(a.yaw)).toBeGreaterThan(3); r.read(99, a, b); expect(Math.abs(a.x - 119 / 60)).toBeLessThan(FILM.step);
  });
  it('garde l’instant d’un geste, puis la chute, et s’arrête', () => {
    const r = new Reel(1), me = newPose(), him = newPose(), a = newPose(), b = newPose(); r.frame(0.004, me, him, 0); me.anim = 'parry'; r.frame(0.004, me, him, 0); me.anim = 'idle'; r.frame(0.004, me, him, 0);
    r.read(0.005, a, b); expect(a.anim).toBe('parry'); r.read(0.0085, a, b); expect(a.anim).toBe('idle');
    r.end(true); for (let i = 0; i < 600; i++) r.frame(1 / 60, me, him, 0); expect(r.span).toBeGreaterThan(FILM.tail - 0.1); expect(r.span).toBeLessThan(FILM.tail + 0.1); expect(r.won).toBe(true);
  });
  it('ne grossit pas sans fin', () => { const r = new Reel(1), p = newPose(); for (let i = 0; i < FILM.most + 500; i++) r.frame(0.05, p, p, 0); expect(r.count).toBe(FILM.most); });
  it('note les coups des deux côtés, vus de qui les reçoit ; une manche relancée remplace la première', () => {
    const f = new Film(), him = { ...newPose(), guard: true, dir: 'left' as Dir }; f.sent(hit(), him); f.verdict({ n: 1, result: 'hit', damage: 5, hp: 10 }); expect(f.reels).toHaveLength(0);
    f.open(1); f.sent(hit(), him); f.verdict({ n: 7, result: 'hit', damage: 5, hp: 10 }); f.verdict({ n: 1, result: 'hit', damage: 5, hp: 10 }); f.got(hit({ dir: 'right' }), 'blocked', 1, 'right'); f.got(hit(), 'ignored', 0, null);
    expect(f.reels[0]!.blows).toMatchObject([{ mine: true, dir: 'down', guard: 'left', damage: 5, push: [1, -2] }, { mine: false, dir: 'right', result: 'blocked' }]);
    f.open(1); expect(f.reels).toHaveLength(1); expect(f.reels[0]!.blows).toHaveLength(0); f.open(2); f.cut(); f.got(hit(), 'hit', 3, null); expect(f.reels).toHaveLength(2); expect(f.reels[1]!.blows).toHaveLength(0); f.clear(); expect(f.reels).toHaveLength(0);
  });
});

describe('ce que l’écran dit d’un coup', () => {
  it('d’où il venait et ce que couvrait la garde', () => {
    expect(tellBlow(blow({ guard: 'right' }))).toBe('Coup reçu par la gauche. Votre garde couvrait la droite.'); expect(tellBlow(blow())).toBe('Coup reçu par la gauche. Votre garde était baissée.');
    expect(tellBlow(blow({ mine: true, dir: 'down', guard: 'up' }))).toBe('Votre coup touche par le bas. Sa garde couvrait le haut.'); expect(tellBlow(blow({ guard: 'left' }))).toBe('Coup reçu par la gauche.');
  });
  it('chaque phrase existe en anglais', () => {
    const all = [true, false].flatMap((mine) => (['hit', 'blocked', 'parried', 'dodged'] as const).flatMap((result) => (['light', 'arrow', 'slam'] as const).flatMap((kind) => [true, false].flatMap((shove) => ([null, 'left', 'right', 'up', 'down'] as const).flatMap((guard) => (['left', 'right', 'up', 'down'] as const).map((dir) => tellBlow(blow({ mine, result, kind, shove, guard, dir }))))))));
    for (const s of new Set(all)) expect(en[s] ?? s.split(/(?<=\.) /).every((p) => en[p]), s).toBeTruthy();
  });
});
