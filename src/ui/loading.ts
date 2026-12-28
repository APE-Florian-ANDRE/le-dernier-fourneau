/** Chargement d'un lieu : sa gravure, son nom, un conseil tiré des règles, l'étape en cours et l'avancement réel. */
import { fill } from '../core/controls';
import { DUEL } from '../core/duel';
import type { LevelId } from '../core/types';
import { scenery, type Scenery } from './data';
import { h, ScaleCell, TextCell } from './dom';

interface Card { name: string; line: string; image: Scenery; tips: readonly string[] }
const CARDS: Readonly<Record<'forge' | 'village' | 'arene', Card>> = {
  forge: {
    name: 'La Porte des Soufflets', line: 'Ils remontent', image: 'nuit',
    tips: [
      'Une garde levée juste avant l’impact devient une parade : l’attaquant chancelle, et votre riposte frappe moitié plus fort.',
      'Un Sourd chancelant et presque à terre s’achève d’un seul coup. Cela rend un peu de vie et d’endurance.',
      'Garde levée, une frappe donne une bourrade : elle repousse les plus légers et brise la plaque des cuirassés.',
      'Une zone rouge au sol ne se pare pas : {esquive}, pour esquiver de côté.',
      'Pendant un répit, la touche {vague} appelle la vague suivante. Entre deux vagues, cela rapporte 2 pièces d’or.',
      'L’élan monte à chaque coup qui touche ; une blessure lui fait perdre un palier.',
      'À bout de souffle, on ne peut ni frapper ni garder. Baisser la garde laisse l’endurance revenir.',
      'La garde n’arrête tout que du bon côté. Du mauvais, la moitié du coup passe.',
    ],
  },
  village: {
    name: 'Val-Tison', line: 'Les cheminées fument encore', image: 'village',
    tips: [
      'Maud vend des améliorations qui durent. Père Anselin ouvre ses coffres contre de l’or.',
      'Seules les pièces portées agissent, une par emplacement. Le mannequin, près de la forge, sert à en changer.',
      'Deux pièces d’un même ensemble donnent un premier palier ; trois changent la façon de jouer.',
      'Une nuit quittée avant dix Sourds abattus ne fait pas avancer les quêtes.',
      'La touche {journal} ouvre le journal des quêtes. Elles se rendent en parlant à qui les a données.',
      'Les serments du registre durcissent les nuits. En échange, elles rapportent plus d’or et des éclats.',
    ],
  },
  arene: {
    name: 'La Fosse aux étincelles', line: 'Le puits de coulée, au bord du village', image: 'arene',
    tips: [
      'À la Fosse, les forces sont égales : ni équipement, ni améliorations, ni cartes.',
      `Il faut ${DUEL.wins} manches gagnantes. Au bout de ${DUEL.roundTime} secondes, la plus grande part de vie l’emporte.`,
      'Regardez d’où part l’arme adverse, et placez votre garde du même côté.',
      'Une parade réussie fait chanceler l’adversaire : c’est le moment de frapper.',
      'Une garde qui ne bouge plus se contourne. Changez de côté, ou donnez une bourrade.',
    ],
  },
};
/** Une arène de nuit a son nom, et les conseils de toutes les nuits. Le chemin ne se charge jamais derrière un écran. */
const night = (name: string): Card => ({ ...CARDS.forge, name });
export const PLACES: Readonly<Record<LevelId, Card>> = { ...CARDS, chemin: CARDS.village, neige: night('Le Deuxième Poste'), sape: night('Le Poste muet'), fonte: night('La Cour des Moules'), cloche: night('Le Puits de relève') };
/** Étapes de Places.load : fichiers, décor, puis programmes de rendu. */
export const stage = (k: number): string => (k < 0.5 ? 'Les modèles arrivent' : k < 0.8 ? 'Le décor se monte' : 'Les lumières se règlent');
/** Le jeu dit seul quand c'est fini : 100 % ne s'affiche jamais en attendant. */
export const shown = (k: number): number => Math.min(99, Math.max(0, Math.floor(k * 100)));

const TURN = 7;
export class Loading {
  /** Un chargement est affiché. */
  on = false;
  private readonly img = h('img', { alt: '', 'aria-hidden': 'true' });
  private readonly name = new TextCell(h('h1', null)); private readonly line = new TextCell(h('p', { class: 'ld-line' }));
  private readonly tip = new TextCell(h('p', { class: 'ld-tip' }));
  private readonly step = new TextCell(h('span', null)); private readonly pct = new TextCell(h('b', null));
  private readonly fill = new ScaleCell(h('i', { class: 'fill' }));
  private place: LevelId | null = null; private turn = 0; private age = 0;
  readonly el = h('div', { class: 'loading', role: 'progressbar', 'aria-label': 'Chargement', 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-hidden': 'true' },
    this.img, h('div', { class: 'ld-in' }, this.name.el, this.line.el, this.tip.el,
      h('div', { class: 'channel' }, this.fill.el), h('div', { class: 'ld-foot' }, this.step.el, this.pct.el)));

  /** `line` remplace la phrase du lieu, par exemple le nom de la nuit. */
  open(place: LevelId, line?: string): void {
    const p = PLACES[place];
    this.on = true; this.age = 0;
    if (place !== this.place) { this.img.setAttribute('src', scenery(p.image)); this.place = place; }
    this.name.set(p.name); this.line.set(line ?? p.line); this.next();
    this.el.classList.add('on'); this.el.setAttribute('aria-hidden', 'false');
  }
  set(k: number): void {
    const v = shown(k);
    this.fill.set(v / 100); this.pct.set(`${v} %`); this.step.set(stage(k));
    this.el.setAttribute('aria-valuenow', String(v)); this.el.setAttribute('aria-valuetext', `${stage(k)}, ${v} %`);
  }
  close(): void { this.on = false; this.el.classList.remove('on'); this.el.setAttribute('aria-hidden', 'true'); }
  update(dt: number): void { if (this.on && (this.age += dt) > TURN) { this.age = 0; this.next(); } }
  private next(): void { const { tips } = PLACES[this.place!]; this.tip.set(fill(tips[this.turn++ % tips.length]!)); }
}

/** Images des lieux, demandées une fois le titre affiché : elles seront là au premier voyage. */
const kept: HTMLImageElement[] = [];
export function warmScenery(): void {
  if (kept.length || typeof Image === 'undefined') return;
  for (const p of ['nuit', 'village', 'arene', 'brenna', 'oric', 'sifa', 'ilse'] as const) { const i = new Image(); i.src = scenery(p); kept.push(i); i.decode().catch(() => undefined); }
}
