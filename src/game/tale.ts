/** Ce que les rencontres du chemin ont laissé : quêtes uniques, ronde du jour. Une partie n'en garde qu'une version, celle que l'on a choisie. */
import type { Works } from '../core/works';
import { cleanBond, type Bond } from './lien';
import { cleanWorks, workLines } from './ouvrages';
import { caseLine, cleanCase, type Inquiry } from './enquete';
import { isConviction } from './conviction';
import { cleanPupil, pupilLine, type Pupil } from './apprenti';
import { cleanIce, iceLine, type Ice } from './gel';
import { bellLine, cleanBell, type Peal } from './clarine';
import { cleanHark, harkLine, type Hark } from './ecoute';
import { cleanStorm, stormLine, type Storm } from './tourmente';
import { cleanFollow, followLine, type Follow } from './suivi';
import { captiveLine, cleanCaptive, type Captive } from './captif';
import { cleanGloom, gloomLine, type Gloom } from './eteint';
import { cleanStray, strayLine, type Stray } from './petits';
import { cleanPack, packLine, type Pack } from './sac';
import { cleanDream, dreamLine, type Dream } from './marcheur';
import { cleanKneel, kneelLine, type Kneel } from './genou';
import { circleLine, cleanCircle, type Circle } from './cercle';
import { cleanRecall, recallLine, type Recall } from './rappel';
import { cleanMeeting, meetLine, type Meeting } from './rendezvous';
import { cleanCrow, crowLine, type Crow } from './corneille';
import { cleanSuie, suieLine, type Suie } from './suie';
import { cleanCouncil, councilLine, type Council } from './conseil';
import { cleanSlide, slideLine, type Slide } from './eboulis';
import { cleanEmbers, emberLine, type Embers } from './braises';
import { alarmLine, cleanAlarm, type Alarm } from './alarme';
import { blazeLine, cleanBlaze, type Blaze } from './brasier';
import { cleanGrudge, grudgeLine } from './revanche';
import { cleanWatch, watchLine, type Watch } from './guetteur';
import { cleanRaid, raidLine, type Raid } from './pillards';
import { cleanLamps, lampLine, type Lamps } from './lampes';
import { isName, KNOWN, RENOWN, type NameId } from './noms';
import type { ConvictionId, ArmId, FolkId, Grudge, HeroId, Matters, TaleLine, TraitId } from '../core/types';
import { LETTERS, type Mail, type Post } from './lettres';
import { OWN, type Owns } from './propre';
import { cleanDebt, debtLine, type Debt } from './dette';
import { cleanLogis, HOUSE_NAME, TENANT, type Logis } from './logis';
import { cleanConte, type ConteTale } from './contes';
import { cleanPact, type Pact } from './pacte';
import { cleanRelay, type Relay } from './releve';
import { cleanRestes, closed, pileLines, type Restes } from './restes';

