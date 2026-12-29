/** Écrans au clavier et à la souris : focus, touches au choix, capture, photo, boutique, dialogue, maîtrise, sauvegarde, bureau. */
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Settings } from '../src/core/types';
import type { ScreenEnv } from '../src/ui/data';
import { PointerLock } from '../src/game/pointer';
import { createGameProgress, type GameProgress } from '../src/game/progress';
import { writeSave, loadSave } from '../src/game/profile';
import { fakeWorld, MemoryStore } from './aide';
import { El, fakeDocument } from './fauxdom';

class Field extends El { type = 'text'; readOnly = false; value = ''; files: { text(): Promise<string> }[] = []; }
let store: MemoryStore, body: El, doc: ReturnType<typeof fakeDocument> & EventTarget & Record<string, unknown>, win: EventTarget & Record<string, unknown>;
beforeAll(() => {
  doc = Object.assign(new EventTarget(), { hidden: false }) as never; const f = fakeDocument();
  Object.defineProperties(doc, { activeElement: { get: () => El.active }, body: { value: f.body }, createElement: { value: (t: string) => (t === 'input' ? new Field('input') : f.createElement(t)) } }); body = f.body;
  win = Object.assign(new EventTarget(), { setTimeout, clearTimeout, matchMedia: () => ({ matches: true }) }) as never;
  Object.defineProperty(El.prototype, 'isConnected', { configurable: true, get(this: El) { let e: El = this; while (e.parent) e = e.parent; return e === body; } });
  for (const [k, v] of Object.entries({ document: doc, window: win, HTMLElement: El, Element: El, HTMLInputElement: Field, CSS: { escape: (s: string) => s }, requestAnimationFrame: (fn: () => void) => { fn(); return 0; } })) vi.stubGlobal(k, v);
  vi.stubGlobal('localStorage', { getItem: (k: string) => store.getItem(k), setItem: (k: string, v: string) => store.setItem(k, v) });
});
beforeEach(() => { store = new MemoryStore(); body.replaceChildren(); El.active = null; });
afterAll(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

function env(over: Record<string, unknown> = {}): { env: ScreenEnv; progress: GameProgress; acts: Record<string, ReturnType<typeof vi.fn>>; back: ReturnType<typeof vi.fn> } {
  const { ctx } = fakeWorld(), progress = createGameProgress(ctx, store), back = vi.fn(), acts = { closePanel: vi.fn(), applySettings: vi.fn((s: Partial<Settings>) => { Object.assign(ctx.settings, s); }) };
  return { progress, acts, back, env: { ctx, progress, actions: acts, back, night: () => ({ on: false, vigil: false, held: false }), place: () => 'village', openGear: vi.fn(), say: vi.fn(), ...over } as unknown as ScreenEnv };
}
const mount = <T extends { el: HTMLElement }>(v: T): T => { body.replaceChildren(v.el as unknown as El); return v; };
const all = (sel: string): El[] => body.querySelectorAll(sel), text = (sel: string): string => body.querySelector(sel)?.textContent ?? '';
const fire = (e: unknown, k: string, o: object = {}): void => { for (const f of (e as El).on.get(k) ?? []) f({ target: e, ...o }); };

describe('déplacement du focus', () => {
  const place = (e: El, x: number, y: number): El => Object.assign(e, { getBoundingClientRect: () => ({ left: x, top: y, width: 100, height: 20 }) });
  const board = () => { const [a, b, c, d] = [[0, 0], [200, 0], [0, 100], [200, 100]].map(([x, y]) => place(new El('button'), x!, y!)) as [El, El, El, El]; const root = { querySelectorAll: () => [a, b, c, d] } as unknown as HTMLElement; return { a, b, c, d, root }; };
  it('les flèches vont au plus proche dans leur sens, et s’arrêtent au bord', async () => {
    const { moveFocus } = await import('../src/ui/focus'), { a, b, c, d, root } = board();
    expect(moveFocus(root, 'ArrowDown')).toBe(true); expect(El.active).toBe(a);
    for (const [code, to] of [['ArrowRight', b], ['ArrowDown', d], ['ArrowLeft', c], ['ArrowUp', a]] as const) { expect(moveFocus(root, code)).toBe(true); expect(El.active).toBe(to); }
    expect(moveFocus(root, 'ArrowUp')).toBe(false); expect(moveFocus(root, 'ArrowLeft')).toBe(false); expect(El.active).toBe(a); expect(moveFocus({ querySelectorAll: () => [] } as never, 'ArrowUp')).toBe(false);
  });
  it('un curseur garde gauche et droite pour lui', async () => { const { moveFocus } = await import('../src/ui/focus'), r = place(Object.assign(new Field('input'), { type: 'range' }), 0, 0), b = place(new El('button'), 200, 0); r.focus(); expect(moveFocus({ querySelectorAll: () => [r, b] } as never, 'ArrowRight')).toBe(false); expect(El.active).toBe(r); });
  it('Tab boucle dans les deux sens ; un champ de texte se reconnaît', async () => {
    const { cycle, typing } = await import('../src/ui/focus'), { a, b, d, root } = board(); cycle(root, false); expect(El.active).toBe(a); cycle(root, true); expect(El.active).toBe(d); cycle(root, false); expect(El.active).toBe(a); cycle(root, false); expect(El.active).toBe(b);
    expect(typing()).toBe(false); const f = new Field('input'); f.focus(); expect(typing()).toBe(true); f.readOnly = true; expect(typing()).toBe(false);
  });
});

describe('touches au choix', () => {
  const send = (code: string, o: object = {}): void => { const e = Object.assign(new Event('keydown', { cancelable: true }), { code, key: code.at(-1)!.toLowerCase(), repeat: false, ...o }); Object.defineProperty(e, 'isTrusted', { value: true }); for (const f of heard) f(e as never); };
  const heard = new Set<(e: KeyboardEvent) => void>();
  const table = async () => {
    heard.clear(); Object.assign(win, { addEventListener: (k: string, f: never) => { if (k === 'keydown') heard.add(f); }, removeEventListener: (k: string, f: never) => { if (k === 'keydown') heard.delete(f); } });
    const { KeyTable } = await import('../src/ui/keys'), e = env(), t = mount(new KeyTable(e.env)); return { ...e, t, rows: all('.bind') };
  };
  it('prend la nouvelle touche, échange avec celle qui l’avait, et le dit', async () => {
    const { rows, env: e } = await table(); rows[0]!.click(); expect(rows[0]!.textContent).toBe('Appuyez…'); send('KeyS'); // « reculer »
    expect(e.ctx.settings.keys.avant).toBe('KeyS'); expect(e.ctx.settings.keys.arriere).toBe('KeyW'); expect(text('.bind-note')).toContain('passe sur'); expect(heard.size).toBe(0);
    rows[0]!.click(); send('KeyP'); expect(text('.bind-note')).toBe('C’est noté.'); all('.ink')[0]!.click(); expect(e.ctx.settings.keys).toEqual({});
  });
  it('Échap ne change rien, une touche réservée est refusée, un second clic annule', async () => {
    const { rows, env: e, acts } = await table(); rows[1]!.click(); send('F5'); expect(text('.bind-note')).toContain('réservée'); send('KeyZ', { repeat: true }); send('Escape'); expect(text('.bind-note')).toBe('Rien n’a changé.');
    rows[1]!.click(); rows[1]!.click(); expect(heard.size).toBe(0); expect(acts.applySettings).not.toHaveBeenCalled(); expect(e.ctx.settings.keys).toEqual({});
  });
  it('écran fermé : le clavier n’est plus écouté', async () => { const { rows, acts } = await table(); rows[2]!.click(); body.replaceChildren(); send('KeyP'); expect(heard.size).toBe(0); expect(acts.applySettings).not.toHaveBeenCalled(); });
});

describe('capture de la souris', () => {
  const make = (answer: () => unknown = () => undefined) => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] }); Object.assign(win, { setTimeout, clearTimeout });
    const el = { requestPointerLock: vi.fn(answer) }, lost = vi.fn(), exit = vi.fn(); Object.assign(doc, { pointerLockElement: null, exitPointerLock: exit });
    const p = new PointerLock(el as never, lost), change = (on: boolean): void => { doc['pointerLockElement'] = on ? el : null; doc.dispatchEvent(new Event('pointerlockchange')); };
    return { p, el, lost, exit, change };
  };
  it('obtenue, perdue, puis redemandée seulement quand le navigateur l’accepte', () => {
    const { p, el, lost, change } = make(); p.request(); p.request(); expect(el.requestPointerLock).toHaveBeenCalledTimes(1); change(true); expect(p.ready).toBe(true);
    change(false); expect(lost).toHaveBeenCalledTimes(1); p.request(); vi.advanceTimersByTime(1000); expect(el.requestPointerLock).toHaveBeenCalledTimes(1); vi.advanceTimersByTime(400); expect(el.requestPointerLock).toHaveBeenCalledTimes(2); vi.useRealTimers();
  });
  it('arrivée après l’ouverture d’un menu, elle est rendue ; rendre soi-même n’est pas une perte', () => { const { p, exit, lost, change } = make(); p.request(); p.release(); change(true); expect(exit).toHaveBeenCalledTimes(1); change(false); expect(lost).not.toHaveBeenCalled(); vi.useRealTimers(); });
  it('trois refus : on joue sans capture ; à la manette on ne demande rien', async () => {
    const { p, el } = make(() => { throw new Error('non'); }); for (let i = 0; i < 3; i++) p.insist(); expect(p.ready).toBe(false); vi.spyOn(console, 'warn').mockImplementation(() => undefined); p.insist(); expect(p.ready).toBe(true); expect(el.requestPointerLock).toHaveBeenCalledTimes(3);
    const q = make(() => Promise.reject(new Error('non'))); q.p.pad = true; q.p.request(); expect(q.el.requestPointerLock).not.toHaveBeenCalled(); expect(q.p.ready).toBe(true); q.p.pad = false; q.p.request(); await Promise.resolve(); await Promise.resolve(); q.p.request(); expect(q.el.requestPointerLock).toHaveBeenCalledTimes(2); vi.useRealTimers();
    const r = make(); (r.el as { requestPointerLock?: unknown }).requestPointerLock = undefined; r.p.request(); expect(r.p.ready).toBe(true); vi.useRealTimers();
  });
});

