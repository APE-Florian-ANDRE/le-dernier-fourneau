/** Champs de l'arène en ligne, communs au salon et aux réglages. */
import type { Settings } from '../core/types';
import { cleanName, cleanServer, HOUSE } from '../game/profile';
import type { ScreenEnv } from './data';
import { h } from './dom';

export interface Field { el: HTMLElement; input: HTMLInputElement }
let uid = 0;
/** `save` rend un message d'erreur, ou null si la valeur est bonne. Écrit à la sortie du champ ou sur Entrée. */
export function field(label: string, note: string, o: { value: string; max: number; hint?: string; code?: boolean; save(v: string): string | null; enter?(): void }): Field {
  const id = `champ${uid++}`, tell = h('small', { id: `${id}n` }, note);
  const input = h('input', { type: 'text', id, value: o.value, maxlength: o.max, placeholder: o.hint, spellcheck: 'false', autocomplete: 'off', autocapitalize: o.code ? 'characters' : 'off', class: o.code ? 'code' : undefined, 'aria-describedby': `${id}n` });
  const commit = (): boolean => { const bad = o.save(input.value); tell.textContent = bad ?? note; tell.classList.toggle('bad', !!bad); input.setAttribute('aria-invalid', String(!!bad)); return !bad; };
  input.addEventListener('change', () => { commit(); });
  input.addEventListener('keydown', (e) => { const k = e as KeyboardEvent; if (k.code !== 'Enter' && k.code !== 'NumpadEnter') return;
    // Valider redessine et déplace le focus : sans cela, la même touche presserait le bouton qui le reçoit.
    k.preventDefault(); if (commit()) o.enter?.(); });
  return { el: h('div', { class: 'field' }, h('label', { for: id }, label), input, tell), input };
}
const put = (env: ScreenEnv, s: Partial<Settings>): void => env.actions.applySettings(s);
export const nameField = (env: ScreenEnv, note = 'Seize lettres au plus. C’est tout ce que l’adversaire verra de vous.'): Field => {
  const f = field('Votre nom', note, {
    value: env.ctx.settings.name, max: 16, hint: 'Sans nom',
    save: (v) => { const n = cleanName(v); f.input.value = n; if (n !== env.ctx.settings.name) put(env, { name: n }); return null; },
  });
  return f;
};
/** `done` : l'adresse vient d'être acceptée. */
export const serverField = (env: ScreenEnv, done?: () => void): Field => field('Serveur de duels', `wss:// par Internet, ws:// seulement chez vous. ${HOUSE ? 'Vide : celui du jeu.' : 'Vide : l’arène reste hors ligne.'}`, {
  value: env.ctx.settings.server, max: 200, hint: HOUSE || 'wss://exemple.fr',
  save: (v) => {
    const s = cleanServer(v);
    if (v.trim() && !s) return 'Cette adresse ne se lit pas. Elle commence par wss:// ou ws://.';
    if (s !== env.ctx.settings.server) { put(env, { server: s }); done?.(); }
    return null;
  },
});
