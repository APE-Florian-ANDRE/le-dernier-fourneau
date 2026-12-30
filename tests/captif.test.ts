/** Hughes emmené en pleine vague : de dos on le délivre, de face on le blesse, ou bien on les laisse passer ; puis la longe près du feu. */
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import type { DailyPlan, Foe, FoeKind, Level } from '../src/core/types';
import { Foes } from '../src/foes/system';
import type { FoeUnit } from '../src/foes/unit';
import { captived, captiveDue, captiveFrom, captiveLine, captiveWord, cleanCaptive, LONGE, RAPT, RAPT_SAID, type CaptiveEnd } from '../src/game/captif';
import { gloomDue } from '../src/game/eteint';
import { createGameProgress } from '../src/game/progress';
import { Rapt } from '../src/game/rapt';
import { packDue } from '../src/game/sac';
import { cleanTale } from '../src/game/tale';
import { FakeFoe, fakeWorld, flatLevel, MemoryStore } from './aide';

const lots = Array.from({ length: 200 }, (_, i) => i + 1), FRAME = 1 / 30;
function scene(tether = false) {
  const w = fakeWorld(), { ctx } = w, level = flatLevel(400) as Level, did: CaptiveEnd[] = [], notes: string[] = []; level.interactables = [{ id: 'feu', label: '', position: new THREE.Vector3(), radius: 3, hidden: true }];
  (level as { gates: Level['gates'] }).gates = { galerie: [new THREE.Vector3(20, 0, -20)], corniche: [new THREE.Vector3(-20, 0, -20)], col: [new THREE.Vector3(0, 0, -30)] } as Level['gates']; ctx.level = () => level;
  const hero = ctx.player(); hero.position.set(0, 0, 8); Object.assign(hero, { velocity: new THREE.Vector3(), eye: new THREE.Vector3(0, 1.7, 8), receiveHit: () => 'hit' }); const foes = new Foes(ctx); ctx.foes = () => foes; let t = 0;
  const rapt = new Rapt(ctx, { abducts: (n) => !tether && n === 3, settleRapt: (d) => { did.push(d); }, tether }); ctx.bus.on('village:note', (e) => { notes.push(e.title); });
  const run = (s: number): void => { for (let i = 0; i < Math.round(s * 30); i++) { foes.update(FRAME, t += FRAME); rapt.step(FRAME); } }, go = (index: number, total = 6): void => { ctx.bus.emit('wave:start', { index, total, title: '', line: '' }); };
  const captor = (): FoeUnit | undefined => foes.list.find((f) => f.alive && f.tag === 'geolier') as FoeUnit | undefined, man = (): THREE.Object3D | undefined => ctx.scene.children.find((c) => rapt.at && c.position === rapt.at);
  const strike = (side: 1 | -1, amount = 5, kind: 'light' | 'area' = 'light'): void => { const c = captor()!; hero.position.set(c.position.x + Math.sin(c.heading) * 2 * side, 0, c.position.z + Math.cos(c.heading) * 2 * side); c.takeHit({ amount, dir: 'left', kind, source: 'hero', point: c.position.clone(), push: new THREE.Vector3() }); };
  return { ...w, level, foes, hero, rapt, did, notes, run, go, captor, man, strike };
}

