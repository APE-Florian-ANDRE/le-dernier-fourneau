/** Écrans : registre et serments, équipement, journal, bilan, et retour à l'écran d'origine. DOM réduit au strict nécessaire. */
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { GameActions, Progress, QuestView, Screen, Ui } from '../src/core/types';
import type { GameProgress } from '../src/game/progress';
import { fakeWorld, MemoryStore } from './aide';
import { El, fakeDocument, type Fn } from './fauxdom';

vi.mock('../src/ui/hud', () => ({ Hud: class { el = document.createElement('div'); guide = { cardsNote: () => null }; setPlace(): void { /* rien */ } update(): void { /* rien */ } } }));

const keys: Fn[] = [], press = (code: string): void => { for (const f of keys) f({ code, preventDefault: () => undefined }); };
beforeAll(() => {
  vi.stubGlobal('window', { matchMedia: () => ({ matches: true }), addEventListener: (_: string, f: Fn) => keys.push(f) });
  vi.stubGlobal('document', fakeDocument());
  for (const k of ['Element', 'HTMLElement', 'HTMLInputElement']) vi.stubGlobal(k, k === 'HTMLInputElement' ? class {} : El);
  vi.stubGlobal('CSS', { escape: (s: string) => s });
});
afterAll(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

let root: El, ui: Ui, progress: GameProgress, closed: ReturnType<typeof vi.fn>, started: number[];
async function open(won: number, over: Partial<Progress> = {}): Promise<void> {
  const { ctx } = fakeWorld(), { createGameProgress } = await import('../src/game/progress'), { createUi } = await import('../src/ui');
  progress = createGameProgress(ctx, new MemoryStore());
  Object.assign(progress.profile, { nightsWon: won, gold: 500, shards: 9 }); Object.assign(progress, over);
  keys.length = 0; started = []; root = new El('div'); closed = vi.fn(() => ui.show('play'));
  ui = createUi(root as unknown as HTMLElement, ctx, progress, { closePanel: closed, startNight: (n: number) => started.push(n), toVillage: () => undefined, resume: closed } as unknown as GameActions);
}
const text = (sel: string): string => root.querySelector(sel)?.textContent ?? '';
const click = (sel: string): void => { const b = root.querySelector(sel); expect(b, sel).not.toBeNull(); b!.click(); };
beforeEach(() => { El.active = null; });

describe('registre des nuits', () => {
  it('avant la première nuit : serments scellés et expliqués, pas de veille', async () => {
    await open(0); ui.show('nights');
    expect(root.querySelectorAll('.night')).toHaveLength(5);
    expect(text('.oa-strip')).toContain('Tenez la première nuit');
    press('KeyS'); expect(text('h1')).toBe('Registre des nuits');
    press('Digit6'); press('Digit2'); expect(started).toEqual([]);
    press('Digit1'); expect(started).toEqual([1]);
  });
  it('la touche 6 ouvre la veille une fois les cinq nuits tenues', async () => {
    await open(5); ui.show('nights'); press('Digit6');
    expect(started).toEqual([6]);
  });
  it('un serment se règle aux flèches, borné, et la récompense s’annonce', async () => {
    await open(2); ui.show('nights'); press('KeyS');
    const rank = (): number => progress.oaths().find((o) => o.id === 'hate')!.rank, row = root.querySelector('[data-oath="hate"]')!;
    row.focus(); press('ArrowLeft'); expect(rank()).toBe(0);
    for (let i = 0; i < 4; i++) press('ArrowRight');
    expect(rank()).toBe(2); expect(row.getAttribute('aria-valuenow')).toBe('2'); expect(El.active).toBe(row);
    expect(text('.oa-total')).toContain('Ferveur 4'); expect(text('.oa-total')).toContain('or +28 %'); expect(text('.oa-total')).toContain('6 éclats');
    press('Escape'); expect(closed).not.toHaveBeenCalled();
    expect(text('.oa-strip')).toContain('Ferveur 4'); expect(text('.night')).toContain('12 éclats');
    press('KeyS'); press('Digit0'); expect(rank()).toBe(0);
  });
});

describe('équipement', () => {
  it('porter, comparer, améliorer, au clavier comme à la souris', async () => {
    await open(2); progress.profile.gear.push('gants_suie', 'fil_argent'); ui.show('gear'); press('Digit3');
    expect(root.querySelectorAll('.eq-item')).toHaveLength(2);
    click('[data-key="wear:gants_suie"]');
    expect(progress.profile.equipped.mains).toBe('gants_suie');
    expect(El.active?.getAttribute('data-key')).toBe('wear:gants_suie');
    expect(text('.eq-vs')).toContain('Remplace Gants de suie'); expect(root.querySelectorAll('.eq-moved')).toHaveLength(1);
    click('[data-key="forge:gants_suie"]'); expect(progress.gear().items.find((i) => i.id === 'gants_suie')!.level).toBe(2);
    progress.profile.shards = 0; click('[data-key="forge:gants_suie"]'); expect(text('.wares-status')).toContain('Il manque');
  });
  it('annonce le palier d’ensemble gagné ou perdu', async () => {
    const { setShifts } = await import('../src/ui/data');
    await open(2); const p = progress.profile;
    p.gear.push('gants_suie', 'fil_argent', 'tablier_coulee'); p.equipped = { mains: 'gants_suie', torse: 'tablier_coulee' };
    const g = progress.gear(), of = (id: string) => setShifts(g, g.items.find((i) => i.id === id)!);
    expect(of('fil_argent').map((s) => [s.from, s.to, s.tiers.length])).toEqual([[2, 1, 1], [0, 1, 0]]);
    expect(of('gants_suie').map((s) => [s.from, s.to])).toEqual([[2, 1]]);
  });
});

describe('retour à l’écran d’origine', () => {
  const back = async (from: Screen, code: string, over: Screen): Promise<void> => {
    await open(1); ui.show(from); press(code); expect(ui.screen).toBe(over);
    press('Escape'); expect(ui.screen).toBe(from); expect(closed).not.toHaveBeenCalled();
  };
  it('registre, boutique, coffre et pause', async () => {
    await back('nights', 'KeyG', 'gear'); await back('shop', 'KeyG', 'gear'); await back('chest', 'KeyG', 'gear'); await back('pause', 'KeyJ', 'journal');
  });
  it('ouverts depuis le jeu, ils rendent la main', async () => {
    for (const s of ['gear', 'journal'] as const) { await open(1); ui.show('nights'); ui.show('play'); ui.show(s); press('Escape'); expect(closed).toHaveBeenCalledOnce(); expect(ui.screen).toBe('play'); }
  });
});

describe('journal et bilan', () => {
  it('montre la quête à rendre d’abord, avec le lieu', async () => {
    const q = (o: Partial<QuestView>): QuestView => ({ id: 'x', npc: 'maud', title: 'Titre', text: 'Parole', goalText: 'But', count: 0, goal: 3, reward: '25 or', state: 'active', step: 1, steps: 4, ...o });
    await open(1, { quests: () => [q({}), q({ npc: 'lise', state: 'faite', title: 'Vieille' }), q({ npc: 'lise', state: 'prete', title: 'Neuve', count: 3, step: 2 })] });
    ui.show('journal');
    expect(text('.jr-detail')).toContain('Neuve'); expect(text('.jr-detail')).toContain('au tableau'); expect(text('.jr-done')).toContain('Vieille');
    press('Digit1'); expect(text('.jr-detail')).toContain('0 sur 3');
  });
  it('le bilan reste court sans défi et complet avec', async () => {
    await open(5); const base = { won: true, night: 2, time: 60, kills: 40, level: 5, gold: 80, record: false };
    ui.show('report', base); expect(root.querySelectorAll('.entry')).toHaveLength(4);
    ui.show('report', { ...base, heat: 4, heatRecord: true, shards: 18, bestCombo: 23, executions: 2, quests: [{ title: 'Abréger', count: 5, goal: 5, ready: true }] });
    expect(root.querySelectorAll('.entry')).toHaveLength(6); expect(text('.entries')).toContain('2 mises à mort, élan de 23'); expect(text('.re-quests')).toContain('à rendre');
    ui.show('report', { ...base, won: false, night: 6, vigil: 7 }); expect(text('.entries')).toContain('Vagues tenues7');
  });
});
