/** Chacun son aventure : rencontres du chemin, rondes, traits, voies et imprévus. */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { ORIGIN } from '../src/core/route';
import type { HeroId, HeroStats, LevelId, RoadSpot, TraitId } from '../src/core/types';
import { createFoes } from '../src/foes';
import { NIGHTS } from '../src/foes/nights';
import { ARTS } from '../src/game/arts';
import { ARMOR_CAP, HERO_BASE, HERO_IDS } from '../src/game/balance';
import type { Band } from '../src/game/band';
import { cleanSave, loadSave, type VillageMemory } from '../src/game/profile';
import { createGameProgress } from '../src/game/progress';
import { createRoadLife, SPOTS } from '../src/game/road';
import { TALES } from '../src/game/road/recits';
import { SURPRISE, surpriseOf, SURPRISES } from '../src/game/surprises';
import { AUBIN_PACK, cleanTale, LEFT, ROUNDS, roundsOf, taleLines, type RoundId, type Tale } from '../src/game/tale';
import { pickTrait, TRAIT_IDS, TRAITS, wornTrait } from '../src/game/traits';
import { openVoie, pickVoie, trialOf, VOIE_WAVES, VOIES, voieState, wornVoie } from '../src/game/voies';
import * as road from '../src/world/chemin/plan';
import { fakeWorld, FakeFoe, flatLevel, MemoryStore } from './aide';

const DT = 1 / 60, [OX, OZ] = ORIGIN.chemin;
type Village = { -readonly [K in keyof VillageMemory]: VillageMemory[K] };
interface Said { speaker: string; text: string; choices?: string[]; onChoice?: (i: number) => void }
function trip(won = 1, turn = 5) {
  const { ctx } = fakeWorld(), shown = new Map<RoadSpot, readonly [number, number] | null>(), said: Said[] = [], notes: string[] = [];
  const level = { ...flatLevel(400), id: 'chemin' as LevelId, road: { show: (id: RoadSpot, at: readonly [number, number] | null) => { shown.set(id, at); } } };
  ctx.level = () => level; ctx.won = () => won; ctx.bus.on('village:note', (e) => { notes.push(e.title); });
  const store = new MemoryStore(), progress = createGameProgress(ctx, store), v = progress.village as Village; progress.profile.nightsWon = won; v.road.turn = v.turn = turn;
  const foes = createFoes(ctx); ctx.foes = () => foes; const band = { foes } as unknown as Band;
  const life = createRoadLife({ ctx, progress, band: () => band, open: (d) => { said.push(d); } }), hero = ctx.player() as unknown as { position: THREE.Vector3; velocity: THREE.Vector3 }; hero.velocity ??= new THREE.Vector3();
  const stand = (x: number, z: number, speed = 0): void => { hero.position.set(x + OX, 0, z + OZ); hero.velocity.set(speed, 0, 0); };
  let t = 0; const run = (s: number): void => { for (let i = Math.round(s / DT); i > 0; i--) { foes.update(DT, t += DT); life.step(DT, t); } };
  const enter = (goal = won + 1): void => { life.enter(goal ? NIGHTS[Math.min(5, goal) - 1]! : null, goal ? 'village' : 'forge'); run(0.1); };
  const next = (goal?: number): void => { life.leave(); foes.clear(); v.road.turn = ++v.turn; enter(goal); };
  const talk = (n = 1): Said => { for (let i = 0; i < n; i++) life.use('passant:aubin'); return said.at(-1)!; };
  const help = (i: number): void => { progress.profile.matter = { fer: 0, cuir: 4, resine: 4 }; talk(3).onChoice!(i); };
  /** Ceux du barrage : le boiteux de la piste n'en est pas. */
  const units = () => foes.list.filter((f) => f.alive && SPOTS.foes.some(([x, z]) => Math.hypot(f.position.x - OX - x, f.position.z - OZ - z) < 6));
  stand(0, 26); return { ctx, progress, v, store, foes, life, hero, stand, run, enter, next, talk, help, units, shown, said, notes };
}

