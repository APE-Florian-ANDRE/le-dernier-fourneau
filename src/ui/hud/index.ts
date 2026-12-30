/** HUD en jeu. Ne reçoit jamais la souris (pointer-events: none dans hud.css). */
import { SURPRISE } from '../../game/surprises';
import { modsOf } from '../../core/mods';
import { isNight } from '../../core/route';
import type { Ctx, EliteId, LevelId, NpcId, Progress } from '../../core/types';
import { featOf } from '../../game/feats';
import { DRILL_GOAL } from '../../game/foebook';
import { act, FlagCell, h, TextCell } from '../dom';
import { ComboGauge } from './combo';
import { DuelBar } from './duel';
import { DamageNumbers } from './numbers';
import { FireBar } from './fire';
import { Guide } from './guide';
import { Kit } from './kit';
import { Announcer, BossBar } from './messages';
import { FoeMarks } from './marks';
import { Projector } from './project';
import { Errands, QuestTrack } from './quests';
import { Reticle } from './reticle';
import { Chevrons, ThreatBook } from './threats';
import { ANSWERS, ELITES, eliteName, KINDS, MATTER, NPCS, promptNote, waveLabel } from './texts';
import { Vitals } from './vitals';
import { CallHint, WaveArrows } from './waves';

/** Silence entre deux annonces d’un trait déjà vu dans la nuit ; l’étiquette au-dessus du Sourd suffit. */
const ELITE_GAP = 40;

export class Hud {
  readonly el: HTMLElement;
  readonly guide: Guide;
  private pj: Projector; private book: ThreatBook; private chevrons: Chevrons; private numbers: DamageNumbers;
  private vitals: Vitals; private kit: Kit; private reticle: Reticle; private news: Announcer; private boss: BossBar; private arrows: WaveArrows;
  private combo: ComboGauge; private marks: FoeMarks; private quests: QuestTrack; private errands: Errands; private call: CallHint; private duel: DuelBar; private fire: FireBar; private arena: FlagCell;
  /** Exercice en cours, et ce que valait la dernière réponse. */ private drill: FlagCell; private answer = '';
  private night: FlagCell; private road: FlagCell; /** À pied, au calme. */ private walking = false; private wave: TextCell; private foes: TextCell; private poll = 0;
  /** Index de la première vague de la nuit : le compte s'affiche juste que le directeur parte de 0 ou de 1. */
  private firstWave = -1;
  /** Veille sans fin : le compte des vagues reste affiché, chef compris. */
  private vigil = false;
  private traits = new Set<EliteId>(); private eliteQuiet = 0;
  private prompt: HTMLElement; private promptText: TextCell; private promptOn: FlagCell;
  private near: { id: string; label: string } | null = null;

  constructor(private ctx: Ctx, private progress: Progress, say: (t: string) => void, ping?: () => number) {
    this.pj = new Projector(ctx.camera);
    this.book = new ThreatBook(ctx);
    this.chevrons = new Chevrons(this.pj, this.book);
    this.numbers = new DamageNumbers(ctx, this.pj);
    this.vitals = new Vitals(ctx, progress);
    this.kit = new Kit(ctx, progress);
    this.reticle = new Reticle(ctx, this.pj, this.book);
    this.news = new Announcer(say);
    this.boss = new BossBar(ctx);
    this.arrows = new WaveArrows(ctx, this.pj);
    this.guide = new Guide(ctx, progress);
    this.combo = new ComboGauge(ctx); this.marks = new FoeMarks(ctx, this.pj, this.guide); this.quests = new QuestTrack(ctx, progress);
    this.errands = new Errands(ctx, progress); this.call = new CallHint(ctx); this.duel = new DuelBar(ctx, ping); this.fire = new FireBar(ctx);
    const w = h('strong', null), f = h('span', null), pt = h('span', null);
    this.wave = new TextCell(w); this.foes = new TextCell(f); this.promptText = new TextCell(pt);
    this.prompt = h('div', { class: 'prompt' }, act('action'), pt);
    this.promptOn = new FlagCell(this.prompt, 'on');
    this.el = h('div', { class: 'hud', 'aria-hidden': 'true' },
      this.vitals.edge, this.marks.el, this.numbers.el, this.arrows.el, this.chevrons.el, this.reticle.el,
      this.vitals.el, this.combo.el, this.kit.el, this.vitals.fame, this.vitals.purse,
      h('div', { class: 'wave' }, w, f), this.call.el, this.quests.el, this.errands.el, this.boss.el, this.fire.el, this.duel.el, this.news.el, this.guide.el, this.prompt);
    this.night = new FlagCell(this.el, 'is-night'); this.road = new FlagCell(this.el, 'is-road'); this.arena = new FlagCell(this.el, 'is-duel'); this.drill = new FlagCell(this.el, 'is-drill');
    this.listen();
  }

