/** Son : chaque recette donne un vrai signal, les voix restent sous le plafond, et chaque moment du jeu s'entend au bon endroit. */
import * as THREE from 'three';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { createAudio } from '../src/audio';
import { Bank, type SoundName } from '../src/audio/bank';
import { VOICES } from '../src/audio/levels';
import { impulse } from '../src/audio/mix/impulse';
import { Mixer } from '../src/audio/mix/mixer';
import { Voices, type PlayOptions, type Voice } from '../src/audio/mix/voices';
import { mulberry32 } from '../src/core/math';
import type { Foe, HeroId, Level } from '../src/core/types';
import { HERO_BASE } from '../src/game/balance';
import { FakeFoe, fakeWorld, flatLevel } from './aide';
import { Buffer, Card } from './fauxson';

const page = Object.assign(new EventTarget(), { hidden: false, querySelector: () => null });
beforeAll(() => {
  vi.stubGlobal('window', globalThis); vi.stubGlobal('document', page);
  vi.stubGlobal('AudioContext', Card); vi.stubGlobal('AudioBuffer', Buffer);
});
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); page.hidden = false; });
afterAll(() => { vi.unstubAllGlobals(); });

/** Banque muette et instantanée : seuls comptent ici le choix du son et sa place. */
const short = { take: () => new Buffer({ length: 800, numberOfChannels: 1, sampleRate: 8000 }), variant: () => new Buffer({ length: 800, numberOfChannels: 1, sampleRate: 8000 }), loop: () => [0, 0.1] as const } as unknown as Bank;
function desk() {
  const w = fakeWorld(), ac = new Card(), mix = new Mixer(ac as unknown as AudioContext, w.ctx), voices = new Voices(mix, short);
  return { w, ac, mix, voices };
}

describe('banque de sons', () => {
  it('chaque recette rend un signal audible, fini, sans saturer ni claquer à la fin', () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const bank = new Bank(); bank.warm(); bank.warm(); vi.runAllTimers();
    const store = (bank as unknown as { store: Map<SoundName, Buffer[]> }).store;
    expect(store.size).toBeGreaterThan(70);
    for (const [name, list] of store) {
      expect(list.length, name).toBeGreaterThan(0);
      for (const b of list) {
        const d = b.getChannelData(0); let peak = 0, ok = true;
        for (let i = 0; i < d.length; i++) { const x = Math.abs(d[i]!); if (!(x < 10)) ok = false; if (x > peak) peak = x; }
        expect(ok, `${name} : valeur folle`).toBe(true); expect(peak, `${name} : crête`).toBeGreaterThan(0.2); expect(peak, `${name} : crête`).toBeLessThanOrEqual(1);
        const loop = bank.loop(name);
        if (loop) { expect(loop[1], name).toBeGreaterThan(loop[0]); expect(loop[1], name).toBeLessThanOrEqual(b.duration + 1e-6); }
        else expect(Math.abs(d[d.length - 1]!), `${name} : fin`).toBeLessThan(0.05);
      }
    }
  });
  it('jamais deux fois de suite la même variante', () => {
    const bank = new Bank(); let last = bank.take('ui_clic'); const many = new Set([last]);
    for (let i = 0; i < 12; i++) { const b = bank.take('ui_clic'); many.add(b); if (many.size > 1) expect(b).not.toBe(last); last = b; }
  });
  it('l’écho de la halle dure plus que celui du village, et s’éteint', () => {
    const force = (s: 'hall' | 'village' | 'outside' | 'arene', from: number): number => { const l = impulse(s, 8000, mulberry32(2)); let e = 0; for (let i = Math.round(from * 8000); i < l.length; i++) e += l[i]! ** 2; expect(Math.abs(l.at(-1)!)).toBeLessThan(0.01); return e; };
    expect(force('hall', 0.6)).toBeGreaterThan(force('village', 0.6) * 5); expect(force('outside', 0.8)).toBeGreaterThan(0); expect(force('arene', 0)).toBeGreaterThan(0);
  });
});

