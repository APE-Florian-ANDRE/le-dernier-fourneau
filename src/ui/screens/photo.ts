/** Mode photo : une barre en bas, tout le reste est au paysage. La barre n'est pas sur l'image enregistrée. */
import { controls, keyName } from '../../core/controls';
import type { ScreenEnv, ScreenView } from '../data';
import { act, h, key } from '../dom';

export function photoScreen(env: ScreenEnv): ScreenView {
  const { photo } = env.actions; let arms = false, busy = false, from: { x: number; y: number } | null = null;
  const note = h('p', { class: 'ph-note', role: 'status' });
  const button = (label: string, fn: () => void, strong = false, ...kids: HTMLElement[]): HTMLButtonElement => h('button', { class: strong ? 'ph-b strong' : 'ph-b', type: 'button', onclick: fn }, label, ...kids);
  const shoot = button('Prendre la photo', () => {
    if (busy) return;
    busy = true; note.textContent = '';
    void photo.shoot().then((ok) => { busy = false; note.textContent = ok ? 'Photo prête, au format PNG.' : 'La photo n’a pas pu être faite.'; });
  }, true, key('Entrée'));
  const hands = button('Montrer mes bras', () => { arms = !arms; photo.arms(arms); hands.setAttribute('aria-pressed', String(arms)); });
  hands.setAttribute('aria-pressed', 'false');
  const el = h('section', { class: 'scr photo', 'aria-label': 'Mode photo' },
    h('div', { class: 'ph-bar' },
      h('p', { class: 'ph-help ph-keys' }, act('avant'), act('gauche'), act('arriere'), act('droite'), 'se déplacer, ', h('kbd', { 'data-code': 'KeyE' }, keyName('KeyE')), h('kbd', { 'data-code': 'KeyQ' }, keyName('KeyQ')), 'monter et descendre, ', act('courir'), 'plus vite. Glissez la souris, ou les flèches, pour regarder.'),
      h('p', { class: 'ph-help ph-pad' }, 'Sticks pour se déplacer et regarder, ', act('frapper'), act('garder'), 'monter et descendre.'),
      h('div', { class: 'ph-row' }, shoot, hands, button('Revenir au départ', () => photo.reset()), button('Retour', () => photo.stop(), false, key('Échap'))), note));
  el.addEventListener('pointerdown', (e) => { if (e.target === el && e.button === 0) { from = { x: e.clientX, y: e.clientY }; el.setPointerCapture?.(e.pointerId); } });
  el.addEventListener('pointermove', (e) => { if (!from) return; photo.drag(e.clientX - from.x, e.clientY - from.y); from = { x: e.clientX, y: e.clientY }; });
  for (const t of ['pointerup', 'pointercancel'] as const) el.addEventListener(t, () => { from = null; });
  return { el, focus: shoot,
    // Au clavier, les flèches tournent la vue ; la touche Tab passe d'un bouton à l'autre.
    onArrow: () => controls.device !== 'manette',
    onKey(code) { if (code === 'Escape') { photo.stop(); return true; } return code === 'Space'; } };
}