  private listen(): void {
    const b = this.ctx.bus;
    b.on('night:start', (e) => {
      this.drill.set(false);
      this.reset(); this.quests.rest(); this.call.offer(false); this.firstWave = -1; this.vigil = false; this.traits.clear(); this.eliteQuiet = 0;
      this.news.push(3, e.name, e.intro, 4);
      const aim = featOf(this.progress.profile.aim); if (aim) this.news.push(1, `Vous visez : ${aim.name}`, aim.text, 3.2, true);
      const heat = modsOf(this.ctx).heat;
      // La ferveur tient la place du compte des vagues jusqu’à la première.
      if (heat > 0) { this.wave.set(`Ferveur ${heat}`); this.news.push(1, `Ferveur ${heat}`, 'Vos serments tiennent jusqu’à la fin de la nuit.', 2.4); }
    });
    b.on('practice:start', (e) => {
      this.reset(); this.guide.rest(); this.drill.set(true); this.answer = '';
      this.wave.set(`Série : 0 sur ${DRILL_GOAL}`); this.news.push(3, `Exercice : ${KINDS[e.kind]}`, `${DRILL_GOAL} bonnes réponses de suite, sans être touché. Vous ne pouvez pas mourir ici.`, 4.5);
    });
    b.on('practice:score', (e) => {
      this.wave.set(e.streak > DRILL_GOAL ? `Série : ${e.streak}` : `Série : ${e.streak} sur ${DRILL_GOAL}`); this.answer = ANSWERS[e.answer]; this.poll = 0;
      if (e.won) this.news.push(3, `${KINDS[e.kind]} : appris`, 'C’est noté dans votre carnet. Continuez, ou mettez en pause pour en choisir un autre.', 4.5);
    });
    b.on('wave:start', (e) => {
      if (this.firstWave < 0) this.firstWave = e.index;
      this.vigil = e.total <= 0;
      this.wave.set(waveLabel(e.index - this.firstWave + 1, e.total));
      this.news.push(2, e.title, e.line, 3);
    });
    b.on('wave:end', () => this.news.push(1, 'Répit', 'Reprenez votre souffle.', 2));
    b.on('boss:start', (e) => { if (!this.vigil) this.wave.set('Le chef'); this.news.push(4, e.name, '', 3); });
    b.on('boss:phase', (e) => {
      if (e.foe.kind === 'fondeuse') { if (e.phase === 1) this.news.push(4, 'La fonte coule', 'Elle verse en ligne : sortez du couloir.', 3.2); else this.news.push(4, 'Le sol se referme', 'Gardez un passage libre derrière vous.', 3.2); return; }
      if (e.phase === 1) this.news.push(4, 'La fonte chauffe', 'Il charge en ligne droite : sortez du couloir.', 3.2);
      else this.news.push(4, 'Le glas', 'Après le cercle, la masse retombe. Bougez encore.', 3.2);
    });
    b.on('foe:death', (e) => { if (e.foe.kind === 'fondeuse') { this.wave.set(''); this.news.push(4, 'La fonte fige', '', 3.6); } else if (e.foe.kind === 'sonneur') { if (!this.vigil) this.wave.set(''); this.news.push(4, 'La cloche se tait', this.vigil ? 'La veille continue.' : '', 3.6); } });
    b.on('night:kneel', () => this.wave.set(''));
    b.on('fire:drawn', () => this.news.push(2, 'Elle a puisé dans votre feu', 'Quand elle s’y penche, frappez pour renverser sa poche.', 3));
    b.on('elite:spawn', (e) => {
      const first = !this.traits.has(e.elite);
      if (!first && this.eliteQuiet > 0) return;
      this.traits.add(e.elite); this.eliteQuiet = ELITE_GAP;
      this.news.push(1, eliteName(e.foe.kind, e.elite), first ? ELITES[e.elite].line : '', first ? 2.8 : 1.8);
    });
    b.on('quest:surprise', (e) => {
      if (e.state === 'offre') this.news.push(1, `Imprévu : ${e.title}`, e.text, 4.5, true);
      else if (e.state === 'tenue') this.news.push(1, 'Imprévu saisi', e.hold ? 'Votre corps sait faire autrement. Un éclat de fonte en plus de la matière.' : e.title, 3, true);
      else if (e.text) this.news.push(1, e.title, e.text, 3, true);
      else if (e.hold) this.news.push(1, 'À contre-main : perdu', 'L’habitude a été plus forte.', 3, true);
      else if (e.prey) this.news.push(1, 'Le pillard est ressorti', 'Son sac est parti avec lui.', 3, true);
    });
    b.on('quest:progress', (e) => {
      // L'imprévu a son annonce à lui.
      if (!e.ready || e.id === SURPRISE) return;
      const npc = this.progress.quests().find((q) => q.id === e.id)?.npc;
      this.news.push(1, 'Objectif atteint', npc ? `${e.title}. ${NPCS[npc]} vous attend au village.` : e.title, 3.2, true);
    });
    b.on('feat:news', (e) => (e.done ? this.news.push(1, `Fait d’armes : ${e.name}`, 'C’est inscrit dans votre journal.', 3.2, true) : this.news.push(1, `${e.name} : rompu`, 'Ce sera pour une autre nuit.', 2.4, true)));
    b.on('art:open', () => this.news.push(1, 'Un palier de maîtrise s’ouvre', 'Choisissez votre geste au village, dans le journal.', 3.6, true));
    b.on('quest:accepted', (e) => this.news.push(1, 'Quête acceptée', e.title, 2.4, true));
    b.on('quest:claimed', (e) => this.news.push(1, 'Quête accomplie', e.reward ? `${e.title}. ${e.reward}` : e.title, 3.4, true));
    b.on('unique:forged', (e) => this.news.push(3, e.name, 'Pièce unique forgée.', 3));
    b.on('village:note', (e) => { if (!isNight(this.place)) this.news.clear(); this.news.push(1, e.title, e.line, e.time ?? 3.2); });
    // Il ne reste que quelques secondes pour choisir : l'annonce passe devant « Répit ».
    b.on('night:recall', (e) => { if (e.state === 'offre' && e.title) { this.news.clear(); this.news.push(3, e.title, e.line ?? '', 11); } else if (e.state === 'prise') this.news.clear(); });
    b.on('place:wait', (e) => { if (e.on) this.news.push(1, 'La herse est baissée', e.failed ? 'La herse ne répond pas. Reculez, puis revenez.' : 'La herse est prise par le gel. Encore un instant.', 4); });
    b.on('road:nest', (e) => this.news.push(2, 'Le nid de la corneille', `+${e.gold} or, +${e.shards} éclats de fonte`, 3));
    b.on('road:loot', (e) => { if (e.gold || e.shards) this.news.push(1, e.shards ? 'Un jeton de descente' : 'Une bourse perdue', e.shards ? `+${e.shards} éclat${e.shards > 1 ? 's' : ''} de fonte` : `+${e.gold} or`, 3); });
    b.on('road:matter', ({ got, have }) => { const l = (['fer', 'cuir', 'resine'] as const).filter((m) => got[m]); this.news.push(1, l.map((m) => `${MATTER[m]} +${got[m]}`).join(', '), `Pour l’établi de Maud. En réserve : ${l.map((m) => have[m]).join(', ')}.`, 2.6); });
    b.on('road:curio', (e) => this.news.push(1, e.name, e.text, 6.5));
    b.on('road:piece', (e) => this.news.push(2, e.name, e.worn ? 'Trouvée en route. Vous la portez.' : 'Trouvée en route. Elle est dans votre équipement.', 3.4));
    b.on('night:dawn', ({ still }) => { this.arrows.clear(); this.book.clear(); this.wave.set(still ? 'Le feu tient' : 'L’aube'); if (still) this.news.push(4, 'Le feu tient', 'La nuit, elle, n’est pas finie.', 4); else this.news.push(4, 'L’aube se lève', 'Les Sourds reculent.', 4); });
    b.on('player:hurt', (e) => { if (e.result === 'hit') this.vitals.hurt(e.amount / Math.max(1, this.ctx.stats().maxHp)); });
    b.on('player:death', () => { this.arrows.clear(); this.book.clear(); });
    b.on('interact:near', (e) => { this.near = e; this.invite(); });
    // Quête prise ou rendue sans s’éloigner : l’invite change aussi.
    b.on('quest:accepted', () => this.invite()); b.on('quest:claimed', () => this.invite());
  }

