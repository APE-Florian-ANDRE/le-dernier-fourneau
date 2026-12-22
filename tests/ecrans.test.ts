/** Écrans : registre et serments, équipement, journal, bilan, et retour à l'écran d'origine. DOM réduit au strict nécessaire. */
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ChestLoot, Ctx, Foe, GameActions, Progress, QuestView, Screen, Ui } from '../src/core/types';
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
  // La confirmation de la pause remplace son bouton sur place.
  Object.assign(El.prototype, { replaceWith(this: El, ...l: El[]) { const p = this.parent!; p.replaceChildren(...p.kids.flatMap((k) => (k === this ? l : [k]))); } });
});
afterAll(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

let root: El, ui: Ui, progress: GameProgress, closed: ReturnType<typeof vi.fn>, started: number[], ctx: Ctx, hero: { alive: boolean }, home: ReturnType<typeof vi.fn>;
async function open(won: number, over: Partial<Progress> = {}): Promise<void> {
  const world = fakeWorld(), { createGameProgress } = await import('../src/game/progress'), { createUi } = await import('../src/ui');
  ctx = world.ctx; hero = world.hero; home = vi.fn();
  progress = createGameProgress(ctx, new MemoryStore());
  Object.assign(progress.profile, { nightsWon: won, gold: 500, shards: 9 }); Object.assign(progress, over);
  keys.length = 0; started = []; root = new El('div'); closed = vi.fn(() => ui.show('play'));
  ui = createUi(root as unknown as HTMLElement, ctx, progress, { closePanel: closed, startNight: (n: number) => started.push(n), toVillage: home, resume: closed } as unknown as GameActions);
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
    expect(text('.oa-total')).toContain('Ferveur 4'); expect(text('.oa-total')).toContain('or +28 %'); expect(text('.oa-total')).toContain('jusqu’à 6 éclats à l’aube, selon la nuit');
    press('Escape'); expect(closed).not.toHaveBeenCalled();
    expect(text('.oa-strip')).toContain('Ferveur 4'); expect(text('.oa-strip')).toContain('jusqu’à 6 éclats');
    // 2 + ceil(4 × 1 / 5) + 3 × 4, puis la même ferveur sur la nuit 3.
    expect(text('.night')).toContain('15 éclats à l’aube, dont 12 de record'); expect(root.querySelectorAll('.night')[2]!.textContent).toContain('17 éclats');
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

describe('enchaîner depuis le bilan', () => {
  const won = { won: true, night: 2, time: 60, kills: 40, level: 5, gold: 80, record: false };
  const button = (label: string) => root.querySelectorAll('button').find((b) => b.textContent.startsWith(label));
  it('bilan gagné, registre, Échap ou bouton : retour au même bilan', async () => {
    await open(2); ui.show('report', won);
    expect(El.active?.textContent).toBe('Rentrer à Val-Tison');
    for (const leave of [() => press('Escape'), () => button('Refermer le registre')!.click()]) {
      click('[data-open="nights"]'); expect(ui.screen).toBe('nights');
      press('KeyS'); press('Escape'); expect(ui.screen).toBe('nights');
      leave(); expect(ui.screen).toBe('report'); expect(text('.entries')).toContain('Or rapporté80'); expect(El.active?.getAttribute('data-open')).toBe('nights');
    }
    expect(closed).not.toHaveBeenCalled();
    click('[data-open="nights"]'); press('Digit3'); expect(started).toEqual([3]);
  });
  it('le détour par l’équipement revient au registre, puis au bilan', async () => {
    await open(2); ui.show('report', won); click('[data-open="nights"]'); press('KeyG'); expect(ui.screen).toBe('gear');
    press('Escape'); expect(ui.screen).toBe('nights'); press('Escape'); expect(ui.screen).toBe('report'); expect(closed).not.toHaveBeenCalled();
  });
  it('un registre ouvert ensuite au village ne ramène plus au bilan', async () => {
    await open(2); ui.show('report', won); click('[data-open="nights"]'); ui.show('play'); ui.show('nights'); press('Escape');
    expect(closed).toHaveBeenCalledOnce(); expect(ui.screen).toBe('play');
  });
  it('le registre s’offre après une veille, pas après une nuit perdue', async () => {
    await open(5); ui.show('report', { ...won, won: false, night: 6, vigil: 7 }); expect(root.querySelector('[data-open="nights"]')).not.toBeNull();
    ui.show('report', { ...won, won: false }); expect(root.querySelector('[data-open="nights"]')).toBeNull();
  });
  it('annonce ce qui s’ouvre et les préparatifs gardés ; rien sans ces champs', async () => {
    await open(5); ui.show('report', { ...won, opened: ['serments', 'veille'] });
    expect(text('.re-open')).toContain('Nouveau au registre : les serments. Des nuits plus dures'); expect(text('.re-open')).toContain('la veille sans fin.');
    ui.show('report', { ...won, won: false, prepared: true }); expect(text('.re-kept')).toContain('si vous repartez aussitôt'); expect(root.querySelector('.re-open')).toBeNull();
    ui.show('report', { ...won, prepared: true }); expect(root.querySelector('.re-kept')).toBeNull();
    ui.show('report', { ...won, won: false }); expect(root.querySelector('.re-kept')).toBeNull();
  });
});

describe('coffre', () => {
  const loot = (o: Partial<ChestLoot> = {}): ChestLoot => ({ id: 'fil_argent', name: 'Fil', text: 'Texte', rarity: 'rare', slot: 'mains', ...o });
  /** Le coffre donne toujours cette pièce, rangée comme le ferait la progression. */
  const chest = async (l: ChestLoot, worn: string | null, data?: unknown): Promise<void> => {
    await open(1, { openChest: () => { if (!l.shards) { progress.profile.gear.push(l.id); progress.profile.equipped.mains ??= l.id; } return l; } });
    if (worn) { progress.profile.gear.push(worn); progress.profile.equipped.mains = worn; }
    ui.show('chest', data);
  };
  const unlock = async (): Promise<void> => { root.querySelector('.ink')!.click(); await vi.waitFor(() => expect(text('h2')).toBe('Fil')); };
  it('une pièce rangée se porte à la touche P', async () => {
    await chest(loot(), 'gants_suie'); press('KeyP'); expect(progress.profile.equipped.mains).toBe('gants_suie');
    await unlock(); expect(text('.ch-fate')).toContain('Rangée : vous portez Gants de suie');
    press('KeyP'); expect(progress.profile.equipped.mains).toBe('fil_argent'); expect(text('.ch-fate')).toMatch(/^Portée : /);
    // Un second appui ne la retire pas.
    press('KeyP'); expect(progress.profile.equipped.mains).toBe('fil_argent');
  });
  it('ou à la souris ; emplacement libre : portée aussitôt ; doublon : rien', async () => {
    await chest(loot(), 'gants_suie'); await unlock(); click('.ch-fate button'); expect(progress.profile.equipped.mains).toBe('fil_argent');
    await chest(loot(), null); await unlock(); expect(text('.ch-fate')).toBe('Portée aussitôt');
    await chest(loot({ shards: 2 }), 'fil_argent'); await unlock(); expect(root.querySelector('.ch-fate')).toBeNull();
  });
  it('compte les pièces trouvées, puis dit que la collection est complète', async () => {
    const pool = ['gants_suie', 'fil_argent'];
    await chest(loot(), 'gants_suie', { pool }); expect(text('.page-h')).toContain('Pièces trouvées : 1 sur 2'); expect(text('.loot')).toContain('On ne sait pas');
    await unlock(); expect(text('.page-h')).toContain('Pièces trouvées : 2 sur 2');
    ui.show('chest', { pool }); expect(text('.loot')).toContain('Vous avez tout trouvé'); expect(text('.loot')).not.toContain('On ne sait pas');
    ui.show('chest'); expect(text('.page-h')).not.toContain('Pièces trouvées'); expect(text('.loot')).toContain('On ne sait pas');
  });
});

describe('pause', () => {
  const exit = () => root.querySelectorAll('.gate').at(-1)!;
  const start = (name = 'Neige rouge'): void => { ui.show('play'); ctx.bus.emit('night:start', { name, intro: '' }); };
  const fall = (): void => ctx.bus.emit('foe:death', { foe: { kind: 'sonneur' } as Foe, point: ctx.player().position });
  it('la nuit tenue, la sortie mène au bilan sans confirmation', async () => {
    for (const held of [() => ctx.bus.emit('night:dawn', {}), fall]) {
      await open(1); start(); held(); ui.show('pause'); expect(exit().textContent).toBe('Voir le bilanLa nuit est tenue');
      exit().click(); expect(home).toHaveBeenCalledOnce();
      start(); ui.show('pause'); expect(exit().textContent).toContain('Rentrer à Val-Tison');
    }
  });
  it('Vorgar abattu en veille, ou après la mort du héros, ne tient pas la nuit', async () => {
    await open(5); start('La veille sans fin'); fall(); ui.show('pause'); expect(exit().textContent).toContain('Achever la veille');
    start(); hero.alive = false; fall(); ui.show('pause'); expect(exit().textContent).toContain('Rentrer à Val-Tison');
  });
  it('aube pendant la relève : une fois le héros debout, la nuit est tenue', async () => {
    await open(1); start(); hero.alive = false; ctx.bus.emit('night:dawn', {}); ui.show('pause'); expect(exit().textContent).toContain('Rentrer à Val-Tison');
    hero.alive = true; ui.show('pause'); expect(exit().textContent).toBe('Voir le bilanLa nuit est tenue');
  });
  it('un abandon trop tôt prévient pour les quêtes, seulement s’il y en a une', async () => {
    const ask = (): string => { ui.show('pause'); exit().click(); return text('.spine'); }, warn = 'Moins de dix Sourds abattus : vos quêtes n’avanceront pas.';
    await open(1); start(); expect(ask()).not.toContain(warn); expect(home).not.toHaveBeenCalled();
    const q = progress.quests().find((x) => x.state === 'offerte')!; expect(progress.acceptQuest(q.id)).toBe(true);
    expect(ask()).toContain(warn); progress.run.kills = 10; expect(ask()).not.toContain(warn);
  });
});