describe('voix', () => {
  it('plein : une voix mineure cède à une vitale, jamais l’inverse', () => {
    const { voices } = desk();
    for (let i = 0; i < VOICES.cap; i++) expect(voices.play('mou', { prio: 1, gap: 0 })).not.toBeNull();
    expect(voices.play('braise', { prio: 0, gap: 0 })).toBeNull();
    expect(voices.play('parade', { prio: 4, gap: 0 })).not.toBeNull(); expect(voices.active).toHaveLength(VOICES.cap);
  });
  it('loin, un son mineur se tait et un son vital reste ; un mur l’étouffe', () => {
    const { voices } = desk(), far = { x: 0, y: 0, z: -60 }, near = { x: 0, y: 0, z: -8 };
    expect(voices.play('mou', { at: far, prio: 1 })).toBeNull(); expect(voices.play('cloche', { at: far, prio: 4 })).not.toBeNull();
    const cut = (): number => { let sum = 0; for (let i = 0; i < 12; i++) sum += voices.play('acier', { at: near, gap: 0 })!.tone.frequency.value; return sum / 12; };
    const open = cut(); voices.occluded = () => true; expect(cut()).toBeLessThan(open * 0.6);
  });
  it('le même son ne se répète pas dans la même image et respecte son nombre maximal', () => {
    const { voices } = desk(); expect(voices.play('fonte', { max: 2 })).not.toBeNull(); expect(voices.play('fonte', { max: 2 })).toBeNull();
    expect(voices.play('fonte', { gap: 0, max: 2 })).not.toBeNull(); expect(voices.play('fonte', { gap: 0, max: 2 })).toBeNull();
  });
  it('une voix finie débranche ses nœuds ; une boucle dure ce qu’on lui a dit', () => {
    const { voices, ac } = desk(), v = voices.play('acier', { at: { x: 1, y: 0, z: 0 } })!, loop = voices.play('feu', { hold: 2, fadeIn: 0.1, fadeOut: 0.5 })!;
    ac.advance(1); expect(v.done).toBe(true); expect(v.nodes.every((n) => (n as unknown as { out: unknown[] }).out.length === 0)).toBe(true); expect(loop.done).toBe(false);
    ac.advance(1.2); expect(loop.done).toBe(true); expect(voices.active).toHaveLength(0);
  });
  it('carte son en pause : rien ne part', () => { const { voices, ac } = desk(); ac.state = 'suspended'; expect(voices.play('acier')).toBeNull(); });
});

describe('console', () => {
  it('le creux le plus profond l’emporte, puis la musique revient', () => {
    const { mix } = desk(), g = (mix as unknown as { duckMusic: { gain: import('./fauxson').Param } }).duckMusic.gain;
    mix.duck(0.2, 1); const n = g.calls.length; mix.duck(0.6, 1); expect(g.calls).toHaveLength(n); mix.duck(0.05, 1); expect(g.calls.length).toBeGreaterThan(n); expect(g.last).toBe(1);
  });
  it('volume à zéro : silence ; valeur folle : volume plein ; arène, village et dehors ont chacun leur écho', () => {
    const { mix, w } = desk(), m = mix as unknown as { master: { gain: import('./fauxson').Param }; openVerb: { buffer: Buffer } };
    w.ctx.settings.volume = 0; mix.applySettings(); expect(m.master.gain.last).toBe(0); w.ctx.settings.volume = NaN; mix.applySettings(); expect(m.master.gain.last).toBe(1);
    const out = m.openVerb.buffer; mix.setEnclosure(0, true); const village = m.openVerb.buffer; mix.enter('arene'); const pit = m.openVerb.buffer; expect(new Set([out, village, pit]).size).toBe(3);
    mix.enter('forge'); mix.setEnclosure(1, false); expect(m.openVerb.buffer).toBe(out);
  });
});

