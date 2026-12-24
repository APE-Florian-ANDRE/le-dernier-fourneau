/** Sourds sous serment : règles de nuit, élites, mise à mort, veille sans fin. */
import * as THREE from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { NEUTRAL } from '../src/core/mods';
import type { GameEvents } from '../src/core/events';
import { mulberry32 } from '../src/core/math';
import type { EliteId, Foe, FoeKind, HitResult, IncomingHit, NightMods, OutgoingHit, PlayerSystem } from '../src/core/types';
import { PACE } from '../src/foes/director';
import { LOOK } from '../src/foes/elites';
import { createDirector, createFoes, NIGHTS, VIGIL_SPEC } from '../src/foes';
import { fakeWorld } from './aide';
import { modelSize, realModels } from './modeles';

afterEach(() => { vi.restoreAllMocks(); });
const DT = 1 / 60;
interface Unit extends Foe { state: string; heading: number; pace: number; plated: boolean; body: { root: THREE.Object3D; size: number } }
interface Pop { spawn(kind: FoeKind, at: THREE.Vector3, hardness?: number, elite?: EliteId | true): Unit; tokens: { limit: number } }

function stage(mods?: Partial<NightMods>, seed = 3, make = createFoes) {
  const { ctx } = fakeWorld(seed), rng = mulberry32(seed), hits: IncomingHit[] = [], log: { [K in keyof GameEvents]?: GameEvents[K][] } = {};
  const n = { rng: 0 }; let result: () => HitResult = () => 'hit';
  const hero = { position: new THREE.Vector3(), velocity: new THREE.Vector3(), eye: new THREE.Vector3(0, 1.65, 0), yaw: 0, stamina: 100, hp: 100, alive: true, exhausted: false,
    receiveHit: (h: IncomingHit) => { hits.push(h); return result(); } } as unknown as PlayerSystem;
  ctx.rng = () => { n.rng++; return rng(); };
  ctx.player = () => hero;
  if (mods) { const m = { ...NEUTRAL, ...mods }; ctx.mods = () => m; }
  const foes = make(ctx); ctx.foes = () => foes;
  const keep = <K extends keyof GameEvents>(...ks: K[]): void => { for (const k of ks) ctx.bus.on(k, (e) => { ((log[k] ??= []) as GameEvents[K][]).push(e); }); };
  let t = 0;
  const run = (s: number, each?: () => void): void => { for (let i = Math.round(s / DT); i > 0; i--) { t += DT; each?.(); foes.update(DT, t); } };
  return { ctx, foes, pop: foes as unknown as Pop, hero, hits, log, keep, n, run, answer: (f: () => HitResult) => { result = f; } };
}
const V = (x: number, z: number): THREE.Vector3 => new THREE.Vector3(x, 0, z);
/** Coup porté par le héros, placé à l'origine, ou par `from`. */
function blow(u: Foe, o: Partial<OutgoingHit> = {}, from = V(0, 0)): number {
  return u.takeHit({ amount: 10, dir: 'left', kind: 'light', point: u.position.clone(), push: u.position.clone().sub(from).setY(0).normalize(), source: 'hero', ...o });
}

