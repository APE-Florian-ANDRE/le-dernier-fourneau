/** Le duel : règles, adversaire vu par le héros, lien local, champions, gains, mode complet. */
import * as THREE from 'three';
import { BOTTES } from '../src/game/revanche';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { DUEL, type DuelHit, type DuelLink, type DuelReport, type NetState, type ToClient, type ToServer } from '../src/core/duel';
import { mulberry32 } from '../src/core/math';
import type { Dir, GameActions, HeroId, HeroStats, OutgoingHit, Screen, Ui } from '../src/core/types';
import { DuelBody } from '../src/duel/body';
import { Brain, HUMAN, type Style } from '../src/duel/brain';
import { Fighter } from '../src/duel/fighter';
import { LocalLink } from '../src/duel/local';
import { Face, Rival } from '../src/duel/rival';
import { facing, fit, isShove, newPose, reel, RULES } from '../src/duel/rules';
import { ArenaDesk, CHAMPIONS, claim, duelSheet, rivalViews, sparring } from '../src/game/arena';
import { HERO_BASE } from '../src/game/balance';
import { tempered } from '../src/game/cup';
import type { Game } from '../src/game/game';
import { defaultProfile } from '../src/game/profile';
import { createPlayer } from '../src/player';
import { GUARD, MOVE, SKILL, STAMINA } from '../src/player/tuning';
import { createUi } from '../src/ui';
import { fakeWorld, flatLevel } from './aide';

const h = vi.hoisted(() => ({
  actions: null as unknown, screen: 'title', data: undefined as unknown, link: null as unknown,
  lock: { ready: true, ignored: false, lost: () => undefined as void, request: vi.fn(), release: vi.fn(), insist: vi.fn() },
}));
vi.mock('../src/world', () => ({
  createRenderer: () => ({ renderer: { domElement: new EventTarget(), compileAsync: async () => undefined, getRenderTarget: () => null, setRenderTarget: () => undefined, renderLists: { dispose: () => undefined } }, render: () => undefined, resize: () => undefined, applySettings: () => undefined }),
  createLevel: async (id: 'arene' | 'village') => ({ ...flatLevel(9), id, spawn: { position: new THREE.Vector3(0, 0, 5), yaw: 0 } }),
}));
vi.mock('../src/fx', () => ({ createFx: () => ({ dress() {}, update: () => undefined, clear: () => undefined }) }));
vi.mock('../src/audio', () => ({ createAudio: () => ({ unlock: () => undefined, setMood: () => undefined, update: () => undefined, applySettings: () => undefined }) }));
vi.mock('../src/ui', () => ({
  createUi: (_r: unknown, _c: unknown, _p: unknown, actions: GameActions): Ui => {
    h.actions = actions;
    return { show: (s: Screen, d?: unknown) => { h.screen = s; h.data = d; }, get screen() { return h.screen as Screen; }, setLoading: () => undefined, update: () => undefined } as Ui;
  },
}));
vi.mock('../src/game/overlay', () => ({ Overlay: class { fade(): void {} prompt(): void {} announce(): void {} hush(): void {} update(): void {} }, showFailure: (m: string, e: unknown) => { throw new Error(m, { cause: e }); } }));
vi.mock('../src/game/pointer', () => ({ PointerLock: class { constructor(_e: unknown, lost: () => void) { h.lock.lost = lost; return h.lock; } } }));
vi.mock('../src/net', () => ({ createLink: () => h.link }));

const V = (x = 0, y = 0, z = 0): THREE.Vector3 => new THREE.Vector3(x, y, z);
const out = (o: Partial<OutgoingHit> = {}): OutgoingHit => ({ amount: 20, dir: 'left', kind: 'light', point: V(0, 1.2, -1), push: V(0, 0, -2), source: 'hero', ...o });
const hit = (o: Partial<DuelHit> = {}): DuelHit => ({ n: 1, amount: 20, dir: 'left', kind: 'light', from: [0, 0, 2], push: [0, 0, -2], ...o });
const STEP = 1 / 60;

describe('règles communes', () => {
  it('garde les côtés et retourne les coups verticaux', () => { expect((['left', 'right', 'up', 'down'] as const).map(facing)).toEqual(['left', 'right', 'down', 'up']); });
  it('la vie double, à une retouche de 10 % près ; ni le rythme ni la parade ne changent', () => {
    for (const id of ['brenna', 'oric', 'sifa', 'ilse'] as HeroId[]) {
      const base = HERO_BASE[id], st = fit(base), near = (a: number, b: number): void => { expect(Math.abs(a / b - 1)).toBeLessThan(0.1 + 1e-9); };
      near(st.maxHp, base.maxHp * RULES.hp); near(st.damage, base.damage); near(st.reach, base.reach); near(st.staminaRegen, base.staminaRegen); expect(Number.isInteger(st.maxHp)).toBe(true);
      expect({ ...st, maxHp: 0, damage: 0, reach: 0, staminaRegen: 0 }).toEqual({ ...base, maxHp: 0, damage: 0, reach: 0, staminaRegen: 0 }); near(duelSheet(id).maxHp, base.maxHp * RULES.hp);
    }
  });
  it('un déséquilibre est borné et ne se répète pas aussitôt', () => {
    expect(reel(hit({ stagger: 5, kind: 'slam' }), 'hit', 9)).toBe(RULES.stun); expect(reel(hit({ stagger: 5, kind: 'area', amount: 0 }), 'hit', 9)).toBe(RULES.stun);
    for (const kind of ['light', 'heavy', 'thrust'] as const) expect(reel(hit({ stagger: 5, kind }), 'hit', 9)).toBe(RULES.jolt);
    expect(RULES.jolt).toBeLessThanOrEqual(0.3); expect(reel(hit({ stagger: 1 }), 'hit', 0.2)).toBe(0); expect(reel(hit({ stagger: 1 }), 'blocked', 9)).toBe(0);
    expect(isShove({ kind: 'area', amount: 0 })).toBe(true); expect(isShove({ kind: 'slam', amount: 0 })).toBe(false);
  });
});

function facingRival(delay = 0.1, hero: HeroId = 'brenna') {
  const w = fakeWorld(), sent: ToServer[] = [], blows: number[] = [], stats = duelSheet(hero), parried = vi.fn();
  const body = new DuelBody(hero, w.ctx.assets, stats), r = new Rival(w.ctx, { hero, stats, body, delay, tell: () => 0 }, { send: (m) => { sent.push(m); }, blow: (b) => blows.push(b.n), parried });
  r.reset(0, -2, Math.PI); r.open = true;
  const pose = (t: number, o: object = {}) => r.push({ ...newPose(), t, z: -2, hp: stats.maxHp, maxHp: stats.maxHp, yaw: Math.PI, ...o });
  return { ...w, r, sent, blows, pose, body, parried, stats };
}

