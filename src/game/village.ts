/** Interactions de Val-Tison : qui parle, et quel écran s'ouvre. */
import type * as THREE from 'three';
import type { TourWhen, Ctx, FolkId, NpcId, QuestView, Ui, FoeKind } from '../core/types';
import { NIGHTS, VIGIL_SPEC } from '../foes/nights';
import { CURIO_SHRUG, curioById, priceFor } from './curios';
import { MARKS_LEFT, MEND, MENDS, REBOUTEUSE, type Way } from './cicatrices';
import { COUNCIL, VOTE, VOTERS, type Wood } from './conseil';
import { CASE, CLUES, hushed, isSuspect, PEOPLE, type Suspect } from './enquete';
import { bonusText, CHEST_GEAR, gearById } from './economy';
import { CHOICES, isChoice } from './choices';
import { BENCH_LINES, DOG_LINES, RISEN_LINES, STALL_LINES, BOONS, CONTRACTS, hotSpots, isArm, MARBLES, tempersFor, TREMPE_LINES } from './errands';
import { pat, SUIE } from './suie';
import { BREMOND_DONE, bremondLine, MINE_ASK, SKY_ASK, skyLine, mineAnswer, NEIGHBOUR_NAME, odileLine, outLine } from './neighbours';
import { TRAITS } from './traits';
import { LETTER, PACT_TRAIT } from './pacte';
import { ASK, SAISON_IDS, SAISONS } from './saisons';
import { PAGE, winterName } from './hivers';
import { EMBER, NOIRES } from './noires';
import { GRAVE, HOW_IDS, HOWS, marksOf } from './gravure';
import { formOf, formsOf, REFONTE } from './refonte';
import { TOUR, tourOf, WHAT_IDS, WHATS, WHEN_IDS, WHENS } from './tour';
import { inPocket } from './lettres';
import { BOND, SKIES, SKY_NAMES, WORDS } from './lien';
import { BACK, FLAMES, GIVEN, HAND, HOUSE, HOUSE_ASK, HOUSE_NAME, HOUSE_NEWS, HOUSE_ONCE, HOUSE_OPEN, HOUSE_WAIT, LEAVE, MARKS, NO_THANKS, PILES, RISEN_LAST, SHARE, TENANT, WALL } from './logis';
import { NAMES as EPITHETS, type NameId } from './noms';
import type { GameProgress } from './progress';
import { Incendie } from './incendie';
import { BILL, MEET, STORIES } from './rendezvous';
import { DREAM, DREAMS, MARCHE } from './marcheur';
import { Marche } from './marche';
import { Margelle } from './margelle';
import { SenteScene } from './sente';
import { atFire, EVENING, VEILLEE_FROM } from './veillee';
import { questGear, questTitle } from './quests';
import { anselinLine, DOOR_TELLERS, liseLine, liseTopics, MARBLES_DONE, marblesLost, maudLine, NEWS_LINES, NPC_NAME, OPENED_LINES, QUEST_YES, askAgain, questAsk, tobinLine, WELCOME, type Teller } from './villagers';

/** Une réponse possible et sa suite ; sans suite, le dialogue se referme. */
type Reply = [label: string, then?: () => void];
const NAMES: Readonly<Record<FolkId, string>> = { ...NPC_NAME, ...NEIGHBOUR_NAME };

const NAMING = 'Dans les histoires, ils ont tous un deuxième nom. On en a trouvé deux pour toi, et on n’arrive pas à choisir.', CHRISTENED = 'Alors c’est écrit. Le registre du village ne gardait que les morts. Voilà le premier nom de vivant.';
export class VillageTalk {
  private greeted = false;
  /** Hivers dont Lise a déjà parlé en ouvrant le suivant. */ private wintered = 0;
  private visits = { anselin: 0, tobin: 0, bench: 0, stall: 0, dog: 0, odile: 0 };
  /** Qui a déjà parlé de la dernière nuit, à ce retour. */
  private readonly told = new Set<Teller>();
  /** Le compte des cailloux, quand le dernier sera tombé. */ private verdict: { left: number; say: () => void } | null = null;
  /** Le vol a été annoncé. */ private robbed = false;
  /** La clé de la maison vide a été annoncée. */ private keyed = false; /** La lettre des pierres aussi. */ private lettered = false; /** Et la promesse tenue. */ private praised = false; /** Et la braise qui ne s'éteint plus. */ private warned = false;
  /** Le feu de ce retour. */ private readonly fire: Incendie;
  /** On a laissé filer la journée jusqu'au rendez-vous. */ private awaited = false;
  private turn = -1; /** Retour où la veillée a été annoncée. */ private called = -1; /** Durée restante de la dernière annonce. */ private quiet = 0; /** On a laissé filer la journée : on prévient quand le rond est fait. */ private waiting = false;
  constructor(private readonly ctx: Ctx, private readonly progress: GameProgress, private readonly ui: Ui, private readonly freeMouse: () => void, private readonly seat: (at: THREE.Vector3, yaw: number) => void, private readonly arena: () => void = () => undefined, /** Laisse filer la journée jusqu'à cette heure. */ private readonly wait: (hour: number) => void = () => undefined, /** Les Sourds entrent au village ; faux si ce n'est pas l'heure. */ private readonly alarm: () => boolean = () => false) { this.fire = new Incendie(ctx, progress, (t, l, s) => this.note(t, l, s), (n, t, c) => this.menuAs(n, t, c)); const say = (t: string, l: string, s?: number): void => this.note(t, l, s), ask = (n: string, t: string, c: Reply[]): void => this.menuAs(n in NAMES ? NAMES[n as FolkId] : n, t, c); this.marche = new Marche(ctx, progress, say, ask); this.sente = new SenteScene(ctx, progress, say, ask); this.well = new Margelle(ctx, progress, say); }
  /** Qui marche en dormant. */ readonly marche: Marche; /** Les pas dans la neige. */ private readonly sente: SenteScene; /** La glace du puits. */ private readonly well: Margelle;
  /** On quitte le village : le feu, lui, n'attend pas. */
  leave(): void { this.fire.leave(); this.marche.leave(); this.sente.leave(); this.well.leave(); this.verdict = null; }