/** Une nuit scénarisée ; rend le nombre d'appels à l'aléa et l'empreinte de tout ce qui s'est passé. */
async function script(night: number, mods?: Partial<NightMods>): Promise<{ rng: number; print: number; kills: number }> {
  // Modules neufs : les numéros des Sourds repartent de 1 et comptent dans leur ronde.
  vi.resetModules(); const fresh = await import('../src/foes');
  const w = stage(mods, 3, fresh.createFoes), d = fresh.createDirector(w.ctx); let print = 7, kills = 0, t = 0, k = 0, r = 0;
  const mix = (v: number): void => { print = Math.imul(print ^ Math.round(v * 1000), 16777619) >>> 0; };
  w.ctx.bus.on('foe:windup', (e) => { mix(e.time); mix(e.foe.position.x); });
  w.ctx.bus.on('foe:hit', (e) => { mix(e.amount); mix(e.foe.position.z); });
  w.ctx.bus.on('foe:spawn', (e) => { mix(e.foe.maxHp); mix(t); });
  w.ctx.bus.on('foe:death', () => { kills++; });
  w.ctx.bus.on('wave:start', (e) => mix(e.total * 10 + e.index));
  w.answer(() => { mix(w.hits[w.hits.length - 1]!.amount); return (['hit', 'hit', 'parried', 'blocked', 'dodged'] as const)[r++ % 5]!; });
  d.start(NIGHTS[night - 1]!);
  while (d.state !== 'done' && t < 900) {
    t += DT; d.update(DT, t); w.foes.update(DT, t);
    if (Math.floor(t / 0.4) === Math.floor((t - DT) / 0.4)) continue;
    let best: Foe | null = null;
    for (const f of w.foes.list) if (f.alive && f.position.length() < (f.kind === 'arbaletrier' ? 99 : 3.5) && (!best || f.position.length() < best.position.length())) best = f;
    if (best) { k++; blow(best, { amount: best.kind === 'sonneur' ? 60 : 17, kind: k % 3 ? 'light' : 'heavy', stagger: k % 7 ? undefined : 0.4, fear: k % 11 ? undefined : 1 }); }
  }
  return { rng: w.n.rng, print, kills };
}

describe('sans serment', () => {
  // Empreintes relevées sur le code d'avant les serments et les élites : à ne changer que si l'équilibre change exprès.
  it.each([[1, 1420, 2505992687], [2, 1605, 2844348423], [3, 1712, 3909198806], [4, 2331, 32641105], [5, 3051, 3874179168]])('nuit %i : même déroulé, mêmes tirages', async (night, rng, print) => {
    const bare = await script(night), neutral = await script(night, {});
    expect(neutral).toEqual(bare);
    expect([bare.rng, bare.print]).toEqual([rng, print]);
  }, 60_000);
});

describe('serments', () => {
  it('PV, dégâts, allure et attaquants suivent les règles de la nuit', () => {
    const a = stage(), b = stage({ foeHp: 1.24, foeDamage: 1.5, foeSpeed: 1.2, attackers: 1 }), way: number[] = [];
    for (const w of [a, b]) {
      const u = w.foes.spawn('piocheur', V(0, 15)); w.run(1); way.push(15 - u.position.z);
      u.position.set(0, 0, 1.6); w.run(6);
    }
    expect(b.foes.list[0]!.maxHp).toBe(Math.round(a.foes.list[0]!.maxHp * 1.24));
    expect(way[1]! / way[0]!).toBeCloseTo(1.2, 1);
    expect(b.hits[0]!.amount / 13).toBeCloseTo(1.5); expect(a.hits[0]!.amount).toBe(13);
    expect(b.pop.tokens.limit).toBe(a.pop.tokens.limit + 1);
  });
  it('une annonce raccourcie dit sa vraie durée, au sol comme sur le bus', () => {
    const w = stage({ windup: 0.86 }); let t = 0, from = 0, landed = 0;
    w.keep('telegraph', 'foe:windup');
    w.ctx.bus.on('foe:windup', () => { from ||= t; }); w.answer(() => { landed ||= t; return 'hit'; });
    w.foes.spawn('fouisseur', V(0, 3)); w.run(8, () => { t += DT; });
    const time = 0.8 * 0.86;
    expect(w.log['foe:windup']![0]!.time).toBeCloseTo(time); expect(w.log.telegraph![0]!.time).toBeCloseTo(time);
    expect(landed - from).toBeGreaterThanOrEqual(time - DT); expect(landed - from).toBeLessThan(time + 0.4);
  });
  it('les groupes grossissent, le plafond de vivants tient, le répit raccourcit sans perdre la flèche', () => {
    const count = (mods?: Partial<NightMods>): { n: number; peak: number; rest: number; warn: number } => {
      const w = stage(mods), d = createDirector(w.ctx); let n = 0, peak = 0, t = 0, end = 0, rest = 0, warn = 0;
      w.ctx.bus.on('foe:spawn', () => { n++; }); w.ctx.bus.on('wave:end', () => { end = t; });
      w.ctx.bus.on('wave:warn', () => { warn = t; }); w.ctx.bus.on('wave:start', (e) => { if (e.index === 1) { rest = t - end; warn = t - warn; } });
      d.start(NIGHTS[0]!);
      while (!rest && t < 200) { t += DT; d.update(DT, t); w.foes.update(DT, t); peak = Math.max(peak, w.foes.aliveCount()); if (t > 45) for (const f of [...w.foes.list]) blow(f, { amount: 999 }); }
      return { n, peak, rest, warn };
    };
    const a = count(), b = count({ count: 2, respite: 0.3 });
    expect([a.n, b.n]).toEqual([11, 22]); expect(b.peak).toBeLessThanOrEqual(12);
    expect(a.rest).toBeCloseTo(9, 1); expect(b.rest).toBeCloseTo(4, 1); expect(b.warn).toBeCloseTo(4, 1);
  });
});