/** Jeu sonorisé de bout en bout : on note chaque lecture demandée. */
function game(hero: HeroId = 'brenna', level: Level = flatLevel()) {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] });
  const w = fakeWorld(), heard: { n: SoundName; o: PlayOptions; v: Voice | null }[] = [], real = Voices.prototype.play;
  vi.spyOn(Bank.prototype, 'take').mockImplementation(() => short.take('mou')); vi.spyOn(Bank.prototype, 'variant').mockImplementation(() => short.take('mou')); vi.spyOn(Bank.prototype, 'warm').mockImplementation(() => undefined);
  vi.spyOn(Voices.prototype, 'chance').mockReturnValue(true);
  vi.spyOn(Voices.prototype, 'play').mockImplementation(function (this: Voices, n, o = {}) { const v = real.call(this, n, o); heard.push({ n, o, v }); return v; });
  w.setStats(() => HERO_BASE[hero]); w.ctx.level = () => level;
  const audio = createAudio(w.ctx); audio.unlock(); expect(console.warn, String(vi.mocked(console.warn).mock.calls[0])).not.toHaveBeenCalled(); const ac = Card.all.at(-1)!;
  const run = (s: number): void => { for (let i = 0; i < Math.round(s * 30); i++) { audio.update(1 / 30); ac.advance(1 / 30); vi.advanceTimersByTime(1000 / 30); } };
  const during = (f: () => void, s = 0): SoundName[] => { heard.length = 0; f(); if (s) run(s); return heard.map((x) => x.n); };
  run(0.1);
  return { w, audio, ac, heard, run, during, bus: w.ctx.bus, foe: (kind: Foe['kind'] = 'rodeur', x = 0, z = -3) => { const f = new FakeFoe(w.ctx.bus, x, z, 100, kind); w.foes.push(f); return f; } };
}
const at = new THREE.Vector3(1, 1, -2), push = new THREE.Vector3();

