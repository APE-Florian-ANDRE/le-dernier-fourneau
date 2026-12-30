/** L'accent : le moment où l'on lance sa compétence la change, si l'on veut. */
import * as THREE from 'three';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type { FoeKind, HeroId, HeroStats, Profile, SkillUse } from '../src/core/types';
import { ACCENT_FROM, ACCENT_RULE, ACCENTS, accentCard, cleanAccents, offeredAccent, setAccent, speak, USES, wornAccent } from '../src/game/accent';
import { duelSheet } from '../src/game/arena';
import { HERO_BASE, HERO_IDS } from '../src/game/balance';
import { cleared } from '../src/game/hivers';
import { marksOn } from '../src/game/portrait';
import { cleanSave } from '../src/game/profile';
import { createGameProgress } from '../src/game/progress';
import { createPlayer } from '../src/player';
import { accented, APPEL, FAILLE, SLAM } from '../src/player/anvil';
import { clasp } from '../src/player/haul';
import { ACCENT, BOW, HAUL, SKILL } from '../src/player/tuning';
import { FakeFoe, fakeWorld, MemoryStore } from './aide';

const win = new EventTarget(), close: (() => void)[] = [];
beforeAll(() => { vi.stubGlobal('window', win); });
afterEach(() => { for (const f of close.splice(0)) f(); });
afterAll(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });
const key = (code: string, down = true): void => { win.dispatchEvent(Object.assign(new Event(down ? 'keydown' : 'keyup', { cancelable: true }), { code })); };
const uses = (foule: number, peine: number, entree: number) => ({ foule, peine, entree }), book = (): Pick<Profile, 'accents'> => ({ accents: {} });

