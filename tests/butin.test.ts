/** Butin de la route : matières, sac d'un garde, trouvailles à vendre, établi de Maud, et ce que l'on perd en tombant. */
import { describe, expect, it } from 'vitest';
import type { Interactable, LevelId, RoadSpot, Screen, Ui } from '../src/core/types';
import { CURIO_MAX, CURIO_PRICE, CURIO_SHRUG, curioOf, CURIOS, PLACES } from '../src/game/curios';
import { CHEST_GEAR, GEAR } from '../src/game/economy';
import { COMMON_GEAR, LODES, lodesOf, MATTER_MAX, MATTERS, MELT, noMatter, packOf, PACKS, recipeOf, SCRAP, spoilOf } from '../src/game/matter';
import { modelsOf } from '../src/game/places';
import { cleanSave, defaultProfile, loadSave } from '../src/game/profile';
import { createGameProgress } from '../src/game/progress';
import { createRoadLife, SPOTS, TOKENS } from '../src/game/road';
import { VillageTalk } from '../src/game/village';
import { Nav } from '../src/world/build/nav';
import * as road from '../src/world/chemin/plan';
import lexicon from '../src/langue/lexique';
import { Translator } from '../src/langue/translate';
import { bonusText } from '../src/game/economy';
import { fakeWorld, flatLevel, MemoryStore } from './aide';

type At = readonly [number, number];
type Said = { text: string; choices?: string[]; onChoice?: (i: number) => void };
const book = () => { const { ctx } = fakeWorld(), store = new MemoryStore(), p = createGameProgress(ctx, store); return { ctx, store, p }; };
/** Le chemin sans Sourds : ce que l'on y voit, ce que l'on y prend. */
function trip(turn = 0) {
  const { ctx, p, store } = book(), shown = new Map<RoadSpot, At | null>(), said: Said[] = [], level = { ...flatLevel(), id: 'chemin' as LevelId, interactables: [] as Interactable[], road: { show: (id: RoadSpot, at: At | null) => { shown.set(id, at); } } };
  ctx.level = () => level; ctx.won = () => 0; (p.village as { turn: number }).turn = turn; p.comeHome();
  const life = createRoadLife({ ctx, progress: p, band: () => null, open: (d) => { said.push(d); } }); life.enter(null, 'village');
  return { ctx, p, store, shown, said, life, seen: () => [...shown].filter(([, at]) => at).map(([id]) => id) };
}

describe('où l’on trouve', () => {
  it('chaque place se rejoint à pied, à l’écart des passants, des jetons et des autres trouvailles', () => {
    const s = road.solids(); s.seal(); const nav = new Nav(road.HALF, s, road.START), all: At[] = [...MATTERS.flatMap((m) => LODES[m]), ...PACKS, ...PLACES];
    const busy = [...Object.values(SPOTS).flatMap((v) => (Array.isArray(v[0]) ? v : [v]) as unknown as At[]), ...TOKENS];
    all.forEach(([x, z], i) => {
      expect(s.distance(x, z), `${x},${z}`).toBeGreaterThan(0.4); const c = nav.nearest[nav.cell(x, z)]!; expect(Math.hypot(nav.at(c % nav.n) - x, nav.at(Math.floor(c / nav.n)) - z), `${x},${z}`).toBeLessThan(1.6);
      for (const [a, b] of busy) expect(Math.hypot(a - x, b - z), `${x},${z}`).toBeGreaterThan(2.5);
      all.forEach(([a, b], j) => { if (i !== j) expect(Math.hypot(a - x, b - z), `${x},${z} et ${a},${b}`).toBeGreaterThan(2.5); });
    });
  });
  it('quatre matières par tour, une de chaque au moins, jamais deux au même endroit ; le même tour rend le même chemin', () => {
    for (let t = 0; t < 60; t++) { const l = lodesOf(t); expect(l).toHaveLength(4); expect(new Set(l.map((o) => o.what)).size).toBe(3); expect(new Set(l.map((o) => o.at)).size).toBe(4); expect(new Set(l.map((o) => o.id)).size).toBe(4); expect(lodesOf(t)).toEqual(l); }
    expect(new Set(Array.from({ length: 12 }, (_, t) => lodesOf(t).map((o) => o.at).join())).size).toBeGreaterThan(8);
  });
  it('le sac offre deux pièces que l’on n’a pas, de places différentes, jamais précieuses ni de quête', () => {
    for (let t = 0; t < 60; t++) { const { pieces } = packOf(t, ['gants_suie']); expect(pieces).toHaveLength(2); expect(pieces[0]!.slot).not.toBe(pieces[1]!.slot); for (const g of pieces) { expect(CHEST_GEAR).toContain(g); expect(g.rarity).not.toBe('précieux'); expect(g.id).not.toBe('gants_suie'); } }
    expect(packOf(3, GEAR.map((g) => g.id)).pieces).toEqual([]);
  });
  it('les six trouvailles passent toutes avant qu’une revienne, et leurs modèles viennent avec le chemin', () => {
    for (let k = 0; k < 5; k++) expect(new Set(Array.from({ length: 6 }, (_, i) => curioOf(k * 6 + i).curio.id)).size).toBe(6);
    expect(modelsOf('chemin')).toEqual(expect.arrayContaining(['p_ferraille', 'p_cuir', 'p_resine', 'p_sac', ...CURIOS.map((c) => `p_${c.id}`)]));
  });
});