describe('Hughes emmené', () => {
  it('une seule fois, à partir de la deuxième, troisième ou quatrième nuit', () => {
    expect([...new Set(lots.map(captiveFrom))].sort()).toEqual([2, 3, 4]); for (const lot of lots.slice(0, 20)) { const n = captiveFrom(lot); expect(captiveDue(undefined, lot, n - 1)).toBe(false); expect(captiveDue(undefined, lot, n)).toBe(true); expect(captiveDue(undefined, lot, 6)).toBe(false); expect(captiveDue({ did: 'laisse', turn: 1 }, lot, 5)).toBe(false); }
  });
  it('ils entrent en pleine vague, ni la première ni la dernière ; Hughes marche devant, à leur pas', () => {
    for (const [i, on] of [[0, false], [1, true], [4, true], [5, false]] as const) { const s = scene(); s.rapt.start(3, 1); s.go(i); s.run(RAPT.after + 0.2); expect(s.captor() !== undefined).toBe(on); }
    const u = scene(); u.rapt.start(2, 1); u.go(1); u.run(20); expect(u.captor()).toBeUndefined();
    const s = scene(); s.rapt.start(3, 1); s.go(1); s.run(RAPT.after - 1); s.ctx.bus.emit('wave:end', { index: 1 }); s.run(5); expect(s.captor()).toBeUndefined(); s.go(2); s.run(RAPT.after + 3); const c = s.captor()!, p = s.rapt.at!; expect(s.notes).toEqual([RAPT_SAID.title]);
    expect(Math.hypot(p.x - c.position.x, p.z - c.position.z)).toBeCloseTo(RAPT.ahead, 0); expect((p.x - c.position.x) * Math.sin(c.heading) + (p.z - c.position.z) * Math.cos(c.heading)).toBeGreaterThan(0.6); const at = c.position.clone(); s.run(1); const v = Math.hypot(c.position.x - at.x, c.position.z - at.z); expect(v).toBeGreaterThan(1); expect(v).toBeLessThan(2.2);
  });
  it('de dos, il est libre : il court au feu, et y tend la longe à la fin de la vague', () => {
    const s = scene(); s.rapt.start(3, 1); s.go(1); s.run(RAPT.after + 4); s.strike(-1); s.strike(-1, 1e4); expect(s.did).toEqual(['sauve']); expect(s.notes.at(-1)).toBe(RAPT_SAID.free); s.hero.position.set(0, 0, 8); s.run(30); expect(Math.hypot(s.rapt.at!.x, s.rapt.at!.z)).toBeCloseTo(RAPT.near, 0);
    const n = s.ctx.scene.children.length; s.ctx.bus.emit('wave:end', { index: 1 }); expect(s.ctx.scene.children.length).toBe(n + 1); s.ctx.bus.emit('night:dawn', undefined as never); s.run(1); s.rapt.stop(); expect(s.rapt.at).toBeNull(); expect(s.ctx.scene.children.length).toBeLessThan(n);
  });
  it('de face, le coup porte sur lui ; une onde, non', () => {
    const s = scene(); s.rapt.start(3, 1); s.go(1); s.run(RAPT.after + 4); s.strike(1, 5, 'area'); expect(s.notes).toHaveLength(1); s.strike(1); s.strike(1); expect(s.notes.filter((x) => x === RAPT_SAID.struck)).toHaveLength(1); s.strike(-1, 1e4); expect(s.did).toEqual(['blesse']); s.run(40); const n = s.ctx.scene.children.length; s.ctx.bus.emit('wave:end', { index: 1 }); expect(s.ctx.scene.children.length).toBe(n);
  });
  it('laissés passer, ils sortent, et d’autres les suivent ; l’arsenal n’y touche pas', () => {
    const s = scene(); s.rapt.start(3, 1); s.go(1); s.run(RAPT.after + 1); const c = s.captor()!; expect(c.takeHit({ amount: 50, dir: 'left', kind: 'area', source: 'arsenal', point: c.position.clone(), push: new THREE.Vector3() })).toBe(0);
    s.hero.position.set(0, 0, 60); let late = false; const more = (): void => { if (late || s.captor()!.legs.length || Math.hypot(s.captor()!.position.x - s.captor()!.aim.x, s.captor()!.position.z - s.captor()!.aim.z) > 4) return; late = true; for (let i = 0; i < 5; i++) s.foes.spawn('rodeur', new THREE.Vector3(30 + i, 0, 40), 1); }; const flee = (): number => s.foes.list.filter((f) => f.alive && (f as FoeUnit).state === 'rout' && !f.bearer).length;
    let n = 0; while (!s.did.length && n++ < 120) { more(); s.run(0.5); } expect(s.did).toEqual(['laisse']); expect(s.rapt.at).toBeNull(); expect(flee()).toBeGreaterThan(0); expect(flee()).toBeLessThanOrEqual(RAPT.trail); expect(s.notes.at(-1)).toBe(RAPT_SAID.gone);
  });
});

