/** Le marcheur : une nuit, quelqu'un va frapper au portail en dormant. Réveillé, laissé répondre, ramené, ou jamais suivi : la suite des nuits s'en souvient. */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { FolkId, KnockRule, Ui, WaveSpec } from '../src/core/types';
import { createDirector, createFoes } from '../src/foes';
import { KNOCK } from '../src/foes/specs';
import { asleep, cleanDream, DREAM, dreamDue, dreamFrom, dreamHour, dreamLine, DREAMS, knockOf, MARCHE, sleeperOf, wakeful, type Sleeper } from '../src/game/marcheur';
import { modelsOf } from '../src/game/places';
import { loadSave } from '../src/game/profile';
import { createGameProgress } from '../src/game/progress';
import { hostOf } from '../src/game/rendezvous';
import { cleanTale } from '../src/game/tale';
import { voicesOf } from '../src/game/veillee';
import { VillageTalk } from '../src/game/village';
import { createVillage } from '../src/world/village';
import { PORTAL } from '../src/world/village/plan';
import { Villagers } from '../src/world/village/npcs';
import { GATEWARD } from '../src/world/village/routine';
import { fakeWorld, flatLevel, MemoryStore } from './aide';
import { realModels } from './modeles';

interface Said { speaker: string; text: string; choices?: string[]; onChoice?: (i: number) => void }
const lotOf = (who: Sleeper): number => { for (let l = 1; ; l++) if (sleeperOf(l) === who && dreamFrom(l) === 2) return l; };
/** `met` : le billet est déjà réglé. */
function game(who: Sleeper = 'maud', won = 2, met = true) {
  const { ctx } = fakeWorld(), store = new MemoryStore(), said: Said[] = [], notes: string[] = [], waits: number[] = [], knocks: boolean[] = [], level = flatLevel(400), body = new THREE.Vector3(0, 0, 0); level.interactables = [{ id: who, label: '', position: body, radius: 2 }]; ctx.level = () => level; ctx.won = () => won; ctx.settings.hours = true;
  const hero = { ...ctx.player(), alive: true, position: new THREE.Vector3(0, 0, 7), velocity: new THREE.Vector3() } as unknown as ReturnType<typeof ctx.player>; ctx.player = () => hero;
  const p = createGameProgress(ctx, store), v = p.village as { lot: number; hour: number; turn: number }; p.profile.nightsWon = won; v.lot = lotOf(who); v.hour = 9; p.takeRisen(); if (met) p.village.tale.billet = { turn: 0, did: 0 }; p.village.tale.brasier = { turn: 0 } as never; ctx.hour = () => v.hour;
  ctx.bus.on('village:note', (e) => { notes.push(e.title || e.line); }); ctx.bus.on('village:knock', (e) => { knocks.push(e.own); });
  const ui = { show: (s: string, d?: unknown) => { if (s === 'dialog') said.push(d as Said); } } as unknown as Ui, talk = new VillageTalk(ctx, p, ui, () => undefined, () => undefined, () => undefined, (h) => { waits.push(h); });
  const last = (): Said => said.at(-1)!, pick = (t: string): void => { const i = last().choices!.indexOf(t); expect(i, t).toBeGreaterThanOrEqual(0); last().onChoice!(i); }, quiet = (): void => { for (let i = 0; i < 12; i++) talk.rise(10); };
  /** Il marche `s` secondes, le héros reste à `gap` mètres derrière, à cette allure. */
  const walk = (s: number, gap = 7, pace = 0): void => { for (let i = 0; i < s * 20; i++) { body.z -= 0.84 / 20; hero.position.set(0, 0, body.z + gap); hero.velocity.set(0, 0, -pace); talk.rise(1 / 20); } }, stand = (s: number): void => { hero.velocity.set(0, 0, 0); for (let i = 0; i < s * 20; i++) talk.rise(1 / 20); };
  const night = (): void => { quiet(); v.hour = 23; talk.rise(10); };
  return { ctx, p, v, store, talk, said, notes, waits, knocks, last, pick, quiet, walk, stand, night, hero, body };
}