describe('sonner la vague', () => {
  const fight = (call: boolean, night = NIGHTS[4]!) => {
    const w = stage(), d = createDirector(w.ctx), spawns: string[] = [], waits: number[] = [], asked: boolean[] = []; let t = 0, from = 0, warn = 0, calls = 0;
    w.ctx.bus.on('wave:start', () => { from = t; waits.push(t - warn); }); w.ctx.bus.on('boss:start', () => { from = t; waits.push(t - warn); });
    w.ctx.bus.on('wave:warn', () => { warn = t; });
    w.ctx.bus.on('foe:spawn', (e) => { const p = e.foe.position; spawns.push(`${d.wave} ${e.foe.kind} ${e.foe.kind === 'sonneur' ? 'chef' : (t - from).toFixed(2)} ${p.x} ${p.z} ${e.foe.maxHp} ${(e.foe as Unit).heading}`); });
    d.start(night);
    while (d.state !== 'done' && t < 900) {
      t += DT; d.update(DT, t); w.foes.update(DT, t); for (const f of [...w.foes.list]) blow(f, { amount: 1e5 });
      if (d.state === 'wave') { if (!d.callable) asked.push(d.hasten()); } else if (d.state !== 'respite') asked.push(d.hasten()); else if (call && d.hasten()) { calls++; asked.push(d.hasten()); }
    }
    return { spawns, waits, asked, calls, t, rng: w.n.rng, state: d.state, again: d.hasten() };
  };
  it('refusé quand la vague n’a rien à avancer, pendant l’annonce et après l’aube ; l’annonce garde ses 4 s, chef compris', () => {
    const r = fight(true), n = NIGHTS[4]!.waves.length + 1;
    expect(r.asked.length).toBeGreaterThan(400); expect(r.calls).toBe(n); expect(r.asked.some(Boolean)).toBe(false); expect([r.state, r.again]).toEqual(['done', false]);
    expect(r.waits).toHaveLength(n); for (const s of r.waits) { expect(s).toBeGreaterThanOrEqual(PACE.warn - 1e-6); expect(s).toBeLessThan(PACE.warn + 3 * DT); }
  });
  it('appeler ne change que l’attente : mêmes Sourds, mêmes portes, mêmes tirages', () => {
    const a = fight(false), b = fight(true); expect(a.calls).toBe(0); expect(a.t - b.t).toBeGreaterThan(25);
    expect(b.spawns).toEqual(a.spawns); expect(b.rng).toBe(a.rng); expect(a.spawns.length).toBeGreaterThan(40);
  });
  it('répit déjà réduit à l’annonce : rien à avancer', () => {
    const w = stage({ respite: 0.4 }), d = createDirector(w.ctx); d.start(NIGHTS[0]!); expect(d.hasten()).toBe(true); let t = 0;
    while (d.wave < 1 && t < 200) { t += DT; d.update(DT, t); w.foes.update(DT, t); for (const f of [...w.foes.list]) blow(f, { amount: 999 }); }
    expect(d.state).toBe('respite'); expect(d.hasten()).toBe(false);
  });
});