describe('l’adversaire, vu par le héros', () => {
  it('se place entre deux poses, avec le retard convenu', () => {
    const { r, pose } = facingRival(); for (let i = 0; i <= 20; i++) { pose(i * 0.05, { x: i * 0.1, vx: 2 }); for (let k = 0; k < 3; k++) r.update(0.05 / 3); }
    expect(r.position.x).toBeGreaterThan(1.75); expect(r.position.x).toBeLessThan(2.02);
  });
  it('un silence ne l’envoie pas au loin', () => { const { r, pose } = facingRival(); pose(0, { vx: 4 }); pose(0.05, { x: 0.2, vx: 4 }); for (let i = 0; i < 120; i++) r.update(STEP); expect(r.position.x).toBeLessThan(0.7); });
  it('un coup reçu attend l’instant où on le voit', () => {
    const { r, pose, blows } = facingRival(); pose(0); r.update(STEP); pose(0.05); r.queue(hit({ n: 7 })); r.update(STEP); expect(blows).toEqual([]); for (let i = 0; i < 10; i++) { pose(0.05 + i * STEP); r.update(STEP); } expect(blows).toEqual([7]);
  });
  it('ne saigne qu’au verdict, et tombe sans exécution', () => {
    const { r, ctx, sent } = facingRival(), seen: string[] = []; ctx.bus.on('foe:hit', (e) => seen.push(`${e.amount}${e.killed}`)); ctx.bus.on('foe:death', () => seen.push('mort')); ctx.bus.on('world:clang', () => seen.push('fer'));
    expect(r.takeHit(out())).toBe(0); expect(seen).toEqual([]); expect(sent[0]).toMatchObject({ k: 'coup', h: { n: 1, amount: 20, dir: 'left' } });
    r.verdict({ n: 1, result: 'hit', damage: 18, hp: 200 }); r.verdict({ n: 1, result: 'hit', damage: 18, hp: 100 }); expect(seen).toEqual(['18false']); expect(r.hp).toBe(200);
    r.takeHit(out()); r.verdict({ n: 2, result: 'blocked', damage: 0, hp: 200 }); expect(seen).toEqual(['18false', 'fer']); expect('finishable' in r).toBe(false);
    r.takeHit(out()); r.verdict({ n: 3, result: 'hit', damage: 200, hp: 0 }); expect(seen.slice(2)).toEqual(['200true', 'mort']); expect(r.alive).toBe(false); expect(r.takeHit(out())).toBe(0);
  });
  it('sa parade déséquilibre une lame, pas une flèche', () => { const { r, parried } = facingRival(); r.takeHit(out({ kind: 'arrow' })); r.verdict({ n: 1, result: 'parried', damage: 0, hp: 220 }); expect(parried).not.toHaveBeenCalled(); r.takeHit(out()); r.verdict({ n: 2, result: 'parried', damage: 0, hp: 220 }); expect(parried).toHaveBeenCalledOnce(); });
  it('annonce ses coups du côté où il faut les garder, et les annule', () => {
    const { r, ctx, pose } = facingRival(), seen: string[] = []; ctx.bus.on('foe:windup', (e) => seen.push(`${e.kind} ${e.dir} ${e.time > 0.2}`)); ctx.bus.on('telegraph:cancel', () => seen.push('annulé'));
    pose(0); pose(0.05, { anim: 'windup', dir: 'down' }); pose(0.1, { anim: 'windup', dir: 'left' }); pose(0.15, { anim: 'guard', dir: 'left' }); expect(seen).toEqual(['light up true', 'light left true', 'annulé']); expect(r.alive).toBe(true);
  });
  it('hors ligne, n’offre rien à toucher pendant son pas d’esquive', () => {
    const { r, pose } = facingRival(0), f = new Face(); f.rival = r; pose(0); r.update(STEP); expect(f.list).toHaveLength(1);
    pose(0.02, { anim: 'dodge' }); r.update(STEP); expect(r.evading).toBe(true); expect(f.list).toHaveLength(0); pose(0.04); r.update(STEP); expect(f.list).toHaveLength(1);
  });
  it('en ligne, reste une cible pendant son esquive : le coup part, et lui seul le juge', () => {
    const { r, pose, sent } = facingRival(DUEL.delay), f = new Face(); f.rival = r; pose(0, { anim: 'dodge' }); r.update(STEP); expect(r.pose.anim).toBe('dodge'); expect(f.list).toEqual([r]);
    expect(f.list[0]!.takeHit(out())).toBe(0); expect(sent).toHaveLength(1); r.verdict({ n: 1, result: 'dodged', damage: 0, hp: r.maxHp }); expect(r.hp).toBe(r.maxHp);
  });
  it('sans modèle, chaque geste garde un corps lisible', () => {
    const { body } = facingRival(); const p = { ...newPose(), hp: 1, maxHp: 1 };
    for (const anim of ['idle', 'move', 'run', 'windup', 'swing', 'recover', 'thrust', 'guard', 'parry', 'stagger', 'dodge', 'shove', 'draw', 'loose', 'skill', 'salute', 'victory', 'defeat', 'dead'] as const) for (let i = 0; i < 6; i++) { body.update(STEP, { ...p, anim }, 0.2); expect([body.root.rotation.x, body.root.position.y].every(Number.isFinite)).toBe(true); }
  });
});

const GROUND = (seed: number) => { const level = flatLevel(9), rng = mulberry32(seed); return { level: () => level, rng }; };
describe('le corps du champion', () => {
  const one = (id: HeroId = 'brenna') => { const said: DuelHit[] = [], f = new Fighter(GROUND(1), duelSheet(id), (b) => said.push(b)); f.reset(0, 0, 0); return { f, said }; };
  const watch = { ...newPose(), z: -1.8, hp: 1, maxHp: 1 };
  it('paie ses coups et ne frappe plus à bout de souffle', () => {
    const { f, said } = one(); let strokes = 0; for (let i = 0; i < 900 && !f.breath.exhausted; i++) { if (f.threaten('cut', 'left', 0)) strokes++; f.update(STEP, watch); }
    expect(strokes).toBeGreaterThan(8); expect(said.length).toBeGreaterThan(5); expect(f.breath.exhausted).toBe(true); expect(f.threaten('cut', 'left', 0)).toBe(false); expect(f.dodge(1, 0)).toBe(false);
  });
  it('n’arme pas plus vite que le héros', () => { const { f, said } = one('oric'); f.threaten('cut', 'left', 0.2); let t = 0; while (!said.length && t < 3) { f.update(STEP, watch); t += STEP; } expect(t).toBeGreaterThan(0.2 + HERO_BASE.oric.swingTime * 0.4); expect(t).toBeLessThan(1.1); });
  it('tranche comme le héros : parade, garde, esquive, bourrade', () => {
    const at = { from: [0, 0, -1.8] as [number, number, number] }, { f } = one();
    f.raise('left', true); expect(f.receive(hit(at)).result).toBe('parried'); f.lower(); f.update(STEP, watch);
    f.raise('left', true); expect(f.receive(hit(at)).result).toBe('blocked'); expect(f.receive(hit({ ...at, dir: 'up' })).damage).toBeGreaterThan(0);
    expect(f.receive(hit({ ...at, amount: 0, kind: 'area', stagger: 0.5 })).result).toBe('ignored'); for (let i = 0; i < 15; i++) f.update(STEP, watch);
    expect(f.receive(hit({ ...at, amount: 0, kind: 'area', stagger: 0.5 })).result).toBe('hit'); expect(f.stun).toBeCloseTo(0.5); expect(f.guard.up).toBe(false);
    for (let i = 0; i < 60; i++) f.update(STEP, watch);
    const before = f.breath.value; expect(f.dodge(1, 0)).toBe(true); expect(f.breath.value).toBeCloseTo(before - STAMINA.dodge); expect(f.receive(hit(at)).result).toBe('dodged');
  });
  it('sa lame parée le laisse ouvert', () => { const { f } = one(); f.judged({ n: 1, result: 'parried', damage: 0, hp: 1 }, 'arrow'); expect(f.stun).toBeLessThanOrEqual(0); f.judged({ n: 1, result: 'parried', damage: 0, hp: 1 }, 'light'); expect(f.stun).toBe(GUARD.parryStagger); expect(f.threaten('cut', 'left', 0)).toBe(false); });
});

