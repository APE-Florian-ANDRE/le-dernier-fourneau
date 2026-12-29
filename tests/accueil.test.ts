/** Premiers pas et lisibilité : nom, titre, pause, accueil au village, leçon du premier duel, fin de manche. */
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Ctx, Profile, Progress, Screen } from '../src/core/types';
import { cleanName, cleanSave, defaultProfile } from '../src/game/profile';
import { createGameProgress } from '../src/game/progress';
import { WELCOME } from '../src/game/villagers';
import type { GameHost } from '../src/modes/mode';
import { VillageMode } from '../src/modes/village';
import { mouthOf, PASSAGES } from '../src/core/route';
import { cleanName as sentName, readToServer } from '../src/net/verify';
import type { ScreenEnv } from '../src/ui/data';
import { fakeWorld, flatLevel, MemoryStore } from './aide';
import { El, fakeDocument } from './fauxdom';

beforeAll(() => {
  vi.stubGlobal('window', Object.assign(new EventTarget(), { matchMedia: () => ({ matches: true }), localStorage: new MemoryStore() }));
  for (const k of ['Element', 'HTMLElement']) vi.stubGlobal(k, El);
  Object.assign(El.prototype, {
    remove(this: El) { const p = this.parent; if (p) { p.kids = p.kids.filter((k) => k !== this); this.parent = null; } },
    replaceWith(this: El, ...l: El[]) { const p = this.parent!; p.replaceChildren(...p.kids.flatMap((k) => (k === this ? l : [k]))); },
  });
});
beforeEach(() => { vi.stubGlobal('document', Object.assign(fakeDocument(), { documentElement: {} })); vi.stubGlobal('getComputedStyle', () => ({ fontSize: '16px' })); });
afterAll(() => { vi.unstubAllGlobals(); });
const dom = (e: unknown): El => e as El;

describe('nom', () => {
  it('ce qui est gardé est ce qui part ; le vide reste vide', () => {
    for (const v of ['Maud', '  <b>Maud</b>\u202e ', 'Élise d’Ys-2', 'Ma\u0000ud\nde la forge', '😀', 'Ａｄａ 😀 !', 'e\u0301\u0301\u0301a', 'x'.repeat(400), '𝒜'.repeat(40), `${'a'.repeat(199)}😀`, '', '   ', null, 12]) {
      const kept = cleanName(v); expect(kept || 'Sans nom', JSON.stringify(v)).toBe(sentName(v)); expect(cleanName(kept)).toBe(kept);
      expect(readToServer({ k: 'bonjour', v: 1, hero: 'oric', name: kept })).toMatchObject({ name: kept || 'Sans nom' });
    }
    expect(cleanName('')).toBe('');
  });
  it('une vieille sauvegarde au nom chargé passe, le reste intact', () => {
    const p = cleanSave({ version: 1, gold: 12, settings: { name: 'Maud 😀 <3', volume: 0.4 } }).profile; expect(p.settings).toMatchObject({ name: 'Maud 3', volume: 0.4 }); expect(p.gold).toBe(12);
  });
});

