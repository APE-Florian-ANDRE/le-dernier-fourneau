/** Le portrait, dans le journal : ce qui a changé ce héros, ce qui peut encore le changer, et une image à garder. */
import type { HeroId } from '../../core/types';
import { photoName, savePicture } from '../../game/photo';
import { MARKS, marksOn, PORTRAIT } from '../../game/portrait';
import { wornLook } from '../../game/looks';
import type { ScreenEnv } from '../data';
import { armsOf } from '../data';
import { h } from '../dom';
import { HEROES, heroOf } from '../names';
import { drawSheet } from '../portrait';

export function portraitPanel(env: ScreenEnv, box: HTMLElement, back: () => void, site: string, hero: HeroId = env.progress.profile.hero): void {
  const p = env.progress.profile, marks = marksOn(p, hero), got = marks.filter((m) => m.names.length), rest = marks.filter((m) => !m.names.length), who = heroOf(hero), legend = hero === p.hero ? env.progress.legend() : null;
  const say = h('p', { class: 'jr-hint', role: 'status' }), img = h('img', { class: 'po-arms', src: armsOf(hero, wornLook(p, hero)), alt: '' }), first = (n: string): string => n.split(' ')[0]!;
  const read = (sel: string): string => box.querySelector(sel)?.textContent ?? '';
  const save = async (): Promise<void> => {
    let ok = false;
    try {
      // Les mots de la page, tels qu'ils sont affichés : l'image parle la même langue.
      const rows = [...box.querySelectorAll('[data-mark]')].map((e) => ({ what: e.querySelector('b')?.textContent ?? '', names: [...e.querySelectorAll('i')].map((i) => i.textContent ?? '').join(' · ') }));
      await img.decode?.().catch(() => undefined);
      ok = await savePicture(drawSheet({ name: read('h2'), under: read('.po-who'), told: read('.po-told'), count: read('.po-count'), rows, foot: `${document.title} · ${site.replace(/^https:..|.$/g, '')}`, font: getComputedStyle(box).fontFamily }, img.naturalWidth ? img : null), photoName(new Date()).replace('fourneau-', `fourneau-${hero}-`));
    } catch (e) { console.warn('[portrait] image impossible', e); }
    say.textContent = ok ? PORTRAIT.ready : PORTRAIT.failed; say.scrollIntoView?.({ block: 'nearest' });
  };
  box.replaceChildren(
    h('div', { class: 'ar-heroes', role: 'group', 'aria-label': 'Héros' }, ...HEROES.map((x) => h('button', { class: 'ink', type: 'button', 'data-face': x.id, 'aria-pressed': String(x.id === hero), onclick: () => { portraitPanel(env, box, back, site, x.id); box.querySelector<HTMLElement>(`[data-face="${x.id}"]`)?.focus({ preventScroll: true }); } }, first(x.name)))),
    h('div', { class: 'po-head' }, h('div', null, h('h2', null, legend ? legend.name : who.name), h('p', { class: 'jr-step po-who' }, legend ? who.name : who.role), legend ? h('p', { class: 'jr-who po-told' }, legend.told) : '', h('p', { class: 'jr-hint po-count' }, got.length === 0 ? PORTRAIT.none : got.length === MARKS ? PORTRAIT.full : got.length === 1 ? PORTRAIT.one : `${got.length} traces sur ${MARKS}`)), img),
    ...got.map((m) => h('p', { class: 'jr-goal', 'data-mark': '' }, h('b', null, m.what), h('span', null, ...m.names.map((n) => h('i', null, n)), m.seen ? h('small', null, m.seen) : ''))),
    h('button', { class: 'ink jr-copy', type: 'button', 'data-save': '', onclick: () => { void save(); } }, PORTRAIT.save), say,
    ...(rest.length ? [h('p', { class: 'jr-from' }, PORTRAIT.more), ...rest.map((m) => h('p', { class: 'jr-goal' }, h('b', null, m.what), h('span', null, m.how)))] : []),
    h('button', { class: 'ink jr-copy', type: 'button', 'data-back': '', onclick: back }, PORTRAIT.back));
  box.scrollTop = 0;
}
