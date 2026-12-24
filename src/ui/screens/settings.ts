import { controls } from '../../core/controls';
import type { Settings } from '../../core/types';
import type { ScreenEnv, ScreenView } from '../data';
import { digit } from '../data';
import { canFullscreen, fullscreen } from '../desktop';
import { h, key } from '../dom';
import { nameField, serverField } from '../field';
import { KeyTable, padList } from '../keys';
import { commands } from '../names';
import { saveBox } from '../savebox';

type NumKey = 'volume' | 'music' | 'ambience' | 'sensitivity' | 'fov' | 'padLook';
type BoolKey = 'damageNumbers' | 'safeColors' | 'swapMouse' | 'sway' | 'padInvert' | 'rumble' | 'hours' | 'weather';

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
  const choice = <K extends 'shake' | 'blood' | 'quality' | 'language'>(label: string, note: string | null, k: K, opts: [Settings[K], string][]) => {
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
  const fillCmds = () => cmds.replaceChildren(...commands().map((c) => h('div', null, h('dt', null, ...c.keys.map(key)), h('dd', null, c.what))));
  fillCmds();
  const back = h('button', { class: 'ink strong', type: 'button', onclick: () => env.back() }, 'Retour', key('Échap'));
  const id = `opt${uid++}`, full = canFullscreen() && row('Plein écran', window.bureau ? 'Aussi par la touche F11' : null, h('button', { class: 'ink', type: 'button', 'aria-labelledby': id, onclick: fullscreen }, 'Basculer'), id);
  const table = new KeyTable(env), pad = h('div', null);
  let device = `${controls.device}${controls.brand}`;
  const pages = [h('div', { class: 'opts' }), h('div', { class: 'opts', hidden: true }), h('div', { class: 'opts', hidden: true })];
  const tabs = ['Jeu et commandes', 'Arène et sauvegarde', 'Touches et manette'].map((t, i) => h('button', { type: 'button', role: 'tab', 'aria-selected': String(!i), onclick: () => turn(i) }, key(String(i + 1)), t));
  const turn = (n: number): void => { table.stop(); if (n === 0) fillCmds(); pages.forEach((p, i) => { p.hidden = i !== n; }); tabs.forEach((t, i) => t.setAttribute('aria-selected', String(i === n))); };
  const el = h('section', { class: 'scr ledger', 'aria-label': 'Réglages' },
    h('div', { class: 'page wide' },
      h('header', { class: 'page-h split' }, h('h1', null, 'Réglages'), h('div', { class: 'tabs', role: 'tablist' }, ...tabs)),
      ...pages,
      h('footer', { class: 'page-f' }, back)));
  pages[0]!.append(
    h('div', null,
      choice('Langue', null, 'language', [['fr', 'Français'], ['en', 'English']]),
      h('h2', null, 'Souris et image'),
      slider('Sensibilité de la souris', 'sensitivity', 0.2, 3, 0.05, (v) => `× ${v.toFixed(2).replace('.', ',')}`),
      toggle('Inverser les boutons', 'Frapper à droite, garder à gauche', 'swapMouse', fillCmds),
      toggle('Le temps passe', 'Le jour tourne au village, la nuit pâlit vers l’aube', 'hours'),
      toggle('La météo change', 'Neige, brume, vent ou ciel clair ; coupé, l’air reste calme', 'weather'),
      slider('Champ de vision', 'fov', 60, 110, 1, (v) => `${Math.round(v)}°`),
      choice('Qualité', 'Baissez-la si l’image saccade', 'quality', [['low', 'Basse'], ['medium', 'Moyenne'], ['high', 'Haute']]),
      full,
      h('h2', null, 'Son'),
      slider('Volume général', 'volume', 0, 1, 0.05, pct),
      slider('Musique', 'music', 0, 1, 0.05, pct),
      slider('Bruits du lieu', 'ambience', 0, 1, 0.05, pct),
      h('h2', null, 'Confort'),
      toggle('Balancement de la marche', 'Laissez coupé si la vue vous donne la nausée', 'sway'),
      choice('Secousses', 'La vue tressaille aux impacts', 'shake', [[0, 'Aucune'], [0.5, 'Réduites'], [1, 'Pleines']]),
      choice('Sang', null, 'blood', [['off', 'Aucun'], ['reduced', 'Réduit'], ['full', 'Plein']]),
      toggle('Dégâts chiffrés', 'Affiche la valeur de chaque coup', 'damageNumbers'),
      toggle('Couleurs contrastées', 'Remplace rouge et ambre par jaune et bleu', 'safeColors')),
    h('div', null, h('h2', null, 'Commandes'), cmds));
  pages[1]!.append(
    h('div', null, h('h2', null, 'Arène en ligne'), nameField(env).el, serverField(env).el),
    h('div', null, h('h2', null, 'Sauvegarde'), saveBox(env)));
  const speed = (v: number): string => `× ${v.toFixed(2).replace('.', ',')}`, list = h('div', null, padList());
  pad.append(h('h2', null, 'Manette'),
    slider('Vitesse du regard', 'padLook', 0.3, 2.5, 0.05, speed),
    toggle('Inverser haut et bas', 'Stick vers le haut, regard vers le bas', 'padInvert'),
    toggle('Vibrations', 'Aux impacts et aux blessures', 'rumble'), list);
  pages[2]!.append(table.el, pad);
  return { el, focus: back, update() {
    const now = `${controls.device}${controls.brand}`; if (now === device) return;
    device = now; fillCmds(); list.replaceChildren(padList());
  }, onKey(code) {
    if (code === 'Escape') { env.back(); return true; }
    const n = digit(code);
    if (n >= 0 && n < pages.length) { turn(n); return true; }
    return false;
  } };
}