  private invite(): void {
    const e = this.near;
    if (e) this.promptText.set(e.label + (e.id in NPCS ? promptNote(e.id as NpcId, this.progress.quests()) : ''));
    this.promptOn.set(!!e);
  }

  private reset(): void {
    this.news.clear(); this.boss.clear(); this.fire.clear(); this.arrows.clear(); this.book.clear(); this.numbers.clear(); this.vitals.reset(); this.marks.clear(); this.quests.clear(); this.call.clear();
    this.wave.set(''); this.promptOn.set(false);
  }
  /** Au changement de lieu, rien de la nuit précédente ne doit rester à l'écran. */
  private place: LevelId | null = null;
  setPlace(id: LevelId | null): void {
    if (id === this.place) return;
    this.place = id;
    this.night.set(isNight(id) && !this.walking); this.arena.set(id === 'arene');
    if (id !== 'arene') this.duel.clear();
    if (!isNight(id)) { this.drill.set(false); this.near = null; this.reset(); this.errands.refresh(); } else this.promptOn.set(false);
  }

  /** Entre deux nuits, à pied : la vie, le viseur, les attaques annoncées et les dégâts ; rien de ce qui se compte en vagues. */
  setRoad(on: boolean): void {
    if (on === this.walking) return;
    this.walking = on; this.road.set(on); this.night.set(isNight(this.place) && !on); if (on) { this.drill.set(false); this.reset(); }
  }