describe('le combat s’entend', () => {
  it('chaque héros a son sifflement d’arme, et l’estoc sonne plus haut que la taille', () => {
    for (const [hero, sound] of [['brenna', 'whoosh_epee'], ['oric', 'whoosh_marteau'], ['sifa', 'whoosh_dague'], ['ilse', 'whoosh_lance']] as const) {
      const g = game(hero); expect(g.during(() => g.bus.emit('player:swing', { dir: 'left', kind: 'light', chain: 0, way: 'cote' }))).toContain(sound);
      const slash = g.heard.find((h) => h.n === sound)!.o; expect(slash.pan! * slash.panTo!).toBeLessThan(0);
      g.run(0.2); g.during(() => g.bus.emit('player:swing', { dir: 'left', kind: 'thrust', chain: 0, way: 'estoc' })); expect(g.heard.find((h) => h.n === sound)!.o.rate!).toBeGreaterThan(slash.rate!); vi.restoreAllMocks();
    }
  });
  it('parer, garder, esquiver et encaisser ne se confondent pas ; le coup vient de son côté', () => {
    const g = game(), hurt = (result: 'parried' | 'blocked' | 'dodged' | 'hit', amount = 10): SoundName[] => { g.run(0.3); return g.during(() => g.bus.emit('player:hurt', { amount, from: new THREE.Vector3(3, 0, 0), dir: 'left', result })); };
    expect(hurt('parried')).toEqual(['parade']); expect(g.heard[0]!.o.pan!).toBeGreaterThan(0);
    expect(hurt('blocked')).toEqual(['bouclier', 'acier', 'chair_masse', 'effort']); expect(hurt('blocked', 0)).toEqual(['bouclier', 'acier']);
    expect(hurt('dodged')).toEqual(['whoosh_epee']); expect(hurt('hit')).toEqual(['chair_lame', 'douleur']); expect(hurt('hit', 30)).toEqual(['chair_masse', 'douleur']);
  });
  it('l’arme d’un Sourd siffle juste avant l’impact, et se tait s’il chancelle', () => {
    const g = game(), f = g.foe(); const wind = (): void => g.bus.emit('foe:windup', { foe: f, kind: 'light', dir: 'left', time: 0.8 });
    expect(g.during(wind, 0.5)).not.toContain('whoosh_epee'); expect(g.during(() => undefined, 0.3)).toContain('whoosh_epee');
    expect(g.during(() => { wind(); g.bus.emit('telegraph:cancel', { ownerId: f.id }); }, 1)).not.toContain('whoosh_epee');
  });
  it('coups reçus par les Sourds : lame, masse, pointe, arsenal, coup fatal et chute du chef', () => {
    const g = game(), hit = (o: Partial<import('../src/core/events').GameEvents['foe:hit']>): SoundName[] => { g.run(0.3); return g.during(() => g.bus.emit('foe:hit', { foe: g.foe(), amount: 10, point: at, push, dir: 'left', kind: 'light', crit: false, killed: false, source: 'hero', ...o })); };
    expect(hit({})).toEqual(expect.arrayContaining(['chair_lame', 'choc', 'fonte'])); expect(hit({ kind: 'slam' })).toEqual(expect.arrayContaining(['chair_masse', 'manche']));
    expect(hit({ kind: 'thrust', crit: true, killed: true })).toEqual(expect.arrayContaining(['chair_pointe', 'acier', 'fatal']));
    expect(hit({ source: 'arsenal' })).toEqual(['mou']); expect(hit({ source: 'arsenal', kind: 'arrow', killed: true })).toEqual(['chair_pointe', 'chair_masse']);
    expect(hit({ foe: g.foe('sonneur') })).toContain('cloche_choc');
    expect(g.during(() => g.bus.emit('foe:death', { foe: g.foe('sonneur'), point: at }))).toEqual(['sourd_mort', 'cloche']); g.run(1);
    expect(g.during(() => g.bus.emit('foe:death', { foe: g.foe('fouisseur'), point: at }))).toEqual(['bete_plainte', 'corps_tombe']);
  });
  it('chaque sorte de Sourd a sa voix', () => {
    const g = game(), say = (k: Foe['kind'], what: 'alert' | 'attack' | 'pain' | 'bell'): SoundName[] => { g.run(0.5); return g.during(() => g.bus.emit('foe:voice', { foe: g.foe(k), what })); };
    expect(say('rodeur', 'alert')).toEqual(['sourd_alerte']); expect(say('fouisseur', 'alert')).toEqual(['flaire']); expect(say('fouisseur', 'attack')).toEqual(['rugissement']); expect(say('enclume', 'pain')).toEqual(['sourd_douleur']); expect(say('sonneur', 'bell')).toEqual(['cloche']);
    for (const kind of ['arrow', 'leap', 'spin', 'area'] as const) g.during(() => g.bus.emit('foe:windup', { foe: g.foe('enclume'), kind, dir: 'up', time: 0.3 }), 0.4);
    expect(g.during(() => g.bus.emit('foe:spawn', { foe: g.foe() }), 1.3)).toContain('sourd_alerte');
  });
  it('en duel, l’adversaire a une voix humaine', () => { const g = game(), f = Object.assign(g.foe(), { duelist: 'ilse' as const }); expect(g.during(() => g.bus.emit('foe:voice', { foe: f, what: 'pain' }))).toEqual(['douleur']); expect(g.during(() => g.bus.emit('foe:windup', { foe: f, kind: 'light', dir: 'left', time: 0.1 }), 0.2)).toContain('whoosh_lance'); });
  it('un Sourd qui marche tout près fait des pas, selon le sol ; immobile ou téléporté, non', () => {
    for (const ground of ['stone', 'snow', 'wood', 'metal', 'dirt'] as const) {
      const g = game('brenna', { ...flatLevel(), surfaceAt: () => ground }), f = g.foe('rodeur', 0, -4), step = `pas_${ground}` as SoundName; g.run(0.2);
      expect(g.during(() => { for (let i = 0; i < 60; i++) { f.position.x += 0.05; g.run(1 / 30); } }), ground).toContain(step);
      expect(g.during(() => undefined, 1)).not.toContain(step); expect(g.during(() => { f.position.x += 9; }, 0.3)).not.toContain(step); vi.restoreAllMocks();
    }
    const g = game('brenna', { ...flatLevel(), surfaceAt: () => 'snow' }), f = g.foe('enclume', 0, -4); g.run(0.2);
    expect(g.during(() => { for (let i = 0; i < 60; i++) { f.position.x += 0.05; g.run(1 / 30); } })).toContain('pas_lourd');
  });
  it('le héros pose un pied puis l’autre ; la neige boit l’écho, la pierre le renvoie', () => {
    const g = game(), step = (surface: 'stone' | 'snow', run = false): PlayOptions => { g.run(0.4); g.during(() => g.bus.emit('player:step', { surface, run })); return g.heard[0]!.o; };
    const a = step('stone'), b = step('stone'); expect(a.pan! * b.pan!).toBeLessThan(0); expect(step('snow').send!).toBeLessThan(a.send!);
    step('stone', true); const one = g.heard.map((h) => h.n); step('stone', true); expect([one, g.heard.map((h) => h.n)].filter((l) => l.includes('sangle'))).toHaveLength(1);
  });
  it('les gestes de maîtrise et le Halage ont leur bruit', () => {
    for (const id of ['fracas', 'ronde', 'renvoi', 'moulinet', 'herisson', 'talon', 'repli', 'percee'] as const) { const g = game('ilse'); expect(g.during(() => g.bus.emit('player:art', { id, at, radius: 1 })), id).toHaveLength(1); vi.restoreAllMocks(); }
    const g = game('ilse'); expect(g.during(() => g.bus.emit('player:chain', { what: 'prise', at }))).toEqual(['chaine', 'acier']);
    for (const hero of ['brenna', 'oric', 'ilse'] as const) { vi.restoreAllMocks(); const x = game(hero); expect(x.during(() => x.bus.emit('player:skill', { name: '', duration: 1 })), hero).toContain('ralliement'); }
  });
  it('à bout de souffle il halète ; blessé, son cœur bat ; mort, plus rien', () => {
    const g = game(), p = g.w.ctx.player() as unknown as { hp: number; alive: boolean };
    expect(g.during(() => undefined, 2)).not.toContain('inspire'); expect(g.during(() => { g.bus.emit('player:breath', { out: false, force: 0.2 }); g.bus.emit('player:breath', { out: true, force: 0.35 }); })).toEqual([]);
    expect(g.during(() => { g.bus.emit('player:breath', { out: false, force: 1 }); g.bus.emit('player:breath', { out: true, force: 0.55 }); })).toEqual(['inspire', 'expire']);
    p.hp = 12; expect(g.during(() => undefined, 2)).toContain('coeur'); p.alive = false; expect(g.during(() => undefined, 2)).not.toContain('coeur');
  });
  it('gestes du héros : garde, bourrade, esquive parfaite, mise à mort, élan, corde, mort', () => {
    const g = game('sifa'), { bus } = g, foe = g.foe();
    expect(g.during(() => bus.emit('player:guard', { up: true, dir: 'left' }))).toEqual(['garde']); expect(g.during(() => bus.emit('player:guard', { up: false, dir: 'left' }))).toEqual([]);
    expect(g.during(() => bus.emit('player:shove', { hits: 1 }))).toEqual(['bourrade', 'acier', 'effort']); expect(g.during(() => bus.emit('player:perfect', { at }))).toEqual(['instant']);
    expect(g.during(() => bus.emit('player:execute', { foe, point: at, heal: 5 }))).toEqual(['acheve', 'inspire']); expect(g.during(() => { bus.emit('player:combo', { count: 9, tier: 2, lost: false }); bus.emit('player:combo', { count: 0, tier: 0, lost: false }); })).toEqual(['elan']);
    expect(g.during(() => { bus.emit('player:draw', { time: 1 }); bus.emit('player:swing', { dir: 'up', kind: 'arrow', chain: 0, way: 'plein' }); })).toEqual(['arc_bande', 'arc_lache']); expect(g.heard[0]!.v!.done).toBe(true);
    expect(g.during(() => { bus.emit('player:step', { surface: 'snow', run: true }); bus.emit('player:refused', {}); bus.emit('player:exhausted', {}); bus.emit('player:dodge', { way: 'cote' }); bus.emit('hero:emote', { what: 'unsheathe' }); bus.emit('hero:emote', { what: 'inspect' }); })).toEqual(expect.arrayContaining(['pas_snow', 'refus', 'expire', 'esquive', 'garde', 'sangle']));
    expect(g.during(() => bus.emit('player:death', { by: null }))).toEqual(['agonie', 'corps_tombe', 'cloche']);
  });
});