describe('faire venir la suite', () => {
  type Troop = { kind: FoeKind; alive: boolean; at: string; hard: number; elite?: boolean };
  /** Directeur seul devant des Sourds inertes : l'aléa ne sert qu'à lui. `left` : Sourds laissés debout ; `press` : on appelle dès que possible. */
  const march = (night: number, left: number, press: boolean, seed = 5) => {
    const { ctx } = fakeWorld(seed), rng = mulberry32(seed), units: Troop[] = [], log: string[] = [], when: number[] = [], jumps: number[] = []; let t = 0, draws = 0, twice = 0;
    ctx.rng = () => { draws++; return rng(); };
    const spawn = (kind: FoeKind, p: THREE.Vector3, hard: number, elite?: boolean): Troop => { const u = { kind, alive: true, at: `${p.x} ${p.z}`, hard, elite }; units.push(u); log.push(`${d.wave} ${kind} ${u.at} ${hard} ${!!elite}`); when.push(t); return u; };
    const foes = { list: units, spawn, aliveCount: () => units.filter((u) => u.alive).length, clear: () => { units.length = 0; }, rout: () => undefined };
    ctx.foes = () => foes as unknown as ReturnType<typeof ctx.foes>;
    const d = createDirector(ctx), spec = night === 6 ? VIGIL_SPEC : NIGHTS[night - 1]!, last = night === 6 ? 12 : 99; d.start(spec);
    while (d.state !== 'done' && d.state !== 'boss' && d.wave < last && t < 2000) {
      t += DT; d.update(DT, t);
      const pending = (d as unknown as { queue: unknown[]; head: number }), more = pending.head < pending.queue.length;
      // La fin de vague se nettoie d'un coup, sinon elle ne finirait jamais.
      let up = foes.aliveCount(); for (const u of units) if (u.alive && up > (more ? left : 0)) { u.alive = false; up--; }
      if (press && d.state === 'wave' && d.callable) { const gain = d.ahead; expect(d.hasten()).toBe(true); jumps.push(gain); if (d.hasten()) twice++; expect(d.callable).toBeNull(); }
    }
    return { log, when, jumps, twice, draws, t };
  };
  it.each([1, 2, 3, 4, 5, 6])('nuit %i : mêmes Sourds, mêmes portes, même ordre, mêmes tirages ; seuls les instants changent', (night) => {
    const a = march(night, 2, false), b = march(night, 2, true);
    expect(b.log).toEqual(a.log); expect(b.draws).toBe(a.draws); expect(b.jumps.length).toBeGreaterThan(4); expect(b.twice).toBe(0);
    expect(b.t).toBeLessThan(a.t); expect(a.t - b.t).toBeCloseTo(b.jumps.reduce((n, x) => n + x, 0), 0);
  });
  it('le groupe appelé arrive une seconde plus tard ; l’écart avec le suivant ne bouge pas', () => {
    const { ctx } = fakeWorld(), alive = { n: 0 }, at: number[] = []; let t = 0;
    ctx.foes = () => ({ list: [], aliveCount: () => alive.n, clear: () => undefined, rout: () => undefined, spawn: () => { at.push(t); alive.n = 1; return { alive: true }; } }) as unknown as ReturnType<typeof ctx.foes>;
    const d = createDirector(ctx); d.start({ ...NIGHTS[0]!, waves: [{ title: '', line: '', gates: ['col'], groups: [{ kind: 'rodeur', count: 1, delay: 0 }, { kind: 'rodeur', count: 1, delay: 12 }, { kind: 'rodeur', count: 1, delay: 20 }] }] });
    const go = (s: number): void => { for (let i = Math.round(s / DT); i > 0; i--) { t += DT; d.update(DT, t); } };
    while (!at.length) go(DT); go(2); expect(d.callable).toBe('suite'); expect(d.ahead).toBeCloseTo(9, 1);
    alive.n = 3; expect([d.callable, d.ahead, d.hasten()]).toEqual([null, 0, false]); alive.n = 2;
    const from = t; expect([d.hasten(), d.hasten()]).toEqual([true, false]); go(0.9); expect(at).toHaveLength(1); go(0.2); expect(at).toHaveLength(2); expect(at[1]! - from).toBeCloseTo(PACE.callLead, 1);
    go(9); expect(at).toHaveLength(3); expect(at[2]! - at[1]!).toBeCloseTo(8, 1);
    // File vide : plus rien à faire venir, même avec un seul Sourd debout.
    expect([d.callable, d.hasten()]).toEqual([null, false]); alive.n = 0; go(DT); expect(d.state).toBe('dawn'); expect([d.callable, d.hasten()]).toEqual([null, false]);
  });
  it('les renforts en route comptent, et Vorgar de passage interdit l’appel', () => {
    const w = stage(), d = createDirector(w.ctx); let t = 0; const go = (s: number): void => { for (let i = Math.round(s / DT); i > 0; i--) { t += DT; d.update(DT, t); } };
    d.start({ ...VIGIL_SPEC, next: () => ({ title: '', line: '', gates: ['col'], groups: [{ kind: 'sonneur', count: 1, delay: 0 }, { kind: 'rodeur', count: 2, delay: 40 }] }) });
    while (d.state !== 'wave') go(DT); go(0.5); expect(w.foes.aliveCount()).toBe(1); expect(d.callable).toBeNull();
    const chief = w.foes.list[0]!, other = w.foes.spawn('rodeur', V(0, 12)); blow(chief, { amount: 1e6 }); expect(chief.alive).toBe(false); expect(d.callable).toBe('suite');
    (w.foes as unknown as { queue: unknown[] }).queue.push({ kind: 'rodeur', in: 9, hardness: 1 }, { kind: 'rodeur', in: 9, hardness: 1 }); expect(w.foes.aliveCount()).toBe(3); expect(other.alive).toBe(true); expect(d.hasten()).toBe(false);
  });
});