describe('ce que l’on ramasse', () => {
  it('la matière se prend une fois par tour, se garde, et le chemin se regarnit au retour', () => {
    const j = trip(), [l] = lodesOf(0); expect(j.shown.get(`butin:${l!.id}`)).toEqual(l!.at); j.life.use(`butin:${l!.id}`); j.life.use(`butin:${l!.id}`);
    expect(j.p.profile.matter[l!.what]).toBe(l!.n); expect(j.shown.get(`butin:${l!.id}`)).toBeNull(); expect(loadSave(j.store).profile.matter).toEqual(j.p.profile.matter);
    j.life.enter(null, 'forge'); expect(j.shown.get(`butin:${l!.id}`)).toBeNull(); (j.p.village as { turn: number }).turn++; j.p.comeHome(); expect(j.p.looted(l!.id)).toBe(false); expect(j.p.looted('sac')).toBe(false);
  });
  it('rien ne se prend qui n’est pas là', () => { const j = trip(), hidden = CURIOS.find((c) => c.id !== curioOf(0).curio.id)!; for (const id of ['butin:fer:4', 'butin:inconnu', `butin:${hidden.id}`] as RoadSpot[]) j.life.use(id); expect(j.p.profile).toMatchObject({ matter: noMatter(), curios: [], shards: 0, gold: 0 }); });
  it('le sac : une seule pièce, portée si sa place est libre ; sinon on choisit sur-le-champ', () => {
    const j = trip(), { pieces } = packOf(0, []), [a] = pieces; j.life.use('butin:sac'); expect(j.said[0]!.choices).toHaveLength(4); j.said[0]!.onChoice!(3); expect(j.p.profile.gear).toEqual([]); expect(j.shown.get('butin:sac')).not.toBeNull();
    j.life.use('butin:sac'); j.said.at(-1)!.onChoice!(0); expect(j.p.profile.gear).toEqual([a!.id]); expect(j.p.profile.equipped[a!.slot]).toBe(a!.id); expect(j.shown.get('butin:sac')).toBeNull(); j.life.use('butin:sac'); j.said.at(-1)!.onChoice!(1); expect(j.p.profile.gear).toHaveLength(1);
    const k = trip(), old = COMMON_GEAR.find((g) => g.slot === a!.slot && g !== a)!; k.p.profile.gear.push(old.id); k.p.profile.equipped[old.slot] = old.id; const mine = packOf(0, [old.id]).pieces, i = mine.findIndex((g) => g.slot === old.slot);
    if (i >= 0) { k.life.use('butin:sac'); k.said.at(-1)!.onChoice!(i); expect(k.p.profile.equipped[old.slot]).toBe(old.id); expect(k.said.at(-1)!.text).toContain(old.name); k.said.at(-1)!.onChoice!(0); expect(k.p.profile.equipped[old.slot]).toBe(mine[i]!.id); }
  });
  it('le sac défait rend de tout ; vide de pièces nouvelles, il ne demande rien', () => {
    const j = trip(); j.life.use('butin:sac'); j.said.at(-1)!.onChoice!(2); expect(j.p.profile.matter).toEqual(SCRAP);
    const k = trip(); k.p.profile.gear = GEAR.map((g) => g.id); k.life.use('butin:sac'); expect(k.said).toEqual([]); expect(k.p.profile.matter).toEqual(SCRAP);
  });
  it('un Sourd laisse de quoi forger, selon son métier', () => { expect(spoilOf('piocheur')).toEqual({ what: 'fer', n: 2 }); expect(spoilOf('rodeur')).toEqual({ what: 'cuir', n: 1 }); });
  it('tombé en route : la bourse et la moitié de la matière, jamais les trouvailles ni l’équipement', () => {
    const j = trip(), notes: string[] = []; j.ctx.bus.on('village:note', (e) => { notes.push(e.line); }); Object.assign(j.p.profile, { matter: { fer: 5, cuir: 0, resine: 2 }, curios: ['cle'], gold: 30, gear: ['gants_suie'] }); j.life.spared();
    expect(j.p.profile).toMatchObject({ matter: { fer: 2, cuir: 0, resine: 1 }, curios: ['cle'], gold: 30, gear: ['gants_suie'] }); expect(j.p.looted('bourse')).toBe(true); expect(j.shown.get('butin:bourse')).toBeNull();
    j.p.profile.matter = noMatter(); j.life.spared(); expect(notes).toHaveLength(2); expect(notes[0]).toContain('la bourse, et la moitié'); expect(notes[1]).toContain('rien pour eux');
  });
});