  /** La touche G ferait venir le groupe suivant de la vague. */
  callNext(on: boolean): void { this.call.next(on); }

  update(dt: number): void {
    const night = isNight(this.place) && !this.walking, duel = this.place === 'arene';
    this.vitals.update(dt, night || duel || this.walking);
    this.news.update(dt);
    if (this.walking) { this.pj.begin(); this.book.update(dt); this.reticle.update(dt); this.chevrons.update(); this.numbers.update(dt); return; }
    if (!night && !duel) { if (this.place === 'village') this.errands.update(); return; }
    this.pj.begin();
    this.book.update(dt);
    this.kit.update(); this.reticle.update(dt); this.chevrons.update(); this.numbers.update(dt); this.combo.update();
    if (duel) { this.duel.update(dt); this.guide.teach(dt); return; }
    this.arrows.update(dt); this.boss.update(dt); this.guide.update(dt);
    this.marks.update(dt); this.quests.update(dt); this.call.update(dt); this.eliteQuiet -= dt;
    this.poll -= dt;
    if (this.poll <= 0) {
      this.poll = 0.25;
      const n = this.ctx.foes().aliveCount();
      this.foes.set(this.drill.on ? this.answer : n > 1 ? `${n} Sourds debout` : n === 1 ? '1 Sourd debout' : '');
    }
  }
}