/** Issue de la rencontre d'Aubin : 0 le cuir, 1 la résine, 2 sa lance. `turn` : le tour où l'on a choisi. `thanked` : il a tenu parole. */
export interface AubinTale { did: 0 | 1 | 2; turn: number; thanked?: true }
export type RoundId = 'cairns' | 'compter' | 'menage';
/** Ronde acceptée. `lit` : cairns rallumés. `over` : finie, ou manquée. */
export interface Round { id: RoundId; turn: number; lit: number[]; over?: 'tenue' | 'manquee' }
/** L'homme sans masque. `did` : 0 le portail, 1 le chemin, 2 la mine. `lead` : tour pour lequel il écarte les dormeurs. */
export interface Doux { step: 'epargne' | 'dit' | 'abattu'; did?: 0 | 1 | 2; turn: number; lead?: number; /** Dernier tour où il est monté près du héros. */ avec?: number; /** Nuits tenues à ses côtés. */ tenues?: number; /** Fois où il est tombé ; à la seconde, il ne se relève pas. */ chutes?: 1 | 2 }
/** Ce qu'il prend pour une mesure rendue. */
export const SWAP = 2;
/** Nuits tenues avant qu'il se montre. */
export const DOUX_FROM = 2;
/** Peut-il entrer cette nuit ? La première fois, tant que rien n'est joué ; redescendu, un tour sur deux. */
export const guestDue = (d: Doux | undefined, won: number, turn: number): boolean => (!d ? won >= DOUX_FROM : d.avec !== turn && d.chutes !== 2 && d.step === 'dit' && d.did === 2 && turn > d.turn && (turn - d.turn) % 2 === 1);
/** `won` : nuits tenues avant qu'il propose de monter ; puis combien de tours il attend, et combien s'il est blessé. */
export const SIDE = { won: 3, rest: 2, hurt: 4 } as const;
/** Propose-t-il de tenir une nuit près du héros ? */
export const sideDue = (d: Doux | undefined, won: number, turn: number): boolean => d?.step === 'dit' && d.chutes !== 2 && won >= SIDE.won && turn - d.turn >= SIDE.rest && turn - (d.avec ?? -SIDE.hurt) >= (d.chutes ? SIDE.hurt : SIDE.rest);
/** Ce qu'il laisse près du feu, à chaque passage. */
export const LEAVES: readonly Partial<Matters>[] = [{ fer: 2 }, { resine: 2 }, { cuir: 2 }];
export interface Tale { /** Dernier côté annoncé au héros. */ penche?: ConvictionId; /** Celui qui regardait. */ eleve?: Pupil; /** Le puits pris par la glace. */ gel?: Ice; /** Les Sourds arrêtés en pleine vague. */ ecoute?: Hark; /** La cloche qui marchait. */ clarine?: Peal; /** La neige refermée sur le chemin. */ tourmente?: Storm; /** Celui qui suivait, au retour. */ suivi?: Follow; /** Hughes, emmené en pleine vague. */ captif?: Captive; /** Deux pistes dans la neige, un matin. */ petits?: Stray; /** Le feu de veille, tombé en pleine vague. */ feu?: Gloom; /** La besace d'un veilleur. */ sac?: Pack; /** Quelqu'un marche en dormant. */ marcheur?: Dream; /** Vorgar à genoux. */ genou?: Kneel; /** Le bois sec, et les cailloux de chacun. */ conseil?: Council; /** Les coups sous les pierres. */ eboulis?: Slide; /** Le Sourd qui voulait le héros seul. */ cercle?: Circle; /** Services rendus, et la parole reçue. */ lien?: Bond; /** Les Sourds au village. */ alarme?: Alarm; /** La revanche d'un champion. */ revanche?: Grudge; /** Le guetteur à la lanterne. */ guetteur?: Watch; /** Ce que l'on a bâti dans les arènes. */ ouvrages?: Works; /** Le feu des veilleurs. */ braises?: Embers; /** Le feu au village. */ brasier?: Blaze; /** Les deux pillards. */ pillards?: Raid; /** Le chien de Tobin. */ suie?: Suie; /** La corneille voleuse. */ corneille?: Crow; /** Le rendez-vous au puits. */ billet?: Meeting; /** La vague de trop. */ rappel?: Recall; /** La caisse des avis. */ enquete?: Inquiry; /** Le soir des deux lampes. */ lampes?: Lamps; /** Celui qui garde l'arme de chaque héros. */ dette?: Partial<Record<HeroId, Debt>>; /** La maison de l'entrée. */ logis?: Logis; /** La quête de cet hiver-là. */ conte?: ConteTale; /** La lettre d'un autre hiver, et ce que l'on y a répondu. */ pacte?: Pact; /** Dernier héros croisé sur le chemin. */ releve?: Relay; /** Pioches et masques laissés au bord du chemin. */ restes?: Restes; doux?: Doux; /** Nom reçu à la veillée, par héros. */ noms?: Partial<Record<HeroId, NameId>>; aubin?: AubinTale; /** 0 brisé, 1 tourné vers la vallée, 2 gardé. */ masque?: 0 | 1 | 2; round?: Round; /** Quête propre à chaque héros. */ propre?: Owns; /** Lettres prises, par destinataire. */ lettres?: Mail }

/** Ce que chaque issue apprend au héros. */
export const LEFT: Readonly<Record<'aubin' | 'masque', readonly [TraitId, TraitId, TraitId]>> = { aubin: ['pas_de_guet', 'sang_froid', 'dos_tourne'], masque: ['fer_brise', 'face_vallee', 'masque_garde'] };
export const AUBIN_NEED = { cuir: 2, resine: 2 } as const, AUBIN_ARM: ArmId = 'arme_longue', AUBIN_PACK: Matters = { fer: 3, cuir: 2, resine: 2 };