describe('ce qui ne sert à rien', () => {
  const town = (won = 5) => {
    const { ctx, p } = book(), shown: { s: Screen; d: Said }[] = [], level = { ...flatLevel(), interactables: [] as Interactable[] }; ctx.level = () => level; p.profile.nightsWon = won; (p.village as { event: null }).event = null;
    const ui = { screen: 'play' as Screen, show: (s: Screen, d?: unknown) => { shown.push({ s, d: d as Said }); }, setLoading: () => undefined, update: () => undefined } as Ui, talk = new VillageTalk(ctx, p, ui, () => undefined, () => undefined);
    const say = (label: string): void => { const { d } = shown.at(-1)!, i = d.choices!.indexOf(label); expect(i, `${label} parmi ${d.choices!.join(' / ')}`).toBeGreaterThanOrEqual(0); d.onChoice!(i); };
    return { p, ctx, talk, shown, say };
  };
  it('on la ramasse, elle dit ce qu’elle est, et n’apporte rien d’autre', () => {
    const j = trip(), { curio, at } = curioOf(0), said: string[] = []; j.ctx.bus.on('road:curio', (e) => { said.push(e.text); }); expect(j.shown.get(`butin:${curio.id}`)).toEqual(at); expect(j.seen().filter((id) => CURIOS.some((c) => id === `butin:${c.id}`))).toHaveLength(1);
    const stats = JSON.stringify(j.p.stats()); j.life.use(`butin:${curio.id}`); j.life.use(`butin:${curio.id}`); expect(j.p.profile.curios).toEqual([curio.id]); expect(said).toEqual([curio.text]); expect(JSON.stringify(j.p.stats())).toBe(stats); expect(j.p.profile.gold).toBe(0);
  });
  it('poches pleines : elle reste au sol, et on le dit', () => { const j = trip(), { curio } = curioOf(0), notes: string[] = []; j.ctx.bus.on('village:note', (e) => { notes.push(e.line); }); j.p.profile.curios = Array.from({ length: CURIO_MAX }, () => 'cle' as const); j.life.use(`butin:${curio.id}`); expect(notes).toHaveLength(1); expect(j.shown.get(`butin:${curio.id}`)).not.toBeNull(); });
  it.each(CURIOS.map((c) => [c.name, c] as const))('%s : le vrai prix chez une seule personne, trois sous ailleurs', (_n, c) => {
    for (const who of Object.keys(CURIO_SHRUG) as (keyof typeof CURIO_SHRUG)[]) {
      const j = town(); j.p.profile.curios = [c.id]; j.talk.use(who); j.say('Montrer une trouvaille'); j.say(c.name); const right = who === c.who; expect(j.shown.at(-1)!.d.text).toContain(right ? c.want : CURIO_SHRUG[who]);
      const before = j.p.profile.gold; j.say('La garder'); expect(j.p.profile.curios).toEqual([c.id]); j.say(c.name); j.say('La céder'); expect(j.p.profile.gold - before).toBe(right ? CURIO_PRICE.right : CURIO_PRICE.other); expect(j.p.profile.curios).toEqual([]);
    }
  });
  it('la description ne nomme jamais l’acheteur, et sans trouvaille la question ne se pose pas', () => {
    for (const c of CURIOS) expect(c.text).not.toMatch(/Maud|Anselin|Lise|Tobin|Odile|Brémond/); expect(new Set(CURIOS.map((c) => c.who)).size).toBe(6);
    const j = town(); j.talk.use('bremond'); expect(j.shown.at(-1)!.d.choices).not.toContain('Montrer une trouvaille'); expect(j.p.sellCurio('cle', 'lise')).toBe(0);
  });
});