describe('titre et pause', () => {
  const env = (o: Partial<Profile>, mode: string | null = null, resume = vi.fn(), goArena = vi.fn()): ScreenEnv => ({
    progress: { profile: { ...defaultProfile(), ...o }, run: { kills: 0, level: 1, weapons: [], gifts: [] }, quests: () => [], legend: () => null }, from: () => 'title', night: () => ({ on: false, vigil: false, held: false }), drill: () => null, road: () => false, place: () => (mode ? 'arene' : 'village'),
    actions: { resume, arena: { state: () => ({ mode }) } }, goArena,
  }) as unknown as ScreenEnv;
  it('une quête acceptée ou un duel joué ouvre « Reprendre »', async () => {
    const { titleScreen } = await import('../src/ui/screens/title'), first = (o: Partial<Profile>): string => dom(titleScreen(env(o)).el).querySelector('.gate-l')!.textContent;
    expect(first({})).toBe('Commencer'); expect(first({ quests: { maud: { step: 0, count: 0, accepted: false } } })).toBe('Commencer');
    for (const o of [{ quests: { maud: { step: 0, count: 0, accepted: true } } }, { quests: { lise: { step: 1, count: 0, accepted: false } } }, { arena: { beaten: [], won: 0, lost: 1 } }, { arena: { beaten: ['perrine'], won: 1, lost: 0 } }, { gold: 3 }] as Partial<Profile>[]) expect(first(o), JSON.stringify(o)).toBe('Reprendre à Val-Tison');
  });
  it('Échap reprend, et le bouton le dit', async () => {
    const { pauseScreen } = await import('../src/ui/screens/pause'), resume = vi.fn(), v = pauseScreen(env({}, null, resume));
    expect(dom(v.focus).textContent).toBe('ReprendreTouche Échap'); expect(v.onKey!('Escape')).toBe(true); expect(resume).toHaveBeenCalledOnce(); expect(v.onKey!('KeyZ')).toBe(false);
  });
  it('abandonner un duel dit ce que cela coûte, avant de partir', async () => {
    const { pauseScreen } = await import('../src/ui/screens/pause');
    for (const [mode, say] of [['defi', 'Le duel compte comme perdu'], ['ligne', 'Le duel compte comme perdu'], ['entrainement', 'L’entraînement ne compte pas']]) {
      const go = vi.fn(), el = dom(pauseScreen(env({}, mode, vi.fn(), go)).el), find = (t: string): El => el.querySelectorAll('.gate').find((b) => b.textContent.startsWith(t))!;
      find('Quitter le duel').click(); expect(go).not.toHaveBeenCalled(); expect(find('Oui, quitter').textContent).toContain(say); find('Oui, quitter').click(); expect(go).toHaveBeenCalledWith(true);
    }
  });
});