  /** À chaque arrivée : les billes déjà ramassées ne reparaissent pas, la nuit perdue ne se retente plus d'ici. */
  tidy(): void {
    this.waiting = this.awaited = false; this.progress.comeHome(); this.hide();
  }
  private hide(): void {
    const list = this.ctx.level().interactables, found = this.progress.village.marbles;
    for (let i = list.length - 1; i >= 0; i--) { const o = list[i]!; if (o.id.startsWith('bille:') && found.includes(index(o.id))) { if (o.prop) o.prop.visible = false; list.splice(i, 1); } }
  }

  private freshen(): void {
    const { turn } = this.progress.village;
    if (turn !== this.turn) { this.turn = turn; this.told.clear(); }
  }
  /** Le mot de chacun sur la nuit passée, une seule fois par retour ; null s'il l'a déjà dit. */
  private news(who: Teller): string | null {
    // Ce que le héros a choisi pour lui-même passe avant la nuit.
    const own = who === 'rebouteuse' || who === 'banc' ? null : this.progress.word(who); if (own) return own;
    const { news } = this.progress.village;
    if (!news || this.told.has(who)) return null;
    this.told.add(who); if (who === this.progress.bond.who) return WORDS[who].back[news === 'perdue' ? 1 : 0];
    return NEWS_LINES[who][news];
  }

  /** À l'arrivée : accueil de Lise la toute première fois, sinon Tobin accourt s'il a une nouvelle. */
  arrive(): void {
    this.freshen(); this.praised = !!this.progress.village.tale.pacte?.kept;
    if (!this.greeted && this.progress.profile.nightsWon === 0 && !this.progress.profile.seenGuide && !this.progress.village.winters.length) {
      this.greeted = true;
      this.open('dialog', { speaker: NPC_NAME.lise, text: WELCOME });
      return;
    }
    this.greeted = true;
    if (this.progress.seasonDue && this.wintered >= 0) { this.winter(); return; }
    const opened = this.unveil();
    // Tobin attend que Lise ait fini.
    if (opened) this.open('dialog', { speaker: NPC_NAME.lise, text: opened, onChoice: () => this.event() }); else this.event();
  }
  /** Un hiver recommence : Lise demande lequel. Fermer sans répondre la fait redemander au retour suivant, tant qu'aucune nuit n'est tenue. */
  private winter(): void {
    const { winters } = this.progress.village, fresh = this.wintered !== winters.length, ids = SAISON_IDS.filter((id) => id !== 'blanc' || this.ctx.settings.weather);
    if (fresh) { this.wintered = winters.length; this.robbed = this.keyed = this.lettered = this.warned = false; this.called = -1; this.told.clear(); }
    const say = (text: string): void => this.open('dialog', { speaker: NPC_NAME.lise, text });
    this.open('dialog', {
      speaker: NPC_NAME.lise, text: [...(fresh ? [PAGE.arrive[0], `${PAGE.arrive[1]} ${winterName(winters.at(-1)!)}.`] : []), ASK.text].join('\n'), choices: [...ids.map((id) => SAISONS[id].name), ASK.plain],
      onChoice: (i: number) => {
        const id = ids[i]; if (!id) { this.wintered = -1; say(ASK.said); return; }
        this.open('dialog', { speaker: SAISONS[id].name, text: SAISONS[id].text, choices: ['C’est celui-là', 'Un autre'], onChoice: (k: number) => { if (k) this.winter(); else if (this.progress.setSeason(id)) say(SAISONS[id].said); } });
      },
    });
  }
  /** Une nuit tenue de plus : on dit ce que le village y a gagné, dès que rien d'autre ne parle. */
  rise(dt = 0): void {
    this.quiet -= dt; if (this.fire.burning) { this.fire.step(dt); return; } if (this.marche.walking) { this.marche.step(dt); return; } if (this.sente.on) { this.sente.step(dt); return; } if (this.well.on) { this.well.step(dt); return; }
    if (this.verdict) { this.verdict.left -= dt; if (this.verdict.left > 0) return; const { say } = this.verdict; this.verdict = null; say(); return; }
    const n = this.progress.takeRisen();
    if (n) { this.note('Val-Tison se relève', n >= RISEN_LINES.length && this.progress.tenant ? RISEN_LAST : RISEN_LINES[Math.min(n, RISEN_LINES.length) - 1]!, 6); return; }
    if (this.waiting && atFire(this.ctx.hour?.() ?? 0) && this.gathered()) { this.waiting = false; this.note('Au foyer', 'Le rond est fait. Il reste une place.', 5); return; }
    // Une fois par retour, quand plus rien d'autre ne s'affiche.
    if (this.quiet > 0) return;
    if (this.fire.start() || this.alarm() || this.marche.start() || this.sente.start() || this.well.start()) return;
    if (this.called !== this.progress.village.turn && this.progress.profile.nightsWon >= VEILLEE_FROM && this.progress.veillee) { this.called = this.progress.village.turn; this.note('Ce soir, au foyer', 'Tout Val-Tison veille pour vous. Allez au feu quand vous voudrez.', 6); return; }
    if (!this.robbed && this.progress.theft && !this.progress.village.tale.enquete) { this.robbed = true; this.note(CASE.title, CASE.news, 6); return; }
    if (this.progress.voting && !this.progress.village.tale.conseil) { this.progress.convene(); this.note(VOTE.title, VOTE.news, 7); return; }
    const { pacte } = this.progress.village.tale;
    if (pacte?.kept && !this.praised) { this.praised = true; this.note(TRAITS[PACT_TRAIT[pacte.way]].name, LETTER.kept[pacte.way], 6); return; }
    if (!this.lettered && this.progress.letter) { this.lettered = true; this.note(LETTER.who, LETTER.news, 6); return; }
    if (!this.warned && this.progress.ember) { this.warned = true; this.note(EMBER.title, EMBER.news, 6); return; }
    if (!this.keyed && this.progress.keyed) { this.keyed = true; this.note(HOUSE_NAME, HOUSE_NEWS, 6); return; }
    if (this.progress.billed) { this.progress.readBill(); this.note(BILL.title, BILL.news, 8); return; }
    if (this.progress.stirred) { this.progress.stir(); this.note(...DREAM.news, 7); return; }
    if (this.awaited && this.progress.meeting) { this.awaited = false; this.note('', BILL.here, 5); }
  }
  /** Le billet : attendre l'heure au puits, puis écouter qui est venu. Faux s'il n'y a pas de rendez-vous. */
  private rendezvous(): boolean {
    const { progress } = this, who = progress.meeting; if (!progress.invited) return false;
    if (!who) {
      this.open('dialog', { speaker: BILL.title, text: BILL.well, choices: [BILL.wait, BILL.drink, BILL.later], onChoice: (i: number) => { if (i === 0) { this.awaited = true; this.wait(MEET.from); } else if (i === 1) this.drink(); } }); return true;
    }
    const { ask, answers } = STORIES[who];
    this.menu(who, [...ask, ...answers.map((a) => a.rule)].join('\n'), [...answers.map((a, i): Reply => [a.say, () => { if (progress.answerMeeting(i as 0 | 1)) this.menu(who, a.reply, [['Merci']]); }]), [BILL.think]]); return true;
  }
  private drink(): void { this.prepare('puits', 'drink', 'well', 'L’eau vous glace les dents, puis les idées.', 'Un seau suffit. Le reste attendra votre retour.'); }
  /** Ce qui vient de s'ouvrir au registre ; null si Lise l'a déjà dit. */
  private unveil(): string | null { return this.progress.takeOpened().map((w) => OPENED_LINES[w]).join('\n') || null; }