describe('Aubin', () => {
  it('attend, blessé, dès la première nuit tenue, et aussi longtemps qu’il faut', () => {
    const none = trip(0); none.enter(1); expect(none.shown.get('passant:aubin')).toBeNull();
    const j = trip(); j.enter(); expect(j.shown.get('passant:aubin')).toEqual(TALES.hurt); expect(j.talk().choices).toBeUndefined(); expect(j.talk(2).choices).toHaveLength(4); j.said.at(-1)!.onChoice!(3); expect(j.v.tale.aubin).toBeUndefined();
    j.next(); expect(j.shown.get('passant:aubin')).toEqual(TALES.hurt); expect(j.progress.profile.traits).toEqual([]);
  });
  it('sans matière, rien n’est promis ni donné', () => {
    const j = trip(); j.enter(); j.progress.profile.matter = { fer: 9, cuir: 1, resine: 1 }; const ask = j.talk(3); for (const i of [0, 1]) { ask.onChoice!(i); expect(j.said.at(-1)!.text).toContain('Vos sacs sont vides'); }
    expect(j.v.tale.aubin).toBeUndefined(); expect(j.progress.profile.matter).toEqual({ fer: 9, cuir: 1, resine: 1 });
  });
  it('bandé, il se relève, couche un Sourd au tour suivant seulement, et apprend son pas', () => {
    const j = trip(2); j.enter(3); expect(j.units()).toHaveLength(2); j.help(0); expect(j.progress.profile.matter.cuir).toBe(2); expect(j.progress.profile.traits).toEqual([]);
    j.next(3); expect(j.shown.get('passant:aubin')).toEqual(TALES.guard); expect(j.units()).toHaveLength(1); expect(j.talk().text).toContain('un Sourd de moins'); expect(j.progress.profile.traits).toEqual(['pas_de_guet']); expect(wornTrait(j.progress.profile, j.progress.profile.hero)).toBe('pas_de_guet');
    j.next(3); expect(j.units()).toHaveLength(2);
  });
  it('avec un feu, il laisse un paquet, une seule fois', () => {
    const j = trip(); j.enter(); j.help(1); j.next(); expect(j.shown.get('butin:paquet')).toBeNull(); j.talk(); expect(j.shown.get('butin:paquet')).toEqual(TALES.pack);
    const had = { ...j.progress.profile.matter }; j.life.use('butin:paquet'); j.life.use('butin:paquet'); expect(j.progress.profile.matter).toEqual({ fer: had.fer + AUBIN_PACK.fer, cuir: had.cuir + AUBIN_PACK.cuir, resine: had.resine + AUBIN_PACK.resine }); expect(j.progress.profile.traits).toEqual(['sang_froid']);
    j.next(); expect(j.shown.get('butin:paquet')).toBeNull();
  });
  it('dépouillé, il disparaît, et ses rondes avec lui', () => {
    const j = trip(); j.enter(); j.help(2); expect(j.progress.profile.traits).toEqual(['dos_tourne']); expect(j.v.boons).toContain('arme_longue');
    j.next(); expect(j.shown.get('passant:aubin')).toBeNull(); j.next(); expect(j.shown.get('passant:aubin')).toBeNull(); expect(j.progress.tale()[0]!.text).toContain('On ne l’a pas revu');
  });
});