describe('en ligne, avec le retard d’affichage convenu', () => {
  const POSE = 1 / DUEL.rate, at = [0, 0, -1.8] as [number, number, number], ms = (n: number): number => Math.round(n * 60 / 1000);
  /** L'attaquant frappe à `strike` (son horloge) ; le défenseur, vu avec tout le retard, esquive à `dodge`. Rend le verdict, ou null si la lame n'a rien trouvé. */
  const clash = (lag: number, dodge: number, strike: number): string | null => {
    const seenByA = facingRival(DUEL.delay), seenByD = facingRival(DUEL.delay), face = new Face(); face.rival = seenByA.r; let result: string | null = null;
    const me = new Fighter(GROUND(1), duelSheet('brenna'), () => undefined); me.reset(0, 0, 0);
    const r = seenByD.r as unknown as { hooks: { blow(h: DuelHit): void } }; r.hooks.blow = (h) => { result = me.receive({ ...h, from: at }).result; };
    const post: { at: number; go(): void }[] = [], late = ms(lag), every = Math.round(POSE * 60);
    for (let i = 0; i < 120; i++) {
      const t = i * STEP; if (i === dodge) expect(me.dodge(1, 0)).toBe(true);
      if (i % every === 0) { const p = { ...me.read(t) }; post.push({ at: i + late, go: () => { seenByA.r.push(p); } }, { at: i + late, go: () => { seenByD.pose(t); } }); }
      if (i === strike) for (const f of face.list) { f.takeHit(out()); const b = (seenByA.sent.at(-1) as Extract<ToServer, { k: 'coup' }>).h; post.push({ at: i + late, go: () => { seenByD.r.queue(b); } }); }
      for (const m of post) if (m.at === i) m.go();
      seenByA.r.update(STEP); seenByD.r.update(STEP); me.update(STEP, { ...newPose(), z: -1.8, hp: 1, maxHp: 1 });
    }
    return result;
  };
  it.each([30, 75, 100])('l’esquive protège le temps prévu, à une pose près : %i ms d’aller', (lag) => {
    let safe = 0, first = -1, last = -1; for (let d = 20; d < 95; d++) { const v = clash(lag, d, 50); expect(v).not.toBeNull(); if (v === 'dodged') { safe++; if (first < 0) first = d; last = d; } else expect(v).toBe('hit'); }
    expect(last - first + 1).toBe(safe); expect(Math.abs(safe * STEP - MOVE.dodgeInvulnerable)).toBeLessThanOrEqual(POSE);
  }, 20_000);
  /** Temps entre l'annonce et le choc, chez celui qui regarde, au pire moment d'envoi des poses. */
  const notice = (hero: HeroId, kind: 'cut' | 'thrust', lag: number): { seen: number; said: number } => {
    const out = { seen: Infinity, said: 0 }, every = Math.round(POSE * 60), late = ms(lag);
    for (let shift = 0; shift < every; shift++) {
      const w = facingRival(DUEL.delay, hero), post: { at: number; go(): void }[] = []; let i = 0, told = -1, struck = -1;
      w.ctx.bus.on('foe:windup', (e) => { if (told < 0) { told = i; out.said = Math.max(out.said, e.time); } }); (w.r as unknown as { hooks: { blow(): void } }).hooks.blow = () => { struck = i; };
      const f = new Fighter(GROUND(1), duelSheet(hero), (h) => { post.push({ at: i + late, go: () => { w.r.queue(h); } }); }); f.reset(0, 0, 0);
      for (; i < 120 && struck < 0; i++) {
        if (i === 40 + shift) f.threaten(kind, 'left', 0); f.update(STEP, { ...newPose(), z: -1.8, hp: 1, maxHp: 1 });
        if (i % every === 0) { const p = { ...f.read(i * STEP) }; post.push({ at: i + late, go: () => { w.r.push(p); } }); }
        for (const m of post) if (m.at === i) m.go(); w.r.update(STEP);
      }
      expect(struck).toBeGreaterThan(told); out.seen = Math.min(out.seen, (struck - told) * STEP);
    }
    return out;
  };
  it('à 150 ms d’aller-retour, une taille s’annonce assez tôt pour être gardée', () => {
    for (const hero of ['brenna', 'oric', 'sifa', 'ilse'] as const) { const n = notice(hero, 'cut', 75); expect(n.seen, hero).toBeGreaterThan(0.395); expect(Math.abs(n.said - n.seen), hero).toBeLessThan(POSE); expect(notice(hero, 'thrust', 75).seen, hero).toBeGreaterThan(0.36); }
  });
});