  use(id: string): void {
    const { profile, village } = this.progress;
    this.freshen(); if (this.fire.use(id) || this.marche.use(id) || this.sente.use(id) || this.well.use(id)) return; if ((id === 'puits' || id === this.progress.meeting) && this.rendezvous()) return;
    switch (id) {
      // Un rabais ou un coffre offert s'annoncent d'abord : la nouvelle attend la visite suivante.
      case 'maud': this.trade('maud', (village.discount ? null : this.news('maud')) ?? maudLine(profile.nightsWon, village.discount)); break;
      case 'anselin': this.trade('anselin', this.mute('anselin') ?? (village.freeChests > 0 ? null : this.news('anselin')) ?? anselinLine(village.freeChests, this.visits.anselin++)); break;
      // Le conseil de Lise sert à la nuit suivante : la nouvelle le précède, sans le remplacer.
      case 'lise': this.lise([this.unveil(), this.news('lise'), liseLine(profile.nightsWon)].filter(Boolean).join('\n')); break;
      case 'tobin': this.tobin(); break;
      case 'odile': this.odile(); break;
      case 'bremond': this.bremond(); break;
      case 'portail': this.nights(); break;
      case 'arene': this.arena(); break;
      case 'puits': this.drink(); break;
      case 'foyer': if (this.hearth() || this.ember()) break; this.prepare('foyer', 'warm', 'hearth', 'Vous remettez une bûche. La chaleur vous suit jusque dans les os.', this.progress.bond.ciel ? BOND.noFire : 'Vous avez déjà chaud. Le feu, lui, se porte bien.'); break;
      case 'tableau': this.board(); break;
      case 'enclume': this.anvil(); break;
      case 'etal': this.note('L’étal', STALL_LINES[this.visits.stall++ % STALL_LINES.length]!, 5); break;
      case 'logis': this.tenant(); break;
      case 'conseil': this.council(); break;
      case 'chien': this.ctx.bus.emit('hero:gesture', { what: 'reach' }); this.ctx.bus.emit('village:act', { what: 'pat' }); this.pat(); break;
      case 'mannequin': this.ctx.bus.emit('hero:gesture', { what: 'reach' }); this.open('gear', {}); break;
      default: this.spot(id);
    }
  }