describe('les rondes', () => {
  /** Au tour où Aubin propose `id`, la ronde acceptée. */
  const on = (id: RoundId, won = 2) => {
    const j = trip(won), turn = [6, 7, 8].find((t) => roundsOf(t, true).includes(id))!; j.v.tale.aubin = { did: 1, turn: 1, thanked: true }; j.v.road.turn = j.v.turn = turn; j.enter();
    const list = roundsOf(turn, true), ask = j.talk(); expect(ask.choices).toHaveLength(3); ask.onChoice!(list.indexOf(id)); expect(j.v.tale.round?.id).toBe(id); return j;
  };
  it('deux au choix, jamais deux fois la même, et les cairns seuls quand la route est vide', () => { for (let t = 0; t < 9; t++) expect(new Set(roundsOf(t, true)).size).toBe(2); expect(roundsOf(1, false)).toEqual(['cairns']); });
  it('refusée, elle se repropose ; acceptée, il n’y en a pas d’autre avant le tour suivant', () => {
    const j = trip(2); j.v.tale.aubin = { did: 1, turn: 1, thanked: true }; j.enter(); j.talk().onChoice!(2); expect(j.v.tale.round).toBeUndefined(); j.talk().onChoice!(0); expect(j.talk().choices).toBeUndefined(); j.next(); expect(j.talk().choices).toHaveLength(3);
  });
  it('les cairns : trois lumignons, puis l’or, une fois', () => {
    const j = on('cairns'), gold = j.progress.profile.gold; for (let i = 0; i < 3; i++) { expect(j.shown.get(`butin:cairn:${i}`)).toEqual(TALES.cairns[i]); j.life.use(`butin:cairn:${i}`); j.life.use(`butin:cairn:${i}`); expect(j.shown.get(`butin:lueur:${i}`)).toEqual(TALES.cairns[i]); }
    expect(j.v.tale.round!.over).toBe('tenue'); expect(j.progress.profile.gold).toBe(gold + ROUNDS.cairns.gold); expect(j.notes.filter((n) => n === 'Ronde faite')).toHaveLength(1);
    // Commencée, elle survit à une sauvegarde.
    expect(loadSave(j.store).village.tale.round).toEqual({ id: 'cairns', turn: j.v.turn, lit: [0, 1, 2], over: 'tenue' }); j.next(); expect(j.shown.get('butin:lueur:0')).toBeNull();
  });
  it('compter : à cinq pas, sans bruit, le temps qu’il faut ; un réveil la fait manquer', () => {
    const j = on('compter'), p = j.units()[0]!.position; j.stand(p.x - OX + 6, p.z - OZ); j.run(3); expect(j.v.tale.round!.over).toBeUndefined();
    j.stand(p.x - OX + 4, p.z - OZ); j.run(1); expect(j.v.tale.round!.over).toBeUndefined(); j.run(1); expect(j.v.tale.round!.over).toBe('tenue'); expect(j.units()).toHaveLength(2);
    const k = on('compter'), q = k.units()[0]!.position; k.stand(q.x - OX + 6, q.z - OZ, 4); k.run(0.6); expect(k.v.tale.round!.over).toBe('manquee'); expect(k.notes).toContain('Ronde manquée');
  });
  it('le ménage : tous, et la route vide du retour ne compte pas', () => {
    const j = on('menage'), fer = j.progress.profile.matter.fer; for (const f of j.units()) (f as unknown as { takeHit(h: object): void }).takeHit({ amount: 1e6, dir: 'left', kind: 'heavy', source: 'hero', point: f.position.clone(), push: new THREE.Vector3(1, 0, 0) });
    j.run(0.1); expect(j.v.tale.round!.over).toBe('tenue'); expect(j.progress.profile.matter.fer).toBeGreaterThanOrEqual(fer + ROUNDS.menage.got.fer!);
    const k = on('menage'); k.life.leave(); k.foes.clear(); k.enter(0); k.run(1); expect(k.v.tale.round!.over).toBeUndefined();
  });
  it('tombé en route, elle est manquée ; les cairns attendent', () => { for (const [id, over] of [['menage', 'manquee'], ['cairns', undefined]] as const) { const j = on(id); j.life.spared(); j.run(0.1); expect(j.v.tale.round!.over).toBe(over); } });
});

describe('le masque', () => {
  it('trois gestes, un seul possible, et trois traits', () => {
    for (const did of [0, 1, 2] as const) {
      const j = trip(2); j.enter(); expect(j.shown.get('butin:masque')).toEqual(TALES.mask); j.life.use('butin:masque'); const ask = j.said.at(-1)!; ask.onChoice!(3); expect(j.v.tale.masque).toBeUndefined(); ask.onChoice!(did); ask.onChoice!((did + 1) % 3);
      expect(j.v.tale.masque).toBe(did); expect(j.progress.profile.traits).toEqual([LEFT.masque[did]]); j.next(); expect(j.shown.get('butin:masque')).toEqual(did === 1 ? TALES.mask : null);
    }
    const j = trip(1); j.enter(); expect(j.shown.get('butin:masque')).toBeNull();
  });
});