/** Le vrai héros, de vrais appuis. */
describe('l’étourdissement du héros', () => {
  const win = new EventTarget(), key = (code: string, on = true): void => { win.dispatchEvent(Object.assign(new Event(on ? 'keydown' : 'keyup', { cancelable: true }), { code })); }, button = (n: 0 | 2, on = true): void => { win.dispatchEvent(Object.assign(new Event(on ? 'mousedown' : 'mouseup'), { button: n })); };
  beforeAll(() => { vi.stubGlobal('window', win); }); afterAll(() => { vi.unstubAllGlobals(); });
  const arm = (id: HeroId) => {
    const w = fakeWorld(), acts: string[] = []; w.ctx.stats = () => HERO_BASE[id] as HeroStats; w.ctx.level = () => flatLevel(); const hero = createPlayer(w.ctx, new EventTarget() as unknown as HTMLElement); hero.setHero(id); let t = 0;
    for (const k of ['player:swing', 'player:draw', 'player:skill', 'player:dodge', 'player:shove'] as const) w.ctx.bus.on(k, () => acts.push(k)); w.ctx.bus.on('player:guard', (e) => { if (e.up) acts.push('garde'); });
    const run = (s: number): void => { for (let i = Math.round(s * 60); i > 0; i--) hero.update(STEP, t += STEP); }; run(0.05);
    return { hero, acts, run, end: () => { for (const c of ['KeyE', 'Space', 'KeyC', 'KeyF', 'KeyW']) key(c, false); button(0, false); button(2, false); hero.dispose(); } };
  };
  const press = (...a: string[]): void => { for (const k of a) { key(k); key(k, false); } };
  for (const id of ['brenna', 'oric', 'sifa', 'ilse'] as HeroId[]) for (const rally of id === 'brenna' ? [false, true] : [false]) it(`${id}${rally ? ', sous le Cri' : ''} : aucun ordre ne passe, aucun n’est gardé`, () => {
    const { hero, acts, run, end } = arm(id); if (rally) { press('KeyE'); run(0.7); expect(hero.skill.active).toBeGreaterThan(SKILL.rallyTime - 1); } acts.length = 0;
    hero.daze!(0.6); const y = hero.position.y; expect(hero.posture!.anim).toBe('stagger');
    for (let i = 0; i < 11; i++) { press('KeyE', 'Space', 'KeyC', 'KeyF'); button(2); button(0); button(0, false); button(2, false); run(0.05); expect(hero.posture!.anim).toBe('stagger'); expect(hero.position.y).toBe(y); }
    expect(acts).toEqual([]); run(0.6); expect(acts).toEqual([]); expect(hero.stamina).toBe(100); if (!rally) expect(hero.skill.cooldown).toBe(0);
    button(0); run(0.4); button(0, false); run(0.3); expect(acts.length).toBeGreaterThan(0); end();
  });
  it('coupe le coup armé, la corde tendue, l’enclume levée et la garde', () => {
    for (const id of ['brenna', 'oric', 'sifa', 'ilse'] as HeroId[]) { const { hero, acts, run, end } = arm(id); button(0); run(0.1); expect(['windup', 'draw', 'thrust']).toContain(hero.posture!.anim); acts.length = 0; hero.daze!(RULES.jolt); run(1); expect(acts).toEqual([]); expect(hero.draw).toBe(0); end(); }
    const o = arm('oric'); press('KeyE'); o.run(0.1); expect(o.hero.posture!.anim).toBe('skill'); o.hero.daze!(0.3); o.run(0.35); expect(o.hero.posture!.anim).toBe('idle'); o.end();
    const g = arm('brenna'); button(2); g.run(0.1); expect(g.hero.guard.up).toBe(true); g.hero.daze!(0.3); expect(g.hero.guard.up).toBe(false); g.end();
  });
  it('laisse le regard, freine la marche, et s’efface à la remise à neuf', () => {
    const { hero, run, end } = arm('brenna'); key('KeyW'); run(0.6); const free = hero.velocity.length(); hero.daze!(1); run(0.5); expect(hero.velocity.length()).toBeLessThan(free * 0.4); expect(hero.velocity.length()).toBeGreaterThan(0.2);
    const yaw = hero.yaw; win.dispatchEvent(Object.assign(new Event('mousemove'), { movementX: 60, movementY: 0 })); run(0.05); expect(hero.yaw).not.toBe(yaw);
    key('KeyW', false); hero.teleport(V(), 0); expect(hero.posture!.anim).toBe('idle'); button(0); run(0.1); expect(hero.posture!.anim).toBe('windup'); end();
  });
});