  private spot(id: string): void {
    const i = index(id), { bus } = this.ctx;
    if (id.startsWith('banc:')) {
      const s = this.ctx.level().interactables.find((o) => o.id === id)?.seat;
      if (s) this.seat(s.at, s.yaw);
      bus.emit('village:act', { what: 'sit' });
      this.note('', this.news('banc') ?? BENCH_LINES[(this.visits.bench++ + i) % BENCH_LINES.length]!, 5);
    } else if (id === `porte:${HOUSE}` && this.house()) {
      bus.emit('hero:gesture', { what: 'reach' }); bus.emit('village:act', { what: 'knock' });
    } else if (i === REBOUTEUSE && id.startsWith('porte:') && this.nurse()) {
      bus.emit('hero:gesture', { what: 'reach' }); bus.emit('village:act', { what: 'knock' });
    } else if (id.startsWith('porte:')) {
      const r = this.progress.knock(i), out = outLine(i, this.progress.profile.nightsWon) !== null, who = out ? undefined : DOOR_TELLERS[i];
      bus.emit('hero:gesture', { what: 'reach' }); bus.emit('village:act', { what: 'knock' });
      if (r.gold) bus.emit('village:act', { what: 'gift' });
      // Le don remplace la réplique : on ne refuse pas d'ouvrir en tendant de l'or.
      this.note(r.name, r.gold > 0 ? out ? `Personne. Sur le seuil, un mouchoir noué, à votre nom : ${r.gold} pièces.` : `La porte s’entrouvre. Une main vous tend ${r.gold} pièces, puis se retire.` : (who && this.news(who)) ?? r.line, 5);
    } else if (id.startsWith('indice:')) {
      if (!CLUES[i] || !this.progress.theft) return; bus.emit('hero:gesture', { what: 'reach' }); this.menuAs(CLUES[i]!.name, this.progress.inspect(i), [[CASE.back]]);
    } else if (id.startsWith('oeuvre:')) {
      if (id === 'oeuvre:hivers') {
        const { letter } = this.progress;
        if (letter) { this.open('dialog', { speaker: LETTER.who, text: letter, choices: [...LETTER.answers], onChoice: (i: number) => { if ((i === 0 || i === 1) && this.progress.promise(i)) this.open('dialog', { speaker: LETTER.who, text: LETTER.said[i] }); } }); return; }
        this.note(PAGE.cairn, `${PAGE.stones} ${[...new Set(this.progress.village.winters.map(winterName))].slice(-3).join(', ')}.`, 6); return;
      }
      const k = id.slice(7), a = this.progress.village.chosen[k as keyof typeof CHOICES], w = isChoice(k) && a !== undefined ? CHOICES[k].answers[a] : null;
      if (!w?.seen) return;
      // L'enclume de la place se frappe ; le reste se regarde.
      if (k === 'maud_4' && a === 1) { bus.emit('hero:gesture', { what: 'forge' }); bus.emit('village:act', { what: 'ring' }); }
      this.note(w.name, w.seen, 5);
    } else if (id.startsWith('bille:')) {
      const n = this.progress.marble(i);
      bus.emit('hero:gesture', { what: 'reach' }); bus.emit('village:act', { what: 'marble' });
      this.hide();
      this.note(`Bille ${n} sur ${MARBLES}`, n < MARBLES ? 'Du verre soufflé, encore tiède de lumière.' : 'Elles y sont toutes. Tobin sera content.');
    }
  }
  /** Caresser Suie : une phrase, et de retour en retour, il s'attache. */
  private pat(): void {
    const { progress } = this, { tale, turn } = progress.village, got = pat(tale.suie, turn), n = this.visits.dog++; if (got) progress.retell((t) => { t.suie = got.next; });
    this.note(SUIE.title, got?.won ? SUIE.hint : tale.suie?.did !== undefined && n % 2 === 0 ? SUIE.village[tale.suie.did] : DOG_LINES[n % DOG_LINES.length]!, got?.won ? 6 : 4);
  }
  private note(title: string, line: string, time?: number): void { this.quiet = time ?? 3.2; this.ctx.bus.emit('village:note', { title, line, time }); }
  private prepare(what: 'puits' | 'foyer', gesture: 'drink' | 'warm', act: 'well' | 'hearth', first: string, again: string): void {
    const b = BOONS[what === 'puits' ? 'eau' : 'chaleur'], ok = this.progress.prepare(what);
    this.ctx.bus.emit('hero:gesture', { what: gesture }); this.ctx.bus.emit('village:act', { what: act });
    this.note(ok ? `Prochaine nuit : ${b.text}` : '', ok ? first : again, 4);
  }
  /** Les cinq nuits tenues, le foyer propose la veillée des noms ; faux s'il n'y a rien à proposer. */
  private hearth(): boolean {
    if (!this.progress.veillee) return false;
    const { hours } = this.ctx.settings, dark = !hours || atFire(this.ctx.hour?.() ?? 0), here = !hours || this.gathered(), log = (): void => this.log();
    const fuel: Reply[] = this.progress.village.used.includes('foyer') ? [] : [['Remettre une bûche', log]];
    this.menuAs('Le foyer', !hours ? 'Personne n’a voulu attendre le soir. Chacun a quelque chose à dire de vous.' : !dark ? 'Ce soir, on veille pour vous. D’ici là, il reste un peu de jour.' : here ? 'Ils sont là. On vous a gardé une place.' : 'Ils arrivent, chacun à son pas. On vous a gardé une place.',
      [...(dark && here ? [['Écouter', () => { this.vigil(0); }] as Reply] : dark ? [] : [['Attendre le soir', () => { this.waiting = true; this.wait(EVENING.from); }] as Reply]), ...fuel, ['Plus tard']]);
    return true;
  }
  /** Le rond est fait : tous assis, à un près. */
  private gathered(): boolean {
    const list = this.ctx.level().interactables, fire = list.find((o) => o.id === 'foyer'); if (!fire) return true;
    return list.filter((o) => Object.hasOwn(NAMES, o.id) && Math.hypot(o.position.x - fire.position.x, o.position.z - fire.position.z) < 5.5).length >= Object.keys(NAMES).length - 1;
  }
  private log(): void { this.prepare('foyer', 'warm', 'hearth', 'Vous remettez une bûche. La chaleur vous suit jusque dans les os.', 'Vous avez déjà chaud. Le feu, lui, se porte bien.'); }
  /** Une voix après l'autre, puis Tobin propose deux noms. */
  private vigil(i: number): void {
    const v = this.progress.veillee, { bus } = this.ctx; if (!v) return;
    if (i === 0) bus.emit('village:act', { what: 'sit' });
    const voice = v.voices[i]; bus.emit('village:tell', { who: voice?.who ?? 'tobin' });
    if (voice) { this.open('dialog', { speaker: NAMES[voice.who], text: voice.text, onChoice: () => { this.vigil(i + 1); } }); return; }
    const [a, b] = v.names, take = (id: NameId): Reply => [EPITHETS[id].name, () => {
      this.progress.christen(id); bus.emit('village:tell', { who: 'anselin' });
      this.open('dialog', { speaker: NAMES.anselin, text: CHRISTENED, onChoice: () => { bus.emit('village:tell', { who: null }); this.note(EPITHETS[id].name, EPITHETS[id].told, 7); } });
    }];
    this.menu('tobin', [NAMING, `${EPITHETS[a].name}, ${EPITHETS[a].why}.`, `${EPITHETS[b].name}, ${EPITHETS[b].why}.`].join('\n'), [take(a), take(b), ['Encore un peu de feu', () => { bus.emit('village:tell', { who: null }); }]]);
  }
  private board(): void {
    const { village } = this.progress, list = this.progress.contracts(), cur = village.contract;
    const text = cur ? `Vous avez pris l’avis « ${CONTRACTS[cur].title} » : ${CONTRACTS[cur].text}. ${this.progress.avisGold(cur)} or à l’aube. ${this.progress.bond.who === 'lise' && CONTRACTS[cur].tallied ? 'Lise a donné sa parole : il se paie même si la nuit est perdue.' : 'Il ne se paie que si la nuit est tenue.'}`
      : `Trois avis sont cloués au bois. Un seul à la fois, payé à l’aube si la nuit est tenue.\n${list.map((c) => `${CONTRACTS[c].title} : ${CONTRACTS[c].text}, ${this.progress.avisGold(c)} or.`).join('\n')}`;
    this.ctx.bus.emit('hero:gesture', { what: 'reach' });
    this.open('dialog', {
      speaker: 'Le tableau', text, choices: cur ? ['Garder cet avis', 'Le reclouer'] : [...list.map((c) => CONTRACTS[c].title), 'Laisser'],
      onChoice: (i: number) => {
        const next = cur ? (i === 0 ? cur : null) : (list[i] ?? null);
        if (next === cur) return;
        this.progress.accept(next); this.ctx.bus.emit('village:act', { what: 'board' });
      },
    });
  }
  private anvil(): void {
    if (this.progress.village.used.includes('enclume')) { this.note(NPC_NAME.maud, 'Laissez le fer tranquille. On y reviendra après la nuit.', 4); return; }
    this.ctx.bus.emit('hero:gesture', { what: 'forge' });
    this.open('anvil', {
      onDone: (hits: number) => {
        const b = this.progress.sharpen(hits);
        return b ? `${BOONS[b].name}. Prochaine nuit : ${BOONS[b].text}.` : 'Le fer a refroidi de travers. Ce sera pour le prochain retour.';
      },
      spots: hotSpots(this.progress.fate),
      tempers: tempersFor(this.progress.village.chosen).map((t) => ({ name: BOONS[t].name, text: BOONS[t].text })),
      onTemper: (i: number) => { const t = tempersFor(this.progress.village.chosen)[i]!; this.progress.temper(t); return TREMPE_LINES[t]; },
    });
  }
  /* ---------- quêtes ---------- */
  /** La quête en cours d'un personnage : proposée, acceptée ou prête ; null s'il n'a rien à demander. */
  private quest(npc: NpcId): QuestView | null { return this.progress.quests().find((q) => q.npc === npc && q.state !== 'scellee' && q.state !== 'faite') ?? null; }
  /** La réplique qui aborde la quête, à glisser parmi les autres. `back` : retour aux fonctions du personnage, `again` : le réaborder. */
  private questReply(npc: NpcId, back: () => void, again: () => void): Reply[] {
    const due = this.progress.asking(npc);
    return [...(due ? [[due === 'glas' ? 'La grande cloche, qu’en fait-on ?' : askAgain(questTitle(due)), () => { this.decide(npc, back); }] as Reply] : []), ...this.questLine(npc, back, again)];
  }
  /** La question laissée par une quête rendue ; `next` : ce qui suit la réponse. Rien à trancher : on passe. */
  private decide(npc: FolkId, next: () => void): void {
    const id = this.progress.asking(npc);
    if (!id) { next(); return; }
    const { ask, answers } = CHOICES[id], pick = (i: 0 | 1): Reply => [answers[i].say, () => { this.progress.choose(id, i); this.menu(npc, answers[i].reply, [['Merci', next]]); }];
    this.menu(npc, ask, [pick(0), pick(1), ['Je veux y réfléchir', next]]);
  }
  private questLine(npc: NpcId, back: () => void, again: () => void): Reply[] {
    const q = this.quest(npc);
    if (!q) return [];
    const say = (text: string, ...replies: Reply[]): void => this.menu(npc, text, replies);
    const sum = `${q.goalText}\nRécompense : ${q.reward}.`;
    if (q.state === 'offerte') return [[questAsk(npc, q.title, 'offerte'), () => say(`${q.text}\n\n${sum}`, [QUEST_YES[npc], () => { this.progress.acceptQuest(q.id); back(); }], ['Pas maintenant', back])]];
    if (q.state === 'active') return [[questAsk(npc, q.title, 'active'), () => say(`${q.text}\n\n${sum}\nOù vous en êtes : ${q.count} sur ${q.goal}.`, ['Revenir', back])]];
    // Une fois payé, le personnage peut avoir autre chose à demander.
    return [[questAsk(npc, q.title, 'prete'), () => {
      const thanks = this.progress.claimQuest(q.id);
      if (!thanks) { back(); return; }
      const got = `${thanks}\n\nReçu : ${q.reward}.`, g = questGear(q.id);
      if (!g) { say(got, ['Merci', () => this.decide(npc, again)]); return; }
      const worn = gearById(this.progress.profile.equipped[g.slot] ?? ''), what = `${got}\nEmplacement : ${g.slot}. ${bonusText(g.bonus)}`;
      if (worn?.id === g.id) say(`${what}\nVous portez déjà cette pièce.`, ['Merci', again]);
      else say(worn ? `${what}\nCette pièce prendrait la place de : ${worn.name}.` : what, ['La porter', () => { this.progress.equip(g.id); again(); }], ['La ranger', again]);
    }]];
  }
  private menu(npc: FolkId, text: string, replies: Reply[]): void { this.menuAs(NAMES[npc], text, replies); }
  private menuAs(speaker: string, text: string, replies: Reply[]): void {
    this.open('dialog', { speaker, text, choices: replies.map((r) => r[0]), onChoice: (i: number) => { replies[i]?.[1]?.(); } });
  }
  /** Boutique ou coffre : ouverts aussitôt, sauf s'il y a une quête à proposer ou à rendre. */
  /** On a de quoi montrer : une réplique de plus, chez tout le monde. `back` : retour au personnage. */
  private oddments(npc: FolkId, back: () => void): Reply[] { return [...this.ballot(npc, back), ...this.promise(npc, back), ...this.theft(npc, back), ...this.mail(npc, back), ...this.trinkets(npc, back), ...(npc === 'maud' ? [...this.graving(back), ...this.recasting(back)] : [])]; }
  /** Son avis sur le bois ; on peut essayer de l'en faire changer, deux fois en tout. */
  private ballot(npc: FolkId, back: () => void): Reply[] {
    const { progress } = this; if (!progress.voting || (isSuspect(npc) && this.mute(npc))) return []; const kid = npc === 'tobin', v = VOTERS[npc], bye: Reply = [VOTE.back, back];
    return [[kid ? VOTE.aboutTobin : VOTE.about, () => {
      progress.convene(); const c = progress.village.tale.conseil, said = v.lean[progress.leaning(npc)]; if (c?.swayed?.includes(npc)) { this.menu(npc, v.with, [bye]); return; } if (c?.tries?.includes(npc)) { this.menu(npc, [said, v.no].join('\n'), [bye]); return; }
      if ((c?.tries?.length ?? 0) >= COUNCIL.tries) { this.menu(npc, [said, VOTE.tired].join('\n'), [bye]); return; }
      this.menu(npc, said, [[kid ? VOTE.turnTobin : VOTE.turn, () => { const yes = progress.sway(npc); if (yes !== null) this.menu(npc, yes ? v.yes : v.no, [[VOTE.thanks, back]]); }], bye]);
    }]];
  }
  /** La table : poser son caillou, puis accepter le compte ou passer outre. */
  private council(): void {
    const { progress } = this; if (this.verdict) return; if (!progress.voting) { this.note(VOTE.table, VOTE.done, 5); return; } progress.convene();
    const vote = (w: Wood) => (): void => {
      const out = progress.drop(w); if (out === null) return; this.ctx.bus.emit('hero:gesture', { what: 'reach' }); const count = [VOTE.tally[progress.table![0]]!, VOTE.goes[out], VOTE.rules[out]];
      this.verdict = { left: COUNCIL.count, say: () => {
        if (out === w) { this.menuAs(VOTE.table, count.join('\n'), [[VOTE.bow]]); return; }
        this.menuAs(VOTE.table, [...count, VOTE.lost, VOTE.price].join('\n'), [[VOTE.bow], [VOTE.force[w], () => { if (progress.force()) this.note(VOTE.forced, VOTE.forcedLine, 6); }]]);
      } };
    };
    this.menuAs(VOTE.table, [VOTE.ask, ...VOTE.rules].join('\n'), [[VOTE.choices[0], vote(0)], [VOTE.choices[1], vote(1)], [VOTE.choices[2], () => this.note(VOTE.title, VOTE.listen, 7)]]);
  }
  /** La parole : la personne la plus proche la propose, une seule fois par aventure. */
  private promise(npc: FolkId, back: () => void): Reply[] {
    const { progress } = this; if (progress.suitor !== npc || (isSuspect(npc) && this.mute(npc))) return [];
    const w = WORDS[npc], kid = npc === 'tobin', say = (yes: boolean): void => { if (progress.pledgeWith(npc, yes)) { if (yes) this.ctx.bus.emit('hero:gesture', { what: 'reach' }); this.menu(npc, yes ? w.yes : w.no, [[BOND.thanks, back]]); } };
    return [[kid ? BOND.askTobin : BOND.ask, () => this.menu(npc, [w.ask, w.rule, w.price, BOND.once].join('\n'), [[kid ? BOND.yesTobin : BOND.yes, () => say(true)], [kid ? BOND.noTobin : BOND.no, () => say(false)], [kid ? BOND.laterTobin : BOND.later, back]])]];
  }
  /** Brémond a donné sa parole : on lui dit par quel temps monter, une fois par retour. */
  private weatherwise(): Reply[] {
    const { bond } = this.progress; if (bond.who !== 'bremond' || bond.ciel) return [];
    return [[BOND.sky, () => this.menu('bremond', `${BOND.skyAsk}\n${WORDS.bremond.price}`, [...SKIES.map((s): Reply => [SKY_NAMES[s], () => { if (this.progress.chooseSky(s)) this.menu('bremond', skyLine(s)!, [[BOND.thanks]]); }]), [BOND.skyBack, () => this.bremond()]])]];
  }
  /** La gravure : le nom, puis ce qu'il fait. Une seule fois par arme. */
  private graving(back: () => void): Reply[] {
    const { progress } = this, { profile } = progress, marks = marksOf(profile, profile.hero); if (!marks.length) return [];
    const who = (): void => this.menu('maud', [...GRAVE.who, ...marks.map((m) => `${m.name} : ${m.n}`)].join('\n'), [...marks.map((m): Reply => [m.name, () => how(m.kind, m.name)]), [GRAVE.later, back]]);
    const how = (kind: FoeKind, name: string): void => this.menu('maud', [name, GRAVE.how, ...HOW_IDS.map((id) => `${HOWS[id].name} : ${HOWS[id].text} ${HOWS[id].cost}`), GRAVE.once].join('\n'), [
      ...HOW_IDS.map((id): Reply => [HOWS[id].say, () => { if (!progress.engrave(kind, id)) return; this.ctx.bus.emit('hero:gesture', { what: 'reach' }); this.ctx.bus.emit('village:act', { what: 'ring' }); this.menu('maud', GRAVE.done, [[GRAVE.thanks]]); }]), [GRAVE.back, who]]);
    return [[GRAVE.ask, who]];
  }
  /** La refonte : une des formes essayées, une seule fois. */
  private recasting(back: () => void): Reply[] {
    const { progress } = this, { profile } = progress, forms = formsOf(profile, profile.hero); if (!forms.length) return [];
    return [[REFONTE.ask, () => this.menu('maud', [...REFONTE.who, ...forms.map((a) => `${BOONS[a].name} : ${BOONS[a].text}`), REFONTE.once].join('\n'), [
      ...forms.map((a): Reply => [BOONS[a].name, () => { if (!progress.recast(a)) return; this.ctx.bus.emit('hero:gesture', { what: 'reach' }); this.ctx.bus.emit('village:act', { what: 'ring' }); this.menu('maud', REFONTE.done, [[REFONTE.thanks]]); }]), [REFONTE.later, back]])]];
  }
  /** Une personne que l'on a accusée ne dit plus que cela. */
  private mute(who: Suspect): string | null { const { village: v } = this.progress; return hushed(v.tale.enquete, v.turn, who) ? PEOPLE[who].mute : null; }
  /** La caisse des avis : Lise raconte, les trois autres répondent, et l'on accuse en face. */
  private theft(npc: FolkId, back: () => void): Reply[] {
    const { progress } = this, q = progress.village.tale.enquete;
    if (npc === 'lise') return progress.theft && !q?.who ? [[CASE.about, () => { progress.inspect(); this.menu('lise', CASE.brief.join('\n'), [[CASE.look], [CASE.refill, () => this.refill(back)], [CASE.back, back]]); }]] : [];
    if (!isSuspect(npc) || !q) return []; const who = PEOPLE[npc];
    if (q.end === 'tu' && q.who === npc) return progress.looted('caisse') ? [] : [[CASE.share, () => { if (progress.takeMatter('caisse', { [who.got]: 1 })) this.menu(npc, who.share, [[CASE.thanks, back]]); }]];
    if (!progress.theft) return []; if (q.who) return q.who === npc ? [[CASE.about, () => this.confess(npc)]] : [];
    return [[CASE.where, () => this.menu(npc, who.alibi, [[CASE.accuse, () => this.menuAs(CASE.title, CASE.sure, [[CASE.yes, () => { if (progress.accuse(npc)) this.confess(npc); else this.menu(npc, who.hurt, [[CASE.no, () => this.note(CASE.title, CASE.wrong, 5)]]); }], [CASE.no, back]])], [CASE.back, back]])]];
  }
  private confess(npc: Suspect): void {
    const p = PEOPLE[npc], end = (e: 'tu' | 'dit', reply: string): Reply => [e === 'tu' ? CASE.keep : CASE.tell, () => { if (this.progress.settle(e)) this.menu(npc, reply, [[CASE.thanks]]); }];
    this.menu(npc, [p.motive, CASE.keepRule, p.gain, CASE.tellRule, p.price].join('\n'), [end('tu', p.kept), end('dit', p.told), [CASE.later]]);
  }
  private refill(back: () => void): void { this.menu('lise', CASE.refillAsk, [[CASE.refillYes, () => this.menu('lise', this.progress.topUp() ? CASE.refilled : CASE.poor, [[CASE.back, back]])], [CASE.later, back]]); }
  private mail(npc: FolkId, back: () => void): Reply[] {
    if (!inPocket(this.progress.village.tale.lettres, npc)) return [];
    return [[npc === 'tobin' ? 'Une lettre pour toi' : 'Une lettre pour vous', () => { const p = this.progress.post(npc); if (!p) { back(); return; } this.menu(npc, p.gold ? [p.text, '', `Reçu : ${p.gold} or.`].join('\n') : p.text, [['Voilà qui est fait', back]]); }]];
  }
  private trinkets(npc: FolkId, back: () => void): Reply[] { return this.progress.profile.curios.length && !(isSuspect(npc) && this.mute(npc)) ? [['Montrer une trouvaille', () => this.wares(npc, back)]] : []; }
  /** Quatre au plus à la fois, les plus anciennes d'abord ; chacun dit son prix, et l'on peut toujours garder. */
  private wares(npc: FolkId, back: () => void): void {
    const kinds = [...new Set(this.progress.profile.curios)].slice(0, 4).map((id) => curioById(id)!);
    if (!kinds.length) { back(); return; }
    this.menu(npc, 'Laquelle ?', [...kinds.map((c): Reply => [c.name, () => {
      const right = c.who === npc, gold = priceFor(c, npc), again = (): void => this.wares(npc, back);
      this.menu(npc, `${right ? c.want : CURIO_SHRUG[npc]}\n${c.name} : ${gold} or.`, [['La céder', () => { this.progress.sellCurio(c.id, npc); again(); }], ...(right ? [[BOND.give, () => { if (this.progress.giveCurio(c.id, npc)) { this.ctx.bus.emit('hero:gesture', { what: 'reach' }); this.menu(npc, WORDS[npc].gift, [[BOND.thanks, again]]); } }] as Reply] : []), ['La garder', again]]);
    }]), ['Rien, finalement', back]]);
  }
  private trade(npc: 'maud' | 'anselin', line: string): void {
    const q = this.quest(npc), shop = (): void => {
      // La boutique rappelle la promesse en cours, avec son compte du moment.
      const now = this.quest(npc);
      const note = now?.state === 'active' ? `${line} « ${now.title} » : ${now.count} sur ${now.goal}.` : line;
      if (npc === 'maud') this.open('shop', { note }); else this.open('chest', { note, pool: CHEST_GEAR.map((g) => g.id) });
    };
    if ((!q || q.state === 'active') && !this.progress.asking(npc) && !this.oddments(npc, shop).length) { shop(); return; }
    this.menu(npc, line, [[npc === 'maud' ? 'Voir la forge' : 'Voir le coffre', shop], ...this.questReply(npc, shop, () => this.use(npc)), ...this.oddments(npc, shop), ['Plus tard']]);
  }