describe('le monde s’entend', () => {
  it('une masse annoncée au sol ébranle, une pointe perdue tinte', () => {
    const g = game(), point = new THREE.Vector3(2, 0, -2);
    expect(g.during(() => g.bus.emit('world:clang', { point, surface: 'stone' }))).toEqual(['pierre', 'acier']); expect(g.during(() => g.bus.emit('world:clang', { point: new THREE.Vector3(0, 0, -9), surface: 'snow' }))).toEqual(['mou']);
    g.bus.emit('telegraph', { shape: 'circle', at: point, radius: 2, time: 0.5, ownerId: 1 }); expect(g.during(() => g.bus.emit('world:clang', { point, surface: 'stone' }))).toEqual(['masse', 'chute_gravats']);
    g.run(1); const o = game('oric'); o.bus.emit('player:skill', { name: '', duration: 1 }); expect(o.during(() => o.bus.emit('world:clang', { point, surface: 'dirt' }))).toEqual(['masse', 'mou']);
  });
  it('un carreau siffle en vol, suit sa course et se tait à l’arrivée', () => {
    const g = game(), object = new THREE.Object3D(); object.position.set(0, 1, -12); let alive = true;
    expect(g.during(() => g.bus.emit('projectile', { kind: 'bolt', object, alive: () => alive }))).toEqual(['arbalete', 'trait']); const v = g.heard[1]!.v!;
    object.position.z = -4; g.run(0.1); expect((v.panner!.positionZ as unknown as import('./fauxson').Param).last).toBe(-4); expect(v.done).toBe(false); alive = false; g.run(0.1); expect(v.done).toBe(true);
    expect(g.during(() => g.bus.emit('projectile', { kind: 'javelin', object, alive: () => false }))[0]).toBe('whoosh_dague');
  });
  it('arsenal, vagues, chef, récompenses et village : chaque moment a au moins un son', () => {
    const g = game(), { bus } = g, foe = g.foe('sonneur');
    const cases: [string, () => void, SoundName][] = [
      ['braseros', () => bus.emit('arsenal:fire', { id: 'braseros', at, radius: 2, duration: 2 }), 'embrasement'], ['cor', () => bus.emit('arsenal:fire', { id: 'cor_de_brume', at, radius: 2, duration: 2 }), 'corne'], ['cor aspirant', () => bus.emit('arsenal:fire', { id: 'cor_de_brume', at, radius: 2, duration: 2, mode: 'aspire' }), 'corne'],
      ['chaînes', () => bus.emit('arsenal:fire', { id: 'chaines', at, radius: 2, duration: 2 }), 'chaine'], ['carreaux reforgés', () => bus.emit('arsenal:fire', { id: 'carreaux', at, radius: 2, duration: 2, mode: 'forge' }), 'arbalete'], ['arme', () => bus.emit('arsenal:fire', { id: 'arme_heros', at, radius: 2, duration: 2 }), 'embrasement'],
      ['braise', () => bus.emit('pickup', { what: 'xp', at }), 'braise'], ['miche', () => bus.emit('pickup', { what: 'food', at }), 'butin_commun'], ['nuit', () => bus.emit('night:start', { name: '', intro: '' }), 'cloche'],
      ['vague annoncée', () => bus.emit('wave:warn', { gates: ['col'], from: [at, at], time: 3 }), 'corne'], ['vague', () => bus.emit('wave:start', { index: 0, total: 5, title: '', line: '' }), 'corne'], ['fin de vague', () => bus.emit('wave:end', { index: 0 }), 'butin_commun'],
      ['chef', () => bus.emit('boss:start', { foe, name: '' }), 'cloche'], ['phase', () => bus.emit('boss:phase', { foe, phase: 2 }), 'rugissement'], ['ouverture', () => bus.emit('boss:open', { foe, time: 2, why: 'bell' }), 'cloche_choc'], ['manqué', () => bus.emit('boss:open', { foe, time: 2, why: 'miss' }), 'chaine'], ['chute', () => bus.emit('boss:fall', { foe }), 'masse'],
      ['aube', () => bus.emit('night:dawn', {}), 'niveau'], ['gagné', () => bus.emit('night:won', {}), 'butin_precieux'], ['niveau', () => bus.emit('level:up', { level: 2 }), 'niveau'], ['unique', () => bus.emit('unique:forged', { name: '' }), 'unique'], ['élite', () => bus.emit('elite:spawn', { foe, elite: 'ardent' }), 'cloche_choc'], ['éclat', () => bus.emit('elite:burst', { at, radius: 2 }), 'embrasement'],
      ['quête prise', () => bus.emit('quest:accepted', { id: '', title: '' }), 'plume'], ['quête prête', () => bus.emit('quest:progress', { id: '', title: '', count: 1, goal: 1, ready: true }), 'butin_rare'], ['quête avance', () => bus.emit('quest:progress', { id: '', title: '', count: 0, goal: 1, ready: false }), 'plume'], ['quête rendue', () => bus.emit('quest:claimed', { id: '', title: '', reward: '' }), 'or'], ['geste ouvert', () => bus.emit('art:open', { hero: 'ilse', tier: 1 }), 'plume'], ['fait', () => bus.emit('feat:news', { name: '', done: true }), 'butin_rare'],
      ['équipement', () => bus.emit('gear:equip', { id: '', slot: '', on: true }), 'sangle'], ['amélioration', () => bus.emit('gear:improve', { id: '', level: 2 }), 'marteau_enclume'], ['clic', () => bus.emit('ui:click', {}), 'ui_clic'], ['survol', () => bus.emit('ui:hover', {}), 'ui_survol'], ['enclume', () => bus.emit('anvil:strike', { good: true }), 'marteau_enclume'], ['trempe', () => bus.emit('anvil:quench', { hot: false }), 'chuintement'], ['braise gardée', () => bus.emit('anvil:quench', { hot: true }), 'embrasement'], ['or', () => bus.emit('gold:spent', { amount: 1 }), 'or'],
      ['coffre précieux', () => bus.emit('chest:open', { rarity: 'précieux' }), 'butin_precieux'], ['coffre rare', () => bus.emit('chest:open', { rarity: 'rare' }), 'butin_rare'], ['coffre commun', () => bus.emit('chest:open', { rarity: 'commun' }), 'butin_commun'],
      ['puits', () => bus.emit('village:act', { what: 'well' }), 'cliquet'], ['foyer', () => bus.emit('village:act', { what: 'hearth' }), 'soufflet'], ['porte', () => bus.emit('village:act', { what: 'knock' }), 'bois'], ['bille', () => bus.emit('village:act', { what: 'marble' }), 'grelot'], ['tableau', () => bus.emit('village:act', { what: 'board' }), 'bois'], ['banc', () => bus.emit('village:act', { what: 'sit' }), 'bois'], ['cloche du village', () => bus.emit('village:act', { what: 'ring' }), 'marteau_enclume'], ['don', () => bus.emit('village:act', { what: 'gift' }), 'or'],
    ];
    for (const [what, fire, sound] of cases) { g.run(0.2); expect(g.during(fire), what).toContain(sound); }
  });
});

