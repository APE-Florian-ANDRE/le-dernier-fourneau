import type { Settings } from '../../core/types';
import type { ScreenEnv, ScreenView } from '../data';
import { h, key } from '../dom';
import { commands } from '../names';

type NumKey = 'volume' | 'music' | 'sensitivity' | 'fov';
type BoolKey = 'damageNumbers' | 'safeColors' | 'swapMouse' | 'sway';

export function settingsScreen(env: ScreenEnv): ScreenView {
  const s = env.ctx.settings;
  const set = <K extends keyof Settings>(k: K, v: Settings[K]): void => env.actions.applySettings({ [k]: v } as Partial<Settings>);
  let uid = 0;
  const row = (label: string, note: string | null, control: HTMLElement, id: string) =>
    h('div', { class: 'opt' }, h('div', { class: 'opt-l' }, h('span', { id }, label), note ? h('small', null, note) : null), control);

  const slider = (label: string, k: NumKey, min: number, max: number, step: number, show: (v: number) => string) => {
    const id = `opt${uid++}`, out = h('output', null, show(s[k]));
    const input = h('input', { type: 'range', min, max, step, value: s[k], 'aria-labelledby': id, 'aria-valuetext': show(s[k]) });
    const paint = (v: number) => { out.textContent = show(v); input.setAttribute('aria-valuetext', show(v)); input.style.setProperty('--k', String((Math.min(max, Math.max(min, v)) - min) / (max - min))); };
    input.addEventListener('input', () => { const v = Number(input.value); paint(v); set(k, v); });
    paint(s[k]);
    return row(label, null, h('div', { class: 'slide' }, input, out), id);
  };
  const choice = <K extends 'shake' | 'blood' | 'quality'>(label: string, note: string | null, k: K, opts: [Settings[K], string][]) => {
    const id = `opt${uid++}`;
    const buttons = opts.map(([v, text]) => {
      const b = h('button', { type: 'button', 'aria-pressed': String(s[k] === v), onclick: () => { set(k, v); for (const x of buttons) x.setAttribute('aria-pressed', String(x === b)); } }, text);
      return b;
    });
    return row(label, note, h('div', { class: 'seg', role: 'group', 'aria-labelledby': id }, ...buttons), id);
  };
  const toggle = (label: string, note: string | null, k: BoolKey, after?: (on: boolean) => void) => {
    const id = `opt${uid++}`;
    let on = s[k];
    const b = h('button', { class: 'tog', type: 'button', role: 'switch', 'aria-checked': String(on), 'aria-labelledby': id }, h('i', null), h('span', null, on ? 'Oui' : 'Non'));
    b.addEventListener('click', () => {
      on = !on;
      b.setAttribute('aria-checked', String(on)); b.lastElementChild!.textContent = on ? 'Oui' : 'Non';
      set(k, on); after?.(on);
    });
    return row(label, note, b, id);
  };
  const pct = (v: number) => `${Math.round(v * 100)} %`;
  const cmds = h('dl', { class: 'cmds' });
  const fillCmds = (swap: boolean) => cmds.replaceChildren(...commands(swap).map((c) => h('div', null, h('dt', null, ...c.keys.map(key)), h('dd', null, c.what))));
  fillCmds(s.swapMouse);
  const back = h('button', { class: 'ink strong', type: 'button', onclick: () => env.closeSettings() }, 'Retour', key('Échap'));
  const el = h('section', { class: 'scr ledger', 'aria-label': 'Réglages' },
    h('div', { class: 'page wide' },
      h('header', { class: 'page-h' }, h('h1', null, 'Réglages')),
      h('div', { class: 'opts' },
        h('div', null,
          h('h2', null, 'Souris et image'),
          slider('Sensibilité de la souris', 'sensitivity', 0.2, 3, 0.05, (v) => `× ${v.toFixed(2).replace('.', ',')}`),
          toggle('Inverser les boutons', 'Frapper à droite, garder à gauche', 'swapMouse', fillCmds),
          slider('Champ de vision', 'fov', 60, 110, 1, (v) => `${Math.round(v)}°`),
          choice('Qualité', 'Baissez-la si l’image saccade', 'quality', [['low', 'Basse'], ['medium', 'Moyenne'], ['high', 'Haute']]),
          h('h2', null, 'Son'),
          slider('Volume général', 'volume', 0, 1, 0.05, pct),
          slider('Musique', 'music', 0, 1, 0.05, pct),
          h('h2', null, 'Confort'),
          toggle('Balancement de la marche', 'Laissez coupé si la vue vous donne la nausée', 'sway'),
          choice('Secousses', 'La vue tressaille aux impacts', 'shake', [[0, 'Aucune'], [0.5, 'Réduites'], [1, 'Pleines']]),
          choice('Sang', null, 'blood', [['off', 'Aucun'], ['reduced', 'Réduit'], ['full', 'Plein']]),
          toggle('Dégâts chiffrés', 'Affiche la valeur de chaque coup', 'damageNumbers'),
          toggle('Couleurs contrastées', 'Remplace rouge et ambre par jaune et bleu', 'safeColors')),
        h('div', null, h('h2', null, 'Commandes'), cmds)),
      h('footer', { class: 'page-f' }, back)));
  return { el, focus: back, onKey(code) { if (code === 'Escape') { env.closeSettings(); return true; } return false; } };
}
