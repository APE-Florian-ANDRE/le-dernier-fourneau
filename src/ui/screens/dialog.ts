import { fill } from '../../core/controls';
import type { DialogData, ScreenEnv, ScreenView } from '../data';
import { digit, isObj } from '../data';
import { h, key } from '../dom';

const ROLE: Record<string, string> = {
  Maud: 'armurière', 'Père Anselin': 'coffrier', Lise: 'guetteuse', Tobin: 'enfant du village', Hughes: 'charretier', 'Thècle': 'allumeuse de postes', 'Le tableau': 'avis du village',
};

export function dialogScreen(env: ScreenEnv, data: unknown): ScreenView {
  const d = (isObj(data) ? data : {}) as Partial<DialogData>;
  const choices = d.choices?.length ? d.choices : null;
  let done = false;
  const pick = (i: number) => {
    if (done) return;
    done = true;
    d.onChoice?.(i);
    // Si le jeu n'a rien affiché d'autre, on rend la main.
    if (el.isConnected) env.actions.closePanel();
  };
  const buttons = (choices ?? ['Continuer']).map((c, i) => h('button', { class: 'ink', type: 'button', onclick: () => pick(i) }, choices ? key(String(i + 1)) : null, c));
  const role = d.speaker ? ROLE[d.speaker] : undefined;
  const el = h('section', { class: 'scr talk', 'aria-label': `Dialogue avec ${d.speaker ?? 'un villageois'}` },
    h('div', { class: 'page strip' },
      h('div', { class: 'talk-who' }, h('h1', null, d.speaker ?? ''), role ? h('p', null, role) : null),
      h('div', { class: 'talk-say' }, h('p', { class: 'talk-text' }, fill(d.text ?? '')), h('div', { class: 'talk-choices' }, ...buttons))));
  return {
    el, focus: buttons[0],
    onKey(code) {
      const i = digit(code);
      if (choices && i >= 0 && i < choices.length) { pick(i); return true; }
      if (code === 'Escape' && d.must) return true;
      if (code === 'Escape') { if (choices) env.actions.closePanel(); else pick(0); return true; }
      return false;
    },
  };
}
