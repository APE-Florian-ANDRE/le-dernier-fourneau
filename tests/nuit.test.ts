/** Une nuit entière sans écran : vrai héros, vrais Sourds, vraie progression, joués par le robot de développement. */
// @ts-expect-error — les types de Node ne sont pas installés ; vitest, lui, tourne bien dans Node.
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { AssetLibrary } from '../src/core/assets';
import { EventBus } from '../src/core/events';
import { mulberry32 } from '../src/core/math';
import type { BellRule, GiftId, KnotId, RenonceId, KnockRule, Foe, FolkId, OrderId, Signal, AttrId, ArmId, Renown, NightPlace, ArtId, Ctx, DailyPlan, FoeKind, FoeSystem, HeroId, NpcId, OathId, PlayerSystem, TourWhat, TourWhen, NoireId, PliId, FlowWay, StrikeWay, EndWay, SerieWay, BrinkWay, WaitWay, GazeWay, BreathWay, AlloyPart, CounterId, VowId, ConvictionId, SkillUse, StepWay, TraitId, Progress, QuestView, NightSpec, TrempeId, VoieId, GraveHow } from '../src/core/types';
import { Companion, Ring, createDirector, createFoes, NIGHTS, VIGIL_SPEC } from '../src/foes';
import { Cibles, type Aim } from '../src/game/cibles';
import { Arsenal } from '../src/game/arsenal';
import { Bot } from '../src/game/bot';
import type { Game } from '../src/game/game';
import { Pickups } from '../src/game/pickups';
import { defaultSettings, type VillageMemory } from '../src/game/profile';
import type { SaisonId } from '../src/game/saisons';
import { ProgressImpl } from '../src/game/progress';
import { dailyPlan } from '../src/game/daily';
import { createPlayer } from '../src/player';
import { PACE } from '../src/foes/director';
import { ARTS } from '../src/game/arts';
import { Knell } from '../src/game/knell';
import type { StrayEnd } from '../src/game/petits';
import { type GloomEnd } from '../src/game/eteint';
import { Penombre } from '../src/game/penombre';
import { Miroir } from '../src/game/miroir';
import { Oreille } from '../src/game/oreille';
import { Porteur } from '../src/game/porteur';
import type { MealWay } from '../src/core/types';
import type { BellEnd } from '../src/game/clarine';
import type { HarkEnd } from '../src/game/ecoute';
import type { IceEnd } from '../src/game/gel';
import type { PupilEnd } from '../src/game/apprenti';
import { Rapt } from '../src/game/rapt';
import type { CaptiveEnd } from '../src/game/captif';
import type { FollowEnd } from '../src/game/suivi';
import type { StormEnd } from '../src/game/tourmente';
import { Besace } from '../src/game/besace';
import { PACK } from '../src/game/sac';
import { recallWave } from '../src/game/rappel';
import { Mountain } from '../src/game/mountain';
import type { WeatherId } from '../src/core/weather';
import { FIRE as CLOCHE_FIRE } from '../src/world/cloche/plan';
import { Flambee } from '../src/game/flambee';
import { Fireside, restOf } from '../src/game/fireside';
import { TRIP, tripOf, type HaltId } from '../src/game/expedition';
import { TREMPE_IDS } from '../src/game/errands';
import { VOIES } from '../src/game/voies';
import { ORIGIN } from '../src/core/route';
import { errands } from '../src/ui/hud/texts';
import { bareLevel, PLANS } from '../src/world/plans';
import type { ArenaPlan } from '../src/world/build/arena-plan';
import { FakeFoe, fakeWorld, flatLevel, MemoryStore } from './aide';
import { type El, fakeDocument } from './fauxdom';

class Key extends Event { code: string; repeat = false; ctrlKey = false; metaKey = false; constructor(t: string, o: { code: string }) { super(t, { cancelable: true }); this.code = o.code; } }
class Mouse extends Event { button: number; movementX: number; movementY: number; constructor(t: string, o: { button?: number; movementX?: number; movementY?: number }) { super(t, { cancelable: true }); this.button = o.button ?? 0; this.movementX = o.movementX ?? 0; this.movementY = o.movementY ?? 0; } }
/** `BILAN=1 npx vitest run tests/nuit.test.ts` joue 75 nuits pour juger l'équilibre ; BILAN=oric n'en joue que 25.
 * MAITRISE=oric mesure chaque geste seul, puis les deux branches (GESTE=sans,belier pour n'en garder que certains, NUITS=3,4).
 * PLI=parade, esquive, visage, bourrade ou coup : le pli du corps ; le bilan dit aussi quels gestes le robot a faits.
 * RENFORT=1 : Mathurin tient le feu avec le héros.
 * GLAS=0 : la grande cloche pendue au village ; 1 : rendue au fond.
 * GRAVE=rodeur:effroi : l'arme gravée, espèce puis effet (game/gravure.ts).
 * PASSE=oric : la compétence d'un autre héros (game/passes.ts).
 * NOIRE=faim : une braise noire gardée pour toujours (game/noires.ts).
 * SAISON=gel : quel hiver l'on vit (game/saisons.ts) ; gel:0 ou gel:1, sa quête une fois tranchée ; gel:q, promise.
 * ORDRE=javelots:parade : cette arme n'agit qu'à ce geste (parade, esquive ou mort).
 * GUETTEUR=parade|esquive|bourrade|lourd : les Sourds se gardent de ce geste.
 * OUVRAGE=0|1 : chaque arène porte son premier, ou son second ouvrage.
 * BRAISES=1 : on s'est chauffé au feu des veilleurs, une carte dès le début.
 * AVOINE=1 : l'écuelle d'avoine sauvée du feu ; AVOINE=2, avec les mains brûlées de la première nuit.
 * LIEN=odile, LIEN=tobin:javelots ou LIEN=maud:trempe_huile (la trempe de la veille ; celle du soir est à l'eau) : la parole reçue.
 * BOCAL=1 : le remède de la rebouteuse, au premier répit.
 * CORPS=bras:pied,bras:coffre : attributs renforcés, puis cédés.
 * COUPS=1 : compte les coups de chaque nuit, par façon.
 * BLAISE=1 : les Fouisseurs sortent de terre en chancelant.
 * CERCLE=tenu : à l'avant-dernière vague, le cercle se forme et l'on y répond, tenu, trahi ou refus. SALUT=1 : le premier entré de chaque vague attend un coup.
 * FIN=foule : le coup de grâce pris, foule, ecart, peine ou suite.
 * FRAPPE=cote : la frappe prise, cote, haut, estoc, plein ou vif.
 * ELAN=sang : l'élan pris, sang, attente ou sommet.
 * ACCENT=foule : l'accent de la compétence, foule, peine ou entree.
 * APPUI=avant : l'appui pris, avant, cote ou arriere.
 * BOTTE=perrine : la botte apprise de ce champion.
 * TOUR=parade:ecart : le tour de main, moment puis effet.
 * CICATRICE=piocheur:0 : la cicatrice serrée (0) ou ouverte (1) laissée par cette sorte de Sourds.
 * LECON=belier : le geste appris d'un autre héros, à la place du premier palier.
 * TRAITS=dos_tourne,main_lourde : le trait porté, puis celui que l'on a gardé.
 * DOUBLE=0 ou 1 : les deux gestes de ce palier.
 * RENOM=clemence, crainte ou partage : le dernier d'une vague peut s'arrêter, et le robot le laisse partir.
 * FERVEUR=fonte:2,meute:1 y ajoute des serments ; VEILLE=1 joue la veille sans fin à la place des nuits, DEFI=1 (ou un héros) seize défis du jour, avec et sans leurs serments. */
