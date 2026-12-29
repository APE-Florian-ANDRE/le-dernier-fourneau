/** L'arme gravée : le nom vient de ce qu'on a abattu, une seule fois, et l'arme reconnaît les siens. */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { EventBus } from '../src/core/events';
import type { Foe, FoeKind, GraveHow, HeroId, HeroStats, OutgoingHit, Profile } from '../src/core/types';
import { duelSheet } from '../src/game/arena';
import { HERO_BASE } from '../src/game/balance';
import { cleanGraves, engrave, GRAVE_NEED, graveLine, graveOf, HOW_IDS, HOWS, marksOf, tally } from '../src/game/gravure';
import { cleared } from '../src/game/hivers';
import { cleanSave, loadSave } from '../src/game/profile';
import { createGameProgress } from '../src/game/progress';
import { createPlayer } from '../src/player';
import { GRAVE } from '../src/player/tuning';
import { FakeFoe, fakeWorld, MemoryStore } from './aide';

/** Comme le vrai (`foes/unit.ts`) : il annonce chaque coup reçu. */
class Loud extends FakeFoe {
  constructor(private readonly out: EventBus, x: number, z: number, hp: number, kind: FoeKind) { super(out, x, z, hp, kind); }
  override takeHit(h: OutgoingHit): number { const d = super.takeHit(h); this.out.emit('foe:hit', { foe: this, amount: d, point: h.point, push: h.push, dir: h.dir, kind: h.kind, crit: false, killed: !this.alive, source: h.source }); return d; }
}
const IDS: HeroId[] = ['brenna', 'oric', 'sifa', 'ilse'];
const book = (n: Partial<Record<FoeKind, number>>): Pick<Profile, 'graves'> => ({ graves: { brenna: { n } } });

