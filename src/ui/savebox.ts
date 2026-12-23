/** Sauvegarde dans les réglages : exporter un fichier, en importer un après confirmation, revenir à la partie d'avant. */
import { browserStore, exportSave, formerSave, readSave, replaceSave, type SaveData } from '../game/profile';
import type { ScreenEnv } from './data';
import { h, num } from './dom';
import { heroOf } from './names';

const sum = (s: SaveData): string => {
  const p = s.profile, n = p.nightsWon, g = p.gear.length;
  return `${heroOf(p.hero).name}, ${n} nuit${n > 1 ? 's' : ''} tenue${n > 1 ? 's' : ''}, ${num(p.gold)} or, ${g} pièce${g > 1 ? 's' : ''} d’équipement`;
};

export function saveBox(env: ScreenEnv, reload: () => void = () => location.reload()): HTMLElement {
  const store = browserStore(), status = h('p', { class: 'sv-say', role: 'status' }), ask = h('div', { class: 'sv-ask', hidden: true });
  const ink = (label: string, fn: () => void, strong = false): HTMLButtonElement => h('button', { class: `ink${strong ? ' strong' : ''}`, type: 'button', onclick: fn }, label);
  const file = h('input', { type: 'file', accept: '.json,application/json', hidden: true, tabindex: -1, 'aria-hidden': 'true' });
  const busy = env.night().on || env.place() === 'arene';

  const confirm = (next: SaveData | null, from: HTMLElement): void => {
    if (!next) { status.textContent = 'Ce fichier n’est pas une sauvegarde du Dernier Fourneau. Rien n’a changé.'; return; }
    status.textContent = '';
    const no = ink('Garder ma partie', () => { ask.hidden = true; from.focus(); }, true);
    const yes = ink('Remplacer ma partie', () => {
      env.progress.save();
      if (!replaceSave(store, next)) { ask.hidden = true; status.textContent = 'La sauvegarde n’a pas pu être écrite. Votre partie est intacte.'; from.focus(); return; }
      status.textContent = 'Partie remplacée. Le jeu se recharge.'; ask.hidden = true; reload();
    });
    ask.replaceChildren(h('dl', null, h('div', null, h('dt', null, 'Votre partie'), h('dd', null, sum({ profile: env.progress.profile } as SaveData))), h('div', null, h('dt', null, 'La nouvelle'), h('dd', null, sum(next)))),
      h('p', null, 'Votre partie actuelle sera mise de côté : vous pourrez y revenir une fois.'), h('div', { class: 'sv-row' }, no, yes));
    ask.hidden = false; no.focus();
  };
  const give = ink('Exporter', () => {
    env.progress.save();
    const text = exportSave(store);
    if (!text) { status.textContent = 'Aucune sauvegarde à exporter : le navigateur refuse peut-être de la garder.'; return; }
    const url = URL.createObjectURL(new Blob([text], { type: 'application/json' })), a = h('a', { href: url, download: `dernier-fourneau-${new Date().toISOString().slice(0, 10)}.json` });
    a.click(); setTimeout(() => URL.revokeObjectURL(url), 10_000);
    status.textContent = 'Fichier de sauvegarde créé. Gardez-le en lieu sûr.';
  });
  const take = ink('Importer', () => { file.value = ''; file.click(); });
  file.addEventListener('change', () => {
    const f = file.files?.[0]; if (!f) return;
    f.text().then((t) => confirm(readSave(t), take), () => { status.textContent = 'Ce fichier ne se lit pas. Rien n’a changé.'; });
  });
  const old = formerSave(store), undo = old && ink('Revenir à la partie d’avant', () => confirm(formerSave(store), undo!));
  return h('div', { class: 'sv' }, h('p', null, 'Votre partie est gardée sur cet ordinateur. Un fichier permet de l’emporter ailleurs ou de la mettre à l’abri.'),
    h('div', { class: 'sv-row' }, give, busy ? null : take, busy ? null : undo),
    busy ? h('p', { class: 'sv-say' }, 'Pour importer une partie, quittez d’abord le combat en cours.') : null, file, ask, status);
}
