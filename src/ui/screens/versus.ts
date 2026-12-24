/** Présentation des deux duellistes, avant la première manche. Le jeu passe seul à la suite ; hors ligne, Entrée, Espace ou un clic l'y envoient (src/modes/duel.ts). */
import type { VersusData } from '../../core/duel';
import type { ScreenEnv, ScreenView } from '../data';
import type { Look } from '../../core/types';
import { armsOf, isObj, scenery } from '../data';
import { h, key } from '../dom';
import { heroOf } from '../names';

const KIND: Record<VersusData['mode'], string> = { entrainement: 'Entraînement', defi: 'Défi de la Fosse', ligne: 'Duel en ligne', tournoi: 'Coupe des Braises' };

export function versusScreen(env: ScreenEnv, data: unknown): ScreenView {
  const mine = env.progress.profile.hero, d = (isObj(data) ? data : { mode: 'entrainement', me: { hero: mine, name: '' }, rival: { hero: mine, name: '', title: '', line: '' } }) as unknown as VersusData;
  const side = (cls: string, hero: VersusData['me']['hero'], name: string, title: string, line: string, look?: Look | null): HTMLElement => h('div', { class: `vs-side ${cls}` },
    h('img', { src: armsOf(hero, look), alt: '' }), h('div', { class: 'vs-text' }, h('strong', null, name), h('span', null, title), line ? h('p', null, line) : null));
  const kind = d.bout ? `${KIND[d.mode]}, combat ${d.bout.n} sur ${d.bout.of}` : KIND[d.mode], me = heroOf(d.me.hero), him = heroOf(d.rival.hero), foe = d.rival.name || him.name;
  const el = h('section', { class: 'scr versus', role: 'img', 'aria-label': `${kind} : ${d.me.name || me.name} contre ${foe}` },
    h('img', { class: 'pit-back', src: scenery('arene'), alt: '' }), h('p', { class: 'vs-kind' }, kind, d.mode === 'ligne' ? null : ' · ', d.mode === 'ligne' ? null : key('Entrée'), d.mode === 'ligne' ? null : ' pour commencer'),
    side('left', d.me.hero, d.me.name || me.name, d.me.name && d.me.name !== me.name ? me.name : me.role, '', d.me.look),
    h('div', { class: 'vs-mid', 'aria-hidden': 'true' }, h('i', null), h('span', null, 'contre'), h('i', null)),
    side('right', d.rival.hero, foe, d.rival.title || him.role, d.rival.line, d.rival.look));
  env.say(`${kind}. ${foe}, ${d.rival.title || him.role}. ${d.rival.line}${d.mode === 'ligne' ? '' : ' Entrée pour commencer.'}`);
  return { el };
}