describe('les lieux', () => {
  const s = road.solids(); s.seal();
  it('chacun à sa place : au sol, hors des murs, loin des dormeurs', () => {
    for (const at of [TALES.hurt, TALES.guard, TALES.pack, TALES.mask, ...TALES.cairns]) {
      const p = new THREE.Vector3(at[0], 0, at[1]); s.push(p, 0.4); expect(Math.hypot(p.x - at[0], p.z - at[1]), at.join()).toBeLessThan(0.02); for (const [x, z] of SPOTS.foes) expect(Math.hypot(at[0] - x, at[1] - z), at.join()).toBeGreaterThan(9);
    }
  });
  it('chaque lumignon est au pied de son cairn', () => { road.CAIRNS.forEach(([x, z], i) => expect(Math.hypot(TALES.cairns[i]![0] - x, TALES.cairns[i]![1] - z)).toBeLessThan(1.6)); });
});

const KEYS = ['maxHp', 'maxStamina', 'staminaRegen', 'armor', 'speed', 'damage', 'reach', 'swingTime', 'parryWindow', 'guardEfficiency', 'runCost', 'skillCooldown'] as const, LESS = new Set(['swingTime', 'runCost', 'skillCooldown']);
/** Ce que le héros gagne et ce qu'il perd. */
const diff = (h: HeroId, f: (s: HeroStats) => void): { up: number; down: number; top: number } => {
  const a = HERO_BASE[h], b = { ...a }; f(b); let up = 0, down = 0, top = 0;
  for (const k of KEYS) { const x = a[k] as number, y = b[k] as number; if (x === y) continue; if ((y > x) !== LESS.has(k)) { up++; if (k !== 'parryWindow' && k !== 'armor') top = Math.max(top, Math.abs(y / x - 1)); } else down++; }
  return { up, down, top };
};
describe('traits et voies', () => {
  it('chacun donne et prend, et rien ne pèse plus d’un cinquième', () => {
    for (const h of HERO_IDS) { for (const t of TRAIT_IDS) { const d = diff(h, TRAITS[t].apply); expect(d.up, t).toBeGreaterThan(0); expect(d.down, t).toBeGreaterThan(0); expect(d.top, `${h} ${t}`).toBeLessThanOrEqual(0.15); } for (const v of VOIES[h]) { const d = diff(h, v.apply); expect(d.up, v.id).toBeGreaterThan(0); expect(d.down, v.id).toBeGreaterThan(0); expect(d.top, v.id).toBeLessThanOrEqual(0.181); } }
    expect(new Set(Object.values(LEFT).flat()).size).toBe(TRAIT_IDS.length);
  });
  it('l’armure reste sous son plafond', () => { const { ctx } = fakeWorld(), p = createGameProgress(ctx, new MemoryStore()); p.profile.traits.push('masque_garde'); for (const h of HERO_IDS) { p.setHero(h); p.setTrait(h, 'masque_garde'); expect(p.stats().armor).toBeLessThanOrEqual(ARMOR_CAP); } });
  it('un trait se porte, se retire, et ne s’invente pas ; rien ne bouge pendant une nuit', () => {
    const { ctx } = fakeWorld(), p = createGameProgress(ctx, new MemoryStore()); p.setHero('oric'); const bare = p.stats().damage; expect(p.setTrait('oric', 'dos_tourne')).toBe(false);
    p.profile.traits.push('dos_tourne', 'fer_brise'); expect(p.setTrait('oric', 'dos_tourne')).toBe(true); expect(p.stats().damage).toBeCloseTo(bare * 1.05); p.setTrait('oric', 'fer_brise'); expect(p.stats().damage).toBeCloseTo(bare); p.setHero('sifa'); expect(wornTrait(p.profile, 'sifa')).toBeNull();
    p.startRun('oric'); expect(p.setTrait('oric', 'dos_tourne')).toBe(false); expect(p.setVoie('oric', 'seisme')).toBe(false);
  });
  it('la voie : scellée, puis selon les gestes, puis l’épreuve ; elle s’endort si l’on change de gestes', () => {
    const { profile: p } = loadSave(null), st = () => voieState(p, 'oric', 1); expect(st()).toBe('scellee'); p.held.oric = VOIE_WAVES; expect(st()).toBe('gestes'); expect(pickVoie(p, 'oric', 'enclume')).toBe(false);
    p.arts.oric = [ARTS.oric[0].arts[1].id, ARTS.oric[1].arts[1].id]; expect(st()).toBe('libre'); expect(voieState(p, 'oric', 0)).toBe('gestes'); pickVoie(p, 'oric', 'enclume'); expect(trialOf(p, 'oric')?.id).toBe('enclume'); expect(wornVoie(p, 'oric')).toBeNull();
    openVoie(p, 'oric', 'enclume'); expect(st()).toBe('portee'); expect(wornVoie(p, 'oric')).toBe('enclume'); p.arts.oric = [ARTS.oric[0].arts[0].id]; expect(st()).toBe('endormie'); expect(wornVoie(p, 'oric')).toBeNull();
    pickVoie(p, 'oric', 'enclume'); expect(st()).toBe('gestes'); expect(pickVoie(p, 'oric', 'rempart')).toBe(false);
  });
  it('l’épreuve se gagne en une seule nuit, et la voie se porte aussitôt', () => {
    const { ctx } = fakeWorld(), p = createGameProgress(ctx, new MemoryStore()), b = p.profile; p.setHero('brenna'); b.held.brenna = 60; b.arts.brenna = [ARTS.brenna[0].arts[0].id, ARTS.brenna[1].arts[0].id]; expect(p.setVoie('brenna', 'rempart')).toBe(true);
    const foe = new FakeFoe(ctx.bus, 0, 0), night = (parries: number) => { p.startRun('brenna'); for (let i = 0; i < parries; i++) ctx.bus.emit('player:hurt', { result: 'parried', amount: 0, foe } as never); for (let i = 0; i < 12; i++) p.run.kills++; return p.endRun(true, 1); };
    expect(night(7).voie).toBeUndefined(); expect(wornVoie(b, 'brenna')).toBeNull(); const dmg = p.stats().damage; expect(night(8).voie).toBe('Rempart'); p.bare(); expect(wornVoie(b, 'brenna')).toBe('rempart'); expect(p.stats().damage).toBeCloseTo(dmg * 0.93);
  });
});

