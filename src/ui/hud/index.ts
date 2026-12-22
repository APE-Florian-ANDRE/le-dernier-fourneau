/** HUD en jeu. Ne reçoit jamais la souris (pointer-events: none dans hud.css). */
import type { Ctx, LevelId, Progress } from '../../core/types';
import { FlagCell, h, key, TextCell } from '../dom';
import { DamageNumbers } from './numbers';
import { Guide } from './guide';
import { Kit } from './kit';
import { Announcer, BossBar } from './messages';
import { Projector } from './project';
import { Reticle } from './reticle';
import { Chevrons, ThreatBook } from './threats';
import { Vitals } from './vitals';
import { WaveArrows } from './waves';

export class Hud {
  readonly el: HTMLElement;
  readonly guide: Guide;
  private pj: Projector; private book: ThreatBook; private chevrons: Chevrons; private numbers: DamageNumbers;
  private vitals: Vitals; private kit: Kit; private reticle: Reticle; private news: Announcer; private boss: BossBar; private arrows: WaveArrows;
  private night: FlagCell; private wave: TextCell; private foes: TextCell; private poll = 0;
  /** Index de la première vague de la nuit : le compte s'affiche juste que le directeur parte de 0 ou de 1. */
  private firstWave = -1;
  private prompt: HTMLElement; private promptText: TextCell; private promptOn: FlagCell;

  constructor(private ctx: Ctx, progress: Progress, say: (t: string) => void) {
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
    const w = h('strong', null), f = h('span', null), pt = h('span', null);
    this.wave = new TextCell(w); this.foes = new TextCell(f); this.promptText = new TextCell(pt);
    this.prompt = h('div', { class: 'prompt' }, key('E'), pt);
    this.promptOn = new FlagCell(this.prompt, 'on');
    this.el = h('div', { class: 'hud', 'aria-hidden': 'true' },
      this.vitals.edge, this.numbers.el, this.arrows.el, this.chevrons.el, this.reticle.el,
      this.vitals.el, this.kit.el, this.vitals.fame, this.vitals.purse,
      h('div', { class: 'wave' }, w, f), this.boss.el, this.news.el, this.guide.el, this.prompt);
    this.night = new FlagCell(this.el, 'is-night');
    this.listen();
  }

  private listen(): void {
    const b = this.ctx.bus;
    b.on('night:start', (e) => { this.reset(); this.firstWave = -1; this.news.push(3, e.name, e.intro, 4); });
    b.on('wave:start', (e) => {
      if (this.firstWave < 0) this.firstWave = e.index;
      this.wave.set(`Vague ${e.index - this.firstWave + 1} sur ${e.total}`);
      this.news.push(2, e.title, e.line, 3);
    });
    b.on('wave:end', () => this.news.push(1, 'Répit', 'Reprenez votre souffle.', 2));
    b.on('boss:start', (e) => { this.wave.set('Le chef'); this.news.push(4, e.name, '', 3); });
    b.on('boss:phase', (e) => {
      if (e.phase === 1) this.news.push(4, 'La fonte chauffe', 'Il charge en ligne droite : sortez du couloir.', 3.2);
      else this.news.push(4, 'Le glas', 'Après le cercle, la masse retombe. Bougez encore.', 3.2);
    });
    b.on('foe:death', (e) => { if (e.foe.kind === 'sonneur') { this.wave.set(''); this.news.push(4, 'La cloche se tait', '', 3.6); } });
    b.on('unique:forged', (e) => this.news.push(3, e.name, 'Pièce unique forgée.', 3));
    b.on('village:note', (e) => { this.news.clear(); this.news.push(1, e.title, e.line, e.time ?? 3.2); });
    b.on('night:dawn', () => { this.arrows.clear(); this.book.clear(); this.wave.set('L’aube'); this.news.push(4, 'L’aube se lève', 'Les Sourds reculent.', 4); });
    b.on('player:hurt', (e) => { if (e.result === 'hit') this.vitals.hurt(e.amount / Math.max(1, this.ctx.stats().maxHp)); });
    b.on('player:death', () => { this.arrows.clear(); this.book.clear(); });
    b.on('interact:near', (e) => { if (e) this.promptText.set(e.label); this.promptOn.set(!!e); });
  }

  private reset(): void {
    this.news.clear(); this.boss.clear(); this.arrows.clear(); this.book.clear(); this.numbers.clear(); this.vitals.reset();
    this.wave.set(''); this.promptOn.set(false);
  }
  /** Au changement de lieu, rien de la nuit précédente ne doit rester à l'écran. */
  private place: LevelId | null = null;
  setPlace(id: LevelId | null): void {
    if (id === this.place) return;
    this.place = id;
    this.night.set(id === 'forge');
    if (id !== 'forge') this.reset(); else this.promptOn.set(false);
  }

  update(dt: number): void {
    const night = this.place === 'forge';
    this.vitals.update(dt, night);
    this.news.update(dt);
    if (!night) return;
    this.pj.begin();
    this.book.update(dt);
    this.kit.update(); this.reticle.update(dt); this.chevrons.update(); this.numbers.update(dt);
    this.arrows.update(dt); this.boss.update(dt); this.guide.update(dt);
    this.poll -= dt;
    if (this.poll <= 0) {
      this.poll = 0.25;
      const n = this.ctx.foes().aliveCount();
      this.foes.set(n > 1 ? `${n} Sourds debout` : n === 1 ? '1 Sourd debout' : '');
    }
  }
}
