/** Le lien : les services rendus, une seule parole par aventure, et la règle que chacune change. */
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import type { ChestLoot, FolkId, Ui } from '../src/core/types';
import { CURIOS } from '../src/game/curios';
import { CONTRACTS } from '../src/game/errands';
import { bondLine, BOND, cleanBond, closeness, FOLK, LIEN, pickedUp, SKIES, SKY_NAMES, suitor, WORDS, type Bond, type Service } from '../src/game/lien';
import { loadSave } from '../src/game/profile';
import { createGameProgress } from '../src/game/progress';
import { cleanTale } from '../src/game/tale';
import { VillageTalk } from '../src/game/village';
import { fakeWorld, flatLevel, MemoryStore } from './aide';

interface Said { speaker: string; text: string; choices?: string[]; onChoice?: (i: number) => void }
function game(who?: FolkId, won = 3, more: Partial<Bond> = {}) {
  const { ctx } = fakeWorld(), store = new MemoryStore(), said: Said[] = [], notes: string[] = [], level = flatLevel(400); ctx.level = () => level; ctx.won = () => won;
  const p = createGameProgress(ctx, store); p.profile.nightsWon = won; (p.village as { lot: number }).lot = 5; p.takeRisen(); if (who) p.retell((t) => { t.lien = { who, turn: 0, ...more }; });
  ctx.bus.on('village:note', (e) => { notes.push(e.title || e.line); });
  const ui = { show: (s: string, d?: unknown) => { if (s === 'dialog') said.push(d as Said); } } as unknown as Ui, talk = new VillageTalk(ctx, p, ui, () => undefined, () => undefined);
  const pick = (t: string): void => { const l = said.at(-1)!, i = l.choices!.indexOf(t); expect(i, `${t} / ${l.choices!.join(' | ')}`).toBeGreaterThanOrEqual(0); l.onChoice!(i); };
  const parry = (n: number): void => { for (let i = 0; i < n; i++) ctx.bus.emit('player:hurt', { amount: 0, from: new THREE.Vector3(), dir: 'left', result: 'parried' }); };
  return { ctx, p, store, talk, said, notes, pick, parry };
}
const near = (dons: Partial<Record<FolkId, number>>, o: Partial<Bond> = {}): Service => ({ quests: {}, chosen: {}, lien: { dons, ...o } });