describe('l’imprévu', () => {
  it('ni à la première vague ni hors des vagues, faisable par le héros, et pas toutes les nuits', () => {
    let n = 0; for (let t = 0; t < 300; t++) for (const h of HERO_IDS) { const s = surpriseOf(t, 5, h); if (!s) continue; n++; expect(s.wave).toBeGreaterThan(0); expect(s.wave).toBeLessThan(5); expect(s.what.not?.includes(h) ?? false).toBe(false); }
    expect(n / 1200).toBeGreaterThan(0.55); expect(n / 1200).toBeLessThan(0.78); expect(surpriseOf(3, 1, 'oric')).toBeNull(); expect(surpriseOf(4, 5, 'oric')).toEqual(surpriseOf(4, 5, 'oric'));
  });
  const kick = (won = 1) => {
    const { ctx } = fakeWorld(), p = createGameProgress(ctx, new MemoryStore()), seen: string[] = []; p.setHero('brenna'); p.profile.nightsWon = won; ctx.bus.on('quest:surprise', (e) => { seen.push(e.state); });
    const parry = SURPRISES[0]!, turn = Array.from({ length: 400 }, (_, i) => i).find((t) => surpriseOf(t, 5, 'brenna')?.what === parry)!; (p.village as Village).turn = turn; const { wave } = surpriseOf(turn, 5, 'brenna')!;
    const foe = new FakeFoe(ctx.bus, 0, 0); return { ctx, p, seen, go: (total = 5) => { p.startRun('brenna'); for (let i = 0; i <= wave; i++) ctx.bus.emit('wave:start', { index: i, total, title: '', line: '' }); }, parry: () => ctx.bus.emit('player:hurt', { result: 'parried', amount: 0, foe } as never) };
  };
  it('tenu, il paie sur-le-champ, une seule fois ; passé, il s’en va', () => {
    const k = kick(), fer = k.p.profile.matter.fer; k.go(); expect(k.seen).toEqual(['offre']); for (let i = 0; i < 6; i++) k.parry(); expect(k.seen).toEqual(['offre', 'tenue']); expect(k.p.profile.matter.fer).toBe(fer + 3); k.ctx.bus.emit('wave:end', { index: 1 } as never); expect(k.seen).toHaveLength(2);
    const l = kick(); l.go(); l.parry(); l.ctx.bus.emit('wave:end', { index: 1 } as never); expect(l.seen).toEqual(['offre', 'passee']); l.parry(); l.parry(); l.parry(); expect(l.p.profile.matter.fer).toBe(0);
  });
  it('jamais la toute première nuit, ni pendant la veille', () => { const a = kick(0); a.go(); expect(a.seen).toEqual([]); const b = kick(5); b.go(0); expect(b.seen).toEqual([]); });
  it('n’entre pas dans les quêtes du village', () => { const k = kick(); k.go(); k.p.run.kills = 20; const r = k.p.endRun(true, 1); expect(r.quests ?? []).toEqual([]); expect(r.voie).toBeUndefined(); expect(SURPRISE).not.toBe('maud_1'); });
});