const ENV = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env ?? {};
const ONLY = ENV['BILAN'] ?? (ENV['VEILLE'] ? '1' : undefined), VEILLE = !!ENV['VEILLE'];
const BILAN = !!ONLY;
const OATHS = (ENV['FERVEUR'] ?? '').split(',').filter(Boolean).map((s) => { const [id, n] = s.split(':'); return [id as OathId, Number(n ?? 1)] as const; });
const ACTS = { 'player:execute': 'achevés', 'player:perfect': 'parfaites', 'player:shove': 'bourrades', 'elite:spawn': 'élites' } as const;
/** GRAINES=40 : nuits jouées par case, 5 par défaut ; DEPUIS=40 : graines suivantes, pour partager un grand bilan. TENUE=3 : une tenue complète, au niveau donné. */
const SEEDS = Array.from({ length: Number(ENV['GRAINES'] ?? 5) }, (_, i) => i + 1 + Number(ENV['DEPUIS'] ?? 0)), WORN = Number(ENV['TENUE'] ?? 0);
/** LIEU=plat : le banc d'avant, une salle vide de 44 m ; LIEU=forge (ou une autre arène) : toutes les nuits s'y jouent, pour comparer deux lieux. Sinon le bilan se joue sur les vrais obstacles, hauteurs et portes. NUITS=3 : ces nuits seulement. */
/** TAQUET=1 : la règle du lieu est actionnée dès qu'elle peut l'être, sans aller jusqu'à la pièce : le plus grand secours qu'elle puisse donner. */
const STRUCK = !!ENV['TAQUET'];
const REAL = BILAN && ENV['LIEU'] !== 'plat';
const DRESS = { arme: 'eclat_mere_fonte', torse: 'plaque_ancienne', mains: 'gants_suie', ceinture: 'ceinture_mineur', pieds: 'sabots_plombes', talisman: 'insigne_garde' };
/** Achats plausibles à la dernière nuit. */
/** Feux de veille, au repère de chaque lieu. */
const HEARTHS: Record<NightPlace, readonly [number, number]> = { forge: [0, 3], neige: [0, 0], sape: [0, 11.4], fonte: [0, 6], cloche: [CLOCHE_FIRE.x, CLOCHE_FIRE.z] };
const LAST = { trempe: 3, plastron: 3, rivets: 1, soufflet: 1 };
/** Chaque nuit se juge dans son arène. */
const GROUNDS = Object.fromEntries(await Promise.all(Object.entries(PLANS).map(async ([id, load]) => [id, await load()] as const))) as Record<NightPlace, ArenaPlan>;
let clock = 0;
beforeAll(() => {
  vi.stubGlobal('window', new EventTarget()); vi.stubGlobal('KeyboardEvent', Key); vi.stubGlobal('MouseEvent', Mouse);
  vi.spyOn(console, 'warn').mockImplementation(() => undefined); vi.spyOn(performance, 'now').mockImplementation(() => clock * 1000);
});
afterAll(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

function play(hero: HeroId, night: number, seed: number, god: boolean, bought: Record<string, number> = {}, duel = 0, oaths: typeof OATHS = [], daily?: DailyPlan, arts: readonly ArtId[] = [], voie?: VoieId, trempe?: TrempeId, trip?: { turn: number; halt: HaltId; heat?: number }) {
  const rng = mulberry32(seed); let level = flatLevel(); let player: PlayerSystem; let foes: FoeSystem; let progress: ProgressImpl;
  const ctx: Ctx = {
    scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(), bus: new EventBus(), assets: new AssetLibrary(), settings: defaultSettings(),
    level: () => level, player: () => player, foes: () => foes, stats: () => progress.stats(), rng, mods: () => progress.mods(), renown: () => (ENV['RENOM'] as Renown | undefined) ?? null,
  };
  // Les essais où le héros ne craint rien gardent leur salle vide : un bilan ne change pas ce qu'ils vérifient.
  const first = trip ? tripOf(NIGHTS, trip.turn, 5) : [...NIGHTS, VIGIL_SPEC].find((n) => n.index === night); if (!first) throw new Error('nuit inconnue'); let spec: NightSpec = first;
  if (REAL && !god) { level = bareLevel(ctx, GROUNDS[(ENV['LIEU'] as NightPlace | undefined) ?? spec.place]); level.seal!('seuil', true); }
  progress = new ProgressImpl(ctx, new MemoryStore()); progress.arm(new Arsenal(ctx, progress.run)); Object.assign(progress.profile.upgrades, bought);
  if (WORN) { progress.profile.gear.push(...Object.values(DRESS)); Object.assign(progress.profile.equipped, DRESS); for (const id of Object.values(DRESS)) progress.profile.gearLevels[id] = WORN; }
  if (voie) progress.profile.voies[hero] = { open: [voie], worn: voie, ...(ENV['FOURCHE'] && { n: { [voie]: 30 }, fork: { [voie]: Number(ENV['FOURCHE']) as 0 | 1 } }) };
  if (trempe) progress.village.boons.push(trempe);
  if (arts.length) { progress.profile.held[hero] = 99; for (const a of arts) if (!progress.setArt(hero, a)) throw new Error(`geste refusé : ${a}`); }
  if (ENV['PLI']) progress.profile.plis[hero] = { n: { [ENV['PLI']]: 50 }, on: ENV['PLI'] as PliId };
  if (ENV['CORPS']) { progress.profile.corps[hero] = ENV['CORPS'].split(',').map((s) => s.split(':') as [AttrId, AttrId]); progress.setHero(hero); }
  if (ENV['ORDRE']) { const [on, by] = ENV['ORDRE'].split(':') as [OrderId, Signal]; progress.profile.ordres[hero] = { n: { [on]: 30 }, on, by }; }
  if (ENV['AVOINE']) { progress.village.tale.brasier = { turn: 0, tonneaux: 0, ...(ENV['AVOINE'] === '2' ? { sore: true as const } : {}) }; progress.setHero(hero); }
  if (ENV['BRAISES']) progress.village.tale.braises = { did: 0, turn: 0, warm: true };
  if (ENV['BOCAL']) progress.village.tale.pillards = { turn: 0, simples: 0 };
  if (ENV['LIEN']) { const [who, what] = ENV['LIEN'].split(':'); progress.village.tale.lien = { who: who as FolkId, turn: 0, ...(who === 'maud' ? { trempe: what as TrempeId } : what ? { arme: what as OrderId } : {}) }; if (who === 'maud') progress.village.boons.push('trempe_eau'); }
  if (ENV['GUETTEUR']) { const own = ctx.stats, saw = ENV['GUETTEUR'] as 'parade'; ctx.stats = () => Object.assign(own(), { wary: saw }); }
  if (ENV['OUVRAGE']) { const w = Number(ENV['OUVRAGE']) as 0 | 1; ctx.works = () => ({ forge: w, neige: w, sape: w, fonte: w, cloche: w }); }
  if (ENV['ELAN']) { progress.profile.elans[hero] = { n: { [ENV['ELAN']]: 20 }, on: ENV['ELAN'] as FlowWay }; progress.setHero(hero); }
  if (ENV['FIN']) { progress.profile.fins[hero] = { n: { [ENV['FIN']]: 80 }, on: ENV['FIN'] as EndWay }; progress.setHero(hero); }
  if (ENV['SERIE']) { progress.profile.series[hero] = { n: { [ENV['SERIE']]: 200 }, on: ENV['SERIE'] as SerieWay }; progress.setHero(hero); }
  // Poste tenu quand la vague s'annonce, sans l'attente apprise ; avec elle si la valeur finit par « + ».
  const stand = ENV['POSTE']?.replace('+', '') as 'feu' | 'porte' | undefined, habit = ENV['POSTE']?.endsWith('+') ? stand : ENV['APPEL'] === '+' ? 'appel' : undefined; if (habit) { progress.profile.attentes[hero] = { n: { [habit]: 20 }, on: habit }; progress.setHero(hero); }
  if (ENV['TEMPER']) { const own = ctx.stats; ctx.stats = () => Object.assign(own(), { temper: ENV['TEMPER'] }); }
  if (ENV['SURSAUT']) { progress.profile.sursauts[hero] = { n: { [ENV['SURSAUT']]: 20 }, on: ENV['SURSAUT'] as BrinkWay }; progress.setHero(hero); }
  if (ENV['RENONCE']) { progress.profile.renonces[hero] = { what: ENV['RENONCE'] as RenonceId }; progress.setHero(hero); }
  if (ENV['FRAPPE']) { progress.profile.frappes[hero] = { n: { [ENV['FRAPPE']]: 300 }, on: ENV['FRAPPE'] as StrikeWay }; progress.setHero(hero); }
  if (ENV['ACCENT']) { progress.profile.accents[hero] = { n: { [ENV['ACCENT']]: 20 }, on: ENV['ACCENT'] as SkillUse }; progress.setHero(hero); }
  if (ENV['APPUI']) { progress.profile.appuis[hero] = { n: { [ENV['APPUI']]: 40 }, on: ENV['APPUI'] as StepWay }; progress.setHero(hero); }
  if (ENV['SAISON']) { const [id, did] = ENV['SAISON'].split(':'), v = progress.village as VillageMemory; v.saison = id as SaisonId; if (did) v.tale.conte = did === 'q' ? { step: 'promis' } : { step: 'dit', did: Number(did) as 0 | 1 }; }
  if (ENV['GEL']) progress.village.tale.gel = { did: ENV['GEL'] as IceEnd, turn: 0 };
  if (ENV['CLARINE'] && ENV['CLARINE'] !== 'passe') progress.village.tale.clarine = { did: ENV['CLARINE'] as BellEnd, turn: 0 };
  if (ENV['ECOUTE'] && ENV['ECOUTE'] !== 'passe') progress.village.tale.ecoute = { did: ENV['ECOUTE'] as HarkEnd, turn: 0 };
  if (ENV['TOURMENTE']) progress.village.tale.tourmente = { did: ENV['TOURMENTE'] as StormEnd, turn: 0 };
  if (ENV['SUIVI']) progress.village.tale.suivi = { did: ENV['SUIVI'] as FollowEnd, turn: 0, at: [0, 0] };
  if (ENV['ELEVE'] && ENV['ELEVE'] !== 'passe') progress.village.tale.eleve = { did: ENV['ELEVE'] as PupilEnd, turn: 0 };
  if (ENV['CAPTIF'] && ENV['CAPTIF'] !== 'passe') progress.village.tale.captif = { did: ENV['CAPTIF'] as CaptiveEnd, turn: 0 };
  if (ENV['FEU'] && ENV['FEU'] !== 'tombe') progress.village.tale.feu = { did: ENV['FEU'] as GloomEnd, turn: 0 };
  if (ENV['PAS']) progress.village.tale.petits = { did: ENV['PAS'] as StrayEnd, turn: 0 };
  // « 01 » : premier geste du premier palier, second du suivant, noués ; « n01 » : portés sans nœud.
  if (ENV['REPAS']) { progress.profile.repas[hero] = { n: { [ENV['REPAS']]: 20 }, on: ENV['REPAS'] as MealWay }; progress.setHero(hero); }
  if (ENV['SOUFFLE']) { progress.profile.souffles[hero] = { n: { [ENV['SOUFFLE']]: 20 }, on: ENV['SOUFFLE'] as BreathWay }; progress.setHero(hero); }
  if (ENV['CONTRE']) { const id = ENV['CONTRE'].replace('.', ':') as CounterId; progress.profile.contres[hero] = { n: { [id]: 60 }, on: id }; progress.setHero(hero); }
  if (ENV['VOEU'] || ENV['FRUIT']) { const f = ENV['FRUIT'] as VowId | undefined; progress.profile.voeux[hero] = { ...(ENV['VOEU'] && { on: ENV['VOEU'] as VowId }), ...(f && { done: [f], fruit: f }) }; progress.setHero(hero); }
  if (ENV['ALLIAGE']) { const [a, b] = ENV['ALLIAGE'].split(':') as [AlloyPart, AlloyPart]; progress.profile.alliages[hero] = { a, b }; progress.setHero(hero); }
  if (ENV['CONVICTION']) { progress.profile.convictions[hero] = ENV['CONVICTION'] as ConvictionId; progress.setHero(hero); }
  if (ENV['REGARD']) { const w = ENV['REGARD'] as GazeWay; progress.profile.regards[hero] = { n: { [w]: 60 }, on: w }; progress.setHero(hero); }
  if (ENV['NOEUD']) { const w = ENV['NOEUD'].slice(-2), a = ARTS[hero][0]!.arts[Number(w[0])]!.id, b = ARTS[hero][1]!.arts[Number(w[1])]!.id; progress.profile.held[hero] = 40; progress.profile.arts[hero] = [a, b]; progress.profile.noeuds[hero] = { n: { [`${a}+${b}`]: 30 }, ...(ENV['NOEUD'][0] === 'n' ? {} : { on: `${a}+${b}` as KnotId }) }; progress.setHero(hero); }
  if (ENV['INNE']) progress.profile.innes[hero] = { n: { [ENV['INNE']]: 30 }, on: ENV['INNE'] as GiftId };
  if (ENV['BOIS']) { const w = Number(ENV['BOIS']) as 0 | 1; progress.village.tale.conseil = { turn: 0, vote: w, out: w }; }
  if (ENV['BOTTE']) { progress.profile.bottes[hero] = ENV['BOTTE']; progress.setHero(hero); }
  if (ENV['TOUR']) { const [on, what] = ENV['TOUR'].split(':'); progress.profile.tours[hero] = { on: on as TourWhen, what: what as TourWhat, turn: 0 }; progress.setHero(hero); }
  if (ENV['FORME']) { const kept = ENV['FORME'] as ArmId; progress.profile.refaites[hero] = { n: 2, tried: [kept], kept }; progress.setHero(hero); }
  if (ENV['GRAVE']) { const [kind, how] = ENV['GRAVE'].split(':'); progress.profile.graves[hero] = { n: {}, on: { kind: kind as FoeKind, how: how as GraveHow } }; progress.setHero(hero); }
  if (ENV['PASSE'] && ENV['PASSE'] !== hero) { progress.profile.passes[hero] = { by: ENV['PASSE'] as HeroId, on: true }; progress.setHero(hero); }
  if (ENV['NOIRE']) { progress.profile.noires[hero] = { n: 3, last: ENV['NOIRE'] as NoireId, kept: true }; progress.setHero(hero); }
  if (ENV['CICATRICE']) { const [kind, way] = ENV['CICATRICE'].split(':'); progress.profile.scars[hero] = { kind: kind as FoeKind, way: Number(way) as 0 | 1 }; progress.setHero(hero); }
  if (ENV['LECON']) { progress.profile.held[hero] = 99; progress.profile.learned[hero] = ENV['LECON'] as ArtId; progress.setHero(hero); }
  if (ENV['TRAITS']) { const [worn, kept] = ENV['TRAITS'].split(',') as TraitId[]; progress.profile.traits.push(...[worn!, kept!].filter(Boolean)); progress.profile.bent[hero] = worn!; if (kept) progress.profile.roots[hero] = { n: 20, kept }; }
  if (ENV['DOUBLE']) { progress.profile.held[hero] = 99; if (!progress.setTwin(hero, Number(ENV['DOUBLE']) as 0 | 1)) throw new Error('palier refusé'); }
  if (oaths.length) { progress.profile.nightsWon = 5; for (const [id, n] of oaths) progress.setOath(id, n); }
  player = createPlayer(ctx, new EventTarget() as unknown as HTMLElement); foes = createFoes(ctx);
  const glas = ENV['GLAS'] ? (Number(ENV['GLAS']) as 0 | 1) : undefined; if (glas !== undefined) ctx.chosen = () => ({ glas });
  if (ENV['RAPPEL']) { ctx.recall = (n) => { const wave = recallWave(n); return wave && { wave, title: '', line: '' }; }; let on = false; ctx.bus.on('night:recall', (e) => { if (e.state === 'prise') { on = true; console.log('RAPPEL offre', hero, night); } }); ctx.bus.on('player:death', () => { if (on) console.log('RAPPEL tombe', hero, night); }); }
  if (ENV['BLAISE']) ctx.heard = () => true;
  if (ENV['SALUT']) ctx.saluted = () => true;
  if (ENV['PORTAIL']) ctx.knock = () => ENV['PORTAIL'] as KnockRule;
  if (ENV['GENOU']) ctx.bell = () => ENV['GENOU'] as BellRule;
  // Le robot ne lit pas : on décide pour lui dès que le cercle se forme.
  const ring = new Ring(ctx); let dared = false; if (ENV['CERCLE']) {
    ctx.bus.on('wave:start', (e) => { dared = e.index === e.total - 2 && e.index > 0; });
    ctx.bus.on('night:circle', (e) => { if (BILAN) console.log('CERCLE', e.state, hero, night); const hit = (f: Foe): void => { f.takeHit({ amount: 1, dir: 'left', kind: 'light', source: 'hero', point: f.position.clone(), push: new THREE.Vector3() }); }; if (e.state === 'offre') { dared = false; if (ENV['CERCLE'] === 'tenu') hit(e.foe); else if (ENV['CERCLE'] === 'trahi') betray = 2; } });
  }
  let betray = 0;
  // Le robot ne refait jamais le feu : `tombe` finit donc la nuit dans le noir.
  const dusk = new Penombre(ctx, { fades: () => ENV['FEU'] === 'tombe', settleFire: () => undefined, watchfire: progress.village.tale.feu?.did ?? null });
  // `passe` : la scène elle-même ; les autres, ce qu'il en reste.
  const porteur = new Porteur(ctx, { bells: () => ENV['CLARINE'] === 'passe', settleBell: (d) => { if (BILAN) console.log('CLARINE', d, hero, night); } }); if (ENV['CLARINE'] && !trip) porteur.start(night, spec.hardness);
  /** Le robot ne va pas chercher les provisions : elles viennent à lui dès qu'elles lui serviraient en entier. */
  const dine = (): void => { if (!ENV['GOURMAND'] || player.hp > progress.stats().maxHp - 18) return; for (const i of (pickups as unknown as { items: { on: boolean; food: boolean; p: THREE.Vector3 }[] }).items) if (i.on && i.food) { i.p.copy(player.position); return; } };
  const oreille = new Oreille(ctx, { harkens: () => ENV['ECOUTE'] === 'passe', settleHark: (d) => { if (BILAN) console.log('ECOUTE', d, hero, night); } }); if (ENV['ECOUTE'] && !trip) oreille.start(night);
  const miroir = new Miroir(ctx, { watches: () => ENV['ELEVE'] === 'passe', settlePupil: (d) => { if (BILAN) console.log('ELEVE', d, hero, night); } });
  const rapt = new Rapt(ctx, { abducts: () => ENV['CAPTIF'] === 'passe', settleRapt: (d) => { if (BILAN) console.log('CAPTIF', d, hero, night); }, tether: ENV['CAPTIF'] === 'sauve' });
  const director = createDirector(ctx), mountain = new Mountain(ctx), knell = new Knell(ctx, () => glas);
  // Le robot ne ramasse ni n'ouvre : on décide pour lui, au premier répit où la besace paraît.
  const pack = ENV['BESACE'] as 'portee' | 'ouverte' | 'lampe' | undefined, bag = new Besace(ctx, { packed: () => false, burden: () => undefined, unseal: () => undefined, forsake: () => undefined, lamplit: pack === 'lampe' });
  if (pack === 'portee' || pack === 'ouverte') ctx.bus.on('wave:end', (e) => { if (e.index === PACK.from) progress.burden(true); if (pack === 'ouverte' && e.index > PACK.from && player.hp < progress.stats().maxHp * 0.5 && progress.village.tale.sac === undefined) { progress.burden(false); progress.unseal(); player.heal(progress.stats().maxHp * PACK.heal); } });
  if (pack === 'lampe' && BILAN) ctx.bus.on('night:lamp', () => console.log('LAMPE', hero, night));
  const news: Record<string, number> = {}, mate = new Companion(ctx, (w) => { news[w] = (news[w] ?? 0) + 1; }); const pickups = new Pickups(ctx, (n) => progress.addXp(n));
  ctx.bus.on('wave:end', () => pickups.callAll()); ctx.bus.on('night:dawn', () => pickups.callAll());
  const bot = new Bot({ phase: 'night', ctx } as unknown as Game); bot.enable(true);
  const seen = { won: false, dead: false, peak: 0, hurt: 0, results: {} as Record<string, number>, levels: 0, acts: {} as Record<string, number>, tier: 0, arts: 0 };
  ctx.bus.on('player:art', () => { seen.arts++; });
  for (const k of Object.keys(ACTS) as (keyof typeof ACTS)[]) ctx.bus.on(k, () => { seen.acts[ACTS[k]] = (seen.acts[ACTS[k]] ?? 0) + 1; });
  const blows: Partial<Record<StrikeWay, number>> = {}; ctx.bus.on('player:swing', (e) => { blows[e.way] = (blows[e.way] ?? 0) + 1; });  const ends: Record<string, number> = {}; ctx.bus.on('player:execute', ({ way }) => { ends[way ?? 'rien'] = (ends[way ?? 'rien'] ?? 0) + 1; });
  const waits: Partial<Record<WaitWay, number>> = {}; ctx.bus.on('player:wait', ({ way }) => { waits[way] = (waits[way] ?? 0) + 1; }); const gazes: Partial<Record<GazeWay, number>> = {}; ctx.bus.on('player:gaze', ({ way }) => { gazes[way] = (gazes[way] ?? 0) + 1; });
  const brinks: Partial<Record<BrinkWay, number>> = {}; ctx.bus.on('player:brink', ({ way }) => { brinks[way] = (brinks[way] ?? 0) + 1; });
  const pairs: Partial<Record<SerieWay, number>> = {}; ctx.bus.on('player:serie', ({ way }) => { pairs[way] = (pairs[way] ?? 0) + 1; });
  ctx.bus.on('player:combo', (e) => { seen.tier = Math.max(seen.tier, e.tier); });
  ctx.bus.on('night:won', () => { seen.won = true; }); ctx.bus.on('player:death', () => { seen.dead = true; }); ctx.bus.on('level:up', () => { seen.levels++; });
  ctx.bus.on('player:hurt', (e) => { seen.hurt += e.amount; seen.results[e.result] = (seen.results[e.result] ?? 0) + 1; });
  if (god) player.receiveHit = () => 'ignored';
  progress.startRun(hero, daily, !!trip); player.setHero(hero); player.setCombat(true); player.teleport(level.spawn.position, 0); player.setControl(true);
  // Duel seul : aucune vague, mais la renommée qu'elles auraient donnée.
  knell.start(true, !!spec.next);
  if (ENV['RENFORT']) mate.start(false);
  // Au pire : chaque vague désigne ses Sourds, et le robot n'en tient aucun compte.
  if (ENV['IMPREVU']) { let c: Cibles | null = null; const drop = (): void => { c?.clear(); c = null; }; ctx.bus.on('wave:start', () => { drop(); c = new Cibles(ENV['IMPREVU'] as Aim); }); ctx.bus.on('foe:spawn', (e) => { if (c?.spawn(e.foe)) drop(); }); ctx.bus.on('foe:death', (e) => { if (c?.death(e.foe, foes.list)) drop(); }); ctx.bus.on('wave:end', drop); }
  director.start(duel ? { ...spec, waves: [] } : spec); let rule = spec.next ? level.vigil : level.rule; rule?.start(); if (spec.next) for (const id of (ENV['NOIR'] ?? '').split(',')) level.targets?.find((x) => x.id === `lampe:${id}`)?.struck(); if (ENV['CIEL']) { ctx.weather = () => ENV['CIEL'] as WeatherId; mountain.start(); }
  if (duel) progress.addXp(duel);
  const fight = { from: 0, windups: {} as Record<string, number>, open: 0, hp: 1 };
  ctx.bus.on('boss:start', () => { fight.from = t; });
  ctx.bus.on('foe:windup', (e) => { if (e.foe.kind === 'sonneur') fight.windups[e.kind] = (fight.windups[e.kind] ?? 0) + 1; });
  const dt = 1 / 60; let t = 0; let cards = 0; const kindle = (p: NightPlace): void => { const [x, z] = HEARTHS[p]; level.interactables = [{ id: 'feu', label: '', position: new THREE.Vector3(ORIGIN[p][0] + x, 0, ORIGIN[p][1] + z), radius: p === 'forge' ? 4.2 : 3 }]; }; if (trip) kindle(spec.place); const legs: { t: number; hp: number; heat: number }[] = []; const fire = new Fireside(ctx, (k) => progress.warmth(k)); if (trip) fire.start(true);
  const post = new THREE.Vector3(); let posted = false; if (stand) { if (!trip) kindle(spec.place); ctx.bus.on('wave:warn', (e) => { const at = stand === 'feu' ? level.interactables[0]!.position : e.from[0]; if (!at) return; post.copy(at); const [cx, cz] = ORIGIN[spec.place], d = Math.hypot(cx - at.x, cz - at.z) || 1; if (stand === 'porte') post.set(at.x + ((cx - at.x) / d) * 9, 0, at.z + ((cz - at.z) / d) * 9); else post.x += 2; post.y = level.heightAt(post.x, post.z); posted = true; }); ctx.bus.on('wave:start', () => { posted = false; }); }
  if (pack === 'lampe') { if (!trip) kindle(spec.place); bag.start(night, true); }
  if (ENV['FEU'] && !trip) { kindle(spec.place); dusk.start(night); }
  if (ENV['ELEVE'] && !trip) { kindle(spec.place); miroir.start(night, spec.hardness); }
  if (ENV['CAPTIF'] && !trip) { kindle(spec.place); rapt.start(night, spec.hardness); }
  const blaze = new Flambee(ctx); if (progress.wood === 0) { if (!trip) kindle(spec.place); blaze.start(true); }
  while (!seen.won && !seen.dead && t < (night === VIGIL_SPEC.index ? 3600 : trip ? 3000 : 1500)) {
    t += dt; clock += dt;
    if (STRUCK && rule && foes.aliveCount() > 3) level.targets?.find((x) => x.enabled)?.struck();
    level.update(dt, t); player.update(dt, t); if (posted) player.position.copy(post); director.update(dt, t); dusk.step(dt); rapt.step(dt); miroir.step(dt); oreille.step(dt); porteur.step(dt); dine(); if (director.parting) director.hasten(); if (ENV['APPEL'] && director.callable === 'vague' && director.wave > 0) director.hasten(); rule?.step(dt, t); bag.step(); if (dared && director.ripe) ring.open(dt); ring.step(dt); director.halted = ring.state !== 'loin'; if (betray && Math.floor(t) !== Math.floor(t - dt)) { const f = foes.list.find((x) => x.alive && x.mild && !x.tag); if (f) { betray--; f.takeHit({ amount: 1, dir: 'left', kind: 'light', source: 'hero', point: f.position.clone(), push: new THREE.Vector3() }); } } mountain.step(dt); blaze.step(dt); if (progress.wood === 0 && !trip) bot.post = blaze.lit && player.hp < progress.stats().maxHp * 0.95 ? level.interactables.find((i) => i.id === 'feu')!.position : null; if (trip) { if (trip.heat !== undefined) { fire.heat = trip.heat; } fire.step(dt); if (ENV['SOIN']) { const at = level.interactables[0]!.position; if (fire.heat < 0.5) bot.post = at; else if (fire.heat > 0.95) bot.post = null; } } foes.update(dt, t); if (ENV['RENFORT']) mate.step(dt, t); progress.update(dt, t); pickups.update(dt, t); bot.step(dt);
    const chief = foes.list.find((f) => f.kind === 'sonneur'); if (chief) { fight.hp = chief.hp / chief.maxHp; if ((chief as unknown as { state: string }).state === 'stagger') fight.open += dt; }
    seen.peak = Math.max(seen.peak, foes.aliveCount());
    while (cards < seen.levels) { const c = bot.choose(progress.draw()); if (c) progress.pick(c); cards++; }
    // Un feu tient : la halte, puis le suivant, sans rien rendre d'autre.
    const onward: NightSpec | null | undefined = seen.won ? spec.leg?.next : null;
    if (onward) {
      legs.push({ t, hp: player.hp / progress.stats().maxHp, heat: fire.heat }); seen.won = false; progress.holdLeg(); rule?.stop(); director.stop(); foes.clear(); pickups.clear();
      if (trip!.halt === 'repos') player.heal(progress.stats().maxHp * restOf(fire.heat)); else if (trip!.halt === 'gestes') progress.study();
      spec = onward; if (REAL && !god) { level = bareLevel(ctx, GROUNDS[spec.place]); level.seal!('seuil', true); }
      const { hp } = player; player.teleport(level.spawn.position, 0); player.hp = hp; player.renew(true); progress.resumeRun(); kindle(spec.place); fire.start(false); director.start(spec); rule = level.rule; rule?.start();
    }
    if (![player.position.x, player.position.z, player.hp].every(Number.isFinite)) throw new Error(`valeur invalide à ${t.toFixed(1)} s`);
  }
  fire.stop(); blaze.stop(); const wave = director.wave; bot.enable(false); player.setControl(false);
  if (ENV['COUPS']) console.log(`COUPS ${hero} ${night} ${JSON.stringify(blows)} ${JSON.stringify(ends)} ${JSON.stringify(pairs)} ${JSON.stringify(brinks)} ${JSON.stringify(waits)} ${JSON.stringify(gazes)}`);
  const report = progress.endRun(seen.won, trip ? TRIP.code : night);
  if (ENV['RENFORT'] && BILAN) console.log('PRISES', news['tient'] ?? 0, mate.left, news['part'] ? 'part' : 'debout'); mate.stop(); ring.stop(); knell.stop(); bag.stop(); dusk.stop(); rapt.stop(); miroir.stop(); oreille.stop(); porteur.stop(); mountain.stop(); director.stop(); foes.clear(); pickups.dispose(); progress.dispose(); player.dispose();
  return { ...seen, legs, fight: { ...fight, time: t - fight.from }, t, wave, report, armes: progress.run.weapons.map((w) => `${w.unique ?? w.id}${w.level}`), dons: progress.run.gifts.map((g) => `${g.id}${g.level}`) };
}

describe('nuit simulée', () => {
  for (const [hero, night] of [['brenna', 1], ['oric', 4], ['sifa', 3], ['brenna', 5]] as const) it(`${hero}, nuit ${night} : va jusqu’à l’aube`, () => {
    const r = play(hero, night, 11 + night, true);
    if (BILAN) console.log(hero, night, r);
    expect(r.won).toBe(true); expect(r.peak).toBeLessThanOrEqual(28); expect(r.levels).toBeGreaterThanOrEqual(5);
    expect(r.report).toMatchObject({ won: true, night }); expect(r.report.kills).toBeGreaterThan(30);
  }, 60_000);
  it('au Poste muet, un Sourd vu d’en haut se rejoint par une rampe, sans pousser contre le rebord', () => {
    const { ctx, foes } = fakeWorld(), level = bareLevel(ctx, GROUNDS.sape), [ox, oz] = ORIGIN.sape; ctx.level = () => level; let player: PlayerSystem;
    const progress = new ProgressImpl(ctx, new MemoryStore()); ctx.stats = () => progress.stats(); ctx.player = () => player;
    player = createPlayer(ctx, new EventTarget() as unknown as HTMLElement); player.setHero('brenna'); player.setCombat(true); player.teleport(new THREE.Vector3(ox, 0, oz - 18.5), 0); player.setControl(true);
    const foe = new FakeFoe(ctx.bus, ox, oz - 9); foe.position.y = -1.7; foes.push(foe); const bot = new Bot({ phase: 'night', ctx } as unknown as Game); bot.enable(true);
    expect(level.lineOfSight(player.eye, foe.position.clone().setY(-0.3))).toBe(true); let t = 0;
    while (!foe.hits.length && t < 25) { t += 1 / 60; clock += 1 / 60; level.update(1 / 60, t); player.update(1 / 60, clock); bot.step(1 / 60); }
    bot.enable(false); player.dispose(); expect(foe.hits.length).toBeGreaterThan(0); expect(player.position.y).toBeCloseTo(-1.7, 1);
  }, 60_000);
  it('un héros mortel peut perdre ou gagner, sans blocage', () => {
    const r = play('brenna', 2, 5, false);
    if (BILAN) console.log(r);
    expect(r.won || r.dead).toBe(true); expect(Object.keys(r.results).length).toBeGreaterThan(1);
    if (r.dead) expect(r.report.hint).toBeTruthy();
  }, 60_000);
  it('le chef joue toutes ses attaques, y compris la masse après le cercle', () => {
    const seen: Record<string, number> = {};
    for (const h of ['sifa', 'oric'] as const) { const r = play(h, 5, 100, true, {}, 220); expect(r.won).toBe(true); expect(r.fight.open).toBeGreaterThan(0); for (const [k, n] of Object.entries(r.fight.windups)) seen[k] = (seen[k] ?? 0) + n; }
    for (const k of ['heavy', 'spin', 'area', 'leap', 'slam']) expect(seen[k] ?? 0, k).toBeGreaterThan(0);
  }, 60_000);
  if (ENV['DEFI']) it('défi du jour', () => {
    for (const h of (['brenna', 'oric', 'sifa', 'ilse'] as const).filter((x) => ENV['DEFI'] === '1' || ENV['DEFI'] === x)) for (let n = 1; n <= 4; n++) {
      const plans = Array.from({ length: 16 }, (_, i) => dailyPlan(20_812 + i)).filter((p) => p.night === n), shop = { trempe: 2, plastron: 2, rivets: 1 };
      const runs = (on: boolean): string => { const l = plans.flatMap((p) => [7, 14].map((s) => play(h, n, s, false, shop, 0, [], on ? p : undefined))); return `${l.filter((r) => r.won).length}/${l.length} ${l.map((r) => `${r.won ? 'G' : 'm'}v${r.wave + 1}`).join(' ')}`; };
      console.log('DEFI', h, n, 'défi', runs(true), '| nue', runs(false), plans.map((p) => JSON.stringify(p.oaths)).join(' '));
    }
  }, 3_000_000);
  if (ENV['MAITRISE']) it('maîtrise', () => {
    const h = ENV['MAITRISE'] as HeroId, pairs = ARTS[h].map((t) => t.arts.map((a) => a.id)), only = ENV['GESTE']?.split(','), nights = (ENV['NUITS'] ?? '3,4').split(',').map(Number);
    const sets: ArtId[][] = [[], ...pairs.flat().map((a) => [a]), pairs.map((p) => p[0]!), pairs.map((p) => p[1]!)];
    for (const arts of sets) {
      if (only && !only.includes(arts.join('+') || 'sans')) continue;
      const l = nights.map((n) => SEEDS.map((s) => play(h, n, s * 7, false, n > 3 ? { trempe: 2, plastron: 2, rivets: 1 } : { trempe: 2, plastron: 1 }, 0, [], undefined, arts)));
      console.log('MAITRISE', h, (arts.join('+') || 'sans').padEnd(24), l.map((r, i) => `n${nights[i]} ${r.filter((x) => x.won).length}/${r.length} vagues ${(r.reduce((k, x) => k + x.wave + (x.won ? 1 : 0), 0) / r.length).toFixed(2)}`).join(' | '), `gestes ${(l.flat().reduce((k, x) => k + x.arts, 0) / l.flat().length).toFixed(1)}`);
    }
  }, 3_000_000);
  if (ENV['VOIE']) it('voies', () => {
    const nights = (ENV['NUITS'] ?? '3,4,5').split(',').map(Number);
    for (const h of (['brenna', 'oric', 'sifa', 'ilse'] as const).filter((x) => ENV['VOIE'] === '1' || ENV['VOIE'] === x)) for (const side of [0, 1] as const) for (const v of [undefined, VOIES[h][side].id]) {
      const arts = ARTS[h].map((t) => t.arts[side].id), l = nights.map((n) => SEEDS.map((s) => play(h, n, s * 7, false, n > 3 ? { trempe: 2, plastron: 2, rivets: 1 } : { trempe: 2, plastron: 1 }, 0, [], undefined, arts, v)));
      console.log('VOIE', h, side, (v ?? 'sans').padEnd(13), l.map((r, i) => `n${nights[i]} ${r.filter((x) => x.won).length}/${r.length} vagues ${(r.reduce((k, x) => k + x.wave + (x.won ? 1 : 0), 0) / r.length).toFixed(2)}`).join(' | '), `gestes ${(l.flat().reduce((k, x) => k + x.arts, 0) / l.flat().length).toFixed(1)}`);
    }
  }, 3_000_000);
  it('expédition : trois feux, une seule partie, sans blocage', () => {
    const r = play('brenna', 0, 3, true, {}, 0, [], undefined, [], undefined, undefined, { turn: 2, halt: 'gestes' }); expect(r.won).toBe(true); expect(r.legs).toHaveLength(2); expect(r.report.trip).toEqual({ held: 3, of: 3 }); expect(r.levels).toBeGreaterThan(8);
  }, 120_000);
  if (ENV['EXPEDITION']) it('expéditions', () => {
    for (const h of (['brenna', 'oric', 'sifa', 'ilse'] as const).filter((x) => ENV['EXPEDITION'] === '1' || ENV['EXPEDITION'] === x)) for (const halt of ['repos', 'gestes', 'fouille'] as const) {
      const l = SEEDS.map((s, i) => play(h, 0, s * 7, false, LAST, 0, [], undefined, [], undefined, undefined, { turn: i, halt, ...(ENV['FEU'] && { heat: Number(ENV['FEU']) }) })), held = (n: number): number => l.filter((r) => r.legs.length + (r.won ? 1 : 0) >= n).length;
      console.log('EXPEDITION', h, halt.padEnd(8), `feux ${held(1)} ${held(2)} ${held(3)} sur ${l.length}`, `minutes ${(l.filter((r) => r.won).reduce((k, r) => k + r.t, 0) / 60 / Math.max(1, held(3))).toFixed(1)}`, `niveau ${(l.reduce((k, r) => k + r.levels + 1, 0) / l.length).toFixed(1)}`, `vie aux haltes ${l.flatMap((r) => r.legs.map((x) => x.hp.toFixed(2))).join(' ')} | feu ${l.flatMap((r) => r.legs.map((x) => x.heat.toFixed(2))).join(' ')}`);
    }
  }, 3_000_000);
  if (ENV['TREMPE']) it('trempes', () => {
    const nights = (ENV['NUITS'] ?? '3,4,5').split(',').map(Number);
    for (const h of (['brenna', 'oric', 'sifa', 'ilse'] as const).filter((x) => ENV['TREMPE'] === '1' || ENV['TREMPE'] === x)) for (const q of [undefined, ...TREMPE_IDS]) {
      const l = nights.map((n) => SEEDS.map((s) => play(h, n, s * 7, false, n > 3 ? { trempe: 2, plastron: 2, rivets: 1 } : { trempe: 2, plastron: 1 }, 0, [], undefined, [], undefined, q)));
      console.log('TREMPE', h, (q ?? 'sans').padEnd(13), l.map((r, i) => `n${nights[i]} ${r.filter((x) => x.won).length}/${r.length} vagues ${(r.reduce((k, x) => k + x.wave + (x.won ? 1 : 0), 0) / r.length).toFixed(2)}`).join(' | '), `gestes ${(l.flat().reduce((k, x) => k + x.arts, 0) / l.flat().length).toFixed(1)}`);
    }
  }, 3_000_000);
  if (VEILLE) it('veille', () => {
    for (const h of (['brenna', 'oric', 'sifa', 'ilse'] as const).filter((x) => ONLY === '1' || ONLY === x)) {
      const l = SEEDS.map((s) => play(h, VIGIL_SPEC.index, s * 7, false, LAST, 0, OATHS));
      console.log('VEILLE', h, l.map((r) => `${r.dead ? 'mort' : 'debout'} v${r.wave + 1} ${Math.round(r.t)}s niv${r.levels + 1} ${JSON.stringify(r.acts)} ${r.report.gold} or ${r.report.shards ?? 0} éclats`).join(' | '));
    }
  }, 3_000_000);
  if (BILAN && !VEILLE) it('duel', () => {
    for (const h of (['brenna', 'oric', 'sifa', 'ilse'] as const).filter((x) => ONLY === '1' || ONLY === x)) {
      const l = Array.from({ length: 12 }, (_, i) => play(h, 5, 100 + i * 7, false, LAST, 220, OATHS));
      console.log('DUEL', h, `${l.filter((r) => r.won).length}/12`, l.map((r) => `${r.won ? 'G' : `m${Math.round(r.fight.hp * 100)}%`} ${Math.round(r.fight.time)}s ouv${r.fight.open.toFixed(1)}`).join(' | '), JSON.stringify(l[0]!.fight.windups), 'niv', l[0]!.levels + 1);
    }
  }, 3_000_000);
  if (BILAN && !VEILLE) it('équilibre', () => {
    // Achats plausibles avec l'or des nuits précédentes.
    const shop: Record<string, number>[] = [{}, { trempe: 1 }, { trempe: 2, plastron: 1 }, { trempe: 2, plastron: 2, rivets: 1 }, LAST];
    for (const h of (['brenna', 'oric', 'sifa', 'ilse'] as const).filter((x) => ONLY === '1' || ONLY === x)) for (let n = 1; n <= 5; n++) {
      if (ENV['NUITS'] && !ENV['NUITS'].split(',').includes(String(n))) continue;
      const l = SEEDS.map((s) => play(h, n, s * 7, false, shop[n - 1], 0, OATHS));
      console.log('TOTAL', h, n, `${l.filter((r) => r.won).length}/${l.length}`, `reçu ${Math.round(l.reduce((k, r) => k + r.hurt, 0) / l.length)}`, `${Math.round(l.reduce((k, r) => k + r.t, 0) / l.length)}s`);
      console.log(h, n, l.map((r) => `${r.won ? 'GAGNE' : 'mort'} v${r.wave + 1} ${Math.round(r.t)}s niv${r.levels + 1} élan${r.tier} ${JSON.stringify({ ...r.results, ...r.acts })}`).join(' | '));
    }
  }, 3_000_000);
});

describe('affichage en jeu', () => {
  type Hud = import('../src/ui/hud').Hud;
  /** Vrai HUD sur un faux DOM ; `size` : fenêtre, et panneau du guide tel que la feuille de style l'y pose. */
  async function stage(quests: Partial<QuestView>[] = [], [w, tall] = [1440, 900]) {
    vi.resetModules();
    const rem = Math.min(40, Math.max(14, Math.min(w * 0.0125, tall * 0.02222))), win = Object.assign(new EventTarget(), { innerWidth: w, innerHeight: tall, matchMedia: () => ({ matches: true }), localStorage: new MemoryStore() });
    vi.stubGlobal('window', win); vi.stubGlobal('document', Object.assign(fakeDocument(), { documentElement: {} })); vi.stubGlobal('getComputedStyle', () => ({ fontSize: `${rem}px` }));
    const { ctx, foes } = fakeWorld(), list = quests as QuestView[], read = vi.fn(() => list), said: string[] = [];
    Object.assign(ctx.player(), { guard: { up: false, dir: 'up', since: 0 }, skill: { cooldown: 0, active: 0 }, draw: 0, exhausted: false }); Object.assign(ctx.camera, { fov: 80, aspect: w / tall }); ctx.camera.updateProjectionMatrix();
    const progress = { run: { level: 1, xp: 0, xpNext: 4, weapons: [], gifts: [] }, profile: { gold: 12, shards: 3, seenGuide: false }, quests: read, save: () => undefined } as unknown as Progress;
    const { Hud } = await import('../src/ui/hud'), hud: Hud = new Hud(ctx, progress, (t) => said.push(t)), el = hud.el as unknown as El;
    const box = { offsetLeft: 2 * rem, offsetTop: 0.34 * tall, offsetWidth: 21 * rem, offsetHeight: 7.6 * rem }; Object.assign(hud.guide.el, box);
    return { ctx, foes, hud, progress, list, read, rem, win, el, q: (s: string): El => el.querySelector(s)!, go: (s: number): void => { for (let i = Math.round(s * 60); i > 0; i--) hud.update(1 / 60); } };
  }
  const quest = (npc: NpcId, state: QuestView['state']): Partial<QuestView> => ({ id: `${npc}_1`, npc, state, title: 't', goalText: 'g', count: 0, goal: 1 });

  it('G : du répit à l’annonce, jamais en combat, sans clignoter quand la suite est immédiate', async () => {
    const { ctx, hud, q, go } = await stage(), { bus } = ctx, on = (): boolean => q('.wave-call').classes.includes('on'), warn = { gates: [], from: [], time: 4 };
    hud.setPlace('forge'); bus.emit('night:start', { name: 'N', intro: 'I' }); go(0.2); expect(on()).toBe(false); go(0.2); expect(on()).toBe(true); expect(q('.wave-call').textContent).toBe('G : appeler la vague');
    bus.emit('wave:warn', warn); expect(on()).toBe(false); go(1); bus.emit('wave:start', { index: 0, total: 2, title: 'T', line: 'L' }); go(3); expect(on()).toBe(false);
    bus.emit('wave:end', { index: 0 }); go(0.5); expect(on()).toBe(true); expect(q('.wave-call').textContent).toBe(`G : appeler la vague, +${PACE.callGold} or`);
    bus.emit('wave:warn', warn); bus.emit('wave:start', { index: 1, total: 2, title: 'T', line: 'L' }); go(1);
    bus.emit('wave:end', { index: 1 }); go(1 / 60); bus.emit('wave:warn', warn); go(2); expect(on()).toBe(false);
    bus.emit('wave:end', { index: 1 }); bus.emit('night:dawn', {}); go(2); expect(on()).toBe(false);
  });
  it('G en pleine vague : une seconde de calme, puis la ligne ; elle ne touche pas à celle du répit', async () => {
    const { ctx, hud, q, go } = await stage(), { bus } = ctx, line = (): string | null => { const c = q('.wave-call'); return c.classes.includes('on') ? `${c.classes.includes('in-wave') ? 'vague' : 'répit'} : ${c.textContent}` : null; };
    const suite = 'vague : G : faire venir la suite'; hud.setPlace('forge'); bus.emit('night:start', { name: 'N', intro: 'I' }); bus.emit('wave:start', { index: 0, total: 2, title: 'T', line: 'L' });
    hud.callNext(true); go(0.9); expect(line()).toBeNull(); go(0.2); expect(line()).toBe(suite); hud.callNext(false); expect(line()).toBeNull(); go(3); expect(line()).toBeNull();
    // Le calme se recompte à chaque fois : pas de clignotement.
    for (let i = 0; i < 5; i++) { hud.callNext(true); go(0.8); expect(line()).toBeNull(); hud.callNext(false); go(0.1); }
    for (const end of [() => bus.emit('player:death', { by: null }), () => bus.emit('night:dawn', {}), () => bus.emit('boss:start', { foe: new FakeFoe(bus, 0, 0), name: 'V' })]) { hud.callNext(true); go(1.1); expect(line()).toBe(suite); end(); expect(line()).toBeNull(); go(2); expect(line()).toBeNull(); hud.callNext(false); }
    bus.emit('wave:end', { index: 5 }); bus.emit('night:recall', { state: 'offre', title: 'Ils s’en vont', line: 'x' }); go(0.4); expect(line()).toBe('répit : G : les rappeler'); bus.emit('night:dawn', {}); go(0.4); expect(line()).toBeNull();
    bus.emit('wave:end', { index: 0 }); hud.callNext(false); go(0.4); expect(line()).toBe(`répit : G : appeler la vague, +${PACE.callGold} or`);
    const st = ctx.stats(); ctx.stats = () => ({ ...st, attente: 'appel' }); bus.emit('wave:end', { index: 0 }); go(0.4); expect(line()).toBe('répit : G : appeler la vague');
  });
  it('village : à rendre d’abord, puis les demandes, deux lignes, sans relire les quêtes à chaque image', async () => {
    const w = await stage([quest('maud', 'offerte'), quest('anselin', 'offerte'), quest('lise', 'prete'), quest('tobin', 'active')]), { hud, el, go, ctx } = w;
    const lines = (): string[] => el.querySelectorAll('.errand').filter((k) => k.classes.includes('on')).map((k) => k.textContent);
    hud.setPlace('village'); go(1); expect(lines()).toEqual(['À rendre : Lise, au tableau', 'Maud a quelque chose à vous demander', 'J : journal']); expect(w.read).toHaveBeenCalledOnce();
    w.list.splice(0, 4, quest('maud', 'active') as QuestView, quest('anselin', 'offerte') as QuestView); go(1); expect(w.read).toHaveBeenCalledOnce();
    ctx.bus.emit('quest:accepted', { id: 'maud_1', title: 't' }); go(1); expect(lines()).toEqual(['Le père Anselin a quelque chose à vous demander', 'J : journal']);
    // Le journal s'ouvre ; la touche ou le clic qui le ferme suffit à le savoir lu.
    const root: { dataset: Record<string, string> } = { dataset: { screen: 'play' } }; Object.assign(q0(w.q('.errands')).parentElement, { parentElement: root });
    w.win.dispatchEvent(new Event('keydown')); go(0.1); expect(lines()).toContain('J : journal');
    root.dataset['screen'] = 'journal'; w.win.dispatchEvent(new Event('keydown')); go(0.1); expect(lines()).not.toContain('J : journal');
    w.read.mockClear(); hud.setPlace('forge'); hud.setPlace('village'); go(1); expect(w.read).toHaveBeenCalledOnce();
  });
  it('avant la toute première nuit, une ligne dit par où partir à pied ; plus jamais ensuite', async () => {
    const line = 'Au-delà du grand feu, le portail : l’arène est au bout du chemin, à pied';
    for (const [nightsWon, seenGuide, told] of [[0, false, true], [0, true, false], [1, false, false]] as const) {
      const w = await stage([quest('maud', 'offerte')]); Object.assign(w.progress.profile, { nightsWon, seenGuide }); w.hud.setPlace('village'); w.go(1);
      const lines = w.el.querySelectorAll('.errand').filter((k) => k.classes.includes('on')).map((k) => k.textContent); expect(lines.includes(line)).toBe(told); expect(lines).toContain('Maud a quelque chose à vous demander');
    }
  });
  const q0 = (e: El): { parentElement: object } => { const p = e as unknown as { parentElement: object }; p.parentElement = {}; return p; };
  it('en route, un Sourd dans le dos s’annonce et les dégâts se lisent ; ni vagues, ni arsenal', async () => {
    const { ctx, hud, el, go } = await stage(), { bus } = ctx, foe = new FakeFoe(bus, 0, 6), lit = (sel: string): number => el.querySelectorAll(sel).filter((k) => k.style['opacity'] === '1').length;
    ctx.settings.damageNumbers = true; hud.setPlace('chemin'); hud.setRoad(true); expect(el.classes).toContain('is-road'); expect(el.classes).not.toContain('is-night');
    bus.emit('foe:windup', { foe, dir: 'left', kind: 'light', time: 0.6 } as never); go(0.1); expect(lit('.chev')).toBe(1); go(1); expect(lit('.chev')).toBe(0);
    bus.emit('foe:hit', { foe, amount: 12, source: 'hero', point: new THREE.Vector3(0, 1.4, -3) } as never); go(0.1); expect(el.querySelector('.numbers')!.textContent).toContain('12'); go(1); expect(lit('.numbers')).toBe(0);
    // La feuille de style cache par défaut : la route doit figurer dans la bonne exception.
    const css: string = readFileSync('src/ui/styles/hud.css', 'utf8'), rule = (k: string): string => css.split('\n').flatMap((l) => l.split(', .lf')).find((l) => l.includes(':not(') && l.includes(k))!;
    for (const k of ['.vitals', '.chevrons', '.numbers']) expect(rule(k), k).toContain('.is-road'); for (const k of ['.kit', '.wave', '.guide']) expect(rule(k), k).not.toContain('.is-road');
  });
  it('phrases des quatre personnages', () => {
    const all = (s: QuestView['state']): string[] => errands((['maud', 'anselin', 'lise', 'tobin'] as const).map((n) => quest(n, s) as QuestView), 9);
    expect(all('prete')).toEqual(['À rendre : Maud, à la forge', 'À rendre : Père Anselin, près du chariot', 'À rendre : Lise, au tableau', 'À rendre : Tobin, près du foyer']);
    expect(all('offerte')[1]).toBe('Le père Anselin a quelque chose à vous demander'); expect(all('active')).toEqual([]);
  });
  it('invite E : dit ce qu’attend le personnage, et change quand la quête change', async () => {
    const { ctx, hud, q, list } = await stage([quest('maud', 'prete'), quest('lise', 'offerte')]); hud.setPlace('village');
    const near = (id: string, label: string): string => { ctx.bus.emit('interact:near', { id, label }); return q('.prompt').querySelectorAll('span')[0]!.textContent; };
    expect(near('lise', 'Consulter')).toBe('Consulter, une demande pour vous'); expect(near('puits', 'Boire')).toBe('Boire'); expect(near('tobin', 'Écouter Tobin')).toBe('Écouter Tobin');
    expect(near('maud', 'Parler à Maud')).toBe('Parler à Maud, quête à rendre'); list[0] = quest('maud', 'faite') as QuestView; ctx.bus.emit('quest:claimed', { id: 'maud_1', title: 't', reward: '' });
    expect(q('.prompt').textContent).toBe('EParler à Maud');
  });
  it.each([[1024, 768], [1440, 900]])('à %i×%i, aucune marque ne couvre le guide', async (w, tall) => {
    const { ctx, hud, foes, el, go, rem } = await stage([], [w, tall]); hud.setPlace('forge'); ctx.bus.emit('night:start', { name: 'N', intro: 'I' }); go(0.1);
    const b = hud.guide.box; expect(hud.guide.shown).toBe(true); expect(b.right).toBeCloseTo(23 * rem); ctx.camera.position.set(0, 1.65, 0);
    const foe = Object.assign(new FakeFoe(ctx.bus, 0, 0), { finishable: true, elite: null as string | null }); foes.push(foe);
    const mark = (): { on: boolean; x: number; y: number } => { hud.update(0); const m = el.querySelectorAll('.mark-f')[0]!, [, x, y] = /translate\((-?[\d.]+)px,(-?[\d.]+)px/.exec(String(m.style['transform'])) ?? []; return { on: m.style['opacity'] === '1', x: Number(x), y: Number(y) }; };
    let moved = 0, hidden = 0, free = 0;
    for (let x = -7; x <= 5; x += 0.25) for (const z of [-2, -3.5, -5]) for (const kill of [true, false]) {
      foe.position.set(x, 0, z); foe.finishable = kill; foe.elite = kill ? null : 'ardent'; const v = foe.position.clone().setY(foe.height + 0.22); ctx.camera.updateMatrixWorld(); v.project(ctx.camera);
      if (foe.position.length() > 8 || Math.abs(v.x) >= 0.94 || Math.abs(v.y) >= 0.94) continue;
      const m = mark(), sx = (v.x * 0.5 + 0.5) * w; if (!m.on) { expect(kill).toBe(false); hidden++; continue; }
      const half = (kill ? 2.4 : 2.6) * rem, high = (kill ? 3.6 : 1.5) * rem;
      expect(m.x - half >= b.right || m.x + half <= b.left || m.y <= b.top || m.y - high >= b.bottom, `${x} ${z} ${kill}`).toBe(true);
      if (Math.abs(m.x - sx) > 0.2) { expect(m.x).toBeCloseTo(b.right + 3 * rem, 0); moved++; } else free++;
    }
    expect(moved).toBeGreaterThan(0); expect(hidden).toBeGreaterThan(0); expect(free).toBeGreaterThan(20);
  });
});