describe('qui donne sa parole', () => {
  it('compte ce que l’on a fait pour chacun', () => {
    const s: Service = { quests: { maud: { step: 2 }, lise: { step: 1 } }, chosen: { maud_4: 1 }, lettres: { maud: 'remise', lise: 'lue' }, lien: { dons: { lise: 1 } } };
    expect(closeness(s, 'maud')).toBe(5); expect(closeness(s, 'lise')).toBe(1 + LIEN.gift); expect(closeness(s, 'odile')).toBe(0);
  });
  it('la personne la plus proche, assez aidée, et seulement après deux nuits tenues', () => {
    expect(suitor(near({ odile: 2 }), 3, 1, 5, true)).toBe('odile'); expect(suitor(near({ odile: 2, tobin: 3 }), 3, 1, 5, true)).toBe('tobin'); expect(suitor(near({ odile: 1 }), 3, 1, 5, true)).toBeNull();
    expect(suitor(near({ tobin: 3 }), LIEN.from - 1, 1, 5, true)).toBeNull(); expect(suitor(near({ odile: 3 }), 2, 1, 5, true), 'elle n’est pas encore à son étal').toBeNull();
    expect(suitor(near({ bremond: 3 }), 3, 1, 5, false), 'sans météo, rien à promettre').toBeNull(); expect(suitor(near({ bremond: 3 }), 3, 1, 5, true)).toBe('bremond');
  });
  it('à égalité, le tirage de la partie tranche, toujours pareil', () => {
    const won = new Set<FolkId | null>(); for (let l = 1; l < 60; l++) { const w = suitor(near({ maud: 2, tobin: 2, lise: 2 }), 3, 1, l, true); expect(suitor(near({ maud: 2, tobin: 2, lise: 2 }), 3, 9, l, true)).toBe(w); won.add(w); } expect([...won].sort()).toEqual(['lise', 'maud', 'tobin']);
  });
  it('refusée, elle ne revient pas, et personne d’autre ne parle ce jour-là', () => {
    const s = near({ maud: 3, tobin: 2 }, { non: ['maud'], vu: 4 }); expect(suitor(s, 3, 4, 5, true)).toBeNull(); expect(suitor(s, 3, 5, 5, true)).toBe('tobin'); expect(suitor(near({ maud: 3 }, { who: 'lise' }), 3, 5, 5, true)).toBeNull();
  });
  it('les textes suivent les règles de la maison', () => {
    for (const t of JSON.stringify([WORDS, BOND, SKY_NAMES]).match(/"[^"]+"/g)!) expect(t).not.toMatch(/[—–']/); for (const t of Object.values(BOND)) expect(t).not.toMatch(/\d/);
    for (const w of FOLK) if (w !== 'tobin') for (const t of [WORDS[w].ask, WORDS[w].yes, WORDS[w].no, WORDS[w].gift, ...WORDS[w].back]) expect(t).not.toMatch(/(?<!\p{L})(tu|toi|ton|ta|tes)(?!\p{L})/iu);
  });
});

describe('au village', () => {
  it('donner une trouvaille rapproche, la vendre non ; la parole se propose, s’accepte, et se dit au journal', () => {
    const g = game(), { p } = g, c = CURIOS.find((k) => k.who === 'odile')!; p.profile.curios.push(c.id, c.id, c.id); const gold = p.profile.gold;
    expect(p.giveCurio(c.id, 'maud')).toBe(false);
    for (let i = 0; i < 2; i++) { g.talk.use('odile'); g.pick('Montrer une trouvaille'); g.pick(c.name); g.pick(BOND.give); expect(g.said.at(-1)!.text).toBe(WORDS.odile.gift); }
    expect(p.profile.gold).toBe(gold); expect(p.profile.curios).toHaveLength(1); expect(p.suitor).toBe('odile'); expect(p.tale()).toContainEqual(bondLine(undefined, 'odile'));
    g.talk.use('odile'); g.pick(BOND.ask); for (const t of [WORDS.odile.rule, WORDS.odile.price, BOND.once]) expect(g.said.at(-1)!.text).toContain(t); g.pick(BOND.later); expect(p.suitor).toBe('odile');
    g.talk.use('odile'); g.pick(BOND.ask); g.pick(BOND.yes); expect(g.said.at(-1)!.text).toBe(WORDS.odile.yes); expect(p.bond.who).toBe('odile'); expect(p.suitor).toBeNull(); expect(p.pledgeWith('odile', true)).toBe(false);
    expect(p.tale().find((l) => l.title.startsWith(BOND.title))!.text).toBe(WORDS.odile.told); expect(loadSave(g.store).village.tale.lien).toEqual({ dons: { odile: 2 }, who: 'odile', turn: 0 });
  });
  it('vendre ne rapproche pas, et l’on n’offre rien à qui ne reconnaît pas l’objet', () => {
    const g = game(), c = CURIOS.find((k) => k.who === 'odile')!; g.p.profile.curios.push(c.id); g.p.sellCurio(c.id, 'odile'); expect(g.p.bond.dons).toBeUndefined();
    g.p.profile.curios.push(c.id); g.talk.use('bremond'); g.pick('Montrer une trouvaille'); g.pick(c.name); expect(g.said.at(-1)!.choices).not.toContain(BOND.give);
  });
  it('refuser ferme la question ; Tobin garde son tutoiement', () => {
    const g = game(); g.p.retell((t) => { t.lien = { dons: { tobin: 3 } }; }); g.talk.use('tobin'); g.pick(BOND.askTobin); g.pick(BOND.noTobin); expect(g.said.at(-1)!.text).toBe(WORDS.tobin.no); expect(g.p.suitor).toBeNull(); expect(g.p.bond).toMatchObject({ non: ['tobin'], vu: 0 });
  });
  it('au retour, cette personne a ses mots à elle', () => {
    const g = game('odile'); (g.p.village as { news: string }).news = 'perdue'; g.talk.use('odile'); expect(g.said.at(-1)!.text).toBe(WORDS.odile.back[1]);
  });
});

describe('ce que chaque parole change', () => {
  it('Maud : la trempe de la veille tient sous la nouvelle, sans le fil, et pas si c’est la même', () => {
    const night = (p: ReturnType<typeof game>['p'], t: 'trempe_eau' | 'trempe_huile'): void => { p.sharpen(3); p.temper(t); p.startRun('brenna'); };
    const { p } = game('maud'); night(p, 'trempe_eau'); expect(p.stats()).toMatchObject({ trempe: 'trempe_eau' }); expect(p.stats().trempe2).toBeUndefined(); p.endRun(true, 1); expect(p.bond.trempe).toBe('trempe_eau'); expect(p.stats().trempe).toBeUndefined();
    p.sharpen(3); p.temper('trempe_huile'); expect(p.ready().join()).toContain('Trempe à l’eau'); p.startRun('brenna'); expect([p.stats().trempe, p.stats().trempe2].sort()).toEqual(['trempe_eau', 'trempe_huile']);
    const plain = game().p; night(plain, 'trempe_huile'); expect(p.stats().damage, 'plus de fil').toBeLessThan(plain.stats().damage); p.endRun(true, 1); expect(p.bond.trempe).toBe('trempe_huile');
    night(p, 'trempe_huile'); expect(p.stats().trempe2).toBeUndefined(); p.endRun(true, 1); p.startRun('brenna'); expect(p.stats().trempe).toBeUndefined(); p.endRun(true, 1); expect(p.bond.trempe, 'une nuit sans trempe l’oublie').toBeUndefined();
  });
  it('Anselin : deux pièces, une seule gardée, un peu plus chères', () => {
    const plain = game().p, { p } = game('anselin'); expect(p.chestPrice()).toBeGreaterThan(plain.chestPrice()); plain.profile.gold = p.profile.gold = 1e5; expect(plain.openChest()!.other).toBeUndefined(); expect(plain.swapChest!()).toBeNull();
    for (let i = 0; i < 200; i++) {
      const gear = [...p.profile.gear], worn = { ...p.profile.equipped }, levels = { ...p.profile.gearLevels }, price = p.chestPrice(), l: ChestLoot = p.openChest()!, { gold, shards } = p.profile; if (i < 50) expect(l.other, `${i}`).toBeDefined(); if (i % 2 || !l.other) continue;
      const first = gear.includes(l.id), got = p.swapChest!()!; expect(got.name).toBe(l.other!.name); expect(got.id).not.toBe(l.id); expect(p.swapChest!()).toBeNull();
      expect(new Set(p.profile.gear)).toEqual(new Set([...gear, got.id])); if (!first) expect(Object.values(p.profile.equipped)).not.toContain(l.id);
      for (const [slot, id] of Object.entries(worn)) expect(p.profile.equipped[slot as keyof typeof worn]).toBe(id); expect(Object.values(p.profile.gearLevels).reduce((a, b) => a + b, 0) - Object.values(levels).reduce((a, b) => a + b, 0)).toBeLessThanOrEqual(2);
      expect(Number.isFinite(price + gold + shards) && p.profile.gold >= 0 && p.profile.shards >= 0).toBe(true);
    }
  });
  it('Lise : un avis qui se compte est payé la nuit perdue, un peu moins ; pas une nuit à peine entamée', () => {
    const lost = (g: ReturnType<typeof game>, id: 'parades' | 'souffle', kills: number) => { g.p.accept(id); g.p.startRun('brenna'); g.parry(5); (g.p.run as { kills: number }).kills = kills; return g.p.endRun(false, 1).contract; };
    const g = game('lise'), pay = Math.round(CONTRACTS.parades.gold * (1 - LIEN.avis)); expect(g.p.avisGold('parades')).toBe(pay); g.p.accept('parades'); g.talk.use('tableau'); expect(g.said.at(-1)!.text).toContain('même si la nuit est perdue');
    expect(lost(g, 'parades', 40)).toMatchObject({ done: true, gold: pay }); expect(g.p.village.contract).toBeNull(); expect(lost(g, 'souffle', 40)).toMatchObject({ done: false }); expect(lost(g, 'parades', 0)).toMatchObject({ done: false }); expect(g.p.village.contract).toBe('parades');
    expect(lost(game(), 'parades', 40)).toMatchObject({ done: false });
  });
  it('Tobin : la meilleure arme de l’arsenal attend le départ suivant, et les cartes viennent moins vite', () => {
    expect(pickedUp([{ id: 'arme_heros', level: 5 }, { id: 'chaines', level: 2 }, { id: 'javelots', level: 4 }])).toBe('javelots'); expect(pickedUp([{ id: 'arme_heros', level: 3 }])).toBeNull();
    const { p } = game('tobin'); p.startRun('brenna'); expect(p.run.weapons).toHaveLength(1); p.run.weapons.push({ id: 'chaines', level: 3, cooldown01: 0 }); (p.run as { kills: number }).kills = 40; p.endRun(false, 1); expect(p.ready().join()).toContain('Tobin');
    p.startRun('brenna'); expect(p.run.weapons.map((w) => [w.id, w.level])).toEqual([['arme_heros', 1], ['chaines', 1]]); expect(p.mods().xp).toBeCloseTo(LIEN.xp); p.endRun(true, 1); p.startRun('oric', { seed: 7, oaths: {} } as never); expect(p.run.weapons).toHaveLength(1);
  });
  it('Odile : une tranche à chaque répit, et plus rien à ramasser', () => {
    const g = game('odile'), { p } = g; p.startRun('brenna'); expect(p.mods().food).toBe(0); const h = g.ctx.player() as { hp: number; heal(n: number): void }; h.heal = (n) => { h.hp += n; }; const max = p.stats().maxHp; h.hp = max / 2; const from = h.hp;
    g.ctx.bus.emit('wave:end', { index: 0 } as never); expect(h.hp - from).toBeCloseTo(max * LIEN.bread, 0); const mid = h.hp; g.ctx.bus.emit('wave:end', { index: 1 } as never); expect(h.hp).toBeGreaterThan(mid); expect(g.notes.filter((n) => n === BOND.bread)).toHaveLength(1); p.endRun(true, 1); expect(p.mods().food).toBe(1);
  });
  it('Brémond : on choisit le temps, une fois par retour, contre la chaleur du foyer', () => {
    const g = game('bremond'), { p } = g; p.prepare('foyer'); expect(p.village.boons).toContain('chaleur'); g.talk.use('bremond'); g.pick(BOND.sky); expect(g.said.at(-1)!.choices).toHaveLength(SKIES.length + 1); g.pick(SKY_NAMES.brume);
    expect(p.bond.ciel).toBe('brume'); expect(p.village.boons).not.toContain('chaleur'); expect(p.prepare('foyer')).toBe(false); expect(p.chooseSky('vent')).toBe(false); g.talk.use('bremond'); expect(g.said.at(-1)!.choices).not.toContain(BOND.sky);
    p.startRun('brenna'); p.endRun(true, 1); expect(p.bond.ciel).toBeUndefined(); expect(p.chooseSky('vent')).toBe(true);
  });
});

it('la mémoire se relit sans rien inventer', () => {
  expect(cleanBond(null)).toBeNull(); expect(cleanBond({})).toBeNull(); expect(cleanTale({ lien: { dons: { maud: 0, roi: 3 } } }).lien).toBeUndefined();
  expect(cleanBond({ who: 'maud', turn: 2, trempe: 'trempe_eau', arme: 'javelots', ciel: 'vent' })).toEqual({ who: 'maud', turn: 2, trempe: 'trempe_eau' }); expect(cleanBond({ who: 'bremond', turn: -1, ciel: 'calme' })).toEqual({ who: 'bremond', turn: 0 });
  expect(cleanBond({ dons: { tobin: 2 }, non: ['lise', 'x', 'lise'], vu: 3 })).toEqual({ dons: { tobin: 2 }, non: ['lise'], vu: 3 }); expect(cleanBond({ who: 'x', turn: 1, trempe: 'trempe_eau' })).toBeNull();
});