describe('la Fosse s’entend', () => {
  it('gong, décompte, public, et une fin différente selon le vainqueur', () => {
    const g = game('ilse', { ...flatLevel(), id: 'arene' }), { bus } = g;
    expect(g.during(() => bus.emit('duel:start', { rival: '', mode: 'defi' as never }), 0.1)).toEqual(expect.arrayContaining(['gong', 'rumeur']));
    expect(g.during(() => bus.emit('duel:round', { round: 1, score: [0, 0], in: 3 }), 3.2).filter((n) => n === 'marteau_enclume').length).toBeGreaterThanOrEqual(3);
    expect(g.during(() => bus.emit('duel:go', {}))).toEqual(['gong', 'clameur']);
    const end = (winner: 'me' | 'rival' | null, final: boolean): SoundName[] => { g.run(0.5); return g.during(() => bus.emit('duel:end', { winner, final, score: [1, 0] })); };
    expect(end('me', false)).toEqual(['gong', 'clameur']); expect(end('rival', false)).toEqual(['gong', 'soupir']); expect(end('me', true)).toEqual(['victoire', 'clameur']); expect(end('rival', true)).toEqual(['defaite', 'soupir']); expect(end(null, true)).toEqual(['gong', 'clameur']);
    expect(g.during(() => bus.emit('duel:net', { state: 'coupe' }))).toEqual(['defaite']); expect(g.during(() => bus.emit('oath:set', { id: '', rank: 2 }))).toEqual(['serment']);
  });
});