interface RoundDef { title: string; /** Ce que l'on répond pour la prendre. */ say: string; brief: string; goalText: string; got: Partial<Matters>; gold: number }
export const ROUNDS: Readonly<Record<RoundId, RoundDef>> = {
  cairns: { title: 'La ronde des cairns', say: 'Rallumer les cairns', brief: 'Il y en a trois le long du chemin. Un lumignon au pied de chacun, et ceux qui montent sauront où poser les yeux.', goalText: 'Planter un lumignon au pied des trois cairns du chemin.', got: { resine: 1 }, gold: 12 },
  compter: { title: 'Compter ceux qui dorment', say: 'Aller les compter, sans bruit', brief: 'Approchez à cinq pas, sans en réveiller un, le temps de les compter. Moi, je n’ai plus le pied pour ça.', goalText: 'S’arrêter à cinq pas des Sourds du chemin sans en réveiller un.', got: { cuir: 2, resine: 2 }, gold: 0 },
  menage: { title: 'Faire le ménage', say: 'Ne pas en laisser un debout', brief: 'Tous ceux qui barrent la route. Je n’aime pas demander ça. Je l’aurais fait.', goalText: 'Abattre tous les Sourds qui barrent le chemin.', got: { fer: 4 }, gold: 0 },
};
export const CAIRN_COUNT = 3;
/** Deux rondes au choix ; sans Sourds sur la route, il ne reste que les cairns. */
export const roundsOf = (turn: number, foes: boolean): RoundId[] => (foes ? [(['cairns', 'menage', 'compter'] as const)[turn % 3]!, (['compter', 'cairns', 'menage'] as const)[turn % 3]!] : ['cairns']);

