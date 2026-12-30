/** Ce qui vit sur la route : passants, butin, Sourds en travers du chemin. Les passants renseignent, ils n'arment pas ; la route, elle, donne de quoi forger. */
import type { Vector3 } from 'three';
import { controls, hint } from '../../core/controls';
import { NIGHT_PLACES, ORIGIN } from '../../core/route';
import type { ArmId, Ctx, FoeKind, HeroId, LevelId, NightSpec, RoadSpot } from '../../core/types';
import type { Band } from '../band';
import { curioOf, CURIOS } from '../curios';
import { bonusText } from '../economy';
import { lodesOf, packOf, SCRAP, spoilOf, type Lode } from '../matter';
import type { GameProgress } from '../progress';
import { ARM_LINES, BOONS, isArm } from '../errands';
import { formOf, REFONTE } from '../refonte';
import { bladeOf, SHARDS } from './armes';
import { Guet } from './guet';
import { pisteOf, type Piste } from './piste';
import { Mathurin } from './mathurin';
import { Recits, type Around } from './recits';
import { Hiver } from './hiver';
import { Releve } from './releve';
import { Lampes } from './lampes';
import { Corneille } from './corneille';
import { Compagnon } from './suie';
import { SUIE } from '../suie';
import { Restes } from './restes';
import { Guetteur } from './guetteur';
import { Suivi } from './suivi';
import { Tourmente } from './tourmente';
import { Pillards } from './pillards';
import { Braises } from './braises';
import { Eboulis } from './eboulis';
import { pickedIron } from '../pillards';
import { Signes } from './signes';
import { guarded, LAMPS, LAMPS_FROM } from '../lampes';
import { markFor } from '../logis';
import { deep, shunned } from '../restes';
import { HUGHES, LISE, THECLE, TOBIN, type Moment } from './lines';

export interface RoadLife {
  /** On arrive sur le chemin, par la porte de `from`. */ enter(goal: NightSpec | null, from: LevelId): void;
  /** Seulement sur le chemin, une fois par pas. */ step(dt: number, time: number): void;
  /** Un Sourd est éveillé : l'arme sort. */ readonly awake: boolean;
  /** Touche d'interaction sur un passant ou un objet. */ use(id: RoadSpot): void;
  /** Le héros est tombé : on le fouille, on s'en va. */ spared(): void;
  /** On quitte le chemin. Les Sourds sont déjà rangés par le mode. */ leave(): void;
}
export interface RoadHost {
  readonly ctx: Ctx; readonly progress: GameProgress;
  /** Les Sourds, dès que leurs modèles sont là ; ils partent avec le chemin, donc jamais gardés d'un pas à l'autre. */ band(): Band | null;
  /** Un dialogue par-dessus la route. Le jeu continue derrière, sauf si un Sourd est éveillé. */ open(d: { speaker: string; text: string; choices?: string[]; onChoice?: (i: number) => void }): void;
  /** Passe d'un héros à l'autre, sous un voile. `at` : où il se tient ; `then` reçoit la place, en local du chemin, de celui que l'on quitte. */ swap?(who: HeroId, at: At, then: (left: At) => void): void;
}
type At = readonly [x: number, z: number];
/** Couchant, levant. */
export type Side = 0 | 1;
/** Où chacun se tient, en local du chemin. Thècle marche au bord du sentier haut, Tobin reste sous la lanterne du portail. */
export const SPOTS = {
  hughes: [2, 23.2], thecle: [-21, -11.6], lise: [19, -13], tobin: [11.9, 26.4],
  foes: [[-34, 6], [34, 6]], purse: [[-38, 6], [40, 6]], alone: [-38, 24],
  /** Le lumignon : au bord du sentier, là où l'on verrait les Sourds en levant la tête. */ mark: [[-16.6, 9.2], [20.4, -1.2]],
} as const satisfies Record<string, At | readonly At[]>;
/** Fond de chaque baie, à l'opposé de la bouche. */
export const TOKENS: readonly At[] = [[-31.4, -30.2], [-13.4, -30.2], [4.6, -30.2], [22.6, -30.2], [40.6, -30.2]];
/** Qui barre la route de la nuit 2, 3, 4 ; ensuite, et pour une nuit rejouée, la dernière troupe. */
const TROOPS: readonly (readonly FoeKind[])[] = [['rodeur'], ['rodeur', 'rodeur'], ['piocheur', 'piocheur'], ['piocheur', 'rodeur', 'rodeur']];
export const troop = (goal: NightSpec | null, won: number): readonly FoeKind[] => (won < 1 || !goal ? [] : goal.index === won + 1 ? TROOPS[Math.min(3, Math.max(0, goal.index - 2))]! : TROOPS[3]!);
/** Or d'une bourse : 8 au premier trajet, 16 pour la veille. */
export const purseOf = (goal: NightSpec | null, won: number): number => Math.min(16, 6 + 2 * (goal ? goal.index : Math.max(1, won)));
/** Mètres : hors de vue, celui qui a dit qu'il rentrait n'est plus là. */
const GONE = 24;