describe('ambiance et musique', () => {
  it('à la forge le soufflet respire ; au village le marteau frappe au loin', () => {
    const g = game(); expect(g.during(() => undefined, 8)).toContain('soufflet'); vi.restoreAllMocks();
    const v = game('brenna', { ...flatLevel(), id: 'village' }); const l = v.during(() => undefined, 8); expect(l).toContain('marteau_enclume'); expect(l).not.toContain('soufflet');
  });
  it('sous la voûte, la forge gronde plus que dehors', () => {
    const rumble = (closed: boolean): number => { const g = game('brenna', { ...flatLevel(), lineOfSight: () => !closed }); g.run(6); const loops = g.ac.sources.filter((s) => s.loop); const gains = loops.map((s) => (s.out[0]!.out[0] as import('./fauxson').Node).gain.last); vi.restoreAllMocks(); return gains[2]!; };
    expect(rumble(true)).toBeGreaterThan(rumble(false) * 1.5);
  });
  it('avant une vague le lieu et la musique s’éteignent, puis reviennent ; sans vague, ils reviennent seuls', () => {
    const { mix } = desk(), m = mix as unknown as Record<'hushMusic' | 'hushAmbience', { gain: import('./fauxson').Param }>, lows = (p: import('./fauxson').Param): number => Math.min(...p.calls.filter((c) => c.f === 'target').map((c) => c.v));
    mix.hush(0.1, 0.3, 8); expect(lows(m.hushAmbience.gain)).toBe(0.1); expect(lows(m.hushMusic.gain)).toBe(0.3); expect(m.hushMusic.gain.last).toBe(1); expect(m.hushMusic.gain.calls.at(-1)!.at).toBeCloseTo(8);
    mix.lift(); expect(m.hushAmbience.gain.calls.at(-1)).toMatchObject({ v: 1, at: 0 });
    const g = game(), low = vi.spyOn(Mixer.prototype, 'hush'), up = vi.spyOn(Mixer.prototype, 'lift'); g.bus.emit('wave:hush', { time: 2, boss: true }); expect(low).toHaveBeenCalledWith(0, 0, 8); g.bus.emit('boss:start', { foe: g.foe('sonneur'), name: '' }); expect(up).toHaveBeenCalled();
  });
  it('la musique suit le climat demandé, se tait au silence, et ne joue aucune note dans le passé', () => {
    const g = game(), notes = (s: number): number => { const n = g.ac.sources.length; g.run(s); return g.ac.sources.length - n; };
    g.run(2); const idle = notes(4); g.audio.setMood('combat', 2); expect(notes(8)).toBeGreaterThan(idle + 20); g.foe('sonneur', 0, -2); expect(notes(6)).toBeGreaterThan(20);
    g.audio.setMood('boss'); g.run(6); g.audio.setMood('village', 5); expect(notes(8)).toBeGreaterThan(5); g.audio.setMood('silence'); g.run(8); expect(notes(6)).toBeLessThanOrEqual(idle + 3);
    for (const s of g.ac.sources) expect(s.started!).toBeLessThan(g.ac.currentTime + 6);
  });
  it('page masquée : le son se coupe et reprend ; sans carte son, le jeu continue', () => {
    const g = game(); page.hidden = true; page.dispatchEvent(new Event('visibilitychange')); vi.advanceTimersByTime(100); expect(g.ac.state).toBe('suspended'); expect(g.during(() => g.bus.emit('ui:click', {}))).toEqual(['ui_clic']); expect(g.heard[0]!.v).toBeNull();
    page.hidden = false; page.dispatchEvent(new Event('visibilitychange')); expect(g.ac.state).toBe('running'); g.bus.emit('settings:changed', {}); g.audio.applySettings();
    vi.stubGlobal('AudioContext', class { constructor() { throw new Error('refusé'); } }); const w = fakeWorld(), a = createAudio(w.ctx); a.unlock(); a.unlock(); a.setMood('calm'); expect(() => a.update(0.1)).not.toThrow(); expect(console.warn).toHaveBeenCalledTimes(1); vi.stubGlobal('AudioContext', Card);
  });
});