describe('qui, et quand', () => {
  it('Maud ou Lise, jamais la personne du billet ; après deux ou trois nuits, et tard', () => {
    const n = { maud: 0, lise: 0 }, from = new Set<number>(); for (let l = 1; l <= 2000; l++) { const w = sleeperOf(l); n[w]++; from.add(dreamFrom(l)); expect(hostOf(l)).not.toBe(w); } expect(Math.min(n.maud, n.lise)).toBeGreaterThan(600); expect([...from].sort()).toEqual([2, 3]);
    const l = lotOf('lise'); expect([1, 2, 4, 5].map((won) => dreamDue(undefined, won, l))).toEqual([false, true, true, false]); expect(dreamDue({ turn: 1 }, 3, l)).toBe(false); expect([12, 21.9, 22, 0, 4.4, 4.6].map(dreamHour)).toEqual([false, false, true, true, true, false]);
  });
  it('les textes suivent les règles de la maison', () => { for (const t of JSON.stringify([DREAM, DREAMS]).match(/"[^"]+"/g)!) { expect(t).not.toMatch(/[—–']/); expect(t).not.toMatch(/\d/); } });
  it('la mémoire se relit, et ce qui n’a pas de sens s’oublie', () => {
    for (const ok of [{ turn: 3 }, { turn: 3, told: true }, { turn: 3, did: 'ramene' }, { turn: 4, missed: true }]) { expect(cleanDream(ok)).toEqual(ok); expect(cleanTale({ marcheur: ok }).marcheur).toEqual(ok); } for (const v of [null, 4, {}, { turn: -1 }, { turn: 1.5 }]) expect(cleanDream(v)).toBeNull(); expect(cleanDream({ turn: 2, did: 'x' })).toEqual({ turn: 2 });
  });
});

describe('au village', () => {
  it('Tobin l’a vu ; il propose d’attendre la nuit, et ne le répète pas', () => {
    const g = game(); g.quiet(); expect(g.notes.filter((n) => n === DREAM.news[0])).toHaveLength(1); expect(g.p.tale().find((l) => l.title === DREAM.title)).toMatchObject({ state: 'encours' }); g.talk.use('tobin'); expect(g.last().text).toContain(DREAMS.maud.tobin); g.pick(DREAM.wait); expect(g.waits).toEqual([MARCHE.from]); g.talk.use('tobin'); expect(g.last().text).not.toContain(DREAMS.maud.tobin); expect(g.talk.marche.who).toBeNull();
  });
  it('le billet passe avant ; sans l’heure qui passe, cela commence tout de suite', () => {
    const g = game('maud', 3, false); g.quiet(); expect(g.p.invited).toBe(true); expect(g.p.village.tale.marcheur).toBeUndefined(); const f = game(); f.ctx.settings.hours = false; f.quiet(); expect(f.talk.marche.who).toBe('maud');
  });
  it('de près, un pas vif réveille ; de loin, ou sans bruit, non ; la toucher aussi', () => {
    const a = game(); a.night(); expect(a.talk.marche.who).toBe('maud'); a.walk(3, 7, 4); expect(a.talk.marche.walking).toBe(true); a.walk(3, 3, 1.5); expect(a.talk.marche.walking).toBe(true); a.walk(0.1, 3, 4); expect(a.talk.marche.who).toBeNull(); expect(a.last().text).toBe(DREAMS.maud.woken); expect(a.p.village.tale.marcheur!.did).toBe('reveil');
    const b = game('lise'); b.night(); b.walk(2); b.talk.use('lise'); expect(b.last().text).toBe(DREAMS.lise.woken); expect(b.p.heeded).toBeNull(); expect(loadSave(b.store).village.tale.marcheur).toMatchObject({ did: 'reveil' });
  });
  it.each([['repondu', 0], ['ramene', 1]] as const)('au portail, trois coups, puis la réponse, puis le choix : %s', (did, k) => {
    const g = game('lise'); g.night(); g.walk(20); expect(g.knocks).toEqual([]); g.stand(1); expect(g.knocks).toEqual([true]); g.talk.use('lise'); expect(g.said).toHaveLength(0); g.stand(MARCHE.listen + 0.1); expect(g.knocks).toEqual([true, false]); g.stand(1.6); expect(g.last().text).toContain(DREAMS.lise.gate); const n = g.said.length; g.stand(5); expect(g.said).toHaveLength(n); g.talk.use('lise'); expect(g.said).toHaveLength(n + 1);
    g.pick(DREAM.answers[k].say); expect(g.last().text).toBe(DREAMS.lise.back[k]); expect(g.talk.marche.who).toBeNull(); expect(g.p.village.tale.marcheur!.did).toBe(did); expect(g.knocks).toHaveLength(did === 'repondu' ? 3 : 2); expect(g.p.heeded).toBeNull(); g.p.startRun('brenna'); expect(g.p.heeded).toBe(did);
    expect(dreamLine(g.p.village.tale.marcheur, g.v.lot)).toMatchObject({ text: DREAMS.lise.told[did], state: 'unique' }); expect(voicesOf({ tale: { marcheur: { turn: 1, did } }, chosen: {}, hero: 'oric', vigil: 0 }).find((v) => v.who === 'bremond')!.text).toContain('Une nuit, on a frappé');
  });
  it('trop loin, on n’a rien vu ; parti, ou jamais venu, c’est fini aussi', () => {
    const a = game(); a.night(); a.walk(20, 20); a.stand(5); expect(a.notes.at(-1)).toBe(DREAM.alone); expect(a.knocks).toEqual([true]); expect(a.p.village.tale.marcheur!.missed).toBe(true); const b = game(); b.night(); b.walk(2); b.talk.leave(); expect(b.p.village.tale.marcheur!.missed).toBe(true); expect(b.p.sleeper).toBeNull();
    const c = game(); c.quiet(); c.p.startRun('brenna'); c.p.run.kills = 40; c.p.endRun(false, 2); expect(c.p.village.tale.marcheur!.missed).toBe(true); expect(c.p.stirred).toBe(false); expect(asleep(c.p.village.tale.marcheur)).toBe(false);
  });
  it('réveillée, elle travaille la nuit : une mesure de plus après chacune', () => {
    const run = (who: Sleeper, did?: 'reveil'): [number, number] => { const g = game(who); g.p.village.tale.marcheur = { turn: 0, ...(did ? { did } : { missed: true }) }; const { fer, cuir } = g.p.profile.matter; g.p.startRun('brenna'); g.p.run.kills = 40; g.p.endRun(true, 2); return [g.p.profile.matter.fer - fer, g.p.profile.matter.cuir - cuir]; };
    const [f, c] = run('maud'); expect(run('maud', 'reveil')).toEqual([f + 1, c]); expect(run('lise', 'reveil')).toEqual([f, c + 1]); expect(wakeful({ turn: 0, did: 'ramene' }, 1)).toEqual({}); expect(knockOf({ turn: 0, did: 'reveil' })).toBeNull();
  });
});

it('le vrai village : elle quitte le feu à pied, ne s’arrête pour personne, atteint le portail, puis revient', async () => {
  const { ctx } = fakeWorld(); await realModels(ctx, [...modelsOf('village')]); let who: FolkId | null = null; ctx.hour = () => 23; ctx.won = () => 3; ctx.dreamer = () => who; const lv = await createVillage(ctx), spot = lv.interactables.find((i) => i.id === 'maud')!, at = spot.position; ctx.level = () => lv; let t = 0;
  const go = (s: number): number => { let leap = 0; for (let i = 0; i < s * 30; i++) { const x = at.x, z = at.z; ctx.camera.position.set(at.x, 1.6, at.z + 2); ctx.camera.updateMatrixWorld(); lv.update(1 / 30, t += 1 / 30); leap = Math.max(leap, Math.hypot(at.x - x, at.z - z)); } return leap; };
  go(1); const fire = at.clone(); who = 'maud'; expect(go(45)).toBeLessThan(0.1); expect(Math.hypot(at.x - GATEWARD.at[0], at.z - GATEWARD.at[1])).toBeLessThan(0.3); expect(at.z - PORTAL.z).toBeLessThan(4); expect(spot.label).toBe('Réveiller Maud');
  who = null; for (let i = 0; i < 60 * 30; i++) { ctx.camera.position.set(30, 1.6, 30); ctx.camera.updateMatrixWorld(); lv.update(1 / 30, t += 1 / 30); } expect(at.distanceTo(fire)).toBeLessThan(0.5); expect(spot.label).toBe('Parler à Maud, l’armurière'); lv.dispose?.();
}, 60000);

it('pendant qu’elle frappe, le héros derrière elle, elle ne se retourne pas', async () => {
  const { ctx } = fakeWorld(); await realModels(ctx, ['n_maud', 'n_anselin', 'n_lise', 'n_tobin', 'n_bremond', 'n_odile']); ctx.hour = () => 23; ctx.dreamer = () => 'maud'; const level = flatLevel(60); ctx.level = () => level; const folk = new Villagers(ctx), maud = (folk as unknown as { all: { id: string; clip: string; w: { yaw: number; at: THREE.Vector3 } }[] }).all.find((n) => n.id === 'maud')!.w, who = (folk as unknown as { all: { id: string; clip: string }[] }).all.find((n) => n.id === 'maud')!;
  const go = (s: number): void => { for (let i = 0; i < s * 30; i++) { ctx.camera.position.set(maud.at.x - 1, 1.6, maud.at.z + 2); ctx.camera.updateMatrixWorld(); folk.update(1 / 30); } };
  go(50); const { yaw } = maud; expect(Math.cos(yaw)).toBeLessThan(-0.9); ctx.bus.emit('village:knock', { at: maud.at, own: true }); expect(who.clip).toBe('Give'); go(1); expect(Math.abs(maud.yaw - yaw)).toBeLessThan(0.05); folk.dispose();
}, 60000);

describe('les nuits d’après', () => {
  const WAVE: WaveSpec = { title: 'v', line: 'l', gates: ['col', 'galerie'], groups: [{ kind: 'piocheur', count: 14, delay: 0 }] };
  function wave(rule: KnockRule | null, w = WAVE, spec: object = {}) {
    const { ctx } = fakeWorld(), level = flatLevel(60); level.gates = { col: [new THREE.Vector3(0, 0, -30)], galerie: [new THREE.Vector3(30, 0, 0)], corniche: [new THREE.Vector3(-30, 0, 0)] }; ctx.level = () => level; ctx.knock = () => rule; const foes = createFoes(ctx); ctx.foes = () => foes; const d = createDirector(ctx), warned: string[][] = []; ctx.bus.on('wave:warn', (e) => { warned.push([...e.gates]); });
    let t = 0; d.start({ index: 3, name: 'n', intro: '', place: 'neige', hardness: 1, waves: [w, w], ...spec } as never); while (d.state !== 'wave') { d.update(1 / 60, t += 1 / 60); if (t > 60) throw new Error('rien'); } const k = d as unknown as { queue: unknown[]; gates: string[] }; expect(warned[0]).toEqual(k.gates); return { n: k.queue.length, gates: k.gates };
  }
  it('on a répondu : moins de monde, par toutes les portes', () => { expect(wave(null)).toEqual({ n: 14, gates: ['col', 'galerie'] }); const w = wave('repondu'); expect(w.n).toBe(14 - Math.floor(14 / KNOCK.less)); expect([...w.gates].sort()).toEqual(['col', 'corniche', 'galerie']); });
  it('on l’a ramenée : une seule porte pour tous ; une vague qui n’en a qu’une ne change pas', () => { const w = wave('ramene'); expect(w.n).toBe(14); expect(w.gates).toHaveLength(1); expect(wave('ramene', { ...WAVE, gates: ['col'] })).toEqual({ n: 14, gates: ['col'] }); });
  it('le défi du jour ignore tout cela', () => { expect(wave('repondu', WAVE, { daily: true })).toEqual({ n: 14, gates: ['col', 'galerie'] }); });
});
