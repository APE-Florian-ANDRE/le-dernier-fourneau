/** Écrans : registre et serments, équipement, journal, bilan, et retour à l'écran d'origine. DOM réduit au strict nécessaire. */
// @ts-expect-error — les types de Node ne sont pas installés ; vitest, lui, tourne bien dans Node.
import { readFileSync, statSync } from 'node:fs';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Tale } from '../src/game/tale';
import type { ChestLoot, Ctx, Foe, GameActions, Progress, QuestView, Screen, Ui } from '../src/core/types';
import type { GameProgress } from '../src/game/progress';
import { fakeWorld, MemoryStore } from './aide';
import { El, fakeDocument, type Fn } from './fauxdom';

vi.mock('../src/ui/hud', () => ({ Hud: class { el = document.createElement('div'); guide = { cardsNote: () => null }; setPlace(): void { /* rien */ } update(): void { /* rien */ } } }));

const keys: Fn[] = [], press = (code: string): void => { for (const f of keys) f({ code, preventDefault: () => undefined }); };
/** Réglage « mouvement réduit » du système, et observateurs posés par les écrans. */
const motion = { matches: true }, watchers = new Set<Fn>();
beforeAll(() => {
  vi.stubGlobal('MutationObserver', class { constructor(private f: Fn) {} observe(): void { watchers.add(this.f); } disconnect(): void { watchers.delete(this.f); } });
  Object.defineProperties(El.prototype, { parentNode: { get(this: El) { return this.parent; }, configurable: true }, isConnected: { get(this: El) { let e: El = this; while (e.parent) e = e.parent; return e === root; }, configurable: true } });
  vi.stubGlobal('window', { matchMedia: () => motion, addEventListener: (_: string, f: Fn) => keys.push(f) });
  vi.stubGlobal('document', fakeDocument());
  for (const k of ['Element', 'HTMLElement', 'HTMLInputElement']) vi.stubGlobal(k, k === 'HTMLInputElement' ? class {} : El);
  // Champs et boutons du salon.
  Object.assign(El.prototype, { select: () => undefined, value: '' });
  vi.stubGlobal('CSS', { escape: (s: string) => s });
  // La confirmation de la pause remplace son bouton sur place.
  Object.assign(El.prototype, { replaceWith(this: El, ...l: El[]) { const p = this.parent!; p.replaceChildren(...p.kids.flatMap((k) => (k === this ? l : [k]))); } });
});
afterAll(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

let root: El, ui: Ui, progress: GameProgress, closed: ReturnType<typeof vi.fn>, started: number[], ctx: Ctx, hero: { alive: boolean }, home: ReturnType<typeof vi.fn>;
async function open(won: number, over: Partial<Progress> = {}, acts: Partial<GameActions> = {}): Promise<void> {
  const world = fakeWorld(), { createGameProgress } = await import('../src/game/progress'), { createUi } = await import('../src/ui');
  await (await import('../src/ui/registry')).loadScreens();
  ctx = world.ctx; hero = world.hero; home = vi.fn();
  progress = createGameProgress(ctx, new MemoryStore());
  Object.assign(progress.profile, { nightsWon: won, gold: 500, shards: 9 }); Object.assign(progress, over);
  keys.length = 0; started = []; root = new El('div'); closed = vi.fn(() => ui.show('play'));
  ui = createUi(root as unknown as HTMLElement, ctx, progress, { closePanel: closed, startNight: (n: number) => started.push(n), toVillage: home, resume: closed, ...acts } as unknown as GameActions);
}
const text = (sel: string): string => root.querySelector(sel)?.textContent ?? '';
const click = (sel: string): void => { const b = root.querySelector(sel); expect(b, sel).not.toBeNull(); b!.click(); };
beforeEach(() => { El.active = null; });

describe('l’arme à l’ordre', () => {
  it('s’offre, reçoit un signal, en change, puis se libère ; rien ne se touche pendant la nuit', async () => {
    await open(3); const p = progress.profile, bar = (): El => root.querySelectorAll('[data-ordre]').at(-1)!, tap = (sel: string): void => { const b = bar().querySelector(sel); expect(b, sel).not.toBeNull(); b!.click(); }, again = (): void => { ui.show('play'); ui.show('maitrise'); };
    p.hero = 'oric'; again(); expect(bar().hidden).toBe(true); p.ordres.oric = { n: { chaines: 24, javelots: 4 } }; const lv = ctx.level(); ctx.level = () => Object.assign(Object.create(lv) as typeof lv, { id: 'village' }); again();
    expect(bar().textContent).toContain('Une arme de l’arsenal vous connaît : Chaînes ardentes'); tap('[data-signal="esquive"]'); expect(p.ordres.oric).toMatchObject({ on: 'chaines', by: 'esquive' }); expect(bar().textContent).toContain('Arme à l’ordre');
    tap('[data-signal="parade"]'); expect(p.ordres.oric).toMatchObject({ on: 'chaines', by: 'parade' }); tap('[data-free]'); expect(p.ordres.oric).toEqual({ n: { chaines: 24, javelots: 4 } });
  });
  it('sa carte dit quel geste elle attend', async () => {
    await open(3); ui.show('cards', { cards: [{ kind: 'weapon', id: 'javelots', name: 'Javelots', text: 'x', level: 1, lastSlot: false, signal: 'mort' }] }); expect(text('.plate')).toContain('Elle attend que votre arme abatte un Sourd.');
  });
});

describe('le corps', () => {
  it('deux choix et une confirmation ; on peut changer d’avis ; ensuite la ligne le dit', async () => {
    await open(3); const p = progress.profile, bar = (): El => root.querySelectorAll('[data-corps]').at(-1)!, press1 = (id: string): void => { const b = bar().querySelector(`[data-attr="${id}"]`); expect(b, id).not.toBeNull(); b!.click(); }, again = (): void => { ui.show('play'); ui.show('maitrise'); };
    p.hero = 'oric'; again(); expect(bar().hidden).toBe(true); p.held.oric = 25; again(); expect(bar().hidden).toBe(true); const lv = ctx.level(); ctx.level = () => Object.assign(Object.create(lv) as typeof lv, { id: 'village' }); again(); expect(bar().textContent).toContain('Votre corps change');
    press1('bras'); expect(bar().textContent).toContain('Renforcé deux fois, il ouvrirait une aptitude.'); expect(bar().querySelector('[data-attr="bras"]')).toBeNull(); press1('reprendre'); press1('bras'); press1('pied'); expect(p.corps).toEqual({}); press1('garder'); expect(p.corps.oric).toEqual([['bras', 'pied']]);
    expect(bar().querySelector('[data-attr="pied"]')).toBeNull(); press1('bras'); expect(bar().textContent).toContain('Il s’ouvre une aptitude.'); press1('garde'); press1('garder'); expect(bar().textContent).toContain('Bras +2'); expect(bar().textContent).toContain('Geste qui pèse'); expect(bar().querySelector('button')).toBeNull();
  });
});
describe('élan qui change', () => {
  it('s’offre au village, se prend, se rend, et le bilan l’annonce', async () => {
    await open(3); const p = progress.profile, bar = (): El => root.querySelectorAll('[data-elan]').at(-1)!, again = (): void => { ui.show('play'); ui.show('maitrise'); }; p.hero = 'oric'; again(); expect(bar().hidden).toBe(true);
    const lv = ctx.level(); ctx.level = () => Object.assign(Object.create(lv) as typeof lv, { id: 'village' }); p.elans.oric = { n: { sang: 30 } }; again(); expect(bar().textContent).toContain('Votre élan prend un tour : L’élan têtu'); bar().querySelector('button')!.click(); expect(p.elans.oric!.on).toBe('sang'); expect(bar().querySelector('button')!.textContent).toBe('S’en défaire');
    p.elans.oric!.n = { sommet: 30 }; again(); expect(bar().textContent).toContain('Il remplacerait celui que vous avez.'); bar().querySelector('button')!.click(); expect(p.elans.oric!.on).toBe('sommet'); bar().querySelector('button')!.click(); expect(p.elans.oric!.on).toBeUndefined();
    ui.show('report', { won: true, night: 2, time: 300, kills: 50, level: 9, gold: 70, record: false, hint: '', elan: 'attente' } as never); expect(root.textContent).toContain('Élan : L’élan patient.');
  });
});
describe('accent de la compétence', () => {
  it('offert dans la maîtrise, pris, remplacé, rendu ; rien pendant une nuit ; le bilan le nomme', async () => {
    await open(3); const p = progress.profile, bar = (): El => root.querySelectorAll('[data-accent]').at(-1)!, press1 = (): void => bar().querySelector('button')!.click(); p.hero = 'oric'; ui.show('maitrise'); expect(bar().hidden).toBe(true);
    p.accents.oric = { n: { foule: 20 } }; ui.show('play'); ui.show('maitrise'); expect(bar().hidden).toBe(true); const lv = ctx.level(); ctx.level = () => Object.assign(Object.create(lv) as typeof lv, { id: 'village' }); ui.show('play'); ui.show('maitrise'); expect(bar().textContent).toContain('Votre compétence prend un accent : L’onde large'); press1(); expect(p.accents.oric!.on).toBe('foule'); expect(bar().querySelector('button')!.textContent).toBe('S’en défaire');
    p.accents.oric!.n = { peine: 40 }; ui.show('play'); ui.show('maitrise'); expect(bar().textContent).toContain('Il remplacerait celui que vous avez.'); press1(); expect(p.accents.oric!.on).toBe('peine'); press1(); expect(p.accents.oric!.on).toBeUndefined();
    ui.show('report', { won: true, night: 2, time: 300, kills: 50, level: 9, gold: 70, record: false, hint: '', accent: 'entree' } as never); expect(root.textContent).toContain('Accent : L’onde lourde.');
  });
});

describe('registre des nuits', () => {
  it('l’expédition : au registre après quatre nuits, trois feux nommés ; son bilan ne propose pas de la retenter', async () => {
    await open(3); ui.show('nights'); press('KeyX'); expect(started).toEqual([]);
    await open(4); ui.show('nights'); expect(root.textContent).toContain('L’expédition.'); press('KeyX'); expect(started).toEqual([8]);
    ui.show('report', { won: false, night: 8, time: 300, kills: 50, level: 9, gold: 70, record: false, hint: '', trip: { held: 1, of: 3 }, onFoot: true } as never); expect(text('.entries')).toContain('Feux tenus'); expect(root.textContent).not.toContain('Retenter');
  });
  it('un choix obligé ne se referme pas par Échap', async () => {
    await open(4); const pick = vi.fn(); ui.show('dialog', { speaker: 'Le feu', text: 'Bon.', choices: ['Un', 'Deux'], onChoice: pick, must: true }); press('Escape'); expect(ui.screen).toBe('dialog'); expect(pick).not.toHaveBeenCalled();
  });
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
    expect(text('.oa-total')).toContain('Ferveur 4'); expect(text('.oa-total')).toContain('or +28 %'); expect(text('.oa-total')).toContain('jusqu’à 17 éclats à l’aube, dont 12 de record');
    press('Escape'); expect(closed).not.toHaveBeenCalled();
    expect(text('.oa-strip')).toContain('Ferveur 4'); expect(text('.oa-strip')).toContain('jusqu’à 17 éclats à l’aube, dont 12 de record');
    // 2 + ceil(4 × 1 / 5) + 3 × 4, puis la même ferveur sur la nuit 3.
    expect(text('.night')).toContain('15 éclats à l’aube, dont 12 de record'); expect(root.querySelectorAll('.night')[2]!.textContent).toContain('17 éclats');
    press('KeyS'); press('Digit0'); expect(rank()).toBe(0);
  });
  it('l’encart et la page Serments disent le plus grand chiffre des lignes', async () => {
    const seen = new Set<string>();
    for (const won of [0, 1, 2, 4, 5]) for (const best of [{}, { 1: 3, 2: 9 }, { 1: 30, 2: 30, 3: 30, 4: 30, 5: 30 }] as Record<number, number>[]) {
      // Une nuit ouverte : les serments sont scellés avant la première, on les ouvre pour l'essai.
      await open(won, won ? {} : { unlocked: ((id: string) => id === 'serments') as Progress['unlocked'] }); Object.assign(progress.profile.heatBest, best);
      ui.show('nights'); press('KeyS');
      for (const [id, rank] of [['fonte', 1], ['fonte', 3], ['hate', 2]] as const) {
        const row = root.querySelector(`[data-oath="${id}"]`)!; row.focus();
        while (progress.oaths().find((o) => o.id === id)!.rank < rank) press('ArrowRight');
        const total = text('.oa-total'), said = /jusqu’à (\d+ éclats? à l’aube(?:, dont \d+ de record)?)/.exec(total)![1]!;
        expect(text('.oa-view').match(/de record/g)?.length ?? 0).toBeLessThanOrEqual(1);
        press('Escape'); const pays = root.querySelectorAll('.oa-pay').map((e) => e.textContent), top = Math.max(...pays.map((t) => parseInt(t, 10)));
        expect(pays).toHaveLength(Math.min(5, won + 1)); expect(parseInt(said, 10), `${won} ${JSON.stringify(best)}`).toBe(top);
        expect(pays.some((t) => t === said || t.startsWith(`${said}, ferveur record`)), said).toBe(true); expect(text('.oa-strip')).toContain(`jusqu’à ${said}. `);
        seen.add(said); press('KeyS');
      }
    }
    expect(seen).toContain('30 éclats à l’aube, dont 21 de record'); expect(seen).toContain('9 éclats à l’aube');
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
  it('chaque ensemble dit son compte et son palier, son détail reste lié à la ligne', async () => {
    await open(2); const p = progress.profile; p.gear.push('gants_suie', 'tablier_coulee'); p.equipped = { mains: 'gants_suie', torse: 'tablier_coulee' };
    ui.show('gear'); const lines = root.querySelectorAll('.eq-set-l'); expect(lines).toHaveLength(3);
    expect(lines.map((l) => l.textContent).filter((t) => t.includes('2 sur 3Palier 1 actif'))).toHaveLength(1); expect(lines.filter((l) => l.textContent.includes('Aucun palier'))).toHaveLength(2);
    for (const l of lines) { const id = l.getAttribute('aria-describedby'); expect(root.querySelectorAll('.eq-set-d').find((d) => d.getAttribute('id') === id)!.querySelectorAll('p')).toHaveLength(2); l.click(); expect(El.active).toBe(l); }
  });
  it('les images sont relatives à la page, muettes, et sous le plafond de poids', async () => {
    await open(2); const seen: El[] = []; for (const s of ['gear', 'chest'] as const) { ui.show(s); seen.push(...root.querySelectorAll('.host img')); }
    expect(seen).toHaveLength(4);
    for (const i of seen) { const src = i.getAttribute('src')!; expect(src).toMatch(/^images\/\w+\.webp$/); expect(i.getAttribute('alt')).toBe(''); const kb = statSync(`public/${src}`).size / 1024; expect(kb).toBeGreaterThan(1); expect(kb).toBeLessThan(250); }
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
  it('le portrait : la touche P, les quatre héros, ce qui manque, et le retour', async () => {
    await open(2); progress.profile.plis = { brenna: { n: {}, on: 'parade' } }; progress.setHero('brenna'); ui.show('journal'); press('KeyP'); expect(root.querySelectorAll('[data-mark]')).toHaveLength(1); expect(text('.po-count')).toContain('Une seule trace'); expect(text('.jr-detail')).toContain('Ce qui peut encore arriver');
    click('[data-face="oric"]'); expect(root.querySelectorAll('[data-mark]')).toHaveLength(0); expect(text('.po-count')).toContain('blanche'); expect(progress.profile.hero).toBe('brenna'); click('[data-back]'); expect(root.querySelector('[data-portrait]')).not.toBeNull(); click('[data-portrait]'); expect(root.querySelectorAll('[data-mark]')).toHaveLength(1);
  });
  it('montre la quête à rendre d’abord, avec le lieu', async () => {
    const q = (o: Partial<QuestView>): QuestView => ({ id: 'x', npc: 'maud', title: 'Titre', text: 'Parole', goalText: 'But', count: 0, goal: 3, reward: '25 or', state: 'active', step: 1, steps: 4, ...o });
    await open(1, { quests: () => [q({}), q({ npc: 'lise', state: 'faite', title: 'Vieille' }), q({ npc: 'lise', state: 'prete', title: 'Neuve', count: 3, step: 2 })] });
    ui.show('journal');
    expect(text('.jr-detail')).toContain('Neuve'); expect(text('.jr-detail')).toContain('au tableau'); expect(text('.jr-done')).toContain('Vieille');
    press('Digit1'); expect(text('.jr-detail')).toContain('0 sur 3');
  });
  it('une aventure nommée se referme en deux appuis, puis se relit parmi les autres hivers', async () => {
    const story = { name: 'La Main', told: 'Pourquoi.', voices: [{ who: 'lise' as const, text: 'Ce que Lise a vu.' }] }, turnPage = vi.fn(() => true);
    await open(5, { legend: () => story, past: () => [{ ...story, name: 'L’Autre', hero: 'oric', saison: 'Le grand gel' }], turnPage }); Object.defineProperty(progress, 'pageDue', { value: true }); ctx.level = () => ({ ...fakeWorld().ctx.level(), id: 'village' });
    ui.show('journal'); press('KeyA'); click('[data-winter]'); expect(text('.jr-detail')).toContain('L’Autre'); expect(text('.jr-detail')).toContain('Le grand gel. Pourquoi.'); expect(text('.jr-detail')).toContain('Ce que Lise a vu.'); click('[data-back]');
    click('[data-page]'); click('[data-keep="affaires"]'); expect(turnPage).not.toHaveBeenCalled(); click('[data-keep="mains"]'); expect(turnPage).not.toHaveBeenCalled(); click('[data-keep="mains"]'); expect(turnPage).toHaveBeenCalledWith('mains'); expect(home).toHaveBeenCalledOnce();
  });
  it('le bilan reste court sans défi et complet avec', async () => {
    await open(5); const base = { won: true, night: 2, time: 60, kills: 40, level: 5, gold: 80, record: false };
    ui.show('report', base); expect(root.querySelectorAll('.entry')).toHaveLength(4);
    ui.show('report', { ...base, heat: 4, heatRecord: true, shards: 18, bestCombo: 23, executions: 2, quests: [{ title: 'Abréger', count: 5, goal: 5, ready: true }] });
    expect(root.querySelectorAll('.entry')).toHaveLength(6); expect(text('.entries')).toContain('2 mises à mort, élan de 23'); expect(text('.re-quests')).toContain('à rendre');
    ui.show('report', { ...base, won: false, night: 6, vigil: 7 }); expect(text('.entries')).toContain('Vagues tenues7');
  });
  it('le carnet nomme les trois pires assaillants et les défenses ; absent sans combat', async () => {
    await open(2); const base = { won: false, night: 2, time: 60, kills: 40, level: 5, gold: 80, record: false };
    ui.show('report', base); expect(root.querySelector('.re-notes')).toBeNull();
    ui.show('report', { ...base, notes: { wounds: [{ kind: 'piocheur', lost: 64 }, { kind: 'rodeur', lost: 31 }, { kind: null, lost: 9 }, { kind: 'enclume', lost: 2 }], blocked: 12, wrongSide: 3, parried: 4, dodged: 9, perfect: 1 } });
    const t = text('.re-notes'); expect(t).toContain('Piocheur64 PV'); expect(t).toContain('Autre9 PV'); expect(t).not.toContain('Porte-enclume'); expect(t).toContain('Parades4'); expect(t).toContain('12, 3 du mauvais côté'); expect(t).toContain('9, 1 parfaite');
    ui.show('report', { ...base, notes: { wounds: [], blocked: 1, wrongSide: 0, parried: 0, dodged: 0, perfect: 0 } }); expect(text('.re-notes')).toContain('Pas une blessure');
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
  it('le défi du jour : absent avant la nuit 3, puis au registre et au bilan', async () => {
    await open(2); ui.show('nights'); expect(root.querySelector('.oa-daily')).toBeNull(); press('KeyJ'); expect(started).toEqual([]);
    await open(3); ui.show('nights'); expect(text('.oa-daily')).toContain('60 or et 3 éclats'); press('KeyJ'); expect(started).toEqual([7]);
    const r = { won: true, night: 2, time: 90, kills: 5, level: 3, gold: 100, record: true, daily: { tries: 2, waves: 6, gold: 60, shards: 3 } };
    ui.show('report', r); expect(text('.page-h')).toContain('Défi du jour, '); expect(text('.entries')).toContain('+60 or'); expect(text('.entries')).toContain('meilleur temps du jour');
    ui.show('report', { ...r, won: false, record: false, daily: { tries: 3, waves: 1, gold: 0, shards: 0 } }); expect(text('.entries')).toContain('1 vague tenue'); (root.querySelector('.page-f .strong') as unknown as { click(): void }).click(); expect(started).toEqual([7, 7]);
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
  it('la parole d’Anselin : une seconde pièce, que l’on peut prendre à la place', async () => {
    let swaps = 0; const two = loot({ other: { name: 'Gants', text: 'Autre texte', rarity: 'précieux', slot: 'mains' } });
    await open(1, { openChest: () => two, swapChest: () => { swaps++; return loot({ name: 'Gants' }); } }); ui.show('chest', { loot: two }); expect(text('.ch-other')).toContain('précieuse'); expect(text('.ch-other')).toContain('Autre texte');
    (root.querySelector('.ch-other .ink') as unknown as { click(): void }).click(); expect(swaps).toBe(1); expect(text('.loot h2')).toBe('Gants'); expect(root.querySelector('.ch-other')).toBeNull();
  });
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
  describe('jamais muet', () => {
    const paid = (): number => 500 - progress.profile.gold, button = (label: string) => root.querySelectorAll('button').find((b) => b.textContent.startsWith(label))!;
    let calls = 0;
    const paying = async (still: boolean): Promise<void> => {
      vi.useFakeTimers(); motion.matches = still; calls = 0; watchers.clear();
      await open(1, { openChest: () => { calls++; progress.profile.gold -= 45; return loot({ shards: 1 }); }, chestPrice: () => 45 }); ui.show('chest');
    };
    afterEach(() => { vi.useRealTimers(); motion.matches = true; });
    for (const still of [false, true]) for (const [how, act] of [['Échap', () => press('Escape')], ['Partir', () => button('Partir').click()]] as const) {
      it(`ouvrir puis ${how} : la pièce, puis la sortie${still ? ' (mouvement réduit)' : ''}`, async () => {
        await paying(still); root.querySelector('.ink')!.click(); expect(text('h2')).toBe(still ? 'Fil' : ''); vi.advanceTimersByTime(100);
        act(); expect(text('h2')).toBe('Fil'); expect(closed).not.toHaveBeenCalled(); expect(ui.screen).toBe('chest');
        expect(vi.getTimerCount()).toBe(0); expect(watchers.size).toBe(0); expect([calls, paid()]).toEqual([1, 45]);
        act(); expect(closed).toHaveBeenCalledOnce(); expect([calls, paid()]).toEqual([1, 45]);
      });
    }
    it('un second clic sur « Ouvrir » révèle sans payer ; le suivant ouvre un autre coffre', async () => {
      await paying(false); const b = root.querySelector('.ink')!; b.click(); b.click(); expect(text('h2')).toBe('Fil'); expect([calls, paid()]).toEqual([1, 45]);
      const first = root.querySelector('h2'); vi.advanceTimersByTime(2000); expect(root.querySelector('h2')).toBe(first);
      b.click(); expect([calls, paid()]).toEqual([2, 90]); expect(text('h2')).toBe(''); vi.advanceTimersByTime(620); expect(text('h2')).toBe('Fil');
    });
    it('un appui juste après la révélation ne ferme ni ne paie ; passé ce délai, tout est normal', async () => {
      await paying(false); const b = root.querySelector('.ink')!; b.click(); vi.advanceTimersByTime(640); b.click(); expect([calls, text('h2')]).toEqual([1, 'Fil']);
      vi.advanceTimersByTime(400); press('Escape'); expect(closed).toHaveBeenCalledOnce();
    });
    it('écran retiré pendant l’attente : plus aucune minuterie, et rien ne se révèle', async () => {
      await paying(false); root.querySelector('.ink')!.click(); const gone = root.querySelector('.chest-page')!; expect([vi.getTimerCount(), watchers.size]).toEqual([1, 1]);
      ui.show('play'); for (const f of [...watchers]) f([]); expect([vi.getTimerCount(), watchers.size]).toEqual([0, 0]);
      vi.advanceTimersByTime(2000); expect(gone.querySelector('h2')).toBeNull(); expect(calls).toBe(1);
    });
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
  it('ils s’en vont : la nuit est tenue ; rappelés, partir coûte la moitié de l’or, puis plus rien', async () => {
    await open(1); start(); const now = (state: 'offre' | 'prise'): string => { ctx.bus.emit('night:recall', { state }); ui.show('pause'); return exit().textContent!; };
    expect(now('offre')).toBe('Voir le bilanLa nuit est tenue'); expect(now('prise')).toBe('Voir le bilanLa nuit est tenue, mais la moitié de l’or est perdue');
    ctx.bus.emit('wave:end', { index: 6 }); ui.show('pause'); expect(exit().textContent).toBe('Voir le bilanLa nuit est tenue'); start(); ui.show('pause'); expect(exit().textContent).toContain('Rentrer à Val-Tison');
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

describe('lancement et chargement', () => {
  const ticks = (n: number): void => { for (let i = 0; i < n; i++) ui.update(0.016); };
  let now = 0;
  beforeEach(() => { now = 1000; vi.spyOn(performance, 'now').mockImplementation(() => now); });
  afterEach(() => { vi.mocked(performance.now).mockRestore(); motion.matches = true; });
  it('le nom se coule d’abord, puis le titre ; une seule fois', async () => {
    motion.matches = false; await open(1); ui.show('title'); ui.setLoading(0.3); ticks(1); expect(ui.screen).toBe('launch');
    expect(root.querySelector('.loading')!.classes).not.toContain('on'); expect(text('.ld-foot')).toContain('30 %');
    ui.show('title'); ui.setLoading(null); ticks(2); expect(ui.screen).toBe('launch');
    now += 2499; ticks(1); expect(ui.screen).toBe('launch'); now += 2; ticks(1); expect(ui.screen).toBe('title'); expect(text('.gate')).toContain('Reprendre');
    ui.show('play'); ui.show('title'); expect(ui.screen).toBe('title');
  });
  it('une touche passe la mise en scène, jamais le chargement', async () => {
    motion.matches = false; await open(1); ui.show('title'); ui.setLoading(0.3); ticks(1); press('ShiftLeft'); press('KeyA'); ticks(1); expect(ui.screen).toBe('launch');
    ui.setLoading(1); ticks(1); expect(text('.ld-foot')).toContain('99 %'); ui.setLoading(null); ticks(1); expect(ui.screen).toBe('title');
  });
  it('chaque lieu a sa gravure et ses conseils, l’avancement est le vrai et 100 % n’attend jamais', async () => {
    await open(1); const box = root.querySelector('.loading')!;
    ui.setLoading(0.05); expect(box.querySelector('img')!.getAttribute('src')).toBe('images/ecrans/village.webp');
    ui.setLoading(1); expect(box.getAttribute('aria-valuenow')).toBe('99'); press('Digit1'); expect(started).toEqual([]);
    ui.setLoading(null); expect(box.classes).not.toContain('on');
    ui.show('nights'); press('Digit2'); expect(started).toEqual([2]); ui.setLoading(0.6);
    expect(box.querySelector('img')!.getAttribute('src')).toBe('images/ecrans/nuit.webp'); expect(text('.ld-line')).toBe('Nuit 2 : Neige rouge'); expect(text('.loading .ld-foot')).toContain('Le décor se monte60 %');
    const tip = text('.ld-tip'); ui.update(8); expect(text('.ld-tip')).not.toBe(tip);
  });
  it('les images des écrans existent et restent légères', async () => {
    const { PLACES } = await import('../src/ui/loading'), { scenery } = await import('../src/ui/data');
    for (const p of [...Object.values(PLACES).map((x) => x.image), 'brenna', 'oric', 'sifa'] as const) { const kb = statSync(`public/${scenery(p)}`).size / 1024; expect(kb).toBeGreaterThan(5); expect(kb).toBeLessThan(150); }
  });
});

describe('titre', () => {
  it('l’arène passe par le village ; quitter n’existe que sur le bureau', async () => {
    await open(1); ui.show('title'); ui.update(0); vi.spyOn(performance, 'now').mockReturnValue(9e9); ui.update(0); vi.mocked(performance.now).mockRestore(); expect(ui.screen).toBe('title');
    const gates = (): string[] => root.querySelectorAll('.gate').map((b) => b.textContent); expect(gates().join()).not.toContain('Quitter');
    const used: string[] = []; ctx.bus.on('interact:use', (e) => used.push(e.id));
    Object.assign(ctx.level(), { id: 'village' });
    root.querySelectorAll('.gate').find((b) => b.textContent.startsWith('Descendre'))!.click(); expect(home).toHaveBeenCalledOnce(); expect(used).toEqual([]);
    ui.show('play'); expect(used).toEqual(['arene']); ui.show('play'); expect(used).toHaveLength(1);
  });
  it('sur le bureau, quitter sauvegarde puis ferme', async () => {
    const quitter = vi.fn(); Object.assign(window, { bureau: { quitter, pret: vi.fn(), pleinEcran: vi.fn() } });
    try {
      await open(1); const kept = vi.spyOn(progress, 'save'); ui.show('settings'); ui.show('title'); vi.spyOn(performance, 'now').mockReturnValueOnce(1).mockReturnValue(9e9); ui.update(0); ui.update(0); vi.mocked(performance.now).mockRestore();
      root.querySelectorAll('.gate').at(-1)!.click(); expect(kept).toHaveBeenCalled(); expect(quitter).toHaveBeenCalledOnce();
    } finally { delete (window as { bureau?: unknown }).bureau; }
  });
});

describe('changer de héros sur place', () => {
  it('depuis le registre : le héros change, sans voyage, et l’on y revient', async () => {
    await open(2); ui.show('nights'); press('KeyH'); expect(ui.screen).toBe('hero'); press('Digit3');
    expect(progress.profile.hero).toBe('sifa'); expect(ui.screen).toBe('nights'); expect(text('[data-open="hero"]')).toContain('Sifa'); expect(home).not.toHaveBeenCalled();
    press('KeyH'); press('Escape'); expect(ui.screen).toBe('nights'); expect(progress.profile.hero).toBe('sifa');
  });
});

describe('arène', () => {
  const rival = (id: string, o: object = {}) => ({ id, name: id, title: 'Titre', hero: 'oric', rank: 1, line: 'Phrase', beaten: false, open: true, reward: '40 or', ...o });
  const calls: unknown[][] = []; let net = { net: 'ferme', code: null as string | null, ping: 0, mode: null };
  let again: object | null = null;
  let door = { open: false, need: 3, won: 0, prize: '160 or' };
  const pit = async (server = 'wss://duel.exemple.fr'): Promise<void> => {
    calls.length = 0; net = { net: 'ferme', code: null, ping: 0, mode: null };
    const log = (k: string) => (...a: unknown[]): void => { calls.push([k, ...a]); };
    await open(1, {}, { arena: { rivals: () => [rival('un', { beaten: true }), rival('deux'), rival('trois', { open: false })], state: () => net, last: () => null, fight: log('fight'), online: log('online'), cancel: log('cancel'), rematch: log('rematch'), leave: log('leave'), cup: () => door, grudge: () => again, stake: log('stake'), refuse: log('refuse'), enterCup: log('enterCup'), temper: log('temper') } as unknown as GameActions['arena'], applySettings: (s) => Object.assign(ctx.settings, s) });
    ctx.settings.server = server;
  };
  const wait = (): void => ui.update(0.25);
  it('la botte apprise se lit dans la maîtrise, avec son prix, et nulle part sans elle', async () => {
    await open(3); const p = progress.profile, bar = (): El => root.querySelectorAll('[data-botte]').at(-1)!; p.hero = 'brenna'; p.bottes = {}; ui.show('maitrise'); expect(bar().hidden).toBe(true);
    p.bottes = { brenna: 'gaspard' }; ui.show('play'); ui.show('maitrise'); expect(bar().hidden).toBe(false); expect(bar().textContent).toContain('Botte : La seconde trempe'); expect(bar().textContent).toContain('Le souffle revient 4 % moins vite'); p.bottes = {};
  });
  it('la frappe s’offre, se prend et se rend dans la maîtrise ; le bilan l’annonce', async () => {
    await open(3); const p = progress.profile, bar = (): El => root.querySelectorAll('[data-frappe]').at(-1)!, again = (): void => { ui.show('play'); ui.show('maitrise'); }; p.hero = 'oric'; again(); expect(bar().hidden).toBe(true);
    const lv = ctx.level(); ctx.level = () => Object.assign(Object.create(lv) as typeof lv, { id: 'village' }); p.frappes.oric = { n: { haut: 400 } }; again(); expect(bar().textContent).toContain('Vos coups prennent un sens : Le premier coup'); bar().querySelector('button')!.click(); expect(p.frappes.oric.on).toBe('haut'); bar().querySelector('button')!.click(); expect(p.frappes.oric.on).toBeUndefined();
    ui.show('report', { won: true, night: 2, time: 300, kills: 50, level: 9, gold: 70, record: false, hint: '', frappe: 'estoc' } as never); expect(root.textContent).toContain('Frappe : Le bout de l’arme.');
  });
  it('le coup de grâce s’offre, se prend et se rend dans la maîtrise ; le bilan l’annonce', async () => {
    await open(3); const p = progress.profile, bar = (): El => root.querySelectorAll('[data-fin]').at(-1)!, again = (): void => { ui.show('play'); ui.show('maitrise'); }; p.hero = 'oric'; again(); expect(bar().hidden).toBe(true);
    const lv = ctx.level(); ctx.level = () => Object.assign(Object.create(lv) as typeof lv, { id: 'village' }); p.fins.oric = { n: { foule: 90 } }; again(); expect(bar().textContent).toContain('Vous avez votre façon d’en finir : L’exemple'); bar().querySelector('button')!.click(); expect(p.fins.oric.on).toBe('foule'); bar().querySelector('button')!.click(); expect(p.fins.oric.on).toBeUndefined();
    ui.show('report', { won: true, night: 2, time: 300, kills: 50, level: 9, gold: 70, record: false, hint: '', fin: 'peine' } as never); expect(root.textContent).toContain('Coup de grâce : Le sursis.');
  });
  it('l’enchaînement s’offre, se prend et se rend dans la maîtrise ; le bilan l’annonce', async () => {
    await open(3); const p = progress.profile, bar = (): El => root.querySelectorAll('[data-serie]').at(-1)!, again = (): void => { ui.show('play'); ui.show('maitrise'); }; p.hero = 'oric'; again(); expect(bar().hidden).toBe(true);
    const lv = ctx.level(); ctx.level = () => Object.assign(Object.create(lv) as typeof lv, { id: 'village' }); p.series.oric = { n: { croix: 200 } }; again(); expect(bar().textContent).toContain('Deux coups se répondent : La croix'); bar().querySelector('button')!.click(); expect(p.series.oric.on).toBe('croix'); bar().querySelector('button')!.click(); expect(p.series.oric.on).toBeUndefined();
    ui.show('report', { won: true, night: 2, time: 300, kills: 50, level: 9, gold: 70, record: false, hint: '', serie: 'va' } as never); expect(root.textContent).toContain('Enchaînement : Le va-et-vient.');
  });
  it('on renonce à un geste en deux appuis, on le reprend en deux autres, et l’offre ne revient pas', async () => {
    await open(3); const p = progress.profile, bar = (): El => root.querySelectorAll('[data-renonce]').at(-1)!, again = (): void => { ui.show('play'); ui.show('maitrise'); }, press = (i: number): void => { bar().querySelectorAll('button')[i]!.click(); }; p.hero = 'oric'; again(); expect(bar().hidden).toBe(true);
    const lv = ctx.level(); ctx.level = () => Object.assign(Object.create(lv) as typeof lv, { id: 'village' }); p.held.oric = 40; again(); expect(bar().hidden).toBe(false); expect(bar().textContent).toContain('Renoncer à un geste'); expect(bar().querySelectorAll('button')).toHaveLength(1); press(0); expect(bar().querySelectorAll('button')).toHaveLength(4);
    press(1); press(2); expect(p.renonces.oric).toBeUndefined(); expect(bar().textContent).toContain('Pour de bon ?'); press(2); expect(p.renonces.oric).toEqual({ what: 'esquive' }); expect(bar().textContent).toContain('Renoncement : Sans esquive'); expect(bar().classes.includes('ar-tucked')).toBe(false);
    press(0); expect(p.renonces.oric).toEqual({ what: 'esquive' }); expect(bar().textContent).toContain('Vous ne renoncerez plus à rien'); press(0); expect(p.renonces.oric).toEqual({ what: 'esquive', back: true }); expect(bar().hidden).toBe(true);
  });
  it('le tempérament se dessine, se choisit en deux appuis, puis s’endort', async () => {
    await open(3); const p = progress.profile, last = (k: string): El => root.querySelectorAll(`[data-${k}]`).at(-1)!, again = (): void => { ui.show('play'); ui.show('maitrise'); }; p.hero = 'oric'; const lv = ctx.level(); ctx.level = () => Object.assign(Object.create(lv) as typeof lv, { id: 'village' });
    p.appuis.oric = { n: { cote: 40 }, on: 'cote' }; p.elans.oric = { n: { attente: 40 }, on: 'attente' }; p.fins.oric = { n: { ecart: 20 }, on: 'ecart' }; again(); expect(last('nature').hidden).toBe(true); expect(last('temper').textContent).toContain('Un tempérament se dessine : vif');
    p.sursauts.oric = { n: { large: 9 }, on: 'large' }; again(); expect(last('temper').hidden).toBe(true); expect(last('nature').textContent).toContain('Votre tempérament : vif'); expect(last('appui').classes.includes('ar-tucked')).toBe(true); const press = (i: number): void => { last('nature').querySelectorAll('button')[i]!.click(); };
    press(0); press(1); expect(p.tempers.oric).toBeUndefined(); expect(last('nature').textContent).toContain('On n’y revient pas'); press(1); expect(p.tempers.oric).toEqual({ id: 'vif', side: 1 }); expect(last('nature').hidden).toBe(true); expect(last('temper').textContent).toContain('Le pied posé'); expect(last('temper').classes.includes('ar-tucked')).toBe(false); expect(last('temper').textContent).not.toContain('Il dort');
    delete p.sursauts.oric!.on; delete p.fins.oric!.on; again(); expect(last('temper').textContent).toContain('Il dort');
  });
  it('le nœud s’offre, se noue, dort et se défait dans la maîtrise ; le bilan l’annonce', async () => {
    await open(3); const p = progress.profile, bar = (): El => root.querySelectorAll('[data-noeud]').at(-1)!, again = (): void => { ui.show('play'); ui.show('maitrise'); }; p.hero = 'oric'; again(); expect(bar().hidden).toBe(true);
    const lv = ctx.level(); ctx.level = () => Object.assign(Object.create(lv) as typeof lv, { id: 'village' }); p.held.oric = 20; p.arts.oric = ['belier', 'fracas']; p.noeuds.oric = { n: { 'belier+fracas': 20 } }; again(); expect(bar().textContent).toContain('Deux gestes se répondent : Bélier · Fracas'); bar().querySelector('button')!.click(); expect(p.noeuds.oric.on).toBe('belier+fracas');
    p.arts.oric = ['belier', 'crochet']; again(); expect(bar().textContent).toContain('Il dort tant que vous ne portez pas ces deux gestes.'); bar().querySelector('button')!.click(); expect(p.noeuds.oric.on).toBeUndefined();
    ui.show('report', { won: true, night: 2, time: 300, kills: 50, level: 9, gold: 70, record: false, hint: '', noeud: 'bond+cloue' } as never); expect(root.textContent).toContain('Nœud : Bond · Trait clouant.');
  });
  it('le don de naissance s’offre, se garde et se rend dans la maîtrise ; le bilan l’annonce', async () => {
    await open(3); const p = progress.profile, bar = (): El => root.querySelectorAll('[data-inne]').at(-1)!, again = (): void => { ui.show('play'); ui.show('maitrise'); }; p.hero = 'oric'; again(); expect(bar().hidden).toBe(true);
    const lv = ctx.level(); ctx.level = () => Object.assign(Object.create(lv) as typeof lv, { id: 'village' }); p.innes.oric = { n: { souffle: 20 } }; again(); expect(bar().textContent).toContain('Un don vous ressemble : Souffle long'); bar().querySelector('button')!.click(); expect(p.innes.oric.on).toBe('souffle'); bar().querySelector('button')!.click(); expect(p.innes.oric.on).toBeUndefined();
    ui.show('report', { won: true, night: 2, time: 300, kills: 50, level: 9, gold: 70, record: false, hint: '', inne: 'poing' } as never); expect(root.textContent).toContain('Don de naissance : Poigne de fonte.');
  });
  it('l’attente s’offre, se prend et se rend dans la maîtrise ; le bilan l’annonce', async () => {
    await open(3); const p = progress.profile, bar = (): El => root.querySelectorAll('[data-attente]').at(-1)!, again = (): void => { ui.show('play'); ui.show('maitrise'); }; p.hero = 'oric'; again(); expect(bar().hidden).toBe(true);
    const lv = ctx.level(); ctx.level = () => Object.assign(Object.create(lv) as typeof lv, { id: 'village' }); p.attentes.oric = { n: { feu: 20 } }; again(); expect(bar().textContent).toContain('Vous avez votre façon d’attendre : La lame au feu'); bar().querySelector('button')!.click(); expect(p.attentes.oric.on).toBe('feu'); bar().querySelector('button')!.click(); expect(p.attentes.oric.on).toBeUndefined();
    ui.show('report', { won: true, night: 2, time: 300, kills: 50, level: 9, gold: 70, record: false, hint: '', attente: 'porte' } as never); expect(root.textContent).toContain('Attente : Sur le seuil.');
  });
  it('le contre : on en garde un, on en change, on s’en défait, dans la maîtrise', async () => {
    await open(3); const p = progress.profile, bar = (): El => root.querySelectorAll('[data-contre]').at(-1)!, again = (): void => { ui.show('play'); ui.show('maitrise'); }, press = (t: string): void => { [...bar().querySelectorAll('button')].find((b) => b.textContent === t)!.click(); }; p.hero = 'oric'; again(); expect(bar().hidden).toBe(true);
    p.contres.oric = { n: { 'rodeur:garde': 20, 'piocheur:arret': 30, 'lanterne:esquive': 2 } }; const lv = ctx.level(); ctx.level = () => Object.assign(Object.create(lv) as typeof lv, { id: 'village' }); again(); expect(bar().textContent).toContain('Vous savez répondre'); press('Choisir un contre'); expect(bar().textContent).toContain('Rôdeur · La garde sue'); expect(bar().textContent).not.toContain('Porte-lanterne'); press('Piocheur · Le coup d’arrêt'); expect(p.contres.oric.on).toBe('piocheur:arret'); expect(bar().textContent).toContain('Contre : Piocheur · Le coup d’arrêt');
    press('En choisir un autre'); press('Rôdeur · La garde sue'); expect(p.contres.oric.on).toBe('rodeur:garde'); press('S’en défaire'); expect(p.contres.oric.on).toBeUndefined();
  });
  it('le repas s’offre, se garde et se rend dans la maîtrise ; le bilan l’annonce', async () => {
    await open(3); const p = progress.profile, bar = (): El => root.querySelectorAll('[data-repas]').at(-1)!, again = (): void => { ui.show('play'); ui.show('maitrise'); }; p.hero = 'oric'; again(); expect(bar().hidden).toBe(true);
    const lv = ctx.level(); ctx.level = () => Object.assign(Object.create(lv) as typeof lv, { id: 'village' }); p.repas.oric = { n: { table: 12 } }; again(); expect(bar().textContent).toContain('Vous avez votre façon de manger : À table'); bar().querySelector('button')!.click(); expect(p.repas.oric.on).toBe('table'); bar().querySelector('button')!.click(); expect(p.repas.oric.on).toBeUndefined();
    ui.show('report', { won: true, night: 2, time: 300, kills: 50, level: 9, gold: 70, record: false, hint: '', repas: 'faim' } as never); expect(root.textContent).toContain('Repas : Le pain de la fin.');
  });
  it('le vœu : juré, délié, puis accompli et son fruit choisi, dans la maîtrise', async () => {
    await open(3); const p = progress.profile, bar = (): El => root.querySelectorAll('[data-voeu]').at(-1)!, again = (): void => { ui.show('play'); ui.show('maitrise'); }, press = (t: string): void => { [...bar().querySelectorAll('button')].find((b) => b.textContent === t)!.click(); }; p.hero = 'oric'; again(); expect(bar().hidden).toBe(true);
    p.held.oric = 20; again(); expect(bar().hidden).toBe(true); const lv = ctx.level(); ctx.level = () => Object.assign(Object.create(lv) as typeof lv, { id: 'village' }); again(); expect(bar().textContent).toContain('Faire un vœu'); press('Y réfléchir'); expect(bar().textContent).toContain('vous en servir rompt le vœu'); press('Sans esquiver'); expect(p.voeux.oric).toEqual({ on: 'esquive' }); expect(bar().textContent).toContain('Aucune nuit tenue'); press('S’en délier'); expect(p.voeux.oric?.on).toBeUndefined();
    p.voeux.oric = { done: ['garde', 'esquive'], fruit: 'garde' }; again(); expect(bar().textContent).toContain('Fruit du vœu : La garde rare'); press('Le pas rare'); expect(p.voeux.oric.fruit).toBe('esquive'); expect(bar().textContent).toContain('Fruit du vœu : Le pas rare');
  });
  it('l’alliage : deux habitudes choisies l’une après l’autre dans la maîtrise, puis rendues', async () => {
    await open(3); const p = progress.profile, bar = (): El => root.querySelectorAll('[data-alliage]').at(-1)!, again = (): void => { ui.show('play'); ui.show('maitrise'); }, press = (t: string): void => { [...bar().querySelectorAll('button')].find((b) => b.textContent === t)!.click(); }; p.hero = 'oric'; again(); expect(bar().hidden).toBe(true);
    const lv = ctx.level(); ctx.level = () => Object.assign(Object.create(lv) as typeof lv, { id: 'village' }); p.souffles.oric = { n: { champ: 12 }, on: 'champ' }; p.regards.oric = { n: { blesse: 40 }, on: 'blesse' }; again(); expect(bar().hidden).toBe(true); p.convictions.oric = 'don'; again(); expect(bar().textContent).toContain('Vos habitudes peuvent s’allier');
    press('Allier deux habitudes'); press('Regard'); expect(bar().textContent).toContain('Lame lourde'); expect(bar().textContent).toContain('Coupe franche'); press('Conviction'); expect(p.alliages.oric).toEqual({ a: 'regard', b: 'conviction' }); expect(bar().textContent).toContain('Alliage : Lame lourde');
    press('En choisir un autre'); press('Plus tard'); expect(p.alliages.oric).toEqual({ a: 'regard', b: 'conviction' }); delete p.convictions.oric; again(); expect(bar().textContent).toContain('Il dort tant que'); press('S’en défaire'); expect(p.alliages.oric).toBeUndefined(); expect(bar().hidden).toBe(true);
  });
  it('le second souffle s’offre, se prend et se rend dans la maîtrise ; le bilan l’annonce', async () => {
    await open(3); const p = progress.profile, bar = (): El => root.querySelectorAll('[data-souffle]').at(-1)!, again = (): void => { ui.show('play'); ui.show('maitrise'); }; p.hero = 'oric'; again(); expect(bar().hidden).toBe(true);
    const lv = ctx.level(); ctx.level = () => Object.assign(Object.create(lv) as typeof lv, { id: 'village' }); p.souffles.oric = { n: { champ: 12 } }; again(); expect(bar().textContent).toContain('Vous avez votre façon d’être à bout : Prendre du champ'); bar().querySelector('button')!.click(); expect(p.souffles.oric.on).toBe('champ'); bar().querySelector('button')!.click(); expect(p.souffles.oric.on).toBeUndefined();
    ui.show('report', { won: true, night: 2, time: 300, kills: 50, level: 9, gold: 70, record: false, hint: '', souffle: 'force' } as never); expect(root.textContent).toContain('Second souffle : Passer outre.');
  });
  it('la conviction s’offre quand l’aventure penche, se prend et se rend dans la maîtrise ; le bilan l’annonce', async () => {
    await open(3); const p = progress.profile, t = (progress as unknown as { village: { tale: Tale } }).village.tale, bar = (): El => root.querySelectorAll('[data-conviction]').at(-1)!, again = (): void => { ui.show('play'); ui.show('maitrise'); }; p.hero = 'oric'; again(); expect(bar().hidden).toBe(true);
    const lv = ctx.level(); ctx.level = () => Object.assign(Object.create(lv) as typeof lv, { id: 'village' }); t.captif = { did: 'sauve', turn: 0 }; t.feu = { did: 'refait', turn: 0 }; t.sac = { did: 'rendu', turn: 0 }; again(); expect(bar().textContent).toContain('Votre aventure penche d’un côté : Donner de soi'); bar().querySelector('button')!.click(); expect(p.convictions.oric).toBe('don'); bar().querySelector('button')!.click(); expect(p.convictions.oric).toBeUndefined();
    ui.show('report', { won: true, night: 2, time: 300, kills: 50, level: 9, gold: 70, record: false, hint: '', conviction: 'merci' } as never); expect(root.textContent).toContain('Conviction : Laisser partir.');
  });
  it('le regard s’offre, se prend et se rend dans la maîtrise ; le bilan l’annonce', async () => {
    await open(3); const p = progress.profile, bar = (): El => root.querySelectorAll('[data-regard]').at(-1)!, again = (): void => { ui.show('play'); ui.show('maitrise'); }; p.hero = 'oric'; again(); expect(bar().hidden).toBe(true);
    const lv = ctx.level(); ctx.level = () => Object.assign(Object.create(lv) as typeof lv, { id: 'village' }); p.regards.oric = { n: { tour: 20 } }; again(); expect(bar().textContent).toContain('Vous avez votre façon de choisir qui frapper : Personne de tranquille'); bar().querySelector('button')!.click(); expect(p.regards.oric.on).toBe('tour'); bar().querySelector('button')!.click(); expect(p.regards.oric.on).toBeUndefined();
    ui.show('report', { won: true, night: 2, time: 300, kills: 50, level: 9, gold: 70, record: false, hint: '', regard: 'blesse' } as never); expect(root.textContent).toContain('Regard : L’œil au blessé.');
  });
  it('le sursaut s’offre, se prend et se rend dans la maîtrise ; le bilan l’annonce', async () => {
    await open(3); const p = progress.profile, bar = (): El => root.querySelectorAll('[data-sursaut]').at(-1)!, again = (): void => { ui.show('play'); ui.show('maitrise'); }; p.hero = 'oric'; again(); expect(bar().hidden).toBe(true);
    const lv = ctx.level(); ctx.level = () => Object.assign(Object.create(lv) as typeof lv, { id: 'village' }); p.sursauts.oric = { n: { mur: 20 } }; again(); expect(bar().textContent).toContain('Vous ne tombez pas comme les autres : Dos au mur'); bar().querySelector('button')!.click(); expect(p.sursauts.oric.on).toBe('mur'); bar().querySelector('button')!.click(); expect(p.sursauts.oric.on).toBeUndefined();
    ui.show('report', { won: true, night: 2, time: 300, kills: 50, level: 9, gold: 70, record: false, hint: '', sursaut: 'large' } as never); expect(root.textContent).toContain('Sursaut : Prendre le large.');
  });
  it('trop d’acquis se rangent dans la maîtrise ; une offre reste en vue, et tout se déplie', async () => {
    await open(3); const p = progress.profile, lv = ctx.level(), one = (q: string): El => root.querySelectorAll(q).at(-1)!, out = (q: string): boolean => one(q).classes.includes('ar-tucked'), again = (): void => { ui.show('play'); ui.show('maitrise'); }; ctx.level = () => Object.assign(Object.create(lv) as typeof lv, { id: 'village' });
    p.hero = 'brenna'; p.plis.brenna = { n: { esquive: 40 }, on: 'esquive' }; p.elans.brenna = { n: { sang: 40 }, on: 'sang' }; p.accents.brenna = { n: { foule: 40 }, on: 'foule' }; p.bottes = { brenna: 'come' }; again(); expect(one('[data-held]').hidden).toBe(true); expect(out('[data-elan]')).toBe(false);
    p.frappes.brenna = { n: { haut: 400 } }; again(); expect(one('[data-held]').textContent).toContain('Tout voir (4)'); expect([out('[data-elan]'), out('[data-botte]'), out('[data-frappe]')]).toEqual([true, true, false]);
    one('[data-frappe]').querySelector('button')!.click(); expect(out('[data-frappe]')).toBe(false); one('[data-spread]').click(); expect([out('[data-elan]'), out('[data-botte]')]).toEqual([false, false]); expect(one('[data-held]').textContent).toContain('Ranger');
  });
  it('la revanche : la page de la mise, puis le refus en deux temps', async () => {
    const all = (q: string): HTMLElement[] => [...root.querySelectorAll(q)] as unknown as HTMLElement[];
    again = { who: 'un', stakes: [{ id: 'pli', title: 'Pli', name: 'Pied vif', text: 'Effet.' }, { id: 'elan', title: 'Élan', name: 'Têtu', text: 'Autre.' }], botte: { name: 'Le remous', text: 'Ce que ça fait.', cost: 'Ce que ça coûte.' }, replaces: true };
    await pit(); ui.show('arena'); expect(text('.rival.again')).toContain('Veut sa revanche'); press('Digit1'); expect(calls).toEqual([]); expect(text('.pit-bet')).toContain('Le remous'); expect(text('.pit-bet')).toContain('Ce que ça coûte.'); expect(text('.pit-bet')).toContain('prendra la place'); expect(all('.bet')).toHaveLength(2);
    press('Escape'); expect(all('.pit-bet')).toHaveLength(0); press('Digit2'); expect(calls).toEqual([['fight', 'deux']]); calls.length = 0; press('Digit1'); press('Digit2'); expect(calls).toEqual([['stake', 'elan']]);
    const never = (): HTMLElement => all('.pit-bet .plain')[0]!; never().click(); expect(calls).toHaveLength(1); expect(never().textContent).toContain('Oui, refuser'); never().click(); expect(calls[1]).toEqual(['refuse']); expect(all('.pit-bet')).toHaveLength(0); expect(all('.rival.again')).toHaveLength(0); press('Digit1'); expect(calls[2]).toEqual(['fight', 'un']);
    const r = { mode: 'defi', won: true, score: [2, 0], why: 'score', rival: 'un', time: 60, parries: 1, hits: 5, rematch: true };
    ui.show('duel', { ...r, stake: { won: true, name: 'Le remous', text: 'Ce que ça fait.', cost: 'Prix.' } }); expect(text('.page')).toContain('Botte apprise : Le remous'); ui.show('duel', { ...r, won: false, stake: { won: false, name: 'Pied vif', text: 'Perdu.' } }); expect(text('.page')).toContain('Geste perdu : Pied vif'); ui.show('duel', { ...r, won: null, staked: true }); expect(text('.page')).toContain('mise tient toujours'); again = null;
  });
  it('la Coupe : scellée, ouverte, trempe au choix, départ confirmé', async () => {
    await pit(); ui.show('arena'); expect(text('.cup')).toContain('Après 3 champions'); press('KeyB'); expect(calls).toEqual([]); expect(text('.pit-note')).toContain('encore 2');
    door = { ...door, open: true }; await pit(); ui.show('arena'); expect(text('.cup')).toContain('160 or'); press('KeyB'); expect(calls).toEqual([['enterCup']]); door = { ...door, open: false };
    const t = (id: string) => ({ id, name: `Trempe ${id}`, good: 'Donne.', bad: 'Prend.' }), r = { mode: 'tournoi', won: true, score: [2, 0], why: 'score', rival: 'un', time: 60, parries: 1, hits: 5, reward: '20 or', rematch: false, cup: { bout: 1, of: 4, held: [], offer: [t('a'), t('b')], next: 'Côme', over: null } };
    const now = vi.spyOn(performance, 'now').mockReturnValue(1000); await pit(); ui.show('duel', r); expect(text('.page-h')).toContain('combat 1 sur 4'); expect(text('.tempers')).toContain('Côme'); expect(text('.page-f')).not.toContain('Affronter');
    press('Digit2'); expect(calls).toEqual([]); now.mockReturnValue(1600); press('Escape'); expect(calls).toEqual([]); expect(text('.dl-wait')).toContain('confirmer'); press('Digit2'); press('Digit1'); expect(calls).toEqual([['temper', 'b']]);
    ui.show('duel', r); press('Escape'); press('Escape'); expect(calls.at(-1)).toEqual(['leave']); now.mockRestore();
    ui.show('duel', { ...r, cup: { ...r.cup, bout: 4, held: ['Fil nu'], offer: [], next: null, over: 'gagnee' } }); expect(text('h1')).toBe('La Coupe est à vous'); expect(text('.page')).toContain('Vos trempes : Fil nu'); press('Escape'); expect(calls.at(-1)).toEqual(['leave']);
    ui.show('duel', { ...r, won: false, cup: { ...r.cup, offer: [], over: 'perdue' } }); expect(text('h1')).toBe('La Coupe s’arrête là');
  });
  it('le portail demande nuit ou arène ; Lise ouvre droit au registre', async () => {
    await pit(); const gate = (id: string): void => { ui.show('play'); ctx.bus.emit('interact:use', { id }); ui.show('nights', { ready: ['cotte'] }); };
    gate('portail'); expect(ui.screen).toBe('arena'); expect(root.querySelectorAll('.way')).toHaveLength(2);
    press('Digit1'); expect(ui.screen).toBe('nights'); expect(text('.ready')).toContain('cotte'); press('Escape'); expect(ui.screen).toBe('arena'); press('Escape'); expect(closed).toHaveBeenCalledOnce();
    gate('lise'); expect(ui.screen).toBe('nights');
  });
  it('champions, entraînement et héros au clavier', async () => {
    await pit(); ui.show('arena'); expect(root.querySelectorAll('.rival')).toHaveLength(4); expect(El.active?.textContent).toContain('deux');
    press('Digit3'); expect(calls).toEqual([]); expect(text('.pit-note')).toContain('rang précédent');
    press('KeyH'); expect(progress.profile.hero).toBe('oric'); press('Digit2'); press('KeyT'); expect(calls).toEqual([['fight', 'deux'], ['fight', null]]);
  });
  it('parures : scellées et expliquées, puis portées à la souris ou au clavier', async () => {
    await pit(); ui.show('arena'); expect(root.querySelectorAll('.look')).toHaveLength(4); const arms = (): string => root.querySelector('.pit-arms')!.getAttribute('src')!;
    press('KeyP'); expect(text('.pit-note')).toContain('Battez Perrine Lagoutte'); (root.querySelectorAll('.look')[3] as unknown as HTMLElement).click(); expect(text('.pit-note')).toContain('Coupe des Braises'); expect(progress.profile.looks).toEqual({});
    progress.profile.arena.beaten = ['perrine', 'mahaut']; press('KeyP'); expect(progress.profile.looks).toEqual({ brenna: 'bleui' }); expect(arms()).toContain('brenna_bleui'); expect(text('.look-say')).toContain('Acier bleui');
    press('KeyP'); expect(progress.profile.looks.brenna).toBe('airain'); press('KeyH'); expect(arms()).toMatch(/oric\.webp$/); press('KeyH'); press('KeyH'); press('KeyH'); expect(arms()).toContain('brenna_airain'); press('KeyP'); expect(progress.profile.looks).toEqual({}); expect(arms()).toMatch(/brenna\.webp$/);
    press('KeyC'); net = { ...net, net: 'salon', code: 'K7M2P' }; wait(); press('KeyP'); expect(progress.profile.looks).toEqual({});
  });
  it('créer un salon : le code s’affiche, le reste attend, Échap annule avant de sortir', async () => {
    await pit(); ui.show('arena'); press('KeyC'); expect(calls).toEqual([['online', 'nouveau']]);
    net = { ...net, net: 'salon', code: 'K7M2P', ping: 42.4 }; wait(); expect((root.querySelector('.big') as unknown as { value: string }).value).toBe('K7M2P'); expect(text('.pit-ping')).toBe('42 ms');
    press('Digit2'); press('KeyH'); expect(calls).toHaveLength(1); expect(progress.profile.hero).toBe('brenna');
    press('Escape'); expect(calls.at(-1)).toEqual(['cancel']); expect(closed).not.toHaveBeenCalled(); net = { ...net, net: 'ferme', code: null }; wait(); press('Escape'); expect(closed).toHaveBeenCalledOnce();
  });
  it('serveur muet, salon inconnu, adresse absente ou risquée : toujours dit', async () => {
    await pit(); ui.show('arena'); press('KeyV'); expect(calls).toEqual([['online', null]]); net = { ...net, net: 'connexion' }; wait(); net = { ...net, net: 'ferme' }; wait(); expect(text('.pit-note')).toContain('n’a pas répondu');
    press('KeyC'); net = { ...net, net: 'accueil' }; for (let i = 0; i < 16; i++) wait(); expect(calls.at(-1)).toEqual(['cancel']); expect(text('.pit-note')).toContain('ne donne pas suite');
    await pit(''); ui.show('arena'); press('KeyC'); expect(calls).toEqual([]); expect(text('.pit-net')).toContain('Serveur de duels');
    await pit('ws://duel.exemple.fr'); ui.show('arena'); press('KeyC'); expect(calls).toEqual([]); expect(text('.pit-note')).toContain('wss://');
  });
  it('Entrée dans un champ valide sans presser le bouton qui reçoit le focus', async () => {
    const enter = (el: El): boolean => { let kept = true; for (const f of el.on.get('keydown') ?? []) f({ code: 'Enter', preventDefault: () => { kept = false; } }); return !kept; };
    const fields = (): (El & { value: string })[] => root.querySelectorAll('.field input') as (El & { value: string })[];
    await pit(); ui.show('arena'); const [name, code] = fields(); name!.value = 'Zoé'; expect(enter(name!)).toBe(true); expect(ctx.settings.name).toBe('Zoé');
    expect(enter(code!)).toBe(true); expect(calls).toEqual([]); code!.value = 'k7m'; expect(enter(code!)).toBe(true); expect(calls).toEqual([]); code!.value = 'k7m2p'; expect(enter(code!)).toBe(true); expect(calls).toEqual([['online', 'K7M2P']]);
    await pit(''); ui.show('arena'); expect(text('.pit-net')).toContain('partagée avec l’autre joueur'); expect(text('.pit-net')).not.toContain('« server »'); const [url] = fields(); url!.value = 'wss://a.fr'; expect(enter(url!)).toBe(true); expect(ctx.settings.server).toContain('wss://a.fr');
  });
  it('une demande à relancer part à l’ouverture du salon, une seule fois', async () => {
    await pit(); const data = { ask: { code: null } }; ui.show('arena', data); expect(calls).toEqual([['online', null]]); ui.show('arena', data); expect(calls).toHaveLength(1);
  });
  it('champion battu : le bilan propose d’abord le suivant', async () => {
    await pit(); const r = { mode: 'defi', won: true, score: [2, 1], why: 'score', rival: 'un', time: 71, parries: 3, hits: 12, rematch: true };
    ui.show('duel', r); expect(El.active?.textContent).toContain('Affronter deux'); press('KeyN'); expect(calls).toEqual([['fight', 'deux']]);
    ui.show('duel', { ...r, won: false }); expect(text('h1')).toBe('La Fosse l’emporte'); expect(text('.page-f')).not.toContain('Affronter'); ui.show('duel', { ...r, mode: 'ligne', rematch: false }); expect(text('.page-f')).not.toContain('Affronter'); expect(text('.hint')).toContain('pas de revanche');
  });
  it('bilan : la revanche en ligne ne se demande qu’une fois', async () => {
    await pit(); const r = { mode: 'ligne', won: true, score: [2, 1], why: 'score', rival: 'Ada', time: 71, parries: 3, hits: 12, rematch: true };
    ui.show('duel', r); expect(text('.entries')).toContain('Manches2 à 1'); press('KeyR'); press('KeyR'); expect(calls).toEqual([['rematch']]); expect(text('.dl-wait')).toContain('réponse de Ada');
    ui.show('duel', { ...r, mode: 'defi', won: null, rematch: false, why: 'abandon' }); expect(text('h1')).toBe('Personne ne l’emporte'); press('KeyR'); expect(calls).toHaveLength(1); press('Escape'); expect(calls.at(-1)).toEqual(['leave']);
  });
  it('connexion perdue : compte ce qui reste, réessaie une fois, ou rend la main', async () => {
    const gate = (): string => text('.gate'), retry = vi.fn();
    await pit(); ui.show('offline', { why: 'serveur', code: 'K7M2P', retry }); expect(gate()).toBe('RéessayerRejoindre le salon K7M2P'); const again = root.querySelector('.gate')!; again.click(); again.click(); expect(retry).toHaveBeenCalledOnce(); expect(calls).toEqual([]);
    ui.show('offline', { why: 'coupure', code: 'nouveau' }); expect(gate()).toContain('Ouvrir un nouveau salon'); expect(text('section')).not.toContain('même salon'); root.querySelector('.gate')!.click(); expect(calls).toEqual([['online', 'nouveau']]);
    ui.show('offline', { why: 'coupure', code: null }); expect(gate()).toContain('Chercher un autre adversaire');
    ui.show('offline', { why: 'coupure', left: 2 }); ui.update(0.5); expect(text('.of-time')).toContain('2 s'); ui.update(3); expect(text('.of-time')).toBe('Le délai est passé.');
    ui.show('offline', { why: 'version' }); expect(text('.of-why')).toContain('même version');
  });
  it('compte à rebours, départ et fin de manche', async () => {
    await pit(); Object.assign(ctx.level(), { id: 'arene' }); ui.show('play'); const big = (): string => text('.rounds strong'), run = (s: number): void => { for (let t = 0; t < s - 1e-6; t += 0.05) ui.update(0.05); };
    ctx.bus.emit('duel:start', { rival: 'Ada', mode: 'defi' }); ctx.bus.emit('duel:round', { round: 1, score: [0, 0], in: 3 }); run(0.1); expect(big()).toBe('3'); run(1); expect(big()).toBe('2'); run(1); expect(big()).toBe('1');
    ctx.bus.emit('duel:go', {}); expect(big()).toBe('En garde'); run(1.2); expect(root.querySelector('.rounds')!.style.opacity).toBe('0');
    ctx.bus.emit('duel:end', { winner: 'me', final: false, score: [1, 0] }); expect(big()).toBe('Manche gagnée'); expect(root.querySelectorAll('.rd-pips .on')).toHaveLength(1);
  });
});

describe('politique de sécurité', () => {
  it('index.html n’admet que le site, et aucun écran n’écrit d’attribut style', async () => {
    const page = readFileSync('index.html', 'utf8') as string, csp = /Security-Policy" content="([^"]+)"/.exec(page)![1]!;
    expect(csp).toMatch(/script-src 'self';/); expect(csp).not.toMatch(/unsafe|https?:|\*/); expect(csp).toMatch(/connect-src [^;]*\bws: wss:/); expect(csp).toMatch(/img-src [^;]*blob:/);
    expect(page.match(/<script/g)).toHaveLength(1); expect(page).not.toMatch(/<style|style=/);
    const src = import.meta.glob('../src/**/*.ts', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
    for (const [f, t] of Object.entries(src)) expect(t, f).not.toMatch(/<[a-z][^>`]*\sstyle="|createElement\('style'\)|setAttribute\('style'|\beval\(|new Function/);
  });
});

describe('Carnet des Sourds', () => {
  it('s’ouvre du journal, scelle les inconnus, et lance l’exercice sur un Sourd vu', async () => {
    const practice = vi.fn(); await open(2, {}, { practice }); progress.profile.foes = { piocheur: { slain: 12, learned: true } };
    ui.show('journal'); press('KeyC'); expect(ui.screen).toBe('carnet'); expect(root.querySelectorAll('.fb-row')).toHaveLength(9);
    ctx.level = () => ({ id: 'village' }) as never; ui.show('play'); ui.show('carnet');
    press('Digit7'); expect(text('.fb-text')).toContain('veille sans fin'); press('Digit9'); expect(text('.fb-text')).toContain('dernier feu des expéditions'); press('Digit4'); expect(text('.fb-text')).toContain('nuit 3'); press('KeyE'); expect(practice).not.toHaveBeenCalled();
    press('Digit2'); expect(text('.fb-text')).toContain('Reculez d’un pas'); expect(root.querySelectorAll('.fb-row')[1]!.textContent).toContain('Appris');
    press('KeyE'); expect(practice).toHaveBeenCalledWith('piocheur', undefined);
  });
  it('une nuit perdue propose l’exercice contre celui qui a fait tomber le héros, jamais contre Vorgar', async () => {
    const practice = vi.fn(); await open(4, {}, { practice }); progress.profile.foes = { fouisseur: { slain: 1, learned: false }, sonneur: { slain: 0, learned: false } };
    const lose = (killer: 'fouisseur' | 'sonneur', won = false): El | undefined => { ui.show('play'); ui.show('report', { night: 3, won, gold: 0, kills: 2, time: 60, wave: 2, killer } as never); return root.querySelectorAll('button').find((b) => b.textContent.startsWith('S’exercer')); };
    expect(lose('sonneur')).toBeUndefined(); expect(lose('fouisseur', true)).toBeUndefined(); lose('fouisseur')!.click(); expect(practice).toHaveBeenCalledWith('fouisseur', 3);
  });
});

describe('faits d’armes', () => {
  it('s’ouvrent du journal ; un chiffre vise ou relâche, un fait inscrit ne se vise plus', async () => {
    await open(2); progress.profile.feats = { sans_rempart: 'oric' }; ui.show('journal'); press('KeyF'); expect(ui.screen).toBe('faits');
    const state = (i: number): string => root.querySelectorAll('.ft-row')[i]!.querySelector('.jr-state')!.textContent;
    expect(state(1)).toBe('Avec Oric'); press('Digit1'); expect([progress.profile.aim, state(0)]).toEqual(['pied_ferme', 'Visé']);
    press('Digit3'); expect([progress.profile.aim, state(0), state(2)]).toEqual(['voix_basse', 'Viser', 'Visé']); press('Digit2'); expect(progress.profile.aim).toBe('voix_basse'); press('Digit3'); expect(progress.profile.aim).toBeNull();
    press('Escape'); expect(ui.screen).toBe('journal');
  });
});

describe('enclume', () => {
  it('trois coups, puis la trempe au choix ; tout manqué, rien à tremper ; Échap laisse le fer sans trempe', async () => {
    let now = 1000; const clock = vi.spyOn(performance, 'now').mockImplementation(() => now), frames: Fn[] = []; vi.stubGlobal('requestAnimationFrame', (f: Fn) => frames.push(f));
    try {
      for (const [good, code, want] of [[true, 'Digit2', [1]], [true, 'Escape', []], [false, 'Digit1', []]] as const) {
        await open(1); const got: number[] = [], done = vi.fn((n: number) => `${n} coups`), quench = vi.fn(); ctx.bus.on('anvil:quench', quench);
        ui.show('anvil', { onDone: done, spots: [0.5, 0.5, 0.5], tempers: [{ name: 'A', text: 'a' }, { name: 'B', text: 'b' }], onTemper: (i: number) => { got.push(i); return 'mot de Maud'; } });
        // Un aller dure 1,25 s, puis 1,05 s, puis 0,9 s : à mi-course, le repère est au milieu.
        for (const time of [1.25, 1.05, 0.9]) { now += (good ? time / 2 : 0.02) * 1000; press('Space'); now += 520; }
        expect(done).toHaveBeenCalledWith(good ? 3 : 0); now += 800; press('Space'); expect(closed).toHaveBeenCalledTimes(good ? 0 : 1);
        if (good) { expect(text('.trempes')).toContain('b'); press(code); }
        expect(got).toEqual(want); expect(quench).toHaveBeenCalledTimes(want.length); if (want.length) { expect(text('.talk-text')).toBe('mot de Maud'); now += 600; press('Space'); } expect(closed).toHaveBeenCalledTimes(1);
      }
    } finally { clock.mockRestore(); }
  });
});