describe('la mémoire', () => {
  it('une ancienne sauvegarde se charge, une abîmée se nettoie', () => {
    const old = cleanSave({ version: 1, gold: 3, village: { turn: 2 } }); expect([old.profile.traits, old.profile.bent, old.profile.voies, old.village.tale]).toEqual([[], {}, {}, {}]);
    const bad = cleanSave({ version: 1, traits: ['fer_brise', 'x', 'fer_brise'], bent: { oric: 'dos_tourne', sifa: 'fer_brise' }, voies: { oric: { open: ['rempart', 'seisme'], worn: 'rempart', trial: 'seisme' }, ilse: 3 }, village: { tale: { aubin: { did: 7 }, masque: 4, round: { id: 'x' } } } });
    expect(bad.profile.traits).toEqual(['fer_brise']); expect(bad.profile.bent).toEqual({ sifa: 'fer_brise' }); expect(bad.profile.voies).toEqual({ oric: { open: ['seisme'] } }); expect(bad.village.tale).toEqual({});
    expect(cleanTale({ aubin: { did: 1, turn: -4, thanked: 1 }, masque: 2, round: { id: 'cairns', turn: 3, lit: [2, 2, 9, 0], over: 'x' } })).toEqual({ aubin: { did: 1, turn: 0 }, masque: 2, round: { id: 'cairns', turn: 3, lit: [0, 2] } });
  });
  it('le journal ne dit que ce que l’on a vécu', () => {
    expect(taleLines({}, 3)).toEqual([]); const t: Tale = { aubin: { did: 0, turn: 1 }, round: { id: 'cairns', turn: 3, lit: [1] } }; expect(taleLines(t, 3).map((l) => l.state)).toEqual(['encours', 'unique']); expect(taleLines(t, 4)).toHaveLength(1);
  });
  it('un premier trait se porte d’office, le suivant se choisit', () => {
    const { ctx } = fakeWorld(), p = createGameProgress(ctx, new MemoryStore()), h = p.profile.hero, give = (t: TraitId): void => p.retell(() => undefined, t); give('fer_brise'); give('dos_tourne'); give('dos_tourne'); expect(p.profile.traits).toEqual(['fer_brise', 'dos_tourne']); expect(wornTrait(p.profile, h)).toBe('fer_brise'); expect(pickTrait(p.profile, h, 'sang_froid')).toBe(false);
  });
});