describe('l’établi', () => {
  it('on forge la pièce choisie, une fois, si l’on a de quoi', () => {
    const { p } = book(), r = p.recipes()[0]!; expect(p.recipes()).toHaveLength(COMMON_GEAR.length); expect(p.craft(r.id)).toBe(false); expect(p.craft('inconnue')).toBe(false);
    Object.assign(p.profile, { gold: r.gold, matter: { ...r.need } }); expect(p.recipes().find((k) => k.id === r.id)!.ready).toBe(true); expect(p.craft(r.id)).toBe(true); expect(p.profile).toMatchObject({ gold: 0, matter: noMatter() }); expect(p.profile.equipped[r.slot]).toBe(r.id); expect(p.craft(r.id)).toBe(false); expect(p.recipes().some((k) => k.id === r.id)).toBe(false);
  });
  it('fondre rend un éclat ; pendant une nuit, l’établi est fermé', () => {
    const { p } = book(); expect(p.melt()).toBe(false); p.profile.matter = { ...MELT }; p.startRun('brenna'); expect(p.melt()).toBe(false); p.endRun(false, 1); expect(p.melt()).toBe(true); expect(p.profile).toMatchObject({ shards: 1, matter: noMatter() });
  });
  it('une pièce rare coûte plus, et demande au moins deux tours de route', () => {
    const sum = (id: string): number => { const { need } = recipeOf(COMMON_GEAR.find((g) => g.id === id)!); return MATTERS.reduce((n, m) => n + need[m], 0); }, tour = Math.max(...Array.from({ length: 40 }, (_, t) => lodesOf(t).reduce((n, l) => n + l.n, 0)));
    for (const g of COMMON_GEAR) expect(sum(g.id), g.name).toBeGreaterThan(g.rarity === 'rare' ? tour : tour - 1);
  });
});

describe('sauvegarde', () => {
  it('une partie d’avant n’a ni matière ni trouvaille ; une partie abîmée est nettoyée', () => {
    const { matter, curios, ...old } = defaultProfile(); expect(cleanSave(old).profile).toMatchObject({ matter, curios });
    const odd = cleanSave({ matter: { fer: 1e9, cuir: -4, resine: 'x' }, curios: ['cle', 'cle', 'faux', 3, ...Array.from({ length: 30 }, () => 'cheval')] }).profile; expect(odd.matter).toEqual({ fer: MATTER_MAX, cuir: 0, resine: 0 }); expect(odd.curios).toHaveLength(CURIO_MAX); expect(odd.curios.slice(0, 3)).toEqual(['cle', 'cle', 'cheval']);
  });
});

describe('en anglais', () => {
  it('chaque pièce de l’établi et chaque matière se lit sans un mot de français', () => {
    const t = new Translator(lexicon), left = (s: string): string[] => t.text(s).match(/commune|allonge|arc |traits|coups|dégâts|endurance|ferraille|cuir|résine|torse|ceinture|pieds/gi) ?? [];
    for (const g of COMMON_GEAR) expect(left(`Torse, commune. ${bonusText(g.bonus)}`), g.name).toEqual([]);
    expect(left('Ferraille +2, Cuir +2, Résine +1')).toEqual([]);
  });
});