describe('écrans', () => {
  it('film d’un duel : barre, flèches, allures et retour, sans jamais tirer la caméra seule', async () => {
    const { replayScreen } = await import('../src/ui/screens/replay'), blow = { t: 2, mine: false, dir: 'left', kind: 'light', shove: false, result: 'hit', damage: 9, guard: null, push: [0, 1] };
    const s = { at: 0, t: 2.5, span: 10, playing: true, pace: 0.5, blow, life: [0.5, 1] }, replay = { rounds: () => [{ round: 1, won: false, span: 10, blows: [blow] }, { round: 2, won: true, span: 8, blows: [] }], state: () => s, pick: vi.fn(), play: vi.fn(), pace: vi.fn(), seek: vi.fn(), jump: vi.fn(), seat: vi.fn(), drag: vi.fn(), close: vi.fn(), open: vi.fn() };
    const v = mount(replayScreen(env({ actions: { arena: { replay, last: () => ({ rival: 'Max' }) } } } as never).env)); expect(text('.rp-say')).toBe('Coup reçu par la gauche. Votre garde était baissée.'); expect(text('.rp-time')).toContain('0 min 02');
    expect(v.onArrow!('ArrowLeft')).toBe(true); expect(replay.jump).toHaveBeenLastCalledWith(-1); v.onArrow!('ArrowRight'); expect(replay.jump).toHaveBeenLastCalledWith(1); expect(v.onKey!('Space')).toBe(true); expect(replay.play).toHaveBeenLastCalledWith(false);
    v.onKey!('KeyR'); v.onKey!('KeyV'); expect(replay.pace).toHaveBeenCalled(); expect(replay.seat).toHaveBeenCalled(); expect(v.onKey!('KeyW')).toBe(false); expect(replay.drag).not.toHaveBeenCalled();
    fire(v.el, 'pointerdown', { button: 0, clientX: 5, clientY: 5, pointerId: 1 }); fire(v.el, 'pointermove', { clientX: 9, clientY: 6 }); expect(replay.drag).toHaveBeenCalledTimes(1); s.at = 1; v.update!(0.1); v.onKey!('Escape'); expect(replay.close).toHaveBeenCalled();
  });
  it('photo : un seul déclenchement à la fois, glisser tourne la vue, Échap rend la main', async () => {
    const { photoScreen } = await import('../src/ui/screens/photo'); let done: (ok: boolean) => void = () => undefined;
    const photo = { shoot: vi.fn(() => new Promise<boolean>((r) => { done = r; })), arms: vi.fn(), reset: vi.fn(), stop: vi.fn(), drag: vi.fn() }, v = mount(photoScreen(env({ actions: { photo } }).env)), [shoot, hands, reset] = all('.ph-b');
    shoot!.click(); shoot!.click(); expect(photo.shoot).toHaveBeenCalledTimes(1); done(true); await Promise.resolve(); await Promise.resolve(); expect(text('.ph-note')).toContain('prête'); shoot!.click(); done(false); await Promise.resolve(); await Promise.resolve(); expect(text('.ph-note')).toContain('pas pu');
    hands!.click(); expect(photo.arms).toHaveBeenLastCalledWith(true); expect(hands!.getAttribute('aria-pressed')).toBe('true'); reset!.click(); expect(photo.reset).toHaveBeenCalled();
    fire(v.el, 'pointermove', { clientX: 9, clientY: 9 }); expect(photo.drag).not.toHaveBeenCalled(); fire(v.el, 'pointerdown', { button: 0, clientX: 10, clientY: 10, pointerId: 1 }); fire(v.el, 'pointermove', { clientX: 30, clientY: 5 }); expect(photo.drag).toHaveBeenCalledWith(20, -5); fire(v.el, 'pointerup'); fire(v.el, 'pointermove', { clientX: 90, clientY: 5 }); expect(photo.drag).toHaveBeenCalledTimes(1);
    expect(v.onKey!('KeyW')).toBe(false); expect(v.onKey!('Space')).toBe(true); expect(v.onKey!('Escape')).toBe(true); expect(photo.stop).toHaveBeenCalled();
  });
  it('dialogue : un seul choix compte, Échap ferme sans choisir, un mot simple se continue', async () => {
    const { dialogScreen } = await import('../src/ui/screens/dialog'), onChoice = vi.fn(), e = env(), v = mount(dialogScreen(e.env, { speaker: 'Maud', text: 'Alors ?', choices: ['Oui', 'Non'], onChoice }));
    expect(text('.talk-who')).toBe('Maudarmurière'); expect(v.onKey!('Digit3')).toBe(false); expect(v.onKey!('Digit2')).toBe(true); v.onKey!('Digit1'); expect(onChoice.mock.calls).toEqual([[1]]); expect(e.acts.closePanel).toHaveBeenCalledTimes(1);
    const w = mount(dialogScreen(e.env, { speaker: 'Lise', text: '…', choices: ['Oui'], onChoice })); w.onKey!('Escape'); expect(onChoice).toHaveBeenCalledTimes(1); expect(e.acts.closePanel).toHaveBeenCalledTimes(2);
    const one = vi.fn(), x = mount(dialogScreen(e.env, { text: 'Bon.', onChoice: one })); expect(x.onKey!('Escape')).toBe(true); expect(one).toHaveBeenCalledWith(0); expect(() => mount(dialogScreen(e.env, null))).not.toThrow();
  });
  it('boutique : acheter retire l’or et monte le niveau ; sans or, elle dit ce qui manque', async () => {
    const { shopScreen } = await import('../src/ui/screens/shop'), e = env(), p = e.progress; p.profile.gold = 5000; const v = mount(shopScreen(e.env, { note: 'Bonsoir.' })), id = p.shop()[0]!.id, price = p.shop()[0]!.price;
    const b = (): El => body.querySelector(`[data-row="${id}"]`)!.querySelector('button')!; b().click(); expect(p.profile.gold).toBe(5000 - price); expect(p.shop()[0]!.level).toBe(1); expect(text('.wares-status')).toContain('niveau 1'); expect(El.active).toBe(b());
    p.profile.gold = 0; mount(shopScreen(e.env, null)); b().click(); expect(text('.wares-status')).toContain('Il manque'); expect(p.shop()[0]!.level).toBe(1); expect(v.onKey!('KeyG')).toBe(true); expect(e.env.openGear).toHaveBeenCalled(); expect(v.onKey!('KeyA')).toBe(false); expect(v.onKey!('Escape')).toBe(true);
  });
  it('établi : ce qui manque se lit, forger dépense et retire la pièce de la liste, fondre rend un éclat', async () => {
    const { benchScreen } = await import('../src/ui/screens/bench'), e = env({ openBench: vi.fn() }), p = e.progress; let v = mount(benchScreen(e.env)); const n = p.recipes().length; expect(all('.ware')).toHaveLength(n + 1); all('.ware')[0]!.querySelector('button')!.click(); expect(text('.wares-status')).toContain('Il manque'); expect(all('.bench-no').length).toBeGreaterThan(n);
    const r = p.recipes()[2]!; p.profile.gold = r.gold; p.profile.matter = { ...r.need }; v = mount(benchScreen(e.env)); expect(all('.ware')[0]!.getAttribute('data-row')).toBe(r.id); all('.ware')[0]!.querySelector('button')!.click(); expect(p.profile.gear).toEqual([r.id]); expect(p.profile.gold).toBe(0); expect(all('.ware')).toHaveLength(n); expect(text('.wares-status')).toContain(r.name);
    p.profile.matter = { fer: 2, cuir: 2, resine: 2 }; v = mount(benchScreen(e.env)); body.querySelector('[data-row="fonte"]')!.querySelector('button')!.click(); expect(p.profile.shards).toBe(1); expect(v.onKey!('KeyG')).toBe(true); expect(v.onKey!('KeyA')).toBe(false); expect(v.onKey!('Escape')).toBe(true); expect(e.back).toHaveBeenCalled();
    const { shopScreen } = await import('../src/ui/screens/shop'); expect(mount(shopScreen(e.env, null)).onKey!('KeyE')).toBe(true); expect(e.env.openBench).toHaveBeenCalled();
  });
  it('journal : les trouvailles se relisent, sans dire à qui les montrer', async () => {
    const { journalScreen } = await import('../src/ui/screens/journal'), e = env(), v = mount(journalScreen(e.env)); v.onKey!('KeyT'); expect(text('#jr-detail')).toContain('Rien pour l’instant'); e.progress.profile.curios = ['cle', 'cle', 'cheval']; v.onKey!('KeyT'); expect(text('#jr-detail')).toContain('Clé sans serrure× 2'); expect(text('#jr-detail')).toContain('Cheval à trois pattes');
  });
  it('maîtrise : scellée au début, un geste par palier, et rien ne bouge pendant la nuit', async () => {
    const { artsScreen } = await import('../src/ui/screens/arts'), e = env(), p = e.progress.profile; p.hero = 'ilse'; const v = mount(artsScreen(e.env)); expect(all('.ar-tier')).toHaveLength(4); expect(all('.ar-shut')).toHaveLength(4); v.onKey!('Digit1'); expect(all('[aria-pressed="true"]').filter((x) => x.classes.includes('ar-card'))).toHaveLength(0);
    p.held.ilse = 99; const w = mount(artsScreen(e.env)), on = (): string[] => all('.ar-card').filter((c) => c.getAttribute('aria-pressed') === 'true').map((c) => c.getAttribute('data-art')!); w.onKey!('Digit1'); expect(on()).toEqual(['moulinet']); w.onKey!('Digit2'); expect(on()).toEqual(['herisson']); w.onKey!('Digit6'); expect(on()).toEqual(['herisson', 'treuil']);
    all('[data-hero="oric"]')[0]!.click(); expect(all('.ar-shut')).toHaveLength(4); expect(w.onKey!('KeyM')).toBe(true); expect(e.back).toHaveBeenCalled();
    e.env.night = () => ({ on: true, vigil: false, held: false }); const n = mount(artsScreen(e.env)); n.onKey!('Digit1'); expect(on()).toEqual(['herisson', 'treuil']);
  });
  it('maîtrise : garder un trait se confirme, se relit, et ne se défait plus', async () => {
    const { artsScreen } = await import('../src/ui/screens/arts'), e = env(), p = e.progress.profile; p.hero = 'oric'; p.traits = ['fer_brise', 'dos_tourne']; p.bent = { oric: 'dos_tourne' }; p.roots = { oric: { n: 19 } }; mount(artsScreen(e.env));
    expect(all('[data-keep]')).toHaveLength(0); expect(text('[data-trait="dos_tourne"]')).toContain('19 vagues sur 20');
    p.roots = { oric: { n: 20 } }; mount(artsScreen(e.env)); all('[data-keep]')[0]!.click(); expect(p.roots.oric!.kept).toBeUndefined(); expect(text('[data-keep]')).toContain('On n’y revient pas');
    all('[data-hero="sifa"]')[0]!.click(); all('[data-hero="oric"]')[0]!.click(); expect(text('[data-keep]')).toContain('pour toujours');
    all('[data-keep]')[0]!.click(); all('[data-keep]')[0]!.click(); expect(p.roots.oric!.kept).toBe('dos_tourne'); expect(all('[data-keep]')).toHaveLength(0); expect(text('[data-trait="dos_tourne"]')).toContain('Gardé');
    all('[data-trait="dos_tourne"]')[0]!.click(); expect(p.roots.oric!.kept).toBe('dos_tourne'); all('[data-trait="fer_brise"]')[0]!.click(); expect(p.bent.oric).toBe('fer_brise');
    e.env.night = () => ({ on: true, vigil: false, held: false }); p.roots = { oric: { n: 20 } }; mount(artsScreen(e.env)); expect(all('[data-keep]')).toHaveLength(0);
  });
  it('maîtrise : une leçon prend la place du premier palier, dit de qui elle vient, et ne se touche plus', async () => {
    const { artsScreen } = await import('../src/ui/screens/arts'), e = env(), p = e.progress.profile; p.hero = 'oric'; p.held = { oric: 99 }; p.arts = { oric: ['fracas'] }; p.learned = { oric: 'percee' }; mount(artsScreen(e.env));
    expect(text('[data-art="percee"]')).toContain('Appris de Brenna'); expect(text('[data-art="percee"]')).toContain('Contrecoup, Bélier'); expect(all('[data-art="belier"]')).toHaveLength(0); expect(all('[data-twin="0"]')).toHaveLength(0); expect(all('[data-twin="1"]')).toHaveLength(1);
    expect(text('[data-voie="enclume"]')).toContain('Crochet, Appel'); expect(text('[data-voie="enclume"]')).not.toContain('Bélier');
    all('[data-art="percee"]')[0]!.click(); expect(p.learned.oric).toBe('percee'); expect(p.arts.oric).toEqual(['fracas']); all('[data-hero="sifa"]')[0]!.click(); expect(all('[data-art="bond"]')).toHaveLength(1);
  });
  it('sauvegarde : un import se confirme, se refuse, et un faux fichier ne change rien', async () => {
    const { saveBox } = await import('../src/ui/savebox'), e = env(), other = loadSave(null); other.profile.gold = 777; other.profile.hero = 'ilse'; const keep = new MemoryStore(); writeSave(keep, other); const file = [...keep.data.values()][0]!;
    const reload = vi.fn(), box = (): Field => { mount({ el: saveBox(e.env, reload) }); return body.querySelector('input') as Field; }, give = async (t: string | null): Promise<void> => { const f = box(); f.files = [{ text: () => (t === null ? Promise.reject(new Error('x')) : Promise.resolve(t)) }]; fire(f, 'change'); for (let i = 0; i < 4; i++) await Promise.resolve(); };
    e.progress.save(); await give('{}'); expect(text('.sv-say')).toContain('n’est pas une sauvegarde'); await give(null); expect(text('.sv-say')).toContain('ne se lit pas');
    await give(file); expect(text('.sv-ask')).toContain('Ilse'); const [no, yes] = body.querySelector('.sv-ask')!.querySelectorAll('button'); no!.click(); expect(body.querySelector('.sv-ask')!.hidden).toBe(true); expect(reload).not.toHaveBeenCalled(); yes!.click(); expect(reload).toHaveBeenCalledTimes(1); expect(loadSave(store).profile.gold).toBe(777);
    vi.stubGlobal('URL', { createObjectURL: () => 'blob:x', revokeObjectURL: () => undefined }); box(); all('.ink')[0]!.click(); expect(text('.sv-say')).toContain('Fichier de sauvegarde créé'); vi.stubGlobal('URL', URL);
  });
  it('application de bureau : prête une seule fois ; plein écran par le bureau, sinon par le navigateur', async () => {
    const d = await import('../src/ui/desktop'), desk = { pret: vi.fn(), pleinEcran: vi.fn(), quitter: vi.fn() }, ask = vi.fn(() => Promise.resolve()), leave = vi.fn(() => Promise.resolve()); Object.assign(doc, { documentElement: { requestFullscreen: ask }, exitFullscreen: leave, fullscreenElement: null, fullscreenEnabled: false });
    expect(d.canFullscreen()).toBe(false); d.fullscreen(); expect(ask).toHaveBeenCalled(); doc['fullscreenElement'] = {}; d.fullscreen(); expect(leave).toHaveBeenCalled(); win['bureau'] = desk; expect(d.canFullscreen()).toBe(true); d.fullscreen(); expect(desk.pleinEcran).toHaveBeenCalled(); d.readySoon(); d.ready(); expect(desk.pret).toHaveBeenCalledTimes(1); delete win['bureau'];
  });
});
