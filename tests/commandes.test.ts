/** Touches au choix et manette : le vrai héros, de vrais événements, un faux boîtier. */
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { ACTIONS, canon, cleanKeys, codeOf, controls, fill, hint, learn, readFrom, rebind, type Keys } from '../src/core/controls';
import type { HeroId, HeroStats, PlayerSystem } from '../src/core/types';
import { HERO_BASE } from '../src/game/balance';
import { Pad, shape } from '../src/game/pad';
import { cleanSettings } from '../src/game/profile';
import { createPlayer } from '../src/player';
import { fakeWorld, flatLevel } from './aide';

const STEP = 1 / 60;
class Ev extends Event { code: string; key = ''; repeat = false; button: number; movementX: number; movementY: number;
  constructor(t: string, o: { code?: string; button?: number; movementX?: number; movementY?: number } = {}) { super(t, { cancelable: true }); this.code = o.code ?? ''; this.button = o.button ?? 0; this.movementX = o.movementX ?? 0; this.movementY = o.movementY ?? 0; } }
class Btn { clicks = 0; click(): void { this.clicks++; } } class Inp { type = 'range'; value = 5; dispatchEvent = vi.fn(); stepUp(): void { this.value++; } stepDown(): void { this.value--; } }

describe('touches au choix', () => {
  it('sans changement, chaque touche garde son rôle, les deux Maj ne font qu’une', () => {
    for (const a of ACTIONS) expect(canon({}, a.code)).toBe(a.code); expect(canon({}, 'ShiftRight')).toBe('ShiftLeft'); expect(canon({}, 'Enter')).toBe('Enter');
  });
  it('un conflit échange les deux touches : aucune action n’en reste privée', () => {
    let k: Keys = rebind({}, 'esquive', 'KeyC'); expect(k).toEqual({ esquive: 'KeyC', saut: 'Space' }); expect(canon(k, 'KeyC')).toBe('Space'); expect(canon(k, 'Space')).toBe('KeyC');
    k = rebind(k, 'esquive', 'Space'); expect(k).toEqual({});
    k = {}; let r = 7; for (let i = 0; i < 400; i++) { r = (r * 16807) % 2147483647; const codes = ['KeyA', 'KeyE', 'Digit4', 'Space', 'ShiftRight', 'KeyP', 'Numpad1', 'KeyW']; k = rebind(k, ACTIONS[r % ACTIONS.length]!.id, codes[(r >> 5) % 8]!); expect(new Set(ACTIONS.map((a) => codeOf(k, a.id))).size).toBe(ACTIONS.length); }
  });
  it('une touche libérée ne fait plus rien ; les touches réservées sont refusées', () => {
    expect(canon(rebind({}, 'action', 'KeyP'), 'KeyE')).toBe(''); for (const c of ['Escape', 'Enter', 'Tab', 'ArrowUp', 'F5', 'ControlLeft', 'MetaLeft']) expect(rebind({}, 'action', c)).toEqual({});
  });
  it('la sauvegarde se relit, une ancienne ou une abîmée rend les touches d’origine', () => {
    expect(cleanSettings({ keys: { action: 'KeyP' }, padLook: 99, rumble: false })).toMatchObject({ keys: { action: 'KeyP' }, padLook: 3, rumble: false, padInvert: false });
    expect(cleanSettings({ volume: 0.5 })).toMatchObject({ keys: {}, padLook: 1, rumble: true });
    for (const bad of [null, 3, 'x', [], { action: 'Escape' }, { action: 'KeyW' }, { zzz: 'KeyP' }]) expect(cleanKeys(bad)).toEqual({});
  });
  it('une partie d’avant les pas légers garde ses touches, même si elle se servait de X', () => {
    expect(cleanKeys({ action: 'KeyX' })).toEqual({ action: 'KeyX', doux: 'KeyV' }); expect(cleanKeys({ action: 'KeyX', estoc: 'KeyV' })).toEqual({ action: 'KeyX', estoc: 'KeyV', doux: 'KeyB' });
    const k = rebind({}, 'action', 'KeyX'); expect(k).toEqual({ action: 'KeyX', doux: 'KeyE' }); expect(cleanKeys(k)).toEqual(k);
  });
  it('les textes nomment la touche choisie, le bon bouton de souris, ou la manette', () => {
    readFrom({ keys: { esquive: 'KeyP' }, swapMouse: true }); expect(fill('{esquive}, {frapper}, {garder}')).toBe('P, Clic droit, Clic gauche'); expect(fill('{la souris|le stick}')).toBe('la souris');
    expect(fill('{{avant} {gauche}|le stick}')).toBe('Z Q'); learn('KeyW', 'w'); expect(hint('avant')).toBe('W'); learn('KeyW', 'z');
    controls.device = 'manette'; controls.brand = 'playstation'; expect(fill('{esquive}, {frapper}, {la souris|le stick}')).toBe('Croix, R2, le stick');
    controls.device = 'clavier'; controls.brand = 'xbox'; readFrom({ keys: {}, swapMouse: false });
  });
});

