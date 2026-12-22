/** Enclume de Maud : un repère va et vient sur le fer, on frappe quand il passe sur la zone chaude. Trois coups, la zone se resserre. */
import type { AnvilData, ScreenEnv, ScreenView } from '../data';
import { h, key } from '../dom';

/** Demi-largeur de la zone chaude et durée d'un aller, par coup. */
const HOT = [0.12, 0.095, 0.075], TIME = [1.25, 1.05, 0.9], CENTRE = [0.5, 0.66, 0.36];

export function anvilScreen(env: ScreenEnv, data: unknown): ScreenView {
  const d = data as AnvilData;
  let turn = 0, hits = 0, start = performance.now(), wait = 0, closed = false, over = false;
  const zone = h('i', { class: 'hot' }), mark = h('i', { class: 'mark' }), text = h('p', { class: 'talk-text' }, 'Le fer est rouge. Frappez quand le repère passe sur la partie chaude.');
  const dots = HOT.map(() => h('i', null));
  const go = h('button', { class: 'ink strong', type: 'button', onclick: () => act() }, 'Frapper', key('Espace'));
  const el = h('section', { class: 'scr talk', 'aria-label': 'Enclume de Maud' },
    h('div', { class: 'page strip' },
      h('div', { class: 'talk-who' }, h('h1', null, 'L’enclume'), h('p', null, 'trois coups'), h('div', { class: 'blows' }, ...dots)),
      h('div', { class: 'talk-say' }, text, h('div', { class: 'barre' }, zone, mark), h('div', { class: 'talk-choices' }, go))));
  const place = (): void => { zone.style.left = `${(CENTRE[turn]! - HOT[turn]!) * 100}%`; zone.style.width = `${HOT[turn]! * 200}%`; };
  const at = (now: number): number => { const t = ((now - start) / 1000 / TIME[turn]!) % 2; return t > 1 ? 2 - t : t; };
  const leave = (): void => { if (closed) return; closed = true;
    // Partir en cours de route garde les coups déjà donnés.
    if (turn > 0 && !over) d.onDone(hits);
    env.ctx.bus.emit('hero:gesture', { what: 'rest' }); env.actions.closePanel(); };
  const act = (): void => {
    if (over) { leave(); return; }
    const now = performance.now();
    // Le bras a besoin d'un temps pour remonter.
    if (now < wait) return;
    const x = at(now), good = Math.abs(x - CENTRE[turn]!) <= HOT[turn]! + 0.012;
    if (good) hits++;
    dots[turn]!.className = good ? 'on' : 'off';
    env.ctx.bus.emit('hero:gesture', { what: 'strike' }); env.ctx.bus.emit('anvil:strike', { good });
    mark.style.left = `${x * 100}%`;
    turn++;
    if (turn < HOT.length) { text.textContent = good ? 'Bien. La zone chaude se resserre.' : 'Trop froid à cet endroit. Encore.'; wait = now + 520; start = now + 520; place(); return; }
    over = true;
    text.textContent = d.onDone(hits); env.say(text.textContent);
    go.textContent = 'Reposer le marteau';
  };
  const frame = (now: number): void => {
    if (closed || over || !el.isConnected) return;
    if (now >= wait) mark.style.left = `${at(Math.max(now, start)) * 100}%`;
    requestAnimationFrame(frame);
  };
  place();
  requestAnimationFrame(frame);
  return {
    el, focus: go,
    onKey(code) {
      if (code === 'Space' || code === 'Enter' || code === 'KeyE') { act(); return true; }
      if (code === 'Escape') { leave(); return true; }
      return false;
    },
  };
}