  private lise(text: string): void {
    const back = (): void => this.lise(liseLine(this.progress.profile.nightsWon));
    this.menu('lise', text, [
      ['Voir le registre des nuits', () => this.nights()], ...this.questReply('lise', back, back),
      ...liseTopics(this.progress.profile.nightsWon).map((t): Reply => [t.ask, () => this.lise(t.answer)]), ...this.oddments('lise', back), ['Plus tard'],
    ]);
  }
  private tobin(): void {
    if (this.progress.villageEvent()) { this.event(); return; }
    const { sleeper } = this.progress;
    if (sleeper && !this.progress.village.tale.marcheur?.told) { this.progress.hearTobin(); this.menu('tobin', [DREAMS[sleeper].tobin, DREAM.rule].join('\n'), [[DREAM.wait, () => this.wait(MARCHE.from)], [DREAM.later]]); return; }
    const { village } = this.progress, say = (text: string): void => this.open('dialog', { speaker: NPC_NAME.tobin, text });
    if (this.progress.payMarbles()) { say(MARBLES_DONE); return; }
    const text = this.news('tobin') ?? tobinLine(this.visits.tobin++), again = (): void => this.tobin();
    const replies: Reply[] = [...this.questReply('tobin', again, again), ...this.oddments('tobin', () => undefined)];
    if (!village.marblesPaid) replies.push(['Et tes billes ?', () => say(marblesLost(village.marbles))]);
    if (replies.length) this.menu('tobin', text, [...replies, ['À plus tard']]); else say(text);
  }