const AUBIN_TOLD = ['Vous lui avez bandé la jambe avec votre cuir.', 'Vous lui avez laissé de quoi faire un feu.', 'Vous avez pris le fer de sa lance. On ne l’a pas revu sur le chemin.'] as const;
const DOUX_TOLD = ['Il trie la matière sous la dernière lanterne, et ne passe pas les portes.', 'Il garde le chemin, et connaît ceux qui y dorment.', 'Il est redescendu en chercher d’autres. Il repasse parfois se chauffer au feu.'] as const;
const MASK_TOLD = ['Vous l’avez brisé.', 'Vous l’avez tourné vers la vallée.', 'Vous l’avez gardé.'] as const;
/** Pour le journal, la ronde d'abord. Ce qu'on n'a pas encore rencontré n'est jamais annoncé. */
export function taleLines(t: Tale, turn: number, hero: HeroId, lot = 0): TaleLine[] {
  const out: TaleLine[] = [], { round, aubin, masque } = t;
  const nom = t.noms?.[hero]; if (nom) out.push({ title: 'Ils connaissent votre nom', text: closed(t.restes) ? 'Plus aucun ne s’arrête devant vous.' : KNOWN[RENOWN[nom]].told, state: 'unique' });
  if (round && round.turn === turn) { const d = ROUNDS[round.id]; out.push({ title: d.title, text: round.id === 'cairns' && !round.over ? [d.goalText, `${round.lit.length} sur ${CAIRN_COUNT}.`].join(' ') : d.goalText, state: round.over ?? 'encours' }); }
  const own = t.propre?.[hero], d = OWN[hero];
  if (own) out.push(own.step === 'dit' ? { title: d.title, text: d.answers[own.did ?? 0].told, state: 'unique' } : { title: d.title, text: own.step === 'promis' ? d.goalText : 'La nuit est faite. Retournez voir, sur le chemin.', state: 'encours' });
  for (const l of LETTERS) { const s = t.lettres?.[l.who]; if (s === 'fermee' || s === 'ouverte') out.push({ title: s === 'fermee' ? 'Une lettre cachetée, à remettre' : 'Une lettre ouverte, à remettre', text: l.to, state: 'encours' }); }
  if (aubin) out.push({ title: 'Aubin, garde de la descente', text: AUBIN_TOLD[aubin.did], state: 'unique' });
  const { doux } = t; if (doux) out.push({ title: 'Les mains vides', text: t.logis?.who === 'mathurin' ? 'Il a fini par passer les portes.' : doux.step === 'abattu' ? 'Il n’avait pas levé la main. Vous, si.' : doux.step === 'epargne' ? 'Vous l’avez laissé se chauffer. Il attend sur le chemin.' : doux.chutes === 2 ? 'Il est monté avec vous une fois de trop.' : doux.chutes ? 'Il est tombé une fois près de vous. Il ne se relèverait pas d’une autre.' : doux.tenues ? 'Il monte parfois au feu, avec vous. Il ne frappe pas, il retient.' : DOUX_TOLD[doux.did ?? 0], state: doux.step === 'epargne' ? 'encours' : 'unique' });
  const owed = debtLine(t.dette?.[hero]); if (owed) out.push(owed);
  if (t.logis) out.push({ title: HOUSE_NAME, text: TENANT[t.logis.who].told, state: 'unique' });
  out.push(...pileLines(t.restes));
  const meet = meetLine(t.billet, lot); if (meet) out.push(meet);
  const back = recallLine(t.rappel, lot); if (back) out.push(back);
  const circle = circleLine(t.cercle); if (circle) out.push(circle);
  const pack = packLine(t.sac); if (pack) out.push(pack);
  const ice = iceLine(t.gel); if (ice) out.push(ice);
  const hark = harkLine(t.ecoute); if (hark) out.push(hark); const peal = bellLine(t.clarine); if (peal) out.push(peal);
  const storm = stormLine(t.tourmente); if (storm) out.push(storm);
  const trail = followLine(t.suivi); if (trail) out.push(trail);
  const pupil = pupilLine(t.eleve); if (pupil) out.push(pupil);
  const captive = captiveLine(t.captif); if (captive) out.push(captive);
  const gloom = gloomLine(t.feu); if (gloom) out.push(gloom);
  const stray = strayLine(t.petits); if (stray) out.push(stray);
  const dream = dreamLine(t.marcheur, lot); if (dream) out.push(dream);
  const knee = kneelLine(t.genou); if (knee) out.push(knee);
  const theft = caseLine(t.enquete, lot); if (theft) out.push(theft);
  const crow = crowLine(t.corneille); if (crow) out.push(crow);
  const dog = suieLine(t.suie); if (dog) out.push(dog);
  const again = grudgeLine(t.revanche); if (again) out.push(again);
  const watch = watchLine(t.guetteur); if (watch) out.push(watch);
  const raid = raidLine(t.pillards); if (raid) out.push(raid);
  const blaze = blazeLine(t.brasier); if (blaze) out.push(blaze);
  const alarm = alarmLine(t.alarme); if (alarm) out.push(alarm);
  const vote = councilLine(t.conseil); if (vote) out.push(vote);
  const slide = slideLine(t.eboulis); if (slide) out.push(slide);
  const embers = emberLine(t.braises); if (embers) out.push(embers);
  const lamps = lampLine(t.lampes); if (lamps) out.push(lamps);
  out.push(...workLines(t.ouvrages));
  if (masque !== undefined) out.push({ title: 'Le masque ôté', text: MASK_TOLD[masque], state: 'unique' });
  return out;
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const third = (v: unknown): v is 0 | 1 | 2 => v === 0 || v === 1 || v === 2;
const turnOf = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? Math.min(1e6, Math.max(0, Math.floor(v))) : 0);
const POSTS: readonly Post[] = ['fermee', 'ouverte', 'remise', 'lue'];
export function cleanTale(v: unknown): Tale {
  const out: Tale = {}; if (!isObj(v)) return out;
  if (isObj(v.aubin) && third(v.aubin.did)) out.aubin = { did: v.aubin.did, turn: turnOf(v.aubin.turn), ...(v.aubin.thanked === true ? { thanked: true as const } : {}) };
  if (third(v.masque)) out.masque = v.masque;
  const corneille = cleanCrow(v.corneille); if (corneille) out.corneille = corneille;
  const suie = cleanSuie(v.suie); if (suie) out.suie = suie;
  const revanche = cleanGrudge(v.revanche); if (revanche) out.revanche = revanche;
  const guetteur = cleanWatch(v.guetteur); if (guetteur) out.guetteur = guetteur;
  const pillards = cleanRaid(v.pillards); if (pillards) out.pillards = pillards;
  const brasier = cleanBlaze(v.brasier); if (brasier) out.brasier = brasier;
  const lien = cleanBond(v.lien); if (lien) out.lien = lien;
  const alarme = cleanAlarm(v.alarme); if (alarme) out.alarme = alarme;
  const conseil = cleanCouncil(v.conseil); if (conseil) out.conseil = conseil;
  const eboulis = cleanSlide(v.eboulis); if (eboulis) out.eboulis = eboulis;
  const braises = cleanEmbers(v.braises); if (braises) out.braises = braises;
  const ouvrages = cleanWorks(v.ouvrages); if (ouvrages) out.ouvrages = ouvrages;
  const lampes = cleanLamps(v.lampes); if (lampes) out.lampes = lampes;
  const billet = cleanMeeting(v.billet); if (billet) out.billet = billet;
  const rappel = cleanRecall(v.rappel); if (rappel) out.rappel = rappel;
  const cercle = cleanCircle(v.cercle); if (cercle) out.cercle = cercle;
  const sac = cleanPack(v.sac); if (sac) out.sac = sac;
  if (isConviction(v.penche)) out.penche = v.penche;
  const gel = cleanIce(v.gel); if (gel) out.gel = gel;
  const ecoute = cleanHark(v.ecoute); if (ecoute) out.ecoute = ecoute; const clarine = cleanBell(v.clarine); if (clarine) out.clarine = clarine;
  const tourmente = cleanStorm(v.tourmente); if (tourmente) out.tourmente = tourmente;
  const suivi = cleanFollow(v.suivi); if (suivi) out.suivi = suivi;
  const eleve = cleanPupil(v.eleve); if (eleve) out.eleve = eleve;
  const captif = cleanCaptive(v.captif); if (captif) out.captif = captif;
  const feu = cleanGloom(v.feu); if (feu) out.feu = feu;
  const petits = cleanStray(v.petits); if (petits) out.petits = petits;
  const marcheur = cleanDream(v.marcheur); if (marcheur) out.marcheur = marcheur;
  const genou = cleanKneel(v.genou); if (genou) out.genou = genou;
  const enquete = cleanCase(v.enquete); if (enquete) out.enquete = enquete;
  const releve = cleanRelay(v.releve); if (releve) out.releve = releve;
  const conte = cleanConte(v.conte); if (conte) out.conte = conte;
  const pacte = cleanPact(v.pacte); if (pacte) out.pacte = pacte;
  const logis = cleanLogis(v.logis); if (logis) out.logis = logis;
  const restes = cleanRestes(v.restes); if (restes) out.restes = restes;
  if (isObj(v.doux)) {
    const { step, did, lead, avec, tenues, chutes } = v.doux, turn = turnOf(v.doux.turn);
    if (step === 'epargne' || step === 'abattu') out.doux = { step, turn }; else if (step === 'dit' && third(did)) out.doux = { step, did, turn, ...(lead !== undefined ? { lead: turnOf(lead) } : {}), ...(avec !== undefined ? { avec: turnOf(avec) } : {}), ...(turnOf(tenues) ? { tenues: turnOf(tenues) } : {}), ...(chutes === 1 || chutes === 2 ? { chutes } : {}) };
  }
  if (isObj(v.dette)) for (const h of Object.keys(OWN) as HeroId[]) { const d = cleanDebt(v.dette[h]); if (d) (out.dette ??= {})[h] = d; }
  if (isObj(v.noms)) for (const h of Object.keys(OWN) as HeroId[]) { const n = v.noms[h]; if (isName(n)) (out.noms ??= {})[h] = n; }
  if (isObj(v.propre)) for (const h of Object.keys(OWN) as HeroId[]) {
    const o = v.propre[h]; if (!isObj(o)) continue;
    if (o.step === 'promis' || o.step === 'tenu') (out.propre ??= {})[h] = { step: o.step };
    else if (o.step === 'dit' && (o.did === 0 || o.did === 1)) (out.propre ??= {})[h] = { step: 'dit', did: o.did, ...(o.said === true ? { said: true as const } : {}) };
  }
  if (isObj(v.lettres)) for (const { who } of LETTERS) { const s = v.lettres[who]; if (POSTS.includes(s as Post)) (out.lettres ??= {})[who as FolkId] = s as Post; }
  if (isObj(v.round) && typeof v.round.id === 'string' && Object.hasOwn(ROUNDS, v.round.id)) {
    const { lit, over } = v.round;
    out.round = { id: v.round.id as RoundId, turn: turnOf(v.round.turn), lit: Array.isArray(lit) ? [0, 1, 2].filter((i) => lit.includes(i)) : [], ...(over === 'tenue' || over === 'manquee' ? { over } : {}) };
  }
  return out;
}