/** Deux esprits face à face ; 1 si le premier finit devant. */
function bout(h1: HeroId, s1: Style, h2: HeroId, s2: Style, seed: number, sheet = duelSheet): number {
  const g = GROUND(seed), a: Fighter = new Fighter(g, sheet(h1), (m) => a.judged(b.receive(m), m.kind)), b: Fighter = new Fighter(g, sheet(h2), (m) => b.judged(a.receive(m), m.kind));
  a.reset(0, 5, 0); b.reset(0, -5, Math.PI);
  const x = new Brain(a, s1, g.level, g.rng), y = new Brain(b, s2, g.level, g.rng); x.reset(); y.reset(); x.against = h2; y.against = h1;
  for (let t = 0; t < DUEL.roundTime && a.alive && b.alive; t += STEP) { x.watch(b.read(t)); y.watch(a.read(t)); x.think(STEP); y.think(STEP); a.update(STEP, b.read(t)); b.update(STEP, a.read(t)); }
  return a.hp / a.st.maxHp > b.hp / b.st.maxHp ? 1 : 0;
}
describe('l’arc de Sifa, vu d’en face', () => {
  it('la dague s’efface quand la corde se tend, la flèche part avec elle', async () => {
    const { ctx } = fakeWorld(), { realModels } = await import('./modeles'); await realModels(ctx, ['d_sifa', 'w_dague', 'w_arc', 'w_fleche']); const b = new DuelBody('sifa', ctx.assets, duelSheet('sifa')), p = { ...newPose(), hp: 180, maxHp: 180 };
    const hand = b.model.bone('weapon_r')!.children.at(-1)!, bow = b.model.bone('shield_l')!.children.at(-1)!, arrow = bow.children.at(-1)!, bent = (): number => { let k = 0; bow.traverse((o) => { k = Math.max(k, (o as THREE.Mesh).morphTargetInfluences?.[0] ?? 0); }); return k; };
    const run = (s: number, o: object): void => { Object.assign(p, o); for (let i = Math.round(s * 60); i > 0; i--) b.update(STEP, p, 0); };
    run(0.3, {}); expect([hand.visible, arrow.visible, bent()]).toEqual([true, false, 0]);
    run(0.7, { anim: 'draw', draw: 1 }); expect([hand.visible, arrow.visible]).toEqual([false, true]); expect(bent()).toBeGreaterThan(0.95); run(0.15, { anim: 'loose' }); expect([hand.visible, arrow.visible]).toEqual([false, false]); expect(bent()).toBeLessThan(0.05);
    run(0.1, { anim: 'windup', dir: 'left' }); expect([hand.visible, arrow.visible]).toEqual([true, false]); run(0.1, { anim: 'skill' }); expect([hand.visible, arrow.visible]).toEqual([false, true]); run(0.2, {}); expect(arrow.visible).toBe(false); b.dispose();
  });
});
describe('les champions', () => {
  it('sont six, tous différents, au temps de réaction humain', () => {
    expect(new Set(CHAMPIONS.map((c) => c.id)).size).toBe(8); expect(new Set(CHAMPIONS.map((c) => c.line)).size).toBe(8);
    for (const c of CHAMPIONS) { expect(c.id).toMatch(/^\w{1,32}$/); expect(c.style.react).toBeGreaterThanOrEqual(HUMAN); expect(c.style.tell).toBeGreaterThan(0.1); expect(`${c.name}${c.title}${c.line}`).not.toMatch(/[—–']/); }
    for (let i = 1; i < 6; i++) { expect(CHAMPIONS[i]!.gold).toBeGreaterThan(CHAMPIONS[i - 1]!.gold); expect(CHAMPIONS[i]!.style.react).toBeLessThanOrEqual(CHAMPIONS[i - 1]!.style.react + 0.061); }
  });
  it('ne voient pas un geste avant leur temps de réaction', () => {
    const g = GROUND(3), f = new Fighter(g, duelSheet('brenna'), () => undefined); f.reset(0, 0, 0);
    const mind = new Brain(f, { ...CHAMPIONS[7]!.style, react: 0, guard: 1, read: 1, parry: 0, dodge: 0, caution: 0, skill: 0 }, g.level, g.rng); mind.reset();
    let seen = -1; for (let i = 0; i < 60 && seen < 0; i++) { const t = i * STEP; mind.watch({ ...newPose(), z: -2, hp: 1, maxHp: 1, anim: t < 0.2 ? 'idle' : 'windup', dir: 'left' }); mind.think(STEP); if (f.guard.up) seen = t - 0.2; f.update(STEP, { ...newPose(), z: -2, hp: 1 }); }
    expect(seen).toBeGreaterThanOrEqual(HUMAN - STEP * 1.5); expect(seen).toBeLessThan(0.3);
  });
  it('au contact d’une archère, les quatre derniers frappent au lieu d’attendre la flèche', () => {
    let blows = 0; for (const c of CHAMPIONS.slice(4)) for (let seed = 1; seed <= 6; seed++) {
      const level = flatLevel(60), rng = mulberry32(seed), g = { level: () => level, rng }; const f = new Fighter(g, duelSheet(c.hero), (h) => { if (h.kind !== 'area') blows++; }), mind = new Brain(f, c.style, g.level, g.rng); f.reset(0, 0, 0); mind.reset(); mind.against = 'sifa';
      // Elle recule en tirant une flèche par seconde.
      const p = { ...newPose(), z: -4, vz: -2.2, hp: 1, maxHp: 1 };
      for (let i = 1; i <= 720; i++) { p.z = Math.max(p.z - 2.2 * STEP, f.position.z - 6); p.x = f.position.x; p.anim = i % 60 < 43 ? 'draw' : 'loose'; mind.watch(p); mind.think(STEP); f.update(STEP, p); if (i % 60 === 43) f.receive(hit({ n: i, amount: 4, kind: 'arrow', from: [p.x, 0, p.z] })); }
    }
    // Avant qu'ils ne serrent la poursuite : 77 coups portés sur ces dix-huit essais.
    expect(blows).toBeGreaterThanOrEqual(90);
  });
  it('à forces d’esprit égales, le bouclier vaut le marteau', () => {
    const mid: Style = { ...sparring('brenna').style, tell: 0.06, react: 0.28, chain: 0.4, punish: 0.6, cunning: 0.5, pace: [0.5, 1.1], ring: 0.8, wobble: 0.08 }, sheet = (id: HeroId): HeroStats => fit(HERO_BASE[id]);
    for (const s of [mid, CHAMPIONS[7]!.style]) { let n = 0; for (let i = 1; i <= 200; i++) n += i % 2 ? bout('brenna', s, 'oric', s, i, sheet) : 1 - bout('oric', s, 'brenna', s, i, sheet); expect(n).toBeGreaterThanOrEqual(80); expect(n).toBeLessThanOrEqual(120); }
  }, 60_000);
  it('les quatre derniers punissent la frappe continue, les premiers la subissent', () => {
    const answers = (c: (typeof CHAMPIONS)[number]): number => {
      let n = 0; for (let seed = 1; seed <= 30; seed++) {
        const g = GROUND(seed); let struck = false; const f = new Fighter(g, duelSheet(c.hero), () => { struck = true; }); f.reset(0, 0, 0); const mind = new Brain(f, c.style, g.level, g.rng); mind.reset(); let safe = false; const beat = Math.round(HERO_BASE.brenna.swingTime * 60);
        // Il voit un corps immobile et ne sent que les coups : sans le compte de la cadence, rien ne l'avertit.
        for (let i = 1; i <= beat * 5; i++) { const p = { ...newPose(), z: -1.8, hp: 1, maxHp: 1, dir: 'left' as Dir }; mind.watch(p); mind.think(STEP); f.update(STEP, p); if (i % beat === 0) { const r = f.receive(hit({ n: i, amount: 8, from: [0, 0, -1.8] })).result; if (r === 'parried' || r === 'dodged') { safe = true; struck = false; } } }
        if (safe && struck) n++;
      } return n;
    };
    const n = CHAMPIONS.map(answers); expect(Math.min(...n.slice(4)), String(n)).toBeGreaterThan(Math.max(...n.slice(0, 4)));
  });
  it('montent en force : les quatre derniers rangs dominent les quatre premiers', () => {
    const s: Style = { ...sparring('brenna').style, tell: 0.06, react: 0.28, chain: 0.4, punish: 0.6, cunning: 0.5, pace: [0.5, 1.1], ring: 0.8, wobble: 0.08 }, wins = CHAMPIONS.map((c) => { let n = 0; for (const id of ['brenna', 'oric', 'sifa', 'ilse'] as HeroId[]) for (let i = 1; i <= 8; i++) n += bout(c.hero, c.style, id, s, i); return n; });
    const low = wins[0]! + wins[1]! + wins[2]! + wins[3]!, high = wins[4]! + wins[5]! + wins[6]! + wins[7]!; expect(high, String(wins)).toBeGreaterThan(low * 1.3); expect(wins[0]).toBe(Math.min(...wins)); expect(wins[7]).toBeGreaterThan(wins[1]!);
  }, 30_000);
  it('ne paient qu’une fois, dans l’ordre', () => {
    const p = defaultProfile(), gold = p.gold; expect(rivalViews(p).map((r) => r.open)).toEqual(CHAMPIONS.map((_, i) => i === 0));
    expect(claim(p, 'perrine')).toBe('60 or'); expect(p.gold).toBe(gold + 60); expect(claim(p, 'perrine')).toBeNull(); expect(p.gold).toBe(gold + 60); expect(rivalViews(p)[1]!.open).toBe(true);
    const worn = p.gear.length; expect(claim(p, 'hersande')).toContain('Éclat de la Mère-Fonte'); expect(p.gear).toHaveLength(worn + 1); expect(claim(p, 'inconnu')).toBeNull();
  });
});

describe('le lien local', () => {
  const open = (style = CHAMPIONS[0]!.style) => {
    const got: ToClient[] = [], l = new LocalLink(GROUND(5), { name: 'Essai', stats: duelSheet('brenna'), style, spot: () => ({ x: 0, z: -5, yaw: Math.PI }) }); l.on((m) => { if (m.k !== 'pose') got.push(m); });
    l.send({ k: 'bonjour', v: 0, hero: 'brenna', name: '' }); l.send({ k: 'pret' });
    const me = { ...newPose(), z: 8, hp: 220, maxHp: 220 }, run = (s: number): void => { for (let i = Math.ceil(s / STEP); i > 0; i--) { l.send({ k: 'pose', p: me }); l.update(STEP); } };
    return { l, got, me, run, of: <K extends ToClient['k']>(k: K) => got.filter((m): m is Extract<ToClient, { k: K }> => m.k === k) };
  };
  const slay = (l: LocalLink): void => { for (let n = 1; l.fighter.alive && n < 50; n++) { l.fighter.update(0.2, newPose()); l.send({ k: 'coup', h: hit({ n, amount: 500, kind: 'area', from: [0, 0, 0] }) }); } };
  it('compte, joue deux manches et rend le score', () => {
    const { l, run, of } = open(); expect(of('manche')[0]).toMatchObject({ round: 1, in: DUEL.countdown }); l.send({ k: 'coup', h: hit() }); expect(of('verdict')).toHaveLength(0);
    run(DUEL.countdown + 0.05); slay(l); run(0.4); expect(of('fin_manche')[0]).toMatchObject({ winner: 0, score: [1, 0], why: 'ko' });
    run(DUEL.pause + 0.05); expect(of('manche')[1]).toMatchObject({ round: 2 }); expect(l.fighter.alive).toBe(true); run(DUEL.countdown + 0.05); slay(l); run(0.4 + DUEL.pause); expect(of('fin')).toEqual([{ k: 'fin', winner: 0, score: [2, 0], why: 'score' }]);
    l.send({ k: 'revanche' }); expect(of('manche')[2]).toMatchObject({ round: 1, score: [0, 0] });
  });
  it('au bout du temps, la plus belle part de vie l’emporte ; à égalité, personne', () => {
    const { l, me, run, of } = open(); run(DUEL.countdown + 0.05); l.hurry(0.05); run(0.1); expect(of('fin_manche')[0]).toMatchObject({ winner: null, why: 'temps', score: [0, 0] });
    run(DUEL.pause + DUEL.countdown + 0.1); me.hp = 20; l.hurry(0.05); run(0.1); expect(of('fin_manche')[1]).toMatchObject({ winner: 1, score: [0, 1] });
  });
  it('deux chutes presque ensemble font une manche nulle, et cinq manches au plus', () => {
    const { l, run, of } = open(); for (let i = 1; i <= RULES.rounds; i++) { run(DUEL.countdown + 0.05); slay(l); l.send({ k: 'tombe', round: i }); run(0.3 + DUEL.pause); }
    expect(of('fin_manche').every((m) => m.winner === null)).toBe(true); expect(of('fin')[0]).toMatchObject({ winner: null }); expect(of('manche')).toHaveLength(RULES.rounds);
  });
});

class NetFake implements DuelLink {
  state: NetState = 'connexion'; ping = 40; sent: ToServer[] = []; ears: ((m: ToClient) => void)[] = []; eyes: ((s: NetState) => void)[] = [];
  send(m: ToServer): void { this.sent.push(m); } on(f: (m: ToClient) => void): () => void { this.ears.push(f); return () => { this.ears = this.ears.filter((x) => x !== f); }; } onState(f: (s: NetState) => void): () => void { this.eyes.push(f); return () => { this.eyes = this.eyes.filter((x) => x !== f); }; }
  update(): void {} close(): void { this.go('ferme'); } go(s: NetState): void { this.state = s; for (const f of [...this.eyes]) f(s); } say(m: ToClient): void { for (const f of [...this.ears]) f(m); }
  has(k: ToServer['k']): number { return this.sent.filter((m) => m.k === k).length; }
}

describe('le guichet', () => {
  const desk = (net: NetFake) => { const p = defaultProfile(), start = vi.fn(), fault = vi.fn(), lounge = vi.fn(); return { p, start, fault, lounge, d: new ArenaDesk({ profile: () => p, me: () => ({ hero: 'sifa', name: 'Zoé', server: 'wss://x', look: null }), rng: () => 0, net: async () => () => net, start, fault, lounge, rematch: () => undefined, leave: () => undefined, busy: () => false, grudge: () => null, refuse: () => undefined }) }; };
  it('refuse un rang scellé, fait du champion battu un entraînement', () => {
    const { d, p, start } = desk(new NetFake()); d.actions.fight('hersande'); d.actions.fight('inconnu'); expect(start).not.toHaveBeenCalled(); d.actions.fight('perrine'); expect(start).toHaveBeenLastCalledWith({ mode: 'defi', rival: 'perrine' });
    p.arena.beaten.push('perrine'); d.actions.fight('perrine'); expect(start).toHaveBeenLastCalledWith({ mode: 'entrainement', rival: 'perrine' }); d.actions.fight(null); expect(start).toHaveBeenLastCalledWith({ mode: 'entrainement', rival: 'entrainement:brenna' });
  });
  it('ouvre un salon, garde son code, part au duel et rejoue ce qui est arrivé trop tôt', async () => {
    const net = new NetFake(), { d, start } = desk(net); d.actions.online('nouveau'); expect(d.actions.state().net).toBe('connexion'); await Promise.resolve(); await Promise.resolve();
    expect(net.sent.map((m) => m.k)).toEqual(['bonjour', 'creer']); net.say({ k: 'salon', code: 'ACDEF' }); net.go('salon'); expect(d.actions.state()).toMatchObject({ net: 'salon', code: 'ACDEF' });
    net.say({ k: 'face', side: 1, hero: 'oric', name: 'Max' }); expect(start).toHaveBeenCalledWith({ mode: 'ligne', rival: null, online: { side: 1, hero: 'oric', name: 'Max' } }); net.say({ k: 'absent', left: 3 }); const heard = vi.fn(); d.attach(heard); expect(heard).toHaveBeenCalledWith({ k: 'absent', left: 3 });
  });
  it('dit pourquoi une demande échoue, et se tait quand on annule', async () => {
    const net = new NetFake(), { d, fault } = desk(net); d.actions.online('AAAAA'); await Promise.resolve(); await Promise.resolve(); net.say({ k: 'faute', why: 'salon_inconnu' }); expect(fault).toHaveBeenCalledWith('salon_inconnu'); expect(d.actions.state().net).toBe('ferme');
    fault.mockClear(); d.actions.online(null); d.actions.cancel(); await Promise.resolve(); await Promise.resolve(); expect(fault).not.toHaveBeenCalled(); expect(d.link).toBeNull();
  });
});

describe('le mode, de l’entrée au bilan', () => {
  let game: Game; const act = (): GameActions => h.actions as GameActions, duel = () => game.duel!;
  const run = (s: number): void => { for (let i = Math.round(s * 60); i > 0; i--) game.advance(STEP, false); };
  const until = (ok: () => boolean, max = 20): void => { for (let i = 0; i < max * 60 && !ok(); i++) game.advance(STEP, false); expect(ok()).toBe(true); };
  const fightOn = (): boolean => !!duel().opponent?.open, flush = async (): Promise<void> => { await vi.waitFor(() => { if (game.busy) throw new Error('en route'); }); };
  const win = (): void => { until(fightOn); until(() => { const f = duel().opponent!; f.takeHit(out({ amount: 1e4, kind: 'area' })); return !f.alive; }); until(() => !fightOn()); };
  const lose = (): void => { until(fightOn); game.ctx.player().receiveHit({ amount: 1e4, dir: 'up', kind: 'area', from: V(0, 0, 2), sourceId: 1, unblockable: true }); until(() => !fightOn()); };
  beforeAll(() => { vi.stubGlobal('innerWidth', 1280); vi.stubGlobal('innerHeight', 720); vi.stubGlobal('requestAnimationFrame', () => 0); vi.spyOn(console, 'warn').mockImplementation(() => undefined); vi.spyOn(THREE.ObjectLoader.prototype, 'load').mockImplementation(() => undefined); });
  afterAll(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });
  beforeEach(async () => {
    const t = new EventTarget(); vi.stubGlobal('window', t); vi.stubGlobal('addEventListener', t.addEventListener.bind(t)); vi.stubGlobal('document', new EventTarget()); h.lock.ready = true;
    const { AssetLibrary } = await import('../src/core/assets'); vi.spyOn(AssetLibrary.prototype, 'preload').mockResolvedValue(undefined);
    const { Game: G } = await import('../src/game/game'); game = new G(new EventTarget() as unknown as HTMLElement, {} as HTMLElement, createUi); game.seed(7); await game.boot(); await game.toVillage();
  });
  const start = async (rival: string | null): Promise<void> => { await game.startDuel(rival); };

  it('la Coupe : quatre combats, trempes portées au suivant, payée, finie en partant', async () => {
    const { profile } = game.progress, { arena } = act(), next = async (): Promise<DuelReport> => { win(); win(); until(() => game.phase === 'report'); return h.data as DuelReport; };
    game.openArena(); await vi.waitFor(() => expect(h.screen).toBe('arena')); arena.enterCup(); expect(game.busy).toBe(false); expect(arena.cup()).toMatchObject({ open: false, need: 3 }); profile.arena.beaten = ['perrine', 'nielle', 'come']; expect(arena.cup().open).toBe(true);
    const gold = profile.gold, names: string[] = []; arena.enterCup(); await flush();
    for (let i = 0; i < 4; i++) {
      expect(h.data).toMatchObject({ mode: 'tournoi', bout: { n: i + 1, of: 4 } }); expect(arena.state().mode).toBe('tournoi');
      const { held } = duel().desk.cup!, sheet = tempered(duelSheet('brenna'), held); expect(held).toHaveLength(i); expect(game.ctx.stats()).toEqual(sheet); expect(game.ctx.player().hp).toBe(sheet.maxHp);
      const r = await next(); names.push(r.rival); expect(r).toMatchObject({ mode: 'tournoi', won: true, rematch: false, cup: { bout: i + 1, over: i < 3 ? null : 'gagnee' } }); if (i === 3) break;
      arena.rematch(); arena.temper('inconnue'); expect(game.phase).toBe('report'); arena.temper(r.cup!.offer[1]!.id); arena.temper(r.cup!.offer[0]!.id); await flush();
    }
    expect(new Set(names).size).toBe(4); expect(profile).toMatchObject({ gold: gold + 160, arena: { cups: 1, won: 4, beaten: ['perrine', 'nielle', 'come'] } });
    arena.leave(); await flush(); expect(game.phase).toBe('village'); expect(duel().desk.cup).toBeNull(); expect(game.ctx.stats().maxHp).toBe(HERO_BASE.brenna.maxHp);
    // Une défaite l'arrête ; un départ entre deux combats aussi, sans rendre les gains.
    arena.enterCup(); await flush(); lose(); lose(); until(() => game.phase === 'report'); expect(h.data).toMatchObject({ won: false, rematch: false, cup: { over: 'perdue', offer: [] } }); arena.leave(); await flush();
    arena.enterCup(); await flush(); const r = await next(); arena.leave(); await flush(); arena.temper(r.cup!.offer[0]!.id); expect(game.busy).toBe(false); expect(profile.gold).toBe(gold + 180);
    await start('perrine'); expect(game.ctx.stats()).toEqual(duelSheet('brenna')); arena.leave(); await flush();
  });
  it('la revanche : une mise, une seule fois ; gagner apprend la botte, perdre ou partir coûte le geste', async () => {
    const { progress } = game, { profile, village } = progress, { arena } = act(), ready = (): void => { delete village.tale.revanche; profile.nightsWon = 4; profile.arena.beaten = ['perrine', 'come']; profile.plis = { brenna: { n: { esquive: 40 }, on: 'esquive' } }; profile.elans = { brenna: { n: { sang: 40 }, on: 'sang' } }; };
    game.openArena(); await vi.waitFor(() => expect(h.screen).toBe('arena')); expect(arena.grudge()).toBeNull(); ready(); expect(arena.grudge()).toMatchObject({ who: 'come', replaces: false, stakes: [{ id: 'pli' }, { id: 'elan' }] });
    arena.stake('ordre'); expect(game.busy).toBe(false); arena.stake('pli'); await flush(); expect(h.data).toMatchObject({ mode: 'defi', rival: { name: 'Côme Brandevin' } }); expect(arena.state().staked).toBe(true); expect(game.ctx.stats()).toEqual(duelSheet('brenna'));
    win(); win(); until(() => game.phase === 'report'); expect(h.data).toMatchObject({ won: true, stake: { won: true, name: BOTTES['come']!.name } }); expect((h.data as DuelReport).reward).toBeUndefined(); expect(profile.bottes).toEqual({ brenna: 'come' }); expect(profile.plis.brenna?.on).toBe('esquive'); expect(village.tale.revanche).toMatchObject({ who: 'come', end: 'gagnee' }); expect(arena.grudge()).toBeNull();
    arena.rematch(); expect(arena.state()).toMatchObject({ mode: 'entrainement', staked: false }); lose(); lose(); until(() => game.phase === 'report'); expect(profile.plis.brenna?.on).toBe('esquive'); expect((h.data as DuelReport).stake).toBeUndefined();
    arena.leave(); await flush(); expect(game.ctx.stats()).toMatchObject({ botte: { on: 'bourrade', what: 'ecart' }, pli: 'esquive' });
    ready(); arena.stake('elan'); await flush(); lose(); lose(); until(() => game.phase === 'report'); expect(h.data).toMatchObject({ won: false, stake: { won: false } }); expect(profile.elans).toEqual({}); expect(profile.plis.brenna?.on).toBe('esquive'); expect(profile.bottes).toEqual({ brenna: 'come' }); expect(village.tale.revanche?.end).toBe('perdue'); arena.leave(); await flush();
    ready(); arena.stake('pli'); await flush(); until(fightOn); arena.leave(); await flush(); expect(profile.plis).toEqual({}); expect(village.tale.revanche?.end).toBe('perdue');
    ready(); arena.refuse(); expect(village.tale.revanche?.end).toBe('refusee'); expect(arena.grudge()).toBeNull(); expect(profile.plis.brenna?.on).toBe('esquive');
  });
  it('le point « arene » ouvre le salon', async () => { game.ctx.bus.emit('interact:use', { id: 'arene' }); await vi.waitFor(() => expect(h.screen).toBe('arena')); expect(act().arena.rivals()).toHaveLength(8); });
  it('présente, tient en place, lance, paie une fois et propose la revanche', async () => {
    const gold = game.progress.profile.gold, seen: string[] = []; for (const k of ['duel:start', 'duel:round', 'duel:go', 'duel:end'] as const) game.ctx.bus.on(k, (e) => seen.push(k === 'duel:end' ? `fin ${(e as { final: boolean }).final}` : k.slice(5)));
    await start('perrine'); expect(h.screen).toBe('versus'); expect(game.ctx.stats().maxHp).toBe(duelSheet('brenna').maxHp); expect(game.ctx.player().hp).toBe(duelSheet('brenna').maxHp);
    until(() => h.screen === 'play'); expect(duel().still).toBe(true); const z = game.ctx.player().position.z; run(1); expect(game.ctx.player().position.z).toBeCloseTo(z); win(); expect(game.progress.profile.gold).toBe(gold);
    win(); until(() => game.phase === 'report'); expect(h.screen).toBe('duel'); const r = h.data as DuelReport; expect(r).toMatchObject({ won: true, score: [2, 0], reward: '60 or', rematch: true, mode: 'defi' }); expect(r.hits).toBeGreaterThanOrEqual(2);
    expect(game.progress.profile).toMatchObject({ gold: gold + 60, arena: { beaten: ['perrine'], won: 1, lost: 0 } }); expect(seen).toEqual(['start', 'round', 'go', 'fin false', 'round', 'go', 'fin true']);
    act().arena.rematch(); expect(game.phase).toBe('duel'); expect(h.screen).toBe('play'); win(); win(); until(() => game.phase === 'report'); expect(game.progress.profile.gold).toBe(gold + 60); expect((h.data as DuelReport).reward).toBeUndefined();
    act().arena.leave(); await flush(); expect(game.phase).toBe('village'); expect(game.ctx.stats().maxHp).toBe(HERO_BASE.brenna.maxHp); expect(act().arena.state()).toMatchObject({ net: 'ferme', mode: null });
  });
  it('le duel se revoit depuis son bilan : manches, coups, allures, places, et la caméra est rendue', async () => {
    await start('come'); until(fightOn); const got: string[] = []; game.ctx.bus.on('player:hurt', (e) => got.push(e.result));
    until(() => got.includes('hit'), 40); lose(); lose(); until(() => game.phase === 'report'); expect(h.data).toMatchObject({ film: true });
    const { replay } = act().arena, cam = game.ctx.camera, at = cam.position.clone(), turn = cam.rotation.clone(), bodies = (): number => game.ctx.scene.children.filter((o) => o.name === 'duelliste' && o.visible).length, was = bodies();
    const wounds = vi.fn(), hurts = vi.fn(), { hits } = duel().desk.report!, foeHits = vi.fn(); game.ctx.bus.on('replay:hit', wounds); game.ctx.bus.on('player:hurt', hurts); game.ctx.bus.on('foe:hit', foeHits);
    replay.open(); expect(h.screen).toBe('replay'); const rounds = replay.rounds(); expect(rounds.map((r) => [r.round, r.won])).toEqual([[1, false], [2, false]]); expect(bodies()).toBe(was + 1); expect(cam.rotation.z).toBe(0);
    replay.pick(0); run(0.1); expect(replay.state()).toMatchObject({ at: 0, playing: true, pace: 1 });
    const first = rounds[0]!.blows.find((b) => b.result === 'hit' && !b.mine)!; expect(first.damage).toBeGreaterThan(0); replay.seek(first.t - 0.2); run(0.05); const still = cam.position.clone(); run(0.5); expect(wounds).toHaveBeenCalled(); expect(replay.state().blow).toMatchObject({ mine: false }); expect(replay.state().life[0]).toBeLessThan(1);
    // Personne ne souffre une seconde fois, et la caméra ne bouge pas seule.
    expect(hurts).not.toHaveBeenCalled(); expect(foeHits).not.toHaveBeenCalled(); expect(cam.position.equals(still)).toBe(true);
    replay.play(false); const t = replay.state().t; run(1); expect(replay.state().t).toBe(t); replay.pace(); replay.play(true); run(1); expect(replay.state().t - t).toBeCloseTo(0.5, 1);
    replay.seat(); expect(cam.position.equals(still)).toBe(false); replay.seek(1e9); run(0.1); expect(replay.state().t).toBeCloseTo(rounds[0]!.span, 3); expect(replay.state().playing).toBe(false); replay.jump(-1); expect(replay.state().t).toBeLessThan(rounds[0]!.span - 1);
    // De coup en coup, aucun n'est sauté, même deux coups rapprochés.
    replay.seek(0); run(0.02); const seen: number[] = []; for (let i = 0; i < rounds[0]!.blows.length; i++) { replay.jump(1); run(0.02); seen.push(replay.state().t); } const lead = rounds[0]!.blows.map((b) => Math.max(0, b.t - 0.9)); expect(seen.every((x, i) => Math.abs(x - lead[i]!) < 0.05)).toBe(true);
    replay.close(); expect(h.screen).toBe('duel'); expect(bodies()).toBe(was); expect(cam.position.equals(at)).toBe(true); expect(cam.rotation.equals(turn)).toBe(true); expect(duel().desk.report!.hits).toBe(hits);
    // La revanche ferme le film et l'efface ; en rentrant au village, il ne reste rien.
    replay.open(); act().arena.rematch(); expect(h.screen).toBe('play'); expect(duel().replay.on).toBe(false); expect(cam.position.equals(at)).toBe(true); until(fightOn); expect(replay.rounds()).toHaveLength(1);
    act().arena.leave(); await flush(); replay.open(); expect(replay.rounds()).toEqual([]); expect(replay.state().span).toBe(0); expect(h.screen).not.toBe('replay');
  });
  it('la défaite et l’abandon comptent, l’entraînement jamais', async () => {
    await start('perrine'); lose(); lose(); until(() => game.phase === 'report'); expect(h.data).toMatchObject({ won: false, score: [0, 2] }); expect(game.progress.profile.arena).toMatchObject({ lost: 1, won: 0, beaten: [] });
    act().arena.leave(); await flush(); await start('perrine'); until(fightOn); act().toVillage(); await flush(); expect(game.phase).toBe('village'); expect(game.progress.profile.arena.lost).toBe(2);
    await start('entrainement:sifa'); win(); win(); until(() => game.phase === 'report'); expect(h.data).toMatchObject({ mode: 'entrainement', won: true }); expect(game.progress.profile.arena.won).toBe(0);
  });
  it('hors ligne, la pause arrête tout ; un vrai combat se joue sans erreur', async () => {
    await start('come'); until(fightOn); const t = duel().machine!.time; act().pause(); expect(h.screen).toBe('pause'); run(2); expect(duel().machine!.time).toBe(t); act().resume(); let hurt = 0; const warned: number[] = []; game.ctx.bus.on('player:hurt', (e) => { hurt += e.amount; }); game.ctx.bus.on('foe:windup', (e) => warned.push(e.time)); run(12); expect(duel().machine!.time).not.toBe(t); expect(hurt).toBeGreaterThan(30); expect(warned.length).toBeGreaterThan(2); expect(Math.min(...warned)).toBeGreaterThan(0.4);
  });
  it('en ligne, rien ne s’arrête ; aucun gain, et une coupure ne condamne personne', async () => {
    const net = new NetFake(); h.link = net; await start(null); act().arena.leave(); await flush(); const gold = game.progress.profile.gold;
    act().arena.online('nouveau'); await vi.waitFor(() => expect(net.has('creer')).toBe(1)); net.go('duel'); net.say({ k: 'face', side: 1, hero: 'oric', name: 'Max' }); await vi.waitFor(() => expect(h.screen).toBe('versus')); await flush();
    until(() => net.has('pret') === 1); expect(game.ctx.player().position.z).toBeCloseTo(-5); net.say({ k: 'manche', round: 1, score: [0, 0], in: 3 }); h.lock.ready = false; act().pause(); until(fightOn); expect(h.screen).toBe('pause'); expect(net.has('pose')).toBeGreaterThan(100);
    const p = { ...newPose(), t: 1, z: 4, hp: 270, maxHp: 270 }; net.say({ k: 'pose', p }); net.say({ k: 'coup', h: hit({ from: [0, 0, 4], n: 9 }) }); for (let i = 0; i < 12; i++) { p.t += STEP; net.say({ k: 'pose', p }); run(STEP); } expect(net.sent.filter((m) => m.k === 'verdict')).toEqual([{ k: 'verdict', r: expect.objectContaining({ n: 9, result: 'hit' }) }]);
    net.say({ k: 'absent', left: 15 }); expect(fightOn()).toBe(false); net.say({ k: 'retour' }); expect(fightOn()).toBe(true);
    net.go('ferme'); expect(h.screen).toBe('offline'); expect(game.progress.profile).toMatchObject({ gold, arena: { won: 0, lost: 0 } }); act().arena.leave(); await flush(); expect(game.phase).toBe('village');
  });
});