type Who = 'hughes' | 'thecle' | 'lise' | 'tobin';
const NAMES: Readonly<Record<Who, string>> = { hughes: 'Hughes', thecle: 'Thècle', lise: 'Lise', tobin: 'Tobin' };

/** Un pas de côté, vers le milieu du chemin : la flamme ne cache pas ce qu'elle montre. */
export const beside = ([x, z]: At): At => { const d = Math.hypot(x, z) || 1; return [x - (x / d) * 0.85, z - (z / d) * 0.85]; };
class Life implements RoadLife {
  private readonly guet: Guet; /** Celui qui attend au bout d'une piste. */ private readonly lone: Guet; private piste: Piste | null = null;
  private now: Moment = { goal: 0, won: 0 }; private spec: NightSpec | null = null;
  /** Le côté des Sourds pour ce tour, et ce tour-là. */ private side: Side = 0; private tour = ''; private trodden = '';
  /** Phrases déjà dites par chacun depuis qu'on est là. */ private readonly said: Record<Who, number> = { hughes: 0, thecle: 0, lise: 0, tobin: 0 };
  /** Ceux qui rentrent dès qu'on ne les voit plus. */ private readonly leaving = new Map<Who, At>();
  private planted = false; /** L'astuce du pas léger, déjà dite sur ce trajet. */ private hinted = false; private lodes: Lode[] = [];
  /** Ce que les Sourds tombés ont laissé, tant qu'on ne l'a pas pris. */ private readonly spoils = new Map<string, { at: At; what: Lode['what']; n: number }>();
  /** Celui qui suit, au retour. */ private readonly suivi: Suivi; /** La neige qui se referme. */ private readonly tourmente: Tourmente; private readonly recits: Recits; private readonly signes: Signes; private readonly mathurin: Mathurin; private readonly restes: Restes; private readonly releve: Releve; private readonly hiver: Hiver; private readonly lampes: Lampes; private readonly corneille: Corneille; private readonly suie: Compagnon; private readonly pillards: Pillards; private readonly braises: Braises; private readonly guetteur: Guetteur;
  /** Celui qui se lève des pierres. */ private readonly under: Guet; private readonly eboulis: Eboulis;
  constructor(private readonly host: RoadHost) {
    this.guet = new Guet(host.ctx, () => host.band(), (rank, kind, at) => this.spoil(rank, kind, at)); this.lone = new Guet(host.ctx, () => host.band()); this.under = new Guet(host.ctx, () => host.band(), () => this.eboulis.fell());
    const around: Around = { show: (id, at, which) => this.show(id, at, which), say: (speaker, text) => host.open({ speaker, text }), took: (id, rare) => this.took(id, rare), foes: () => this.guet.some, asleep: () => this.guet.asleep, awake: () => this.guet.awake || this.lone.awake || this.under.awake, beds: () => SPOTS.foes[this.side], scorch: () => this.guet.scorch() };
    this.suivi = new Suivi(host, around); this.tourmente = new Tourmente(host, around); this.recits = new Recits(host, around); this.signes = new Signes(host, around); this.mathurin = new Mathurin(host, around); this.restes = new Restes(host, around); this.releve = new Releve(host, around); this.hiver = new Hiver(host, around); this.lampes = new Lampes(host, around); this.corneille = new Corneille(host, around); this.suie = new Compagnon(host, around, [this.guet, this.lone]); this.pillards = new Pillards(host, around); this.braises = new Braises(host, around); this.guetteur = new Guetteur(host, this.guet); this.eboulis = new Eboulis(host, around, this.under);
  }
  get awake(): boolean { return this.guet.awake || this.lone.awake || this.under.awake || this.pillards.chased || this.guetteur.chased; }
  private show(id: RoadSpot, at: At | null, which?: ArmId | HeroId): void { this.host.ctx.level().road?.show(id, at, which); }