describe('accueil au village', () => {
  function village(won = 0) {
    const { ctx } = fakeWorld(); const progress = createGameProgress(ctx, new MemoryStore()); progress.profile.nightsWon = won;
    const level = flatLevel(); ctx.level = () => level;
    const said: string[] = [], ui = { screen: 'title' as Screen, show(s: Screen, d?: unknown) { ui.screen = s; if (s === 'dialog') said.push((d as { text: string }).text); } };
    const host = { ctx, progress, ui, phase: 'title', lock: { release: () => undefined }, place: () => undefined, trek: { fought: false }, openArena: () => undefined } as unknown as GameHost, mode = new VillageMode(host);
    return { ctx, ui, said, mode, progress, run: (s: number) => { for (let i = Math.round(s * 60); i > 0; i--) mode.step(1 / 60); } };
  }
  it('au retour de la Fosse, on est au pied de son escalier, tourné vers le jour ; sinon, à l’arrivée', () => {
    const v = village(1), teleport = vi.fn(), at = v.ctx.player().position.clone().set(-18, -1, -2); Object.assign(v.ctx.player(), { teleport }); v.ctx.level().interactables.push({ id: 'arene', label: '', position: at, radius: 1, seat: { at, yaw: 2 } });
    v.mode.enter({ back: false, onFoot: false }); expect(teleport).not.toHaveBeenCalled(); v.mode.enter({ back: false, onFoot: false, pit: true }); expect(teleport.mock.calls).toEqual([[at, 2]]);
  });
  it('s’asseoir : on marche jusqu’au banc, sans voile, sans que le regard tourne', () => {
    const v = village(1), sat = vi.fn(), p = v.ctx.player(); v.ctx.bus.on('hero:sit', sat); v.mode.enter({ back: false, onFoot: false }); v.run(2); v.ui.show('play'); p.position.set(3, 0, 5); p.yaw = 1.2;
    v.ctx.level().interactables.push({ id: 'banc:0', label: '', position: p.position.clone(), radius: 2, seat: { at: p.position.clone().set(5, 0, 5), yaw: 0 } }); v.ctx.bus.emit('interact:use', { id: 'banc:0' });
    let last = p.position.x; for (let i = 0; i < 90; i++) { v.run(1 / 60); expect(p.position.x - last).toBeLessThan(0.12); last = p.position.x; } expect(p.position.x).toBeCloseTo(5); expect(p.yaw).toBe(1.2); expect(sat.mock.calls).toEqual([[{ slow: true }]]);
  });
  it('attendre le soir : la journée file sans saut, s’arrête à l’heure dite, puis reprend son pas', () => {
    const v = village(5), foyer = { id: 'foyer' as const, label: '', position: v.ctx.player().position.clone(), radius: 2 }; let reply: ((i: number) => void) | undefined; v.progress.takeRisen(); v.progress.takeOpened(); v.ctx.level().interactables.push(foyer); const show = v.ui.show.bind(v.ui); v.ui.show = (s, d) => { show(s, d); reply = (d as { onChoice?: (i: number) => void } | undefined)?.onChoice; };
    v.mode.enter({ back: false, onFoot: false }); v.run(2); v.ui.show('play'); v.progress.setHour(9); const seen: number[] = [], hour = (): number => v.progress.village.hour; v.ctx.hour = hour; v.ctx.bus.emit('interact:use', { id: 'foyer' }); reply!(0); v.ui.show('play');
    let s = 0; while (hour() < 19.6 && s < 60) { const h = hour(); v.run(1 / 60); seen.push(hour() - h); s += 1 / 60; } expect(s).toBeLessThan(12); expect(s).toBeGreaterThan(5); expect(Math.max(...seen)).toBeLessThan(0.05); expect(hour()).toBeCloseTo(19.6); v.run(5); expect(hour()).toBeLessThan(19.8);
  });
  it('titre, arène, Échap : Lise attend, puis parle une seule fois', () => {
    const v = village(); v.mode.enter({ back: false, onFoot: false }); v.ctx.bus.emit('interact:use', { id: 'arene' });
    // Le salon met deux secondes à venir.
    v.run(2); expect(v.said).toEqual([]); v.ui.show('arena'); v.run(5); expect(v.said).toEqual([]);
    v.ui.show('play'); v.run(0.5); expect(v.said).toEqual([]); v.run(0.5); expect(v.said).toEqual([WELCOME]); v.ui.show('play'); v.run(10); expect(v.said).toHaveLength(1);
    v.mode.enter({ back: false, onFoot: false }); v.run(3); expect(v.said).toHaveLength(1);
  });
  it('sans détour, l’accueil vient à 0,8 s ; la nouvelle du registre survit aussi à un écran ouvert', () => {
    const v = village(); v.mode.enter({ back: false, onFoot: false }); v.run(0.75); expect(v.said).toEqual([]); v.run(0.1); expect(v.said).toHaveLength(1);
    const w = village(1); w.progress.takeOpened = vi.fn(() => ['serments'] as never); w.mode.enter({ back: false, onFoot: false }); w.ui.show('journal'); w.run(3); expect(w.said).toEqual([]); w.ui.show('play'); w.run(1); expect(w.said).toHaveLength(1); expect(w.progress.takeOpened).toHaveBeenCalledOnce();
  });
  it('à pied, personne ne parle tant que le héros est dans la galerie ; sur la place, si', () => {
    const v = village(), { position: at } = v.ctx.player(), { portail } = PASSAGES, [mx, mz] = mouthOf(portail, 'village');
    Object.assign(v.ctx.player(), { setCombat: () => undefined }); at.set(portail.at[0] - 0.7, 1, portail.at[1]); v.mode.enter({ back: true, onFoot: true }); v.run(5); expect(v.said).toEqual([]);
    at.set(mx, 1, portail.at[1]); v.run(5); at.set(mx, 1, mz); v.run(5); expect(v.said).toEqual([]);
    at.set(0, 1, -19); v.run(0.7); expect(v.said).toEqual([]); v.run(0.2); expect(v.said).toEqual([WELCOME]);
    // Entré, il peut reculer d'un pas : l'attente ne repart pas.
    const w = village(); Object.assign(w.ctx.player(), { setCombat: () => undefined }).position.set(0, 1, -19); w.mode.enter({ back: true, onFoot: true }); w.run(0.5); w.ctx.player().position.z = -22; w.run(0.5); expect(w.said).toHaveLength(1);
  });
});