describe('ce que retient la compétence', () => {
  it('rien avant assez de lancers ; annoncé une fois ; on ne prend que ce qui s’offre', () => {
    const p = book(); expect(speak(p, 'oric', uses(0, 0, 0))).toBeNull(); expect(p.accents).toEqual({}); expect(speak(p, 'oric', uses(ACCENT_RULE.from - 1, 0, 0))).toBeNull(); expect(speak(p, 'oric', uses(1, 0, 0))).toBe('foule'); expect(speak(p, 'oric', uses(1, 0, 0))).toBeNull();
    expect(setAccent(p, 'oric', 'peine')).toBe(false); expect(setAccent(p, 'oric', 'foule')).toBe(true); expect(offeredAccent(p, 'oric')).toBeNull(); expect(speak(p, 'oric', uses(0, 40, 0))).toBe('peine'); expect(wornAccent(p, 'oric')).toBe('foule'); expect(setAccent(p, 'oric', null)).toBe(true); expect(setAccent(p, 'oric', null)).toBe(false);
  });
  it('une nuit compte, le village choisit, le portrait le dit, l’arène ignore, l’hiver efface', () => {
    const { ctx } = fakeWorld(), p = createGameProgress(ctx, new MemoryStore()); p.setHero('brenna'); const { skillCooldown } = p.stats(); p.startRun('brenna'); for (let i = 0; i < ACCENT_RULE.from; i++) ctx.bus.emit('player:skill', { name: '', duration: 1, use: 'entree' });
    expect(p.setAccent('brenna', 'entree')).toBe(false); expect(p.endRun(true, 1).accent).toBe('entree'); expect(p.setAccent('brenna', 'entree')).toBe(true); expect(p.stats().accent).toBe('entree'); expect(p.stats().skillCooldown).toBeCloseTo(skillCooldown * 0.62);
    expect(marksOn(p.profile, 'brenna').find((m) => m.what === 'Accent')!.names).toEqual(['Le cri bref']); expect(p.setAccent('brenna', null)).toBe(true); expect(p.stats().accent).toBeUndefined(); expect(p.stats().skillCooldown).toBeCloseTo(skillCooldown);
    for (const id of HERO_IDS) expect(duelSheet(id).accent).toBeUndefined(); expect(cleared('affaires').accents).toEqual({}); expect('accents' in cleared('mains')).toBe(false);
  });
  it('il suit la compétence apprise d’un autre, avec son attente à elle', () => {
    expect(accentCard({ passes: {} }, 'brenna', 'peine')).toBe(ACCENTS.brenna.peine); expect(accentCard({ passes: { brenna: { by: 'ilse', on: true } } }, 'brenna', 'peine')).toBe(ACCENTS.ilse.peine); expect(accentCard({ passes: { brenna: { by: 'ilse', on: false } } }, 'brenna', 'peine')).toBe(ACCENTS.brenna.peine);
    const { ctx } = fakeWorld(), p = createGameProgress(ctx, new MemoryStore()); p.profile.passes.brenna = { by: 'ilse', on: true }; p.setHero('brenna'); const had = p.stats().skillCooldown; p.profile.accents.brenna = { n: { peine: 20 } }; expect(p.setAccent('brenna', 'peine')).toBe(true); expect(p.stats().skillCooldown).toBeCloseTo(had * 1.2);
  });
  it('une sauvegarde ancienne ou abîmée se charge', () => {
    expect(cleanSave({}).profile.accents).toEqual({}); expect(cleanAccents({ brenna: { n: { foule: 20 }, on: 'foule' }, oric: { n: { foule: -1 }, on: 'foule' }, sifa: 3, ilse: { n: { peine: 9, x: 2 }, on: 'x' } }, HERO_IDS)).toEqual({ brenna: { n: { foule: 20 }, on: 'foule' }, ilse: { n: { peine: 9 } } });
  });
  it('douze accents, chacun son nom et son prix, sans chiffre', () => {
    const all = HERO_IDS.flatMap((h) => USES.map((u) => ACCENTS[h][u])); expect(new Set(all.map((a) => a.name)).size).toBe(12); for (const t of [...all.flatMap((a) => [a.name, a.text, a.cost]), ...Object.values(ACCENT_FROM)]) { expect(t.length).toBeGreaterThan(5); expect(t).not.toMatch(/[\d—–']/); }
  });
});

function field(id: HeroId, accent?: SkillUse, more: Partial<HeroStats> = {}) {
  const { ctx, foes } = fakeWorld(), st: HeroStats = { ...HERO_BASE[id], ...(accent && { accent }), ...more }, arts: string[] = [], said: (SkillUse | undefined)[] = []; let shots = 0; ctx.stats = () => st;
  ctx.bus.on('player:art', (e) => { arts.push(e.id); }); ctx.bus.on('player:skill', (e) => { said.push(e.use); });
  const hero = createPlayer(ctx, new EventTarget() as unknown as HTMLElement); hero.setHero(id); ctx.player = () => hero; let t = 0;
  const quiver = (hero as unknown as { arrows: { shoot: (...a: unknown[]) => void } }).arrows, shoot = quiver.shoot.bind(quiver), force: number[] = []; quiver.shoot = (...a) => { shots++; force.push(a[3] as number); shoot(...a); };
  const run = (s: number): void => { for (let i = 0; i < Math.round(s * 60); i++) hero.update(1 / 60, t += 1 / 60); };
  close.push(() => { key('KeyE', false); hero.dispose(); }); run(0.2);
  const foe = (x: number, z: number, kind: FoeKind = 'rodeur'): FakeFoe => { const f = new FakeFoe(ctx.bus, x, z, 1e5, kind); foes.push(f); return f; };
  const cast = (s = 0.1): void => { key('KeyE'); run(s); key('KeyE', false); };
  return { hero, run, foe, cast, arts, said, st, force, shots: () => shots };
}
describe('le moment', () => {
  it('blessé d’abord, entouré ensuite, d’entrée sinon', () => {
    const a = field('brenna'); a.cast(); expect(a.said).toEqual(['entree']);
    const b = field('brenna'); for (const x of [-2, 0, 2]) b.foe(x, -3); b.cast(); expect(b.said).toEqual(['foule']);
    const c = field('brenna'); for (const x of [-2, 0, 2]) c.foe(x, -3); c.hero.hp = c.st.maxHp * 0.3; c.cast(); expect(c.said).toEqual(['peine']);
    const d = field('brenna'); for (const x of [-2, 0, 2]) d.foe(x, -9); d.cast(); expect(d.said).toEqual(['entree']);
  });
});
describe('la compétence change', () => {
  it('le cri : écarte, relève, ou se raccourcit', () => {
    const plain = field('brenna'); const f0 = plain.foe(0, -2); plain.cast(); expect(plain.hero.skill.active).toBeGreaterThan(SKILL.rallyTime - 0.2); expect(f0.hits).toHaveLength(0); expect(plain.arts).toEqual([]);
    const a = field('brenna', 'foule'), f = a.foe(0, -2), far = a.foe(0, -8); a.cast(); expect(f.hits).toHaveLength(1); expect(f.hits[0]!.amount).toBe(0); expect(f.hits[0]!.push.z).toBeLessThan(-4); expect(far.hits).toHaveLength(0); expect(a.hero.skill.active).toBeLessThan(SKILL.rallyTime * 0.68); expect(a.arts).toEqual(['accent_foule']);
    const b = field('brenna', 'peine'); b.hero.hp = 30; b.cast(); expect(b.hero.hp).toBeCloseTo(30 + b.st.maxHp * ACCENT.cri.peine, 0); expect((b.hero as unknown as { power(): number }).power()).toBeCloseTo(1); expect((plain.hero as unknown as { power(): number }).power()).toBeCloseTo(SKILL.rallyDamage);
    const c = field('brenna', 'entree'); c.cast(); expect(c.hero.skill.active).toBeLessThan(SKILL.rallyTime * 0.61);
  });
  it('l’onde : plus large, plus lourde, ou qui rend du souffle ; elle garde sa forme de dernier palier', () => {
    expect(accented(SLAM)).toBe(SLAM); expect(accented(SLAM, 'foule').radius).toBeGreaterThan(SLAM.radius); expect(accented(SLAM, 'foule').damage).toBeLessThan(SLAM.damage); expect(accented(SLAM, 'entree').stagger).toBeGreaterThan(SLAM.stagger); expect(accented(FAILLE, 'foule').lane).toBe(FAILLE.lane); expect(accented(APPEL, 'peine').push).toBeLessThan(0);
    const wide = field('oric', 'foule'), g = wide.foe(0, -6.8); wide.cast(1.5); expect(g.hits).toHaveLength(1); const plain = field('oric'), g0 = plain.foe(0, -6.8); plain.cast(1.5); expect(g0.hits).toHaveLength(0);
    const gain = (u?: SkillUse): number => { const a = field('oric', u); a.foe(-1, -2); a.foe(1, -2); a.hero.stamina = 10; a.cast(1); if (u) expect(a.arts).toEqual(['accent_peine']); return a.hero.stamina; }; expect(gain('peine') - gain()).toBeCloseTo(2 * ACCENT.onde.peine.breath, 0);
  });
  it('la volée : plus de flèches, moins mais plus lourdes, ou un bond en arrière', () => {
    const n = (u?: SkillUse, arts?: HeroStats['arts']) => { const a = field('sifa', u, arts ? { arts } : {}), z = a.hero.position.z; a.cast(0.5); return { shots: a.shots(), force: a.force[0]!, back: a.hero.position.z - z }; }, o = n();
    expect(o.shots).toBe(BOW.volleyCount); expect(o.back).toBeCloseTo(0, 1); expect(n('foule').shots).toBe(7); expect(n('foule').force).toBeCloseTo(o.force * 0.8); expect(n('entree').shots).toBe(3); expect(n('entree').force).toBeCloseTo(o.force * 1.6);
    const back = n('peine'); expect(back.shots).toBe(BOW.volleyCount); expect(back.back).toBeGreaterThan(1.5); expect(n('foule', ['couronne']).shots).toBe(14); expect(n('entree', ['couronne']).shots).toBe(6);
  });
  it('la chaîne : étourdit, nourrit, ou va plus loin', () => {
    expect(clasp(HAUL)).toEqual({ damage: HAUL.damage, stagger: HAUL.stagger }); expect(clasp(HAUL, 'foule').stagger).toBeGreaterThan(HAUL.stagger); expect(clasp(HAUL, 'foule').damage).toBeLessThan(HAUL.damage);
    const reach = (u?: SkillUse): number => { const a = field('ilse', u), f = a.foe(0, -11); a.cast(1.6); return f.hits.length; }; expect(reach()).toBe(0); expect(reach('entree')).toBe(1);
    const a = field('ilse', 'peine'); a.foe(0, -4); a.foe(0, -6); a.hero.hp = 20; a.cast(1.2); expect(a.hero.hp).toBeCloseTo(20 + 2 * ACCENT.chaine.peine, 0); expect(a.arts).toEqual(['accent_peine']);
  });
  it('sans effet sur une autre compétence que celle qu’on porte', () => {
    const a = field('oric', 'peine', { skill: 'brenna' }); a.hero.hp = 40; a.foe(0, -2); a.cast(1); expect(a.hero.hp).toBeCloseTo(40 + a.st.maxHp * ACCENT.cri.peine, 0); const b = field('brenna', 'foule', { skill: 'ilse' }), f = b.foe(0, -2); b.cast(1.2); expect(b.arts).not.toContain('accent_foule'); expect(f.hits).toHaveLength(1); expect(new THREE.Vector3().copy(f.hits[0]!.push).z).toBeGreaterThan(0);
  });
});
