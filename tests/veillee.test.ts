/** La veillée des noms : ce que l'on a fait décide de ce qui se raconte, et des deux noms proposés. */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { FolkId, HeroId, Interactable, Screen, Ui } from '../src/core/types';
import { HERO_IDS } from '../src/game/balance';
import type { Chosen } from '../src/game/choices';
import { NAME_IDS, NAMES, TRADE } from '../src/game/noms';
import { createGameProgress } from '../src/game/progress';
import { cleanTale, type Tale } from '../src/game/tale';
import { atFire, namesFor, voicesOf } from '../src/game/veillee';
import { VillageTalk } from '../src/game/village';
import { ROUTINE, stopAt } from '../src/world/village/routine';
import { HEARTH } from '../src/world/village/plan';
import { fakeWorld, flatLevel, MemoryStore } from './aide';

const mem = (tale: Tale = {}, chosen: Chosen = {}, hero: HeroId = 'brenna', vigil = 0) => ({ tale, chosen, hero, vigil });
const FOLK: FolkId[] = ['anselin', 'lise', 'odile', 'maud', 'bremond', 'tobin'];

describe('ce qui se raconte', () => {
  it('six voix, une par habitant, quoi que l’on ait fait', () => { for (const h of HERO_IDS) { const v = voicesOf(mem({}, {}, h)); expect(v.map((x) => x.who)).toEqual(FOLK); expect(new Set(v.map((x) => x.text)).size).toBe(6); } });
  it('chaque choix change la phrase de quelqu’un', () => {
    const plain = voicesOf(mem()).map((v) => v.text), said = (t: Tale, c: Chosen = {}, h: HeroId = 'brenna'): string => { const d = voicesOf(mem(t, c, h)).map((v) => v.text).filter((x) => !plain.includes(x)); expect(d, JSON.stringify([t, c])).toHaveLength(1); return d[0]!; }, all: string[] = [];
    for (const did of [0, 1, 2] as const) { all.push(said({ aubin: { did, turn: 1 } }), said({ masque: did }), said({ doux: { step: 'dit', did, turn: 1 } })); } all.push(said({ doux: { step: 'abattu', turn: 1 } }), said({ doux: { step: 'epargne', turn: 1 } }), said({ lettres: { maud: 'lue' } }), said({ lettres: { maud: 'remise' } }));
    for (const h of HERO_IDS) for (const did of [0, 1] as const) all.push(said({ propre: { [h]: { step: 'dit', did } } }, {}, h)); for (const k of ['maud_4', 'maud_6', 'anselin_4', 'lise_2', 'odile_1', 'tobin_2'] as const) for (const a of [0, 1] as const) all.push(said({}, { [k]: a }));
    for (const who of ['aubin', 'mathurin', 'thecle'] as const) all.push(said({ logis: { who, turn: 1 } })); for (const end of ['reprise', 'quitte'] as const) all.push(said({ dette: { brenna: { kind: 'piocheur', rank: 1, turn: 1, end } } }));
    for (const id of ['pioches', 'masques'] as const) for (const did of [0, 1] as const) all.push(said({ restes: { [id]: { n: 3, seen: true, did } } }));
    expect(new Set(all).size).toBe(all.length); expect(all).toHaveLength(42);
  });
  it('qui a reçu la clé n’est plus raconté sur le chemin, et une dette ouverte ne se dit pas', () => {
    const say = (t: Tale): string => voicesOf(mem(t)).map((v) => v.text).join(' ');
    expect(say({ aubin: { did: 0, turn: 1, thanked: true }, logis: { who: 'aubin', turn: 2 } })).not.toContain('garde la descente'); expect(say({ doux: { step: 'dit', did: 0, turn: 1 }, logis: { who: 'mathurin', turn: 2 } })).not.toContain('dernière lanterne');
    expect(say({ dette: { brenna: { kind: 'piocheur', rank: 1, turn: 1 } } })).toBe(say({})); expect(say({ dette: { oric: { kind: 'piocheur', rank: 1, turn: 1, end: 'quitte' } } })).toBe(say({}));
  });
  it('la quête d’un autre héros ne se raconte pas à sa place', () => { expect(voicesOf(mem({ propre: { oric: { step: 'dit', did: 1 } } }, {}, 'sifa'))).toEqual(voicesOf(mem({}, {}, 'sifa'))); });
  it('Tobin est le seul à tutoyer, et rien ne porte de tiret long', () => { for (const v of voicesOf(mem())) { if (v.who !== 'tobin') expect(v.text).not.toMatch(/\b(tu|toi|ton)\b/i); expect(v.text).not.toMatch(/[—']/); } });
});

describe('les deux noms', () => {
  it('toujours deux, différents, et celui du métier à défaut', () => { for (const h of HERO_IDS) { const n = namesFor(mem({}, {}, h)); expect(new Set(n).size).toBe(2); expect(n).toContain(TRADE[h]); } });
  it('ils suivent la conduite', () => {
    expect(namesFor(mem({ aubin: { did: 0, turn: 1 }, doux: { step: 'dit', did: 0, turn: 2 } }))[0]).toBe('ouverte'); expect(namesFor(mem({ aubin: { did: 2, turn: 1 }, doux: { step: 'abattu', turn: 2 }, masque: 0 }))[0]).toBe('fonte');
    expect(namesFor(mem({ masque: 2, propre: { brenna: { step: 'dit', did: 0 } } }))[0]).toBe('noms'); expect(namesFor(mem({ lettres: { lise: 'lue', maud: 'lue', tobin: 'lue' } }))[0]).toBe('cire'); expect(namesFor(mem({ propre: { ilse: { step: 'dit', did: 1 } } }, {}, 'ilse'))[0]).toBe('corde');
  });
  it('chaque nom peut arriver en tête', () => {
    const seen = new Set<string>(), aubin = [undefined, 0, 1, 2] as const, mask = [undefined, 0, 1, 2] as const, doux = [undefined, { step: 'abattu', turn: 1 }, { step: 'dit', did: 0, turn: 1 }, { step: 'dit', did: 1, turn: 1 }] as const;
    for (const h of HERO_IDS) for (const a of aubin) for (const m of mask) for (const d of doux) for (const o of [undefined, 0, 1] as const) for (const c of [{}, { maud_4: 0, maud_6: 0 }, { lise_2: 1 }] as Chosen[]) for (const l of [{}, { lise: 'lue' }] as const)
      seen.add(namesFor(mem({ ...(a !== undefined && { aubin: { did: a, turn: 1 } }), ...(m !== undefined && { masque: m }), ...(d && { doux: d }), ...(o !== undefined && { propre: { [h]: { step: 'dit', did: o } } }), lettres: l }, c, h))[0]);
    expect([...seen].sort()).toEqual([...NAME_IDS].sort());
  });
});

interface Said { speaker: string; text: string; choices?: string[]; onChoice(i: number): void }
function town(won = 5) {
  const { ctx } = fakeWorld(), store = new MemoryStore(), p = createGameProgress(ctx, store), said: Said[] = [], notes: string[] = [], told: (string | null)[] = [], waits: number[] = []; ctx.stats = () => p.stats(); p.profile.nightsWon = won; p.takeRisen();
  let hour = 9; ctx.hour = () => hour; const spot = (id: string): Interactable => ({ id: id as Interactable['id'], label: '', position: new THREE.Vector3(HEARTH.x, 0, HEARTH.z), radius: 2 }), folk = FOLK.map(spot), level = { ...flatLevel(), interactables: [spot('foyer'), ...folk] }; ctx.level = () => level;
  const away = (n: number): void => { folk.forEach((f, i) => { f.position.x = HEARTH.x + (i < n ? 30 : 3); }); }; ctx.bus.on('village:note', (e) => { notes.push(e.title); }); ctx.bus.on('village:tell', (e) => { told.push(e.who); });
  const ui = { screen: 'play' as Screen, show: (_s: Screen, d?: unknown) => { said.push(d as Said); }, setLoading: () => undefined, update: () => undefined } as Ui, talk = new VillageTalk(ctx, p, ui, () => undefined, () => undefined, () => undefined, (h) => { waits.push(h); });
  return { ctx, store, p, said, notes, told, waits, talk, away, at: (h: number): void => { hour = h; }, last: () => said.at(-1)! };
}
describe('au foyer', () => {
  it('avant la cinquième nuit, le feu n’est qu’un feu', () => { const t = town(4); t.talk.use('foyer'); expect(t.said).toHaveLength(0); expect(t.p.village.boons).toEqual(['chaleur']); t.talk.rise(); expect(t.notes).not.toContain('Ce soir, au foyer'); });
  it('annoncée une fois par retour ; de jour on attend le soir, ou l’on remet une bûche', () => {
    const t = town(); t.talk.rise(); t.talk.rise(); expect(t.notes).toEqual(['Ce soir, au foyer']); t.away(6); t.talk.use('foyer'); expect(t.last().choices).toHaveLength(3); t.last().onChoice(0); expect(t.waits).toHaveLength(1); expect(atFire(t.waits[0]!)).toBe(true); t.last().onChoice(1); expect(t.p.village.boons).toEqual(['chaleur']); t.talk.use('foyer'); expect(t.last().choices).toHaveLength(2);
    t.at(19.7); t.talk.rise(); expect(t.notes).not.toContain('Au foyer'); t.talk.use('foyer'); expect(t.last().choices).toEqual(['Plus tard']); t.away(1); t.talk.rise(); t.talk.rise(); expect(t.notes.filter((n) => n === 'Au foyer')).toHaveLength(1);
  });
  it('elle laisse d’abord lire ce que le village vient de gagner', () => { const t = town(4); t.p.startRun('brenna'); t.p.endRun(true, 5); t.notes.length = 0; for (let i = 0; i < 5; i++) t.talk.rise(1); expect(t.notes).toEqual(['Val-Tison se relève']); for (let i = 0; i < 3; i++) t.talk.rise(1); expect(t.notes.at(-1)).toBe('Ce soir, au foyer'); });
  it('six voix, deux noms, un seul gardé, et il se relit', () => {
    const t = town(); t.at(21); t.talk.use('foyer'); t.last().onChoice(0); const names = t.p.veillee!.names; for (const f of FOLK) { expect(t.told.at(-1)).toBe(f); expect(t.last().choices).toBeUndefined(); t.last().onChoice(0); }
    expect(t.last().choices).toEqual([NAMES[names[0]].name, NAMES[names[1]].name, 'Encore un peu de feu']); t.last().onChoice(2); expect(t.p.legend()).toBeNull(); expect(t.told.at(-1)).toBeNull();
    t.talk.use('foyer'); t.last().onChoice(0); for (let i = 0; i < 6; i++) t.last().onChoice(0); t.last().onChoice(1); t.last().onChoice(0); expect(t.told.at(-1)).toBeNull(); expect(t.p.legend()!.name).toBe(NAMES[names[1]].name); expect(t.p.legend()!.voices).toHaveLength(6); expect(t.p.veillee).toBeNull();
    t.p.christen(names[0]); expect(t.p.legend()!.name).toBe(NAMES[names[1]].name); expect(createGameProgress(t.ctx, t.store).legend()!.name).toBe(NAMES[names[1]].name); expect(t.p.legend()!.told).toBe(NAMES[names[1]].told); const n = t.said.length; t.talk.use('foyer'); expect(t.said).toHaveLength(n);
  });
  it('chaque héros a la sienne ; sans l’heure qui passe, on n’attend pas', () => { const t = town(); t.p.christen(t.p.veillee!.names[0]); expect(t.p.veillee).toBeNull(); t.p.setHero('sifa'); expect(t.p.veillee!.names).toContain(TRADE.sifa); t.ctx.settings.hours = false; t.away(6); t.talk.use('foyer'); expect(t.last().choices![0]).toBe('Écouter'); });
  it('à l’heure dite, tout le monde a sa place au feu', () => { for (const h of [19.6, 22, 0, 3, 5.3]) { expect(atFire(h)).toBe(true); for (const f of Object.keys(ROUTINE) as FolkId[]) { const s = stopAt(f, h); expect(s.fire, `${f} ${h}`).toBe(true); expect(Math.hypot(s.at[0] - HEARTH.x, s.at[1] - HEARTH.z)).toBeLessThan(5.5); } } expect(atFire(12)).toBe(false); });
  it('un nom inconnu ne se relit pas', () => { expect(cleanTale({ noms: { brenna: 'veille', oric: 'toString', x: 'noms' } }).noms).toEqual({ brenna: 'veille' }); expect(cleanTale({ noms: 3 }).noms).toBeUndefined(); });
});
