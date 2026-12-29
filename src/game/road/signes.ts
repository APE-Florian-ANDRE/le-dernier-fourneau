/** Sur le chemin : le signe laissé à chaque héros, et la lettre cachetée du tour. */
import { ORIGIN } from '../../core/route';
import type { HeroId, RoadSpot } from '../../core/types';
import { curioOf, PLACES } from '../curios';
import { letterOf, UNDER, type Letter } from '../lettres';
import { OWN, OWN_FROM } from '../propre';
import { TRAITS } from '../traits';
import type { RoadHost } from '.';
import type { Around } from './recits';

type At = readonly [x: number, z: number];
/** En local du chemin : à l'écart du sentier, loin des Sourds. */
export const SIGNS: Readonly<Record<HeroId, At>> = { brenna: [19, 29], oric: [31, 25], sifa: [36, -14], ilse: [22, -14] };
const HEROES = Object.keys(SIGNS) as HeroId[];
/** Mètres : le signe se laisse deviner. */
export const GLIMPSE = 13;
const LATER = 'Plus tard', THINK = 'Je veux y réfléchir', NAME = 'Une lettre cachetée', FROZEN = 'Le papier a gelé, la cire a tenu.', DEEDS = ['La porter fermée', 'L’ouvrir', 'La laisser'] as const;
/** Jamais là où dort la trouvaille du tour. */
export const letterAt = (turn: number): At => PLACES[(PLACES.indexOf(curioOf(turn).at) + 3) % PLACES.length]!;

export class Signes {
  private hinted = false;
  constructor(private readonly host: RoadHost, private readonly around: Around) {}
  private get hero(): HeroId { return this.host.progress.profile.hero; }
  private get own() { return this.host.progress.village.tale.propre?.[this.hero]; }
  private get letter(): Letter | null { const { progress } = this.host, { turn } = progress.village.road; return progress.looted('lettre') ? null : letterOf(progress.village.tale.lettres, turn, this.host.ctx.won?.() ?? 0); }
  private note(title: string, line: string, time = 5): void { this.host.ctx.bus.emit('village:note', { title, line, time }); }

  enter(won: number): void {
    const { own, hero, around } = this; this.hinted = false; const there = own?.step === 'dit' ? !OWN[hero].answers[own.did ?? 0].gone : own !== undefined || won >= OWN_FROM;
    for (const h of HEROES) around.show(`butin:signe:${h}`, h === hero && there ? SIGNS[h] : null);
    around.show('butin:lettre', this.letter ? letterAt(this.host.progress.village.road.turn) : null);
  }
  /** Une fois par trajet, quand il reste quelque chose à y faire. */
  step(): void {
    if (this.hinted || this.around.awake() || this.own?.step === 'promis' || this.own?.step === 'dit') return;
    const p = this.host.ctx.player().position, [x, z] = SIGNS[this.hero]; if (!this.own && (this.host.ctx.won?.() ?? 0) < OWN_FROM) return;
    if (Math.hypot(p.x - ORIGIN.chemin[0] - x, p.z - ORIGIN.chemin[1] - z) > GLIMPSE) return;
    this.hinted = true; this.note('', 'Quelque chose dépasse de la neige, à l’écart du sentier.', 4);
  }
  /** Vrai si l'objet est à lui. */
  take(loot: string): boolean {
    if (loot === 'lettre') { if (!this.around.awake()) this.read(); return true; }
    if (!loot.startsWith('signe:')) return false;
    if (loot === `signe:${this.hero}` && !this.around.awake()) this.look(); return true;
  }
  private look(): void {
    const { host, around, hero, own } = this, d = OWN[hero], { progress } = host, id: RoadSpot = `butin:signe:${hero}`;
    if (!own) { host.open({ speaker: d.title, text: d.find, choices: [d.yes, LATER], onChoice: (i) => {
      if (i !== 0 || this.own) return; progress.retell((t) => { (t.propre ??= {})[hero] = { step: 'promis' }; }); around.say(d.title, [d.brief, d.goalText].join('\n'));
    } }); return; }
    if (own.step === 'promis') { around.say(d.title, [d.brief, d.goalText].join('\n')); return; }
    if (own.step === 'dit') { around.say(d.title, d.answers[own.did ?? 0].seen); return; }
    host.open({ speaker: d.title, text: d.back, choices: [...d.answers.map((a) => a.say), THINK], onChoice: (i) => {
      const a = d.answers[i]; if (!a || this.own?.step !== 'tenu') return; const did = i as 0 | 1, t = TRAITS[a.trait];
      progress.retell((k) => { k.propre![hero] = { step: 'dit', did }; }, a.trait); if (a.gone) around.took(id, true);
      around.say(d.title, a.reply); this.note(`Trait : ${t.name}`, [t.text, t.cost, 'À changer dans la maîtrise.'].join(' '), 7);
    } });
  }
  private read(): void {
    const { host, around, letter: l } = this, { progress } = host; if (!l) return;
    const keep = (state: 'fermee' | 'ouverte'): void => { progress.retell((t) => { (t.lettres ??= {})[l.who] = state; }); around.took('butin:lettre', true); };
    host.open({ speaker: NAME, text: [FROZEN, l.to].join(' '), choices: [...DEEDS], onChoice: (i) => {
      if (i > 1 || progress.village.tale.lettres?.[l.who]) return;
      if (i === 0) { progress.village.road.taken.push('lettre'); keep('fermee'); this.note(NAME, 'Vous la glissez contre vous, la cire intacte.', 4); return; }
      // La matière d'abord : une fois la lettre en poche, la pierre est vide.
      progress.takeMatter('lettre', UNDER); keep('ouverte'); around.say(NAME, l.text); this.note('Sous la pierre', 'De la ferraille, du cuir et de la résine.', 5);
    } });
  }
}
