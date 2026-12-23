/** Lancement : le nom se coule lettre à lettre, puis refroidit. C'est aussi le premier chargement ; toute touche passe la mise en scène. */
import type { ScreenEnv, ScreenView } from '../data';
import { scenery } from '../data';
import { h, reducedMotion, ScaleCell, TextCell } from '../dom';
import { shown, stage } from '../loading';
import { createLogo } from '../logo';

/** `quick` : page rechargée, sans mise en scène. `part` : avancement réel, null quand tout est prêt. */
export interface LaunchData { quick: boolean; part(): number | null; done(): void }
/** Durée de la coulée (millisecondes), d'accord avec stage.css ; et sans mouvement. */
export const POUR = 2500, STILL = 700;
const SPARKS = 16;

export function launchScreen(_env: ScreenEnv, data: unknown): ScreenView {
  const d = data as LaunchData, still = reducedMotion();
  let start = 0, over = d.quick, gone = false;
  const fill = new ScaleCell(h('i', { class: 'fill' })), step = new TextCell(h('span', null)), pct = new TextCell(h('b', null));
  const sparks = h('div', { class: 'la-sparks', 'aria-hidden': 'true' }, ...(d.quick || still ? [] : Array.from({ length: SPARKS }, (_, i) => {
    const s = h('i', null), side = i % 2 ? 1 : -1;
    for (const [k, v] of [['--x', `${8 + (i * 84) / SPARKS}%`], ['--dx', `${side * (1.5 + ((i * 7) % 5))}rem`], ['--dy', `${-3 - ((i * 5) % 6)}rem`], ['--t', `${0.35 + (i * 1.35) / SPARKS}s`]] as const) s.style.setProperty(k, v);
    return s;
  })));
  const work = h('div', { class: 'la-work' }, h('div', { class: 'channel' }, fill.el), h('div', { class: 'ld-foot' }, step.el, pct.el));
  const hint = h('p', { class: 'la-hint' }, 'Une touche pour passer');
  const el = h('section', { class: `scr launch${over ? ' cast' : ''}`, 'aria-label': 'Le Dernier Fourneau, lancement' },
    h('img', { class: 'la-back', src: scenery('village'), alt: '' }),
    h('div', { class: 'la-in' }, h('div', { class: 'la-name' }, createLogo(over), sparks), work, hint));
  const skip = (): void => { if (over) return; over = true; el.classList.add('cast'); el.querySelector('.logo')?.classList.add('cast'); };
  el.addEventListener('pointerdown', skip);
  return {
    el,
    onKey(code) { if (/^(Alt|Control|Meta|Shift|CapsLock)/.test(code)) return false; skip(); return true; },
    update() {
      if (gone) return;
      const now = performance.now(), part = d.part();
      start ||= now;
      if (now - start >= (still ? STILL : POUR)) skip();
      if (part !== null) { fill.set(shown(part) / 100); step.set(stage(part)); pct.set(`${shown(part)} %`); hint.hidden = over; return; }
      fill.set(1); step.set('Tout est prêt'); pct.set('');
      if (over) { gone = true; d.done(); }
    },
  };
}