describe('quel nom', () => {
  it('les deux espèces les plus abattues par ce héros, jamais un chef', () => {
    const p = book({ rodeur: 40, piocheur: 12, arbaletrier: 45, sonneur: 400 }); expect(marksOf(p, 'brenna').map((m) => [m.kind, m.n])).toEqual([['arbaletrier', 45], ['rodeur', 40]]); expect(marksOf(p, 'oric')).toEqual([]);
  });
  it('trop tôt, ou une seule espèce bien connue : rien', () => {
    expect(marksOf(book({ rodeur: GRAVE_NEED.all - 11, piocheur: 10 }), 'brenna')).toEqual([]); expect(marksOf(book({ rodeur: 500, piocheur: GRAVE_NEED.each - 1 }), 'brenna')).toEqual([]); expect(marksOf(book({ rodeur: GRAVE_NEED.all - 10, piocheur: 10 }), 'brenna')).toHaveLength(2);
  });
  it('une seule fois, et seulement un nom offert', () => {
    const p = book({ rodeur: 60, piocheur: 40, enclume: 12 }); expect(graveLine(p, 'brenna')).toBeTruthy(); expect(engrave(p, 'brenna', 'enclume', 'effroi')).toBe(false); expect(engrave(p, 'brenna', 'piocheur', 'effroi')).toBe(true);
    expect(graveOf(p, 'brenna')).toEqual({ kind: 'piocheur', how: 'effroi' }); expect(engrave(p, 'brenna', 'rodeur', 'moisson')).toBe(false); expect(graveLine(p, 'brenna')).toBeNull();
  });
  it('chaque effet a son prix, dit au joueur', () => { for (const id of HOW_IDS) { const s = { ...HERO_BASE.brenna } as HeroStats; HOWS[id].apply(s); expect(s).not.toEqual(HERO_BASE.brenna); expect(HOWS[id].cost).toBeTruthy(); expect(HOWS[id].say).not.toMatch(/[\d—–']/); } });
});
describe('au fil de la partie', () => {
  it('chaque Sourd abattu compte pour le héros qui l’abat ; graver change ses valeurs et s’enregistre', () => {
    const { ctx } = fakeWorld(), store = new MemoryStore(), p = createGameProgress(ctx, store); p.setHero('oric'); p.startRun('oric'); const f = new FakeFoe(ctx.bus, 0, -2, 1, 'piocheur') as unknown as Foe; ctx.bus.emit('foe:death', { foe: f, point: f.position }); expect(p.profile.graves).toEqual({ oric: { n: { piocheur: 1 } } });
    p.profile.graves.oric!.n = { piocheur: 60, rodeur: 40 }; expect(p.engrave('piocheur', 'moisson')).toBe(false); p.endRun(false, 0); p.comeHome(); expect(p.tale().some((l) => l.title === graveLine(p.profile, 'oric')!.title)).toBe(true);
    const hp = p.stats().maxHp; expect(p.engrave('piocheur', 'moisson')).toBe(true); expect(p.stats().maxHp).toBe(hp - 4); expect(p.stats().grave).toEqual({ kind: 'piocheur', how: 'moisson' }); expect(loadSave(store).profile.graves.oric!.on).toEqual({ kind: 'piocheur', how: 'moisson' });
    p.setHero('brenna'); expect(p.stats().grave).toBeUndefined(); for (const h of IDS) expect(duelSheet(h).grave).toBeUndefined();
  });
  it('refermer l’hiver : elle suit les affaires, pas les mains', () => { expect(cleared('mains').graves).toEqual({}); expect('graves' in cleared('affaires')).toBe(false); });
});
describe('au combat', () => {
  const win = new EventTarget(), button = (on: boolean): void => { win.dispatchEvent(Object.assign(new Event(on ? 'mousedown' : 'mouseup'), { button: 0 })); };
  beforeAll(() => { vi.stubGlobal('window', win); }); afterAll(() => { vi.unstubAllGlobals(); });
  const fight = (how: GraveHow, kind: FoeKind, hp: number) => {
    const { ctx, foes } = fakeWorld(), st = { ...HERO_BASE.brenna, grave: { kind: 'piocheur', how } } as HeroStats, arts: string[] = []; ctx.stats = () => st; ctx.bus.on('player:art', (e) => arts.push(e.id));
    const f = new Loud(ctx.bus, 0, -1.6, hp, kind), other = new FakeFoe(ctx.bus, 2.6, -1.9, 1e5, 'rodeur'); foes.push(f, other); const shaken = [vi.spyOn(f, 'stagger'), vi.spyOn(other, 'stagger')] as const, hero = createPlayer(ctx, new EventTarget() as unknown as HTMLElement); hero.setHero('brenna'); let t = 0;
    const run = (s: number): void => { for (let i = 0; i < Math.round(s * 60); i++) hero.update(1 / 60, t += 1 / 60); }, hit = (): void => { button(true); run(0.05); button(false); run(0.9); }; run(0.05); hero.hp -= 40; const low = hero.hp; hit(); return { arts, f, other, shaken, hero, hit, healed: hero.hp - low };
  };
  it('Effroi : le premier coup fait chanceler, pas le second', () => { const r = fight('effroi', 'piocheur', 1e5); expect(r.arts).toEqual(['grave_effroi']); expect(r.shaken[0]).toHaveBeenCalledWith(GRAVE.effroi); r.hit(); expect(r.f.hits.length).toBeGreaterThan(1); expect(r.arts).toEqual(['grave_effroi']); r.hero.dispose(); });
  it('Moisson : il rend un peu de vie en tombant', () => { const r = fight('moisson', 'piocheur', 1); expect(r.arts).toContain('grave_moisson'); expect(r.healed).toBeGreaterThanOrEqual(GRAVE.moisson.heal); r.hero.dispose(); });
  it('Déroute : les proches chancellent quand il tombe', () => { const r = fight('deroute', 'piocheur', 1); expect(r.arts).toContain('grave_deroute'); expect(r.other.hits.length + r.shaken[1].mock.calls.length).toBeGreaterThan(0); r.hero.dispose(); });
  it('une autre espèce ne lui dit rien', () => { for (const how of HOW_IDS) { const r = fight(how, 'rodeur', how === 'effroi' ? 1e5 : 1); expect(r.arts).toEqual([]); r.hero.dispose(); } });
});
it('la mémoire se relit, et ce qui n’a pas de sens s’oublie', () => {
  const ok = { sifa: { n: { rodeur: 12 }, on: { kind: 'rodeur', how: 'deroute' } } }; expect(cleanGraves(ok, IDS)).toEqual(ok); for (const v of [null, 4, { sifa: 3 }, { sifa: { n: 2 } }, { sifa: { n: { chat: 4, rodeur: -1 } } }, { maud: ok.sifa }]) expect(cleanGraves(v, IDS)).toEqual({});
  expect(cleanGraves({ sifa: { n: { rodeur: 3 }, on: { kind: 'sonneur', how: 'effroi' } } }, IDS)).toEqual({ sifa: { n: { rodeur: 3 } } }); const s = cleanSave({ version: 1, graves: ok }).profile; expect(cleanSave(JSON.parse(JSON.stringify(s))).profile).toEqual(s); const p = book({}); tally(p, 'ilse', 'rodeur'); expect(p.graves.ilse).toEqual({ n: { rodeur: 1 } });
});