describe('chef à terre', () => {
  it('plus rien ne blesse : renforts annulés, carreaux ôtés, ardents éteints, même ceux qui tombent ensuite', () => {
    const w = stage(), d = createDirector(w.ctx); w.keep('elite:burst', 'telegraph', 'projectile'); let t = 0;
    d.start({ ...NIGHTS[4]!, waves: [] }); while (d.state !== 'boss') { t += DT; d.update(DT, t); }
    const chief = w.foes.list[0]!, lit = w.pop.spawn('rodeur', V(0, 1.5), 1, 'ardent'), late = w.pop.spawn('rodeur', V(1, 1.5), 1, 'ardent'), archer = w.pop.spawn('arbaletrier', V(0, 12));
    w.run(0.05); blow(lit, { amount: 999 }); (w.foes as unknown as { bolts: { fire(a: THREE.Vector3, k: THREE.Vector3, o: Unit, n: number): void } }).bolts.fire(new THREE.Vector3(0, 1.2, 2), V(0, -1), archer, 12);
    blow(chief, { amount: 1e6 }); const n = w.foes.list.length; blow(late, { amount: 999 });
    w.run(4, () => { t += DT; d.update(DT, t); });
    expect(w.hits).toEqual([]); expect(w.log['elite:burst']).toBeUndefined(); expect(w.log.projectile![0]!.alive()).toBe(false); expect(w.foes.aliveCount()).toBeLessThanOrEqual(n);
    w.foes.clear(); const next = w.pop.spawn('rodeur', V(0, 2), 1, 'ardent'); blow(next, { amount: 999 }); w.run(3); expect(w.log['elite:burst']).toHaveLength(1);
  });
});

