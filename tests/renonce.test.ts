/** Le renoncement : un geste de base s'en va, la touche fait autre chose, et l'on peut le reprendre une seule fois. */
import * as THREE from 'three';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type { HeroStats, RenonceId } from '../src/core/types';
import { duelSheet } from '../src/game/arena';
import { HERO_BASE, HERO_IDS } from '../src/game/balance';
import { cleared } from '../src/game/hivers';
import { marksOn } from '../src/game/portrait';
import { loadSave } from '../src/game/profile';
import { createGameProgress } from '../src/game/progress';
import { canRenounce, cleanRenonces, RENONCE as TEXT, RENONCES, RENONCE_WAVES, renonceOf } from '../src/game/renonce';
import { createPlayer } from '../src/player';
import { GUARD, RENONCE } from '../src/player/tuning';
import { FakeFoe, fakeWorld, MemoryStore } from './aide';

const win = new EventTarget(), close: (() => void)[] = [], FRAME = 1 / 60;
beforeAll(() => { vi.stubGlobal('window', win); });
afterEach(() => { for (const f of close.splice(0)) f(); });
afterAll(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe('la règle', () => {
  it('il faut avoir tenu assez de vagues ; on renonce une fois, on reprend une fois, et jamais pendant une nuit', () => {
    const { ctx } = fakeWorld(), store = new MemoryStore(), p = createGameProgress(ctx, store), v = p.profile; p.setHero('oric');
    v.held.oric = RENONCE_WAVES - 1; expect(canRenounce(v, 'oric')).toBe(false); expect(p.setRenonce('oric', 'garde')).toBe(false); expect(p.setRenonce('oric', null)).toBe(false);
    v.held.oric = RENONCE_WAVES; p.startRun('oric'); expect(p.setRenonce('oric', 'garde')).toBe(false); p.endRun(false, 1);
    expect(p.setRenonce('oric', 'garde')).toBe(true); expect(p.stats().renonce).toBe('garde'); expect(p.setRenonce('oric', 'esquive')).toBe(false); expect(renonceOf(v, 'brenna')).toBeNull();
    expect(loadSave(store).profile.renonces).toEqual({ oric: { what: 'garde' } }); expect(marksOn(v, 'oric').find((m) => m.what === 'Renoncement')!.names).toEqual([RENONCES.garde.name]);
    expect(p.setRenonce('oric', null)).toBe(true); expect(p.stats().renonce).toBeUndefined(); expect(p.setRenonce('oric', null)).toBe(false); expect(p.setRenonce('oric', 'esquive')).toBe(false); expect(loadSave(store).profile.renonces.oric).toEqual({ what: 'garde', back: true });
    for (const h of HERO_IDS) expect(duelSheet(h).renonce).toBeUndefined(); expect(cleared('affaires').renonces).toEqual({});
  });
  it('la mémoire se relit, ce qui n’a pas de sens s’oublie, et les textes suivent la règle', () => {
    expect(cleanRenonces({ oric: { what: 'esquive', back: true }, sifa: { what: 'x' }, ilse: { what: 'garde', back: 3 }, brenna: 4 }, HERO_IDS)).toEqual({ oric: { what: 'esquive', back: true }, ilse: { what: 'garde' } }); for (const v of [null, 3, 'a']) expect(cleanRenonces(v, HERO_IDS)).toEqual({});
    for (const t of JSON.stringify([TEXT, RENONCES]).match(/"[^"]+"/g)!) { expect(t).not.toMatch(/[—–']/); expect(t).not.toMatch(/\d/); }
  });
});

describe('au combat', () => {
  function field(renonce?: RenonceId) {
    for (const f of close.splice(0)) f();
    const { ctx, foes } = fakeWorld(), st: HeroStats = { ...HERO_BASE.brenna, armor: 0, ...(renonce && { renonce }) }, arts: string[] = []; ctx.stats = () => st;
    const p = createPlayer(ctx, new EventTarget() as unknown as HTMLElement); p.setHero('brenna'); p.setCombat(true); ctx.player = () => p; let t = 0, no = 0; ctx.bus.on('player:art', (e) => { if (e.id.startsWith('renonce_')) arts.push(e.id.slice(8)); }); ctx.bus.on('player:refused', () => { no++; });
    const send = (type: string, x: object): void => { win.dispatchEvent(Object.assign(new Event(type), x)); }; close.push(() => { send('mouseup', { button: 0 }); send('mouseup', { button: 2 }); p.dispose(); });
    const run = (s: number): void => { for (let i = 0; i < Math.round(s * 60); i++) p.update(FRAME, t += FRAME); }, f = new FakeFoe(ctx.bus, 0, -1.9, 1e6), g = new FakeFoe(ctx.bus, 0, 2.5, 1e6); foes.push(f, g); run(1);
    const side = (): number => { p.position.set(0, 0, 0); const n = f.hits.length; send('mousedown', { button: 0 }); run(0.05); send('mouseup', { button: 0 }); run(0.8); return f.hits.slice(n).reduce((s, h) => s + h.amount, 0); };
    const hurt = (dir: 'left' | 'right' = 'left', z = -2): number => { const hp = p.hp; p.receiveHit({ amount: 20, dir, kind: 'light', from: new THREE.Vector3(0, 0, z), sourceId: f.id }); return hp - p.hp; };
    const key = (code: string): void => { send('keydown', { code }); run(FRAME); send('keyup', { code }); };
    return { p, st, f, g, arts, run, side, hurt, key, refused: () => no, guard: (up: boolean) => { send(up ? 'mousedown' : 'mouseup', { button: 2 }); run(FRAME * 2); } };
  }
  it('sans garde : l’instant pare les deux côtés et dure plus ; après, rien n’est gardé, même bouton tenu', () => {
    for (const dir of ['left', 'right'] as const) { const x = field('garde'); x.guard(true); expect(x.p.guard.up).toBe(true); x.run(x.st.parryWindow * 1.4); expect(x.hurt(dir)).toBe(0); expect(x.arts).toEqual(['garde']); }
    const plain = field(); plain.guard(true); plain.run(plain.st.parryWindow * 1.4); expect(plain.hurt('left') + plain.hurt('right')).toBeGreaterThan(0);
    const x = field('garde'); x.guard(true); x.run(x.st.parryWindow * RENONCE.garde.window + 0.05); expect(x.p.guard.up).toBe(false); expect(x.hurt()).toBeCloseTo(20, 0); x.run(1); expect(x.p.guard.up).toBe(false);
    x.guard(false); x.guard(true); expect(x.p.guard.up).toBe(true); x.run(0.6); x.guard(false); const y = field('garde'); y.guard(true); expect(y.hurt('left', 2)).toBeCloseTo(20, 0);
  });
  it('sans esquive : il s’ancre, le coup pèse moitié, ne pousse pas et ouvre une riposte', () => {
    const b = field(), base = b.side(), x = field('esquive'); x.key('Space'); expect(x.arts).toEqual(['esquive']); expect(Math.hypot(x.p.velocity.x, x.p.velocity.z)).toBeLessThan(0.1);
    expect(x.hurt()).toBeCloseTo(20 * RENONCE.esquive.hurt, 0); expect(Math.hypot(x.p.velocity.x, x.p.velocity.z)).toBeLessThan(0.1); expect(x.arts).toEqual(['esquive', 'tenu']); expect(x.side() / base).toBeCloseTo(GUARD.riposteBonus, 1);
    const y = field('esquive'); y.key('Space'); y.run(RENONCE.esquive.time + 0.05); expect(y.hurt()).toBeCloseTo(20, 0); y.key('Space'); expect(y.arts).toEqual(['esquive']); y.run(RENONCE.esquive.wait); y.key('Space'); expect(y.arts).toEqual(['esquive', 'esquive']);
  });
  it('sans compétence : une riposte garde une onde, trois au plus ; la touche en libère une, qui blesse, ébranle et rend le souffle', () => {
    const x = field('competence'); expect(x.p.skill).toMatchObject({ waves: 1, cooldown: 0 }); x.side(); expect(x.arts).toEqual([]);
    const reply = (): void => { x.guard(true); expect(x.hurt(x.p.guard.dir as 'left')).toBe(0); x.guard(false); x.side(); x.run(0.5); };
    reply(); expect(x.arts).toEqual(['charge']); expect(x.p.skill.waves).toBe(2); reply(); reply(); expect(x.p.skill.waves).toBe(RENONCE.competence.most);
    x.p.position.set(0, 0, 0); x.hurt(); const hp = x.p.hp, had = x.g.hits.length; x.key('KeyE'); expect(x.arts.at(-1)).toBe('competence'); expect(x.g.hits.length).toBe(had + 1); expect(x.g.hits.at(-1)!).toMatchObject({ stagger: RENONCE.competence.stagger }); expect(x.g.hits.at(-1)!.amount).toBeGreaterThan(0);
    expect(x.p.hp).toBeCloseTo(Math.min(x.st.maxHp, hp + RENONCE.competence.heal), 0); expect(x.p.stamina).toBeCloseTo(x.st.maxStamina, 0); x.run(1); x.key('KeyE'); x.run(1); x.key('KeyE'); x.run(1); expect(x.p.skill.waves).toBe(0); expect(x.p.skill.cooldown).toBeGreaterThan(0); expect(x.refused()).toBe(0); x.key('KeyE'); expect(x.refused()).toBe(1); expect(x.arts.filter((a) => a === 'competence')).toHaveLength(3);
  });
});