  enter(goal: NightSpec | null, from: LevelId): void {
    const { ctx, progress } = this.host, won = ctx.won?.() ?? 0, { turn } = progress.village, out = from === 'village', full = this.mathurin.cleared ? [] : troop(goal, won), { restes } = progress.village.tale,
      // Aubin en a couché un, ou les masques alignés en retiennent un : jamais les deux.
      kinds = this.recits.cleared || (shunned(restes) && full.length > 1) ? full.slice(0, -1) : full;
    this.spec = goal; this.now = { goal: goal?.index ?? 0, won }; this.planted = this.hinted = false; this.leaving.clear(); for (const k of Object.keys(this.said) as Who[]) this.said[k] = 0;
    // Hughes tient parole au prochain départ du village où des Sourds barrent la route, et pour tout ce tour ; sans lui, ils changent de côté à chaque retour.
    let vow = progress.village.road.hughes;
    if (vow && vow.turn === undefined && out && kinds.length) { vow = { side: vow.side, turn }; progress.vow(vow); this.tour = ''; } else if (vow?.turn !== undefined && vow.turn !== turn) { progress.vow(null); vow = undefined; }
    this.side = vow?.turn !== undefined ? (vow.side === 0 ? 1 : 0) : turn % 2 === 0 ? 0 : 1;
    // Repasser par ici dans le même tour ne relève pas ceux qui sont tombés.
    const tour = `${turn}:${this.side}:${kinds.join()}`;
    if (tour !== this.tour) { this.tour = tour; const [x, z] = SPOTS.foes[this.side]; this.spoils.clear(); this.guet.post(kinds, x, z); } else this.guet.back();
    this.track(progress.village.road.turn, won); this.recits.enter(won, goal !== null); this.suivi.enter(from, won, !goal?.leg && !goal?.daily && !goal?.next); this.signes.enter(won); this.mathurin.enter(out && goal !== null && !goal.next && !goal.leg && !goal.daily); this.restes.enter(); this.releve.enter(); this.hiver.enter(); this.lampes.enter(out && goal !== null, won); this.guet.deep = this.lone.deep = deep(restes);

    this.show('passant:hughes', SPOTS.hughes);
    this.show('passant:thecle', progress.village.tale.logis?.who !== 'thecle' && (this.now.goal >= 2 || (!goal && won >= 1)) ? SPOTS.thecle : null);
    // Lise monte à l'aube voir le feu d'une nuit tenue ; Tobin suit le héros jusqu'à la première lanterne. Le reste du temps, ils sont au village.
    this.show('passant:lise', !out && !goal && won >= 1 ? SPOTS.lise : null); this.show('passant:tobin', out && goal && won >= 1 ? SPOTS.tobin : null);
    this.show('butin:lumignon', null); this.show('butin:bourse', progress.looted('bourse') ? null : this.purse);
    this.lay(); this.corneille.enter(out && goal !== null, won, this.lying()); this.suie.enter(out && goal !== null, won, this.corneille.calls || (won >= LAMPS_FROM && !progress.village.tale.lampes)); const busy = this.corneille.calls || this.suie.comes || (won >= LAMPS_FROM && !progress.village.tale.lampes); this.pillards.enter(out && goal !== null, won, busy); this.braises.enter(out && goal !== null, won, busy || this.pillards.here); this.guetteur.enter(out && goal !== null, won, busy || this.pillards.here || this.braises.here, this.side); this.eboulis.enter(out && goal !== null, won, busy || this.pillards.here || this.braises.here || this.guetteur.here); this.tourmente.enter(out && goal !== null && !goal.leg && !goal.daily && !goal.next, won, busy || this.pillards.here || this.braises.here || this.guetteur.here || this.eboulis.here, this.side);
    // Le tout premier départ : une phrase dit où mène le chemin ; ensuite, on connaît la route.
    if (out && goal && won === 0 && !progress.profile.seenGuide) ctx.bus.emit('village:note', { title: goal.name, line: 'Suivez le chemin. Le feu de veille vous attend au bout.', time: 6 });
    NIGHT_PLACES.forEach((id, i) => this.show(`butin:jeton:${id}`, progress.looted(`jeton:${id}`) ? null : TOKENS[i]!));
  }
  spared(): void {
    this.recits.fallen(); this.guetteur.leave(); this.suivi.leave(); this.tourmente.reset(); this.guet.sated(); this.lone.sated(); this.under.sated(); const { progress, ctx } = this.host;
    if (guarded(progress.village.tale.lampes)) { ctx.bus.emit('village:note', { title: 'Vous vous relevez', time: 6, line: LAMPS.saved }); return; }
    const { purse, matter } = progress.robbed(); this.show('butin:bourse', null);
    ctx.bus.emit('village:note', { title: 'Vous vous relevez', time: 6, line: matter ? purse ? 'Les Sourds sont partis. Ils ont pris la bourse, et la moitié de votre matière.' : 'Les Sourds sont partis, avec la moitié de votre matière.' : purse ? 'Les Sourds sont partis, et la bourse avec eux.' : 'Les Sourds vous ont fouillé, puis ils sont partis. Vous n’aviez rien pour eux.' });
  }
  /** Matières et sac du tour : le même tour, le même chemin, quel que soit le côté par où l'on revient. */
  private lay(): void {
    const { progress } = this.host, turn = progress.roadFate; this.lodes = lodesOf(turn);
    for (const what of ['fer', 'cuir', 'resine'] as const) for (const k of [0, 1] as const) { const l = this.lodes.find((o) => o.id === `${what}:${k}`); this.show(`butin:${what}:${k}`, l && !progress.looted(l.id) ? l.at : null); }
    for (const what of ['fer', 'cuir'] as const) for (let k = 2; k < 5; k++) { const s = this.spoils.get(`${what}:${k}`); this.show(`butin:${what}:${k}`, s ? s.at : null); }
    const found = curioOf(turn); for (const c of CURIOS) this.show(`butin:${c.id}`, c.id === found.curio.id && !progress.looted('curio') ? found.at : null);
    this.show('butin:sac', progress.looted('sac') ? null : packOf(turn, progress.profile.gear).at);
    const blade = progress.looted('arme') ? null : bladeOf(turn, this.now.won); this.show('butin:arme', blade && blade.at, blade?.arm);
    // La flamme que Thècle est montée planter, un pas devant ce qu'elle montre.
    const mark = markFor(progress.village.tale.logis, progress.village.road.turn), at = !mark || progress.looted(mark) ? null : mark === 'curio' ? found.at : mark === 'arme' ? blade?.at : this.piste?.at; if (at) this.show('butin:lumignon', beside(at));
  }
  /** Ce qui attend encore d'être ramassé : la trouvaille, le sac, l'arme plantée. */
  private lying(): At[] {
    const { progress } = this.host, turn = progress.roadFate, blade = bladeOf(turn, this.now.won), at = (id: string, p: At | undefined): At[] => (p && !progress.looted(id) ? [p] : []);
    return [...at('curio', curioOf(turn).at), ...at('sac', packOf(turn, progress.profile.gear).at), ...at('arme', blade?.at)];
  }
  /** L'arme plantée : on l'emporte pour une nuit, on la brise, ou on la laisse à son garde. */
  private pull(): void {
    const { host } = this, { progress } = host, found = bladeOf(progress.roadFate, this.now.won); if (this.awake || !found) return;
    const { name, text } = BOONS[found.arm], line = `Prochaine nuit : ${text}.`;
    host.open({
      speaker: name, text: [ARM_LINES[found.arm], line, 'Elle ne tiendra pas plus d’une nuit.', ...(progress.village.boons.some(isArm) ? ['Elle remplacera celle que vous avez déjà trouvée.'] : formOf(progress.profile, progress.profile.hero) ? [REFONTE.rack] : [])].join('\n'),
      choices: ['L’emporter', 'La briser pour la ferraille', 'La laisser'],
      onChoice: (i) => {
        if (i === 0 && progress.takeArm('arme', found.arm)) { this.took('butin:arme', true); host.ctx.bus.emit('village:note', { title: name, line, time: 4.5 }); }
        else if (i === 1 && progress.takeMatter('arme', SHARDS)) this.took('butin:arme', true);
      },
    });
  }
  /** La piste du tour. Une fois la cache vidée, les pas restent : on sait que l'on est déjà venu. */
  private track(turn: number, won: number): void {
    const { ctx, progress } = this.host, [ox, oz] = ORIGIN.chemin, key = `${turn}:${won}`, p = this.piste = pisteOf(progress.roadFate, won);
    if (key !== this.trodden) { this.trodden = key; this.lone.post(p.lame && !progress.looted('cache') ? ['rodeur'] : [], ...p.foe); } else this.lone.back();
    this.show('butin:cache', progress.looted('cache') ? null : p.at); ctx.bus.emit('road:trail', { steps: p.steps.map((s) => ({ ...s, x: s.x + ox, z: s.z + oz })) });
  }
  /** Un pas à côté du corps, sur un sol où l'on tient. */
  private spoil(rank: number, kind: FoeKind, at: Vector3): void {
    const { ctx, progress } = this.host, { what, n } = spoilOf(kind), id = `${what}:${rank + 2}`; if (progress.looted(id)) return;
    const p = at.clone(), h = ctx.player().position, d = Math.hypot(h.x - p.x, h.z - p.z) || 1; p.x += (h.x - p.x) / d * 0.75; p.z += (h.z - p.z) / d * 0.75; ctx.level().resolve(p, 0.4);
    const spot: At = [p.x - ORIGIN.chemin[0], p.z - ORIGIN.chemin[1]]; this.spoils.set(id, { at: spot, what, n }); this.show(`butin:${id}`, spot);
  }
  /** On n'emporte qu'une pièce : l'autre reste au garde. Ou l'on défait le tout. */
  private open(): void {
    const { host } = this, { progress } = host, { pieces } = packOf(progress.roadFate, progress.profile.gear), scrap = (): void => { if (progress.takeMatter('sac', SCRAP)) this.took('butin:sac', true); };
    if (this.awake) return; if (!pieces.length) { scrap(); return; }
    host.open({
      speaker: 'Sac abandonné', text: `Un garde l’a posé là, et n’est pas revenu. Vous n’emporterez qu’une chose.\n${pieces.map((g) => `${g.name}, ${g.slot}. ${bonusText(g.bonus)}`).join('\n')}`,
      choices: [...pieces.map((g) => `Prendre : ${g.name}`), 'Tout défaire pour la matière', 'Le laisser'],
      onChoice: (i) => { const g = pieces[i]; if (g) { if (progress.takePiece('sac', g.id)) { this.took('butin:sac', true); this.wear(g.id); } } else if (i === pieces.length) scrap(); },
    });
  }
  /** La place est déjà prise : on choisit tout de suite, sans rentrer au village. */
  private wear(id: string): void {
    const { host } = this, { items } = host.progress.gear(), g = items.find((k) => k.id === id), old = g && items.find((k) => k.slot === g.slot && k.equipped); if (!g || g.equipped || !old) return;
    host.open({ speaker: g.name, text: `Vous portez déjà : ${old.name}. ${old.text}\nCelle-ci : ${g.text}`, choices: ['La porter', 'La ranger'], onChoice: (i) => { if (i === 0) host.progress.equip(id); } });
  }
  private took(id: RoadSpot, rare: boolean): void {
    const { ctx } = this.host, at = ctx.level().interactables.find((i) => i.id === id)?.position ?? ctx.player().position;
    ctx.bus.emit('road:take', { at: at.clone(), rare }); if (!this.awake) ctx.bus.emit('hero:gesture', { what: 'reach' }); this.show(id, null);
  }
  /** Derrière les Sourds s'il y en a, sinon à l'écart. */
  private get purse(): At { return !this.mathurin.cleared && troop(this.spec, this.now.won).length ? SPOTS.purse[this.side] : SPOTS.alone; }
  step(dt: number): void {
    this.guet.step(dt); this.lone.step(dt); this.under.step(dt); this.eboulis.step(dt); this.hush(); this.recits.step(dt); this.signes.step(); this.hiver.step(); this.lampes.step(); this.corneille.step(dt); this.suie.step(dt); this.pillards.step(); this.braises.step(dt); this.guetteur.step(dt); this.suivi.step(dt); this.tourmente.step(dt); if (!this.leaving.size) return;
    const p = this.host.ctx.player().position; for (const [who, [x, z]] of this.leaving) if (Math.hypot(p.x - ORIGIN.chemin[0] - x, p.z - ORIGIN.chemin[1] - z) > GONE) { this.leaving.delete(who); this.show(`passant:${who}`, null); }
  }
  /** Dit une fois par trajet, au premier dormeur en vue : on peut passer sans le réveiller. */
  private hush(): void {
    if (this.hinted || this.awake || !(this.guet.dozing || this.lone.dozing)) return; this.hinted = true; if (this.suie.growls) { this.host.ctx.bus.emit('village:note', { title: SUIE.growl, time: 6, line: SUIE.growlLine }); return; }
    this.host.ctx.bus.emit('village:note', { title: 'Ça dort, par là', time: 6, line: controls.device === 'manette' ? 'Poussez à peine le stick : à pas légers, ils ne sentiront rien.' : `Tenez ${hint('doux')} pour marcher à pas légers : ils ne sentiront rien.` });
  }
  leave(): void { this.suivi.leave(); this.tourmente.leave(); this.lampes.leave(); this.corneille.leave(); this.suie.leave(); this.pillards.leave(); this.braises.leave(); this.guetteur.leave(); this.guet.leave(); this.lone.leave(); this.under.sated(); this.under.leave(); this.eboulis.leave(); this.host.ctx.bus.emit('road:trail', { steps: [] }); }