describe('la manette', () => {
  const win = new EventTarget(); const doc = { activeElement: null as unknown, hasFocus: () => true };
  let g: { index: number; id: string; connected: boolean; axes: number[]; buttons: { value: number; pressed: boolean }[] }, playing = true, pad: Pad, hero: PlayerSystem | null = null, acts: string[] = [], paused = 0, t = 0; const seen: string[] = [];
  let world: ReturnType<typeof fakeWorld>;
  beforeAll(() => { vi.stubGlobal('window', win); vi.stubGlobal('document', doc); vi.stubGlobal('KeyboardEvent', Ev); vi.stubGlobal('MouseEvent', Ev); vi.stubGlobal('HTMLInputElement', Inp); vi.stubGlobal('HTMLButtonElement', Btn); win.addEventListener('keydown', (e) => seen.push((e as Ev).code)); });
  afterAll(() => { vi.unstubAllGlobals(); });
  beforeEach(() => { g = { index: 0, id: 'Xbox', connected: true, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ value: 0, pressed: false })) }; playing = true; paused = 0; acts = []; seen.length = 0; doc.activeElement = null; world = fakeWorld(); });
  afterEach(() => { hero?.dispose(); hero = null; controls.device = 'clavier'; controls.move.x = controls.move.y = 0; });
  const arm = (id: HeroId = 'brenna', keys: Keys = {}): PlayerSystem => {
    const w = world; w.ctx.settings.keys = keys; w.ctx.stats = () => HERO_BASE[id] as HeroStats; w.ctx.level = () => flatLevel(); hero = createPlayer(w.ctx, new EventTarget() as unknown as HTMLElement); hero.setHero(id);
    pad = new Pad({ ctx: w.ctx, playing: () => playing, pause: () => { paused++; }, switched: () => undefined }, () => [g as unknown as Gamepad]);
    for (const k of ['player:swing', 'player:skill', 'player:dodge', 'player:shove'] as const) w.ctx.bus.on(k, (e) => acts.push(k === 'player:swing' ? `${(e as { kind: string }).kind}:${(e as { dir: string }).dir}` : k)); return hero;
  };
  const run = (s: number): void => { for (let i = Math.round(s * 60); i > 0; i--) { pad.poll(STEP); hero!.update(STEP, t += STEP); } };
  const set = (n: number, v: number): void => { g.buttons[n] = { value: v, pressed: v > 0.5 }; };

  it('posée sur la table, elle ne bouge rien et ne prend pas la main', () => {
    const h = arm(); g.axes = [0.09, -0.11, 0.1, 0.12]; run(3); expect([h.yaw, h.pitch, h.position.length()]).toEqual([0, 0, 0]); expect(controls.device).toBe('clavier'); expect(shape(0.1, 0.1)).toEqual([0, 0]); expect(Math.hypot(...shape(1, 1))).toBeCloseTo(1);
  });
  it('sans stick droit, la vue ne tourne jamais, même en se battant', () => {
    const h = arm(); g.axes = [0.7, -0.7, 0, 0]; set(7, 1); run(2); set(7, 0); set(0, 1); run(0.5); expect([h.yaw, h.pitch]).toEqual([0, 0]); expect(acts.length).toBeGreaterThan(1);
  });
  it('le stick droit tourne la vue à la même allure quelle que soit la cadence d’image ou la souris', () => {
    const turn = (fps: number, sens: number): number => { world = fakeWorld(); const h = arm(); world.ctx.settings.sensitivity = sens; g.axes = [0, 0, 1, 0]; for (let i = 0; i < fps; i++) { pad.poll(1 / fps); h.update(1 / fps, t += 1 / fps); } const y = h.yaw; h.dispose(); return y; };
    const a = turn(60, 1); expect(a).toBeLessThan(-2.5); expect(turn(120, 1)).toBeCloseTo(a, 1); expect(turn(60, 2.5)).toBeCloseTo(a, 1);
  });
  it('le sens du stick droit donne le sens du coup', () => {
    for (const [x, y, dir] of [[1, 0, 'right'], [-1, 0, 'left'], [0, -1, 'up'], [0, 1, 'down']] as const) { world = fakeWorld(); acts = []; const h = arm(); g.axes = [0, 0, x, y]; run(0.1); set(7, 1); run(0.5); expect(acts[0], dir).toBe(`light:${dir}`); set(7, 0); g.axes = [0, 0, 0, 0]; run(0.1); h.dispose(); }
  });
  it('le stick gauche dose l’allure ; un pouce un peu de travers ne fait pas reculer', () => {
    const h = arm(); g.axes = [0, -1, 0, 0]; run(1); const fast = h.velocity.length(); g.axes = [0, -0.5, 0, 0]; run(1); expect(h.velocity.length()).toBeLessThan(fast * 0.7); expect(h.velocity.length()).toBeGreaterThan(fast * 0.25);
    g.axes = [1, 0.15, 0, 0]; run(1); expect(controls.move.y).toBe(0);
  });
  it('mêmes gestes qu’au clavier : estoc, garde, bourrade, esquive, compétence, course, touches changées comprises', () => {
    const h = arm('brenna', { action: 'KeyP', esquive: 'KeyO', estoc: 'Digit4', courir: 'KeyL' });
    set(5, 1); run(0.6); expect(acts[0]).toMatch(/^thrust/); set(5, 0); run(0.6); set(6, 1); run(0.3); expect(h.guard.up).toBe(true); set(7, 1); run(0.5); expect(acts).toContain('player:shove'); set(7, 0); set(6, 0); run(0.8); expect(h.guard.up).toBe(false);
    set(0, 1); run(0.1); set(0, 0); run(0.6); expect(acts).toContain('player:dodge'); set(2, 1); run(0.2); expect(acts).toContain('player:skill'); set(2, 0); run(1);
    g.axes = [0, -1, 0, 0]; run(1); const walk = h.velocity.length(); set(4, 1); run(1); expect(h.velocity.length()).toBeGreaterThan(walk * 1.3); set(4, 0); run(1); expect(h.velocity.length()).toBeCloseTo(walk, 0);
    h.teleport(h.position.clone().set(0, 0, 20), 0); set(10, 1); run(0.1); set(10, 0); run(1); expect(h.velocity.length()).toBeGreaterThan(walk * 1.3); g.axes = [0, 0, 0, 0]; run(0.5); g.axes = [0, -1, 0, 0]; run(1); expect(h.velocity.length()).toBeCloseTo(walk, 0);
  });
  it('gâchettes et boutons de souris inversés vont ensemble', () => { const h = arm(); world.ctx.settings.swapMouse = true; set(6, 1); run(0.3); expect(h.guard.up).toBe(true); expect(acts).toEqual([]); });
  it('rien ne reste collé : menu ouvert, fenêtre quittée, manette débranchée', () => {
    const h = arm(); const hold = (): void => { g.axes = [0, -1, 0, 0]; set(6, 1); set(4, 1); run(0.3); expect(h.guard.up).toBe(true); };
    hold(); playing = false; run(0.1); expect(h.guard.up).toBe(false); expect(controls.move).toEqual({ x: 0, y: 0 }); playing = true; set(6, 0); run(0.1);
    hold(); doc.hasFocus = () => false; run(0.1); expect(h.guard.up).toBe(false); doc.hasFocus = () => true; set(6, 0); run(0.1);
    hold(); g.connected = false; win.dispatchEvent(Object.assign(new Event('gamepaddisconnected'), { gamepad: g })); run(0.8); expect(h.guard.up).toBe(false); expect(paused).toBe(1); expect(controls.device).toBe('clavier'); expect(h.velocity.length()).toBeLessThan(1);
  });
  it('dans les menus : flèches répétées, valider, revenir, curseurs', () => {
    arm(); playing = false; g.axes = [0, 1, 0, 0]; for (let i = 0; i < 60; i++) pad.poll(STEP); const n = seen.filter((c) => c === 'ArrowDown').length; expect(n).toBeGreaterThanOrEqual(4); expect(n).toBeLessThanOrEqual(7); g.axes = [0, 0, 0, 0]; pad.poll(STEP);
    const b = new Btn(); doc.activeElement = b; set(0, 1); for (let i = 0; i < 90; i++) pad.poll(STEP); expect(b.clicks).toBe(1); set(0, 0); pad.poll(STEP); set(1, 1); pad.poll(STEP); expect(seen.at(-1)).toBe('Escape'); set(1, 0); pad.poll(STEP);
    const i = new Inp(); doc.activeElement = i; set(15, 1); pad.poll(STEP); expect(i.value).toBe(6); expect(i.dispatchEvent).toHaveBeenCalledOnce();
  });
});