  /** Odile donne son mot, puis laisse trancher où va sa fournée. */
  private odile(): void {
    const mute = this.mute('odile'), text = mute ?? this.news('odile') ?? odileLine(this.progress.profile.nightsWon, this.visits.odile++);
    const more = this.oddments('odile', () => undefined);
    if (!mute && this.progress.asking('odile')) this.menu('odile', text, [['Vous vouliez me demander quelque chose ?', () => this.decide('odile', () => undefined)], ...more, ['Bonne fournée']]);
    else this.menu('odile', text, [...more, ['Bonne fournée']]);
  }
  /** Une seule question par retour ; la réponse se relit autant qu'on veut. */
  private bremond(): void {
    const mute = this.mute('bremond'); if (mute) { this.menu('bremond', mute, [...this.oddments('bremond', () => undefined), ['Reposez-vous']]); return; }
    const { nightsWon: won } = this.progress.profile, text = this.news('bremond'), say = (i: number): void => this.menu('bremond', mineAnswer(won, i) ?? bremondLine(won), [['Merci']]);
    // Le temps ne compte pas pour sa question.
    const sky = skyLine(this.ctx.weather?.() ?? 'calme');
    const more = [...(sky ? [[SKY_ASK, () => this.menu('bremond', sky, [['Merci', () => this.bremond()]])] as Reply] : []), ...this.weatherwise(), ...this.oddments('bremond', () => undefined), ...this.knack()];
    if (mineAnswer(won, 0) === null) { this.menu('bremond', text ?? bremondLine(won), [...more, ['Reposez-vous']]); return; }
    const told = this.progress.mine;
    if (told !== null) { this.menu('bremond', text ?? BREMOND_DONE, [['Redites-le-moi', () => say(told)], ...more, ['À plus tard']]); return; }
    this.menu('bremond', [text, bremondLine(won)].filter(Boolean).join('\n'), [...MINE_ASK.map((q, i): Reply => [q, () => { this.progress.askMine(i); say(i); }]), ...more, ['Plus tard']]);
  }