  use(id: RoadSpot): void {
    // On ne cause pas avec un Sourd dans le dos.
    if (id.startsWith('butin:')) this.take(id); else if (!this.awake) { if (id === 'passant:thecle' && this.tourmente.lost) this.tourmente.talk(); else if (id === 'passant:aubin') this.recits.talk(); else if (id === 'passant:mathurin') this.mathurin.talk(); else if (id === 'passant:blaise') this.eboulis.talk(); else if (id === 'passant:releve') { this.braises.drop(); this.releve.talk(); } else this.talk(id.slice(8) as Who); }
  }
  private take(id: RoadSpot): void {
    const { progress } = this.host, loot = id.slice(6); if (loot === 'lumignon' || progress.looted(loot)) return;
    if (this.suivi.take(loot) || this.recits.take(loot) || this.signes.take(loot) || this.hiver.take(loot) || this.restes.take(loot) || this.lampes.take(loot) || this.corneille.take(loot) || this.suie.take(loot) || this.pillards.take(loot) || this.braises.take(loot) || this.eboulis.take(loot)) return;
    if (loot === 'sac') { this.open(); return; } if (loot === 'arme') { this.pull(); return; }
    if (loot === 'cache') { if (!this.awake && this.piste && progress.takeMatter('cache', this.piste.got)) this.took(id, true); return; }
    const { curio } = curioOf(progress.roadFate);
    if (loot === curio.id) { if (progress.takeCurio(curio.id)) this.took(id, false); else if (!progress.looted('curio')) this.host.ctx.bus.emit('village:note', { title: '', line: 'Vos poches sont pleines de choses inutiles. Vendez-en au village.' }); return; }
    const lode = this.lodes.find((l) => l.id === loot) ?? this.spoils.get(loot);
    if (lode) { if (progress.takeMatter(loot, { [lode.what]: lode.n + (lode.what === 'fer' ? pickedIron(progress.village.tale.pillards) : 0) })) { this.spoils.delete(loot); this.took(id, false); } return; }
    if (!/^(bourse|jeton:)/.test(loot)) return;
    if (loot === 'bourse') progress.takeLoot(loot, purseOf(this.spec, this.now.won)); else progress.takeLoot(loot, 0, 1);
    this.took(id, true);
  }
  private say(who: Who, text: string): void { this.host.open({ speaker: NAMES[who], text }); }
  /** La phrase suivante ; la dernière se répète. */
  private next(who: Who, lines: readonly string[]): void { this.say(who, lines[Math.min(this.said[who]++, lines.length - 1)]!); }
  private talk(who: Who): void {
    const { now } = this;
    switch (who) {
      case 'hughes': {
        if (!now.goal) { this.say(who, HUGHES.back(now)); return; }
        const lines = HUGHES.first(now); if (this.said.hughes < lines.length) { this.next(who, lines); return; }
        const { hughes } = this.host.progress.village.road; if (hughes) { this.say(who, (hughes.turn === undefined ? HUGHES.after : HUGHES.kept)[hughes.side]); return; }
        this.host.open({ speaker: NAMES.hughes, text: HUGHES.ask, choices: [...HUGHES.sides], onChoice: (i) => { this.host.progress.vow({ side: i === 1 ? 1 : 0 }); this.say('hughes', HUGHES.reply); } }); return;
      }
      case 'thecle': {
        if (!now.goal) { this.next(who, THECLE.back(now)); return; }
        const lines = THECLE.first(now); if (this.said.thecle < lines.length) { this.next(who, lines); return; }
        if (this.planted) { this.say(who, THECLE.after); return; }
        this.host.open({ speaker: NAMES.thecle, text: THECLE.ask, choices: [...THECLE.where], onChoice: (i) => this.say('thecle', i === 1 ? this.glint() : this.warn()) }); return;
      }
      case 'lise': this.next(who, LISE.back(now)); if (this.said.lise > 1) this.leaving.set(who, SPOTS.lise); return;
      case 'tobin': this.next(who, TOBIN.first(now)); if (this.said.tobin > 2) this.leaving.set(who, SPOTS.tobin);
    }
  }
  private plant(at: At): void { this.planted = true; this.show('butin:lumignon', at); }
  private warn(): string { if (!this.guet.some) return THECLE.nobody; this.plant(SPOTS.mark[this.side]); return THECLE.foes[this.side]; }
  /** Ce qu'il reste à ramasser : la bourse d'abord, puis le jeton de la nuit qui vient, puis les autres. */
  private glint(): string {
    const { progress } = this.host; if (!progress.looted('bourse')) { const [x, z] = this.purse; this.plant([x + (this.side ? -0.9 : 0.9), z + 1.1]); return THECLE.purse[this.side]; }
    const here = NIGHT_PLACES.findIndex((p) => p === this.spec?.place), left = (i: number): boolean => i >= 0 && !progress.looted(`jeton:${NIGHT_PLACES[i]}`), i = left(here) ? here : NIGHT_PLACES.findIndex((_, k) => left(k));
    if (i < 0) return THECLE.nothing; const [x, z] = TOKENS[i]!; this.plant([x - 1, z + 0.5]); return THECLE.tokens[i]!;
  }
}
export const createRoadLife = (h: RoadHost): RoadLife => new Life(h);
