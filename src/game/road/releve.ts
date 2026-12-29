/** Un autre héros sur le chemin : ce qu'il propose, et la place qu'il prend si on la lui laisse. */
import type { ArtId, HeroId, RoadSpot } from '../../core/types';
import { left, offered, PASSED, taught } from '../lecons';
import { PASS, PASSES, passFrom } from '../passes';
import { PLIS, wornPli } from '../pli';
import { lesson, RELAY_NAMES, SHOWN, VOICES } from '../releve';
import type { RoadHost } from '.';
import type { Around } from './recits';

type At = readonly [x: number, z: number];
/** En local du chemin : au bord du sentier, là où il quitte la galerie du village. */
export const RELAY_AT: At = [-5.5, 25];
const ID: RoadSpot = 'passant:releve', LEARN = 'Lui demander de vous montrer', SWAP = 'Lui laisser la suite', LATER = 'Poursuivre votre route', TEACH = 'Lui demander une leçon', TAKE = 'L’apprendre, pour toujours', THINK = 'Y réfléchir encore';
export class Releve {
  private met = false; private at: At = RELAY_AT;
  constructor(private readonly host: RoadHost, private readonly around: Around) {}
  private get who(): HeroId | null { return this.host.progress.relay; }
  enter(): void { this.met = false; this.stand(RELAY_AT); }
  /** Pose, à cet endroit, celui qui attend ; ou personne. */
  private stand(at: At): void { const { who } = this; this.at = at; this.around.show(ID, null); if (who) this.around.show(ID, at, who); }
  talk(): void {
    const { host, around, who } = this, { progress } = host; if (!who) return; const { profile, village: v } = progress, { hero } = profile, name = RELAY_NAMES[who], r = v.tale.releve;
    if (!this.met && r?.turn !== v.turn) { this.met = true; around.say(name, VOICES[who].meet); return; }
    const pli = lesson(profile, r, v.turn, who, hero), acts: { say: string; go(): void }[] = [], lines = [VOICES[who].after];
    if (pli) {
      const d = PLIS[pli]; lines.push(`Pli : ${d.name}`, d.text, d.cost, wornPli(profile, hero) ? 'Cette nuit, il remplacerait le vôtre.' : 'Pour cette nuit seulement.');
      acts.push({ say: LEARN, go: () => { if (this.who !== who || !progress.borrow(pli)) return; around.say(name, SHOWN[pli]); host.ctx.bus.emit('village:note', { title: d.name, line: 'Jusqu’à votre retour au village.', time: 6 }); } });
    }
    const art = offered(profile, who, hero); if (art) acts.push({ say: TEACH, go: () => this.teach(who, art) });
    if (passFrom(profile, who, hero)) acts.push({ say: PASS.ask, go: () => this.pass(who) });
    acts.push({ say: SWAP, go: () => { if (this.who === who && !around.awake()) host.swap?.(who, this.at, (left) => { this.stand(left); host.ctx.bus.emit('village:note', { title: RELAY_NAMES[hero], line: VOICES[hero].stay, time: 6 }); }); } });
    host.open({ speaker: name, text: lines.join('\n'), choices: [...acts.map((a) => a.say), LATER], onChoice: (i) => acts[i]?.go() });
  }
  /** Sa compétence à la place de la vôtre : le prix d'abord. */
  private pass(who: HeroId): void {
    const { host, around } = this, { progress } = host, by = passFrom(progress.profile, who, progress.profile.hero); if (!by) return; const d = PASSES[by], name = RELAY_NAMES[who];
    host.open({ speaker: name, text: [`Compétence : ${d.name}`, d.text, ...(d.more ? [d.more] : []), ...PASS.rule].join('\n'), choices: [PASS.take, PASS.think], onChoice: (i) => {
      if (i !== 0 || this.who !== who || !progress.takePass()) return; around.say(name, d.done); host.ctx.bus.emit('village:note', { title: d.name, line: PASS.news, time: 6 });
    } });
  }
  /** On lit ce que l'on gagne et ce que l'on ferme avant de dire oui : cela ne se refait pas. */
  private teach(who: HeroId, art: ArtId): void {
    const { host, around } = this, { progress } = host, { hero } = progress.profile, a = taught(art), name = RELAY_NAMES[who];
    host.open({ speaker: name, text: [`Geste : ${a.name}`, a.text, a.cost, `Il prendra la place de vos premiers gestes, qui se fermeront : ${left(hero)}.`, 'Une seule leçon par héros, et l’on n’y revient pas.'].join('\n'), choices: [TAKE, THINK], onChoice: (i) => {
      if (i !== 0 || this.who !== who || !progress.learn(art)) return; around.say(name, PASSED[who]); host.ctx.bus.emit('village:note', { title: a.name, line: 'Un geste appris, pour toujours.', time: 6 });
    } });
  }
}