describe('élites', () => {
  it('tirage : aucun appel à l’aléa si la chance est nulle, jamais le chef, PV ×1,8', () => {
    const cost = (kind: FoeKind, eliteChance: number) => { const w = stage({ eliteChance }); w.keep('elite:spawn'); const u = w.foes.spawn(kind, V(0, 9)); return { rng: w.n.rng, u, said: w.log['elite:spawn'] ?? [] }; };
    const none = cost('piocheur', 0), sure = cost('piocheur', 1), chief = cost('sonneur', 1);
    expect(none.u.elite).toBeNull(); expect(sure.rng).toBe(none.rng + 2); expect(chief.rng).toBe(none.rng); expect(chief.u.elite).toBeNull();
    expect(sure.u.elite).toBeTruthy(); expect(sure.said).toEqual([{ foe: sure.u, elite: sure.u.elite }]); expect(sure.u.maxHp).toBe(Math.round(48 * 1.8));
  });
  it('cuirassé : encaisse de face, pas de dos, et perd sa plaque', () => {
    const w = stage(), make = (): Unit => w.pop.spawn('piocheur', V(0, 5), 1, 'cuirasse');
    expect(blow(make())).toBeCloseTo(4); expect(blow(make(), {}, V(0, 9))).toBeCloseTo(10);
    const heavy = make(), parried = make(), horn = make();
    expect(blow(heavy, { kind: 'heavy' })).toBeCloseTo(10); expect(heavy.plated).toBe(false);
    parried.stagger(0.5); expect(parried.plated).toBe(false);
    blow(horn, { source: 'arsenal', stagger: 0.4 }); expect(horn.plated).toBe(true);
  });
  it('enragé : plus vif, et plus longtemps ébranlé par une parade', () => {
    const w = stage(), a = w.pop.spawn('rodeur', V(0, 5)), b = w.pop.spawn('rodeur', V(2, 5), 1, 'enrage');
    a.stagger(1); b.stagger(1);
    expect(b.pace).toBeGreaterThan(a.pace); expect((b as unknown as { span: number }).span).toBeCloseTo((a as unknown as { span: number }).span * 1.5);
  });
  it('ardent : cercle annoncé, puis éclat qui blesse le héros et les Sourds proches', () => {
    const w = stage(); w.keep('telegraph', 'elite:burst');
    const u = w.pop.spawn('rodeur', V(0, 2), 1, 'ardent'), near = w.pop.spawn('enclume', V(2, 3)), far = w.pop.spawn('enclume', V(0, 14));
    blow(u, { amount: 999 });
    expect(w.log.telegraph).toHaveLength(1); const { time, radius } = w.log.telegraph![0]!;
    w.run(time - 0.1); expect(w.log['elite:burst']).toBeUndefined(); expect(near.hp).toBe(near.maxHp);
    w.run(0.2); expect(w.log['elite:burst']).toHaveLength(1); expect(w.log['elite:burst']![0]!.radius).toBe(radius);
    expect(w.hits.filter((h) => h.kind === 'area' && h.sourceId === u.id)).toHaveLength(1);
    expect(near.hp).toBeLessThan(near.maxHp); expect(far.hp).toBe(far.maxHp);
  });
  it('l’éclat d’un ardent achève Vorgar pendant qu’un autre couve : la nuit est gagnée, sans accroc', () => {
    const w = stage(); w.keep('elite:burst', 'night:dawn'); const d = createDirector(w.ctx);
    d.start({ ...NIGHTS[4]!, waves: [] }); for (let t = 0; t < 20 && d.state !== 'boss'; t += DT) d.update(DT, t);
    const chief = w.foes.list[0]!; chief.position.set(0, 0, 9); blow(chief, { amount: chief.hp - 1 });
    for (const x of [-1, 1]) blow(w.pop.spawn('rodeur', V(x, 9), 1, 'ardent'), { amount: 999 });
    w.run(3, () => { if (chief.alive) chief.position.set(0, 0, 9); }); expect(chief.alive).toBe(false); expect(w.log['elite:burst']).toHaveLength(1);
    for (let t = 0; t < 20 && d.state === 'boss'; t += DT) d.update(DT, t); expect(w.log['night:dawn']).toHaveLength(1);
  });
  it('ardent : l’aube et le nettoyage étouffent l’éclat', () => {
    for (const end of ['rout', 'clear'] as const) {
      const w = stage(); w.keep('elite:burst', 'telegraph:cancel');
      const u = w.pop.spawn('rodeur', V(0, 2), 1, 'ardent'); blow(u, { amount: 999 });
      w.foes[end](); w.run(2);
      expect(w.log['elite:burst']).toBeUndefined(); expect(w.log['telegraph:cancel']!.some((e) => e.ownerId === u.id)).toBe(true);
    }
  });
  it('meneur : ses voisins à 7 m frappent plus fort et reculent moins, pas lui', () => {
    const w = stage(), chief = w.pop.spawn('piocheur', V(0, 5), 1, 'meneur'), near = w.pop.spawn('piocheur', V(3, 5)), far = w.pop.spawn('piocheur', V(0, 15));
    const k = (u: Unit): number => (u as unknown as { damageK: number }).damageK, knock = (u: Unit): number => { blow(u); return (u as unknown as { knock: THREE.Vector3 }).knock.length(); };
    expect([k(chief), k(far)]).toEqual([1, 1]); expect(k(near)).toBeGreaterThan(1); expect(knock(near)).toBeLessThan(knock(far));
    chief.alive = false; expect(k(near)).toBe(1);
  });
  it.each(['rodeur', 'piocheur', 'arbaletrier', 'fouisseur', 'enclume'] as const)('%s : accessoire porté par le buste, et rendu au recyclage du corps', async (kind) => {
    const w = stage(); await realModels(w.ctx, [`f_${kind}`, 'e_plaque', 'e_fers', 'e_hotte', 'e_fanion']);
    const worn = (u: Unit): THREE.Object3D[] => { const l: THREE.Object3D[] = []; u.body.root.traverse((o) => { if (o.name.startsWith('elite_') && o.visible) l.push(o); }); return l; };
    const bodies = new Set<unknown>();
    for (const id of ['cuirasse', 'enrage', 'ardent', 'meneur', 'meneur'] as const) {
      const u = w.pop.spawn(kind, V(4, 6), 1, id); bodies.add(u.body);
      const [g, ...more] = worn(u); expect(more).toHaveLength(0); expect(g!.name).toBe(`elite_${id}`); expect(g!.parent!.name).toBe('chest'); expect(u.body.size).toBeGreaterThan(1);
      u.body.root.updateMatrixWorld(true);
      // Taille d'origine conservée malgré l'os, et posé au-dessus des hanches.
      const box = new THREE.Box3().setFromObject(g!), size = box.getSize(new THREE.Vector3());
      expect(box.max.y - u.body.root.position.y).toBeGreaterThan(u.height * 0.6); expect(Math.max(size.x, size.y, size.z)).toBeGreaterThan(0.5); expect(Math.max(size.x, size.y, size.z)).toBeLessThan(3.2);
      w.foes.clear();
    }
    const plain = w.pop.spawn(kind, V(4, 6)); bodies.add(plain.body);
    expect(bodies.size).toBe(1); expect(worn(plain)).toHaveLength(0); expect(plain.body.root.scale.x).toBe(1);
  });
  it('chaque trait porte son modèle, léger ; un repli discret si le modèle manque', async () => {
    const files = { cuirasse: 'e_plaque', enrage: 'e_fers', ardent: 'e_hotte', meneur: 'e_fanion' } as const;
    const find = (u: Unit, id: EliteId): THREE.Object3D => u.body.root.getObjectByName(`elite_${id}`)!;
    const real = stage(), bare = stage(); await realModels(real.ctx, ['f_piocheur', ...Object.values(files)]); await realModels(bare.ctx, ['f_piocheur']);
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    for (const id of ['cuirasse', 'enrage', 'ardent', 'meneur'] as const) {
      expect(modelSize(files[id])).toBeLessThan(450_000);
      expect(find(real.pop.spawn('piocheur', V(0, 5), 1, id), id).getObjectByName(files[id])).toBeTruthy();
      const spare = find(bare.pop.spawn('piocheur', V(0, 5), 1, id), id); expect(spare.getObjectByName(files[id])).toBeUndefined();
      let shapes = 0; spare.traverse((o) => { if ((o as THREE.Mesh).isMesh) shapes++; }); expect(shapes).toBeGreaterThan(0);
    }
  });
  it('le corps n’est pas teinté : au plus une lueur infime', () => {
    for (const { glow } of Object.values(LOOK)) expect(Math.max(glow.r, glow.g, glow.b)).toBeLessThan(0.02);
  });
});

