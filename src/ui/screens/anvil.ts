/** Enclume de Maud : trois coups, puis une trempe à choisir. Un repère va et vient sur le fer, on frappe quand il passe sur la zone chaude. Trois coups, la zone se resserre. */
import type { AnvilData, ScreenEnv, ScreenView } from '../data';
import { digit } from '../data';
import { h, key } from '../dom';

/** Demi-largeur de la zone chaude et durée d'un aller, par coup. */
const HOT = [0.12, 0.095, 0.075], TIME = [1.25, 1.05, 0.9], CENTRE = [0.5, 0.66, 0.36];

export function anvilScreen(env: ScreenEnv, data: unknown): ScreenView {
  const d = data as AnvilData;
  let turn = 0, hits = 0, start = performance.now(), wait = 0, closed = false, over = false, choosing = false;
  const spots = d.spots?.length === HOT.length ? d.spots : CENTRE;
  const zone = h('i', { class: 'hot' }), mark = h('i', { class: 'mark' }), text = h('p', { class: 'talk-text', id: 'enclume-consigne' }, 'Le fer est rouge. Frappez quand le repère passe sur la partie chaude. Partir avant la fin garde les coups déjà donnés.');
  const dots = HOT.map(() => h('i', null));
  const go = h('button', { class: 'ink strong', type: 'button', 'aria-describedby': 'enclume-consigne', onclick: () => act() }, 'Frapper', key('Espace'));
  const list = h('ul', { class: 'trempes' }), bar = h('div', { class: 'barre' }, zone, mark), row = h('div', { class: 'talk-choices' }, go);
  const el = h('section', { class: 'scr talk', 'aria-label': 'Enclume de Maud' },
    h('div', { class: 'page strip' },
      h('div', { class: 'talk-who' }, h('h1', null, 'L’enclume'), h('p', null, 'trois coups'), h('div', { class: 'blows' }, ...dots)),
      h('div', { class: 'talk-say' }, text, bar, list, row)));
  const place = (): void => { zone.style.left = `${(spots[turn]! - HOT[turn]!) * 100}%`; zone.style.width = `${HOT[turn]! * 200}%`; };
  const at = (now: number): number => { const t = ((now - start) / 1000 / TIME[turn]!) % 2; return t > 1 ? 2 - t : t; };
  const temper = (i: number): void => {
    if (!choosing || performance.now() < wait) return;
    choosing = false; wait = performance.now() + 500;
    text.textContent = d.onTemper!(i); env.say(text.textContent);
    env.ctx.bus.emit('anvil:quench', { hot: i === 2 });
    list.replaceChildren(); row.replaceChildren(go); go.textContent = 'Reposer le marteau'; go.focus();
  };
  /** Le fer est battu : reste à le refroidir, et c'est là qu'on choisit. */
  const offer = (): void => {
    choosing = true; bar.hidden = true;
    list.replaceChildren(...d.tempers!.map((t) => h('li', null, h('b', null, t.name), ' ', t.text)));
    const buttons = d.tempers!.map((t, i) => h('button', { class: 'ink', type: 'button', onclick: () => temper(i) }, key(String(i + 1)), t.name));
    row.replaceChildren(...buttons); buttons[0]!.focus();
  };
  const leave = (): void => { if (closed) return; closed = true;
    // Partir en cours de route garde les coups déjà donnés.
    const line = turn > 0 && !over ? d.onDone(hits) : '';
    env.ctx.bus.emit('hero:gesture', { what: 'rest' }); env.actions.closePanel();
    // Après le retour au jeu : la note se lit au village, pas derrière le panneau.
    if (line) env.ctx.bus.emit('village:note', { title: 'L’enclume', line, time: 4 }); };
  const act = (): void => {
    const now = performance.now();
    // Le bras a besoin d'un temps pour remonter, et le résultat d'un temps pour être lu.
    if (now < wait) return;
    if (choosing) return;
    if (over) { leave(); return; }
    const x = at(now), good = Math.abs(x - spots[turn]!) <= HOT[turn]! + 0.012;
    if (good) hits++;
    dots[turn]!.className = good ? 'on' : 'off';
    env.ctx.bus.emit('hero:gesture', { what: 'strike' }); env.ctx.bus.emit('anvil:strike', { good });
    mark.style.left = `${x * 100}%`;
    turn++;
    if (turn < HOT.length) { text.textContent = good ? 'Bien. La zone chaude se resserre.' : 'Trop froid à cet endroit. Encore.'; env.say(text.textContent ?? ''); wait = now + 520; start = now + 520; place(); return; }
    over = true; wait = now + 700;
    text.textContent = d.onDone(hits); env.say(text.textContent);
    if (hits > 0 && d.tempers?.length && d.onTemper) offer(); else go.textContent = 'Reposer le marteau';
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
      if (choosing) {
        const i = digit(code); if (i >= 0 && i < d.tempers!.length) { temper(i); return true; }
        if (code !== 'Escape') return false;
      }
      if (code === 'Space' || code === 'Enter' || code === 'KeyE') { act(); return true; }
      if (code === 'Escape') { leave(); return true; }
      return false;
    },
  };
}