describe('leçon du premier duel', () => {
  async function lesson(over: Partial<Profile> = {}, place = 'arene') {
    const { ctx } = fakeWorld(), level = { ...flatLevel(), id: place }; ctx.level = () => level as unknown as ReturnType<Ctx['level']>;
    const save = vi.fn(), profile = { ...defaultProfile(), ...over }, { Guide } = await import('../src/ui/hud/guide'), g = new Guide(ctx, { profile, save } as unknown as Progress), el = dom(g.el);
    const run = (s: number): void => { for (let i = Math.round(s * 60); i > 0; i--) { g.update(1 / 60); g.teach(1 / 60); } };
    const start = (mode: 'defi' | 'ligne' | 'entrainement'): void => { ctx.bus.emit('duel:start', { rival: 'Ada', mode }); ctx.bus.emit('duel:round', { round: 1, score: [0, 0], in: 3 }); };
    return { ctx, g, profile, save, run, start, level, text: () => el.querySelector('p')!.textContent };
  }
  it('frapper, enchaîner, garder, esquiver ; rien pendant le compte, rien après la fin', async () => {
    const l = await lesson(), { bus } = l.ctx; l.start('defi'); l.run(3); expect(l.g.shown).toBe(false);
    bus.emit('duel:go', {}); l.run(0.1); expect(l.g.shown).toBe(true); expect(l.text()).toContain('pour frapper');
    for (const dir of ['left', 'right', 'up'] as const) bus.emit('player:swing', { dir, kind: 'light', chain: 2 } as never);
    l.run(2.5); expect(l.text()).toContain('s’enchaînent'); l.run(2.5); expect(l.text()).toContain('pour garder');
    bus.emit('duel:end', { winner: 'me', final: false, score: [1, 0] }); l.run(1); expect(l.g.shown).toBe(false);
    bus.emit('duel:round', { round: 2, score: [1, 0], in: 3 }); l.run(1); bus.emit('duel:go', {}); l.run(0.1); expect(l.g.shown).toBe(true); expect(l.text()).toContain('pour garder');
    for (let i = 0; i < 4; i++) bus.emit('player:guard', { up: true } as never); l.run(2.5); expect(l.text()).toContain('esquiver'); expect(l.text()).not.toContain('zones rouges');
    bus.emit('duel:end', { winner: 'me', final: true, score: [2, 0] }); l.run(1); expect(l.g.shown).toBe(false); expect([l.profile.seenGuide, l.save.mock.calls.length]).toEqual([false, 0]);
    // La revanche ne la rejoue pas ; la première nuit, si.
    l.start('defi'); bus.emit('duel:go', {}); l.run(1); expect(l.g.shown).toBe(false);
    l.level.id = 'forge'; bus.emit('night:start', { name: 'N', intro: 'I' }); l.run(0.1); expect(l.g.shown).toBe(true); expect(l.text()).toContain('Déplacez-vous');
  });
  it('jamais en ligne, ni pour qui a déjà appris ou déjà combattu ; elle s’arrête si l’on s’en va', async () => {
    for (const [mode, over] of [['ligne', {}], ['defi', { seenGuide: true }], ['defi', { arena: { beaten: [], won: 0, lost: 1 } }]] as const) { const l = await lesson(over as Partial<Profile>); l.start(mode); l.ctx.bus.emit('duel:go', {}); l.run(1); expect(l.g.shown, mode).toBe(false); }
    const l = await lesson(); l.start('entrainement'); l.ctx.bus.emit('duel:go', {}); l.run(1); expect(l.g.shown).toBe(true); l.level.id = 'village'; l.run(0.1); expect(l.g.shown).toBe(false); expect(l.profile.seenGuide).toBe(false);
  });
});

describe('fin de manche', () => {
  it('les losanges portent le score, sans chiffre ; le bandeau se réduit puis reprend sa taille', async () => {
    const { Rounds } = await import('../src/ui/rounds'), { ctx } = fakeWorld(), say = vi.fn(), r = new Rounds(ctx, say), el = dom(r.el), { bus } = ctx;
    bus.emit('duel:start', { rival: 'Ada', mode: 'defi' }); bus.emit('duel:round', { round: 1, score: [0, 0], in: 3 }); expect(el.classes).not.toContain('end');
    bus.emit('duel:end', { winner: 'me', final: false, score: [1, 0] }); expect(el.classes).toContain('end'); expect(el.textContent).toBe('Manche gagnéeVousAda'); expect(el.querySelectorAll('.rd-pips .on')).toHaveLength(1); expect(say).toHaveBeenLastCalledWith('Manche gagnée. 1 à 0');
    bus.emit('duel:round', { round: 2, score: [1, 0], in: 3 }); expect(el.classes).not.toContain('end');
  });
});