describe('mise à mort', () => {
  it('seulement chancelant et sous 35 % de ses PV, jamais le chef', () => {
    const w = stage(), u = w.foes.spawn('enclume', V(0, 3)), chief = w.foes.spawn('sonneur', V(0, 9));
    u.stagger(2); expect(u.finishable).toBe(false);
    u.hp = u.maxHp * 0.34; expect(u.finishable).toBe(true);
    chief.stagger(2); chief.hp = 10; expect(chief.finishable).toBe(false);
    w.run(2); expect(u.finishable).toBe(false);
    u.stagger(2); blow(u, { amount: 999 }); expect(u.finishable).toBe(false);
  });
});

describe('veille sans fin', () => {
  const next = VIGIL_SPEC.next!;
  it('suite déterministe, variée, de plus en plus dure, Vorgar toutes les dix vagues', () => {
    const waves = Array.from({ length: 60 }, (_, i) => next(i)), size = (i: number): number => waves[i]!.groups.reduce((s, g) => s + g.count, 0);
    expect(next(23)).toEqual(waves[23]);
    waves.forEach((w, i) => {
      expect(w.title && w.line).toBeTruthy(); expect(w.title + w.line).not.toMatch(/[—']/); expect(w.gates.length).toBeGreaterThan(0);
      expect(w.groups.some((g) => g.kind === 'sonneur')).toBe(i % 10 === 9); expect(w.groups.every((g) => Number.isInteger(g.count) && g.count > 0)).toBe(true);
      if (i) expect(w.title).not.toBe(waves[i - 1]!.title);
    });
    expect(new Set(waves.slice(0, 30).map((w) => w.title)).size).toBe(30); expect(size(25)).toBeGreaterThan(size(0));
  });
  it('douze vagues : total 0, un élite toutes les trois, le chef passe sans finir la nuit', () => {
    const w = stage(), d = createDirector(w.ctx), elites = new Map<number, number>(); let t = 0, peak = 0;
    w.keep('wave:start', 'boss:start', 'night:won', 'night:dawn'); w.ctx.bus.on('elite:spawn', () => { elites.set(d.wave, (elites.get(d.wave) ?? 0) + 1); });
    d.start(VIGIL_SPEC);
    while (d.wave < 12 && t < 1500) { t += DT; d.update(DT, t); w.foes.update(DT, t); peak = Math.max(peak, w.foes.aliveCount()); for (const f of [...w.foes.list]) if (f.position.length() < 6 || f.kind === 'arbaletrier' || f.kind === 'lanterne') { if (f.kind === 'bouclier') f.stagger(1); blow(f, { amount: 999 }); } }
    expect(d.wave).toBe(12); expect(d.state).toBe('respite'); expect(w.log['wave:start']!.every((e) => e.total === 0)).toBe(true);
    expect([...elites]).toEqual([[2, 1], [5, 1], [8, 1], [11, 1]]); expect(w.log['boss:start']).toHaveLength(1);
    expect(w.log['night:won'] ?? w.log['night:dawn']).toBeUndefined(); expect(peak).toBeLessThanOrEqual(28);
  }, 60_000);
});