  /** Le tour de main : quand, puis quoi. */
  private knack(): Reply[] {
    const open = this.progress.tourOpen; if (open === null) return [];
    return [[TOUR.ask, () => (open ? this.knackWhen() : this.menu('bremond', TOUR.same, [[TOUR.thanks]]))]];
  }
  private knackWhen(): void {
    const { profile } = this.progress, had = tourOf(profile, profile.hero);
    this.menu('bremond', [...TOUR.when, ...(had ? [`${WHENS[had.on].text} : ${WHATS[had.what].text}`, TOUR.now] : [])].join('\n'), [...WHEN_IDS.map((id): Reply => [WHENS[id].say, () => this.knackWhat(id)]), [TOUR.later]]);
  }
  private knackWhat(on: TourWhen): void {
    this.menu('bremond', [TOUR.what, ...WHAT_IDS.map((id) => `${WHATS[id].say} : ${WHATS[id].text} ${WHATS[id].cost}`)].join('\n'), [
      ...WHAT_IDS.map((id): Reply => [WHATS[id].say, () => { if (this.progress.learnTour(on, id)) { this.ctx.bus.emit('hero:gesture', { what: 'reach' }); this.menu('bremond', TOUR.done, [[TOUR.thanks]]); } else this.menu('bremond', TOUR.same, [[TOUR.thanks]]); }]),
      [TOUR.back, () => this.knackWhen()]]);
  }
  /** La maison de l'entrée : à qui la donner. Faux tant que personne ne la demande. */
  private house(): boolean {
    const { progress } = this, { logis } = progress.village.tale, list = progress.askers; if (logis) { this.note(HOUSE_NAME, progress.tenant ? HOUSE_OPEN : HOUSE_WAIT, 5); return true; }
    if (!list.length) return false;
    this.menuAs(HOUSE_NAME, HOUSE_ASK, [...list.map((who): Reply => { const t = TENANT[who]; return [t.sign, () => this.menuAs(HOUSE_NAME, [t.plea, t.gain, t.price, HOUSE_ONCE].join('\n'), [
      [HAND, () => { if (progress.lodge(who)) this.menuAs(HOUSE_NAME, t.reply, [['Voilà qui est fait']]); }], [BACK, () => { this.house(); }],
    ])]; }), [LEAVE]]); return true;
  }
  /** Une braise noire qui ne s'éteint plus : la garder, ou la rendre au feu. Faux s'il n'y en a pas. */
  private ember(): boolean {
    const { progress } = this, id = progress.ember; if (!id) return false; const d = NOIRES[id], end = (keep: boolean): void => { if (progress.settleEmber(keep)) this.menuAs(EMBER.title, keep ? EMBER.kept : [EMBER.given, EMBER.cleanText].join('\n'), [[EMBER.done]]); };
    this.menuAs(EMBER.title, [EMBER.ask[0], `${d.name} : ${d.text} ${d.cost}`, EMBER.ask[1]].join('\n'), [[EMBER.keep, () => end(true)], [EMBER.give, () => end(false)], [EMBER.later]]); return true;
  }
  /** Une blessure ouverte : la rebouteuse la ferme d'une façon ou de l'autre, une fois pour toutes. Faux s'il n'y a rien à fermer. */
  private nurse(): boolean {
    const by = this.progress.wounded; if (!by) return false;
    this.menuAs(MEND.who, [MARKS_LEFT[by]!, MEND.ask, ...MENDS.map((m) => m.rule), MEND.wait].join('\n'),
      [...MENDS.map((m, w): Reply => [m.say, () => { if (this.progress.mend(w as Way)) this.menuAs(MEND.who, m.reply, [[MEND.done]]); }]), [MEND.later]]);
    return true;
  }
  /** Ce que rend la personne logée, une fois par retour. */
  private tenant(): void {
    const { progress } = this, who = progress.tenant; if (!who) return; const { name, line, done } = TENANT[who], given = (ok: boolean): void => { if (ok) this.menuAs(name, GIVEN[who], [['Merci']]); };
    if (progress.looted('logis')) { this.menuAs(name, done, [['Merci']]); return; }
    if (who === 'aubin') this.menuAs(name, [line, ...WALL.map((a) => (a === 'arme_longue' ? `Arme rallongée : ${BOONS[a].text}.` : `Arme épaisse : ${BOONS[a].text}.`)), ...(progress.village.boons.some(isArm) ? ['Elle remplacera celle que vous avez déjà trouvée.'] : formOf(progress.profile, progress.profile.hero) ? [REFONTE.rack] : [])].join('\n'), [...WALL.map((a): Reply => [BOONS[a].name, () => given(progress.takeArm('logis', a))]), [NO_THANKS]]);
    else if (who === 'mathurin') this.menuAs(name, line, [...PILES.map(([m, say]): Reply => [say, () => given(progress.takeMatter('logis', { [m]: SHARE }))]), [NO_THANKS]]);
    else this.menuAs(name, line, [...MARKS.filter((m) => !progress.looted(m)).map((m): Reply => [FLAMES[m], () => given(progress.mark(m))]), [NO_THANKS]]);
  }

  private event(): void {
    const e = this.progress.villageEvent();
    if (!e) return;
    this.open('dialog', {
      speaker: e.speaker, text: e.text, choices: e.choices,
      onChoice: (i: number) => { this.open('dialog', { speaker: e.speaker, text: this.progress.resolveEvent(i) }); },
    });
  }
  private nights(): void { const list = this.progress.unlocked('veille') ? [...NIGHTS, VIGIL_SPEC] : NIGHTS; this.open('nights', { nights: list.map((n) => ({ index: n.index, name: n.name, intro: n.intro })), ready: this.progress.ready() }); }
  private open(screen: 'dialog' | 'shop' | 'chest' | 'nights' | 'anvil' | 'gear', data: unknown): void { this.freeMouse(); this.ui.show(screen, data); }
}
/** Numéro porté par l'identifiant : « porte:3 » → 3. */
const index = (id: string): number => Number(id.slice(id.indexOf(':') + 1));