describe('ce qu’il en reste', () => {
  it('la longe fait chanceler qui la passe, une fois par vague ; ni les lourds, ni les chefs, ni ceux qui passent à côté', () => {
    const s = scene(true), list: Foe[] = []; s.ctx.foes = () => ({ ...s.foes, list }) as never; const trips = vi.fn(); s.ctx.bus.on('night:trip', trips); s.rapt.start(1, 1); expect(s.rapt.at).toBeNull(); const at = s.ctx.scene.children.at(-1)!.position; expect(Math.hypot(at.x, at.z)).toBeCloseTo(LONGE.out, 1); expect(at.z).toBeLessThan(0);
    const put = (x: number, z: number, kind: FoeKind = 'rodeur') => { const f = new FakeFoe(s.ctx.bus, x, z); Object.defineProperty(f, 'kind', { value: kind }); list.push(f); return vi.spyOn(f, 'stagger'); }, on = put(at.x + 0.8, at.z), beside = put(at.x + LONGE.half + 0.5, at.z), before = put(at.x, at.z - 1.2), heavy = put(at.x, at.z, 'enclume'), chief = put(at.x, at.z, 'sonneur');
    s.go(0); s.rapt.step(FRAME); s.rapt.step(FRAME); expect(on.mock.calls).toEqual([[LONGE.stagger]]); for (const x of [beside, before, heavy, chief]) expect(x).not.toHaveBeenCalled(); expect(trips).toHaveBeenCalledTimes(1); s.ctx.bus.emit('wave:end', { index: 0 }); s.rapt.step(FRAME); expect(on).toHaveBeenCalledTimes(2);
  });
  it('dans la partie : jamais au défi ni en expédition, après la besace et le feu, et chaque fin a son prix', () => {
    const lot = 4, p = createGameProgress(fakeWorld().ctx, new MemoryStore()); Object.assign(p.village, { lot }); p.profile.nightsWon = 5; expect(p.tethered).toBe('rapt'); p.startRun('oric'); expect(packDue(undefined, lot, 5)).toBe(true); expect(p.abducts(5)).toBe(false); p.village.tale.sac = { did: 'laisse', turn: 0 }; expect(gloomDue(undefined, lot, 5)).toBe(true); expect(p.abducts(5)).toBe(false);
    p.village.tale.feu = { did: 'noir', turn: 0 }; expect(p.abducts(5)).toBe(true); expect(p.tether).toBe(false); const plain = { ...p.mods() }; p.settleRapt('sauve'); p.settleRapt('laisse'); expect(p.village.tale.captif?.did).toBe('sauve'); expect(p.abducts(5)).toBe(false); expect(p.tether).toBe(true); expect(p.tethered).toBe('longe'); p.endRun(true, 5); p.startRun('oric'); expect(p.mods().food).toBeLessThan(plain.food);
    expect(captived(plain, undefined)).toBe(plain); expect(captived(plain, { did: 'laisse', turn: 0 }).gold).toBeGreaterThan(plain.gold); expect(captived(plain, { did: 'laisse', turn: 0 }).foeSpeed).toBeGreaterThan(plain.foeSpeed); const b = captived(plain, { did: 'blesse', turn: 0 }); expect(b.windup).toBeGreaterThan(plain.windup); expect(b.healing).toBeLessThan(plain.healing);
    p.startRun('oric', { day: 1, night: 5, oaths: {} } as unknown as DailyPlan); expect(p.tether).toBe(false); expect(p.abducts(5)).toBe(false); p.startRun('oric', undefined, true); expect(p.tether).toBe(false); p.village.tale.captif = { did: 'blesse', turn: 0 }; expect(p.tethered).toBeNull(); p.dispose();
  });
  it('se raconte, Lise en parle une fois, et la mémoire se relit', () => {
    for (const did of ['sauve', 'blesse', 'laisse'] as const) { const c = { did, turn: 2 }; expect(captiveLine(c)?.text).toBe(RAPT_SAID.told[did]); expect(captiveWord(c, 'maud')).toBeNull(); expect(captiveWord(c, 'lise')).toBe(RAPT_SAID.lise[did]); expect(captiveWord(c, 'lise')).toBeNull(); expect(cleanTale({ captif: c }).captif).toEqual({ did, turn: 2, said: true }); }
    expect(captiveLine(undefined)).toBeNull(); for (const v of [null, 3, {}, { did: 'sauve' }, { did: 'autre', turn: 1 }, { did: 'sauve', turn: -1 }]) expect(cleanCaptive(v)).toBeNull(); expect(JSON.stringify(RAPT_SAID)).not.toMatch(/[\d—–']/);
  });
});
