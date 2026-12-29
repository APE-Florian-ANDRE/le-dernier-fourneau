/** L'établi de Maud : la pièce que l'on veut, contre ce que l'on a ramassé en route. Le coffre, lui, reste au hasard. */
import type { Matter, Matters, RecipeView } from '../../core/types';
import type { ScreenEnv, ScreenView } from '../data';
import { burst, h, key, num } from '../dom';
import { icon } from '../icons';
import { slotName } from '../names';

const ORDER: readonly Matter[] = ['fer', 'cuir', 'resine'];
const NAME: Readonly<Record<Matter, string>> = { fer: 'Ferraille', cuir: 'Cuir', resine: 'Résine' };

export function benchScreen(env: ScreenEnv): ScreenView {
  const prog = env.progress, purse = h('strong', null), stock = h('div', { class: 'eq-purses' }), list = h('div', { class: 'wares bench' }), status = h('p', { class: 'wares-status', role: 'status' });
  const cost = (need: Matters, have: Matters, gold: number, purseOf: number): HTMLElement => h('span', { class: 'bench-c' },
    ...ORDER.filter((m) => need[m] > 0).map((m) => h('span', { class: `eq-cost${have[m] < need[m] ? ' bench-no' : ''}`, 'aria-label': `${NAME[m]} : ${have[m]} sur ${need[m]}` }, icon(m), `${have[m]} / ${need[m]}`)),
    gold ? h('span', { class: `eq-cost${purseOf < gold ? ' bench-no' : ''}` }, icon('coin'), num(gold)) : null);
  const row = (id: string, name: string, text: string, price: HTMLElement, label: string, can: boolean, act: () => void): HTMLElement => h('div', { class: 'ware', 'data-row': id },
    h('div', { class: 'ware-t' }, h('h2', null, name), h('p', null, text)), price,
    h('button', { class: 'ink', type: 'button', 'data-id': id, 'aria-disabled': can ? undefined : 'true', 'aria-label': `${label} : ${name}`, onclick: () => { if (can) act(); else status.textContent = `Il manque de quoi faire : ${name}.`; } }, label));
  const forge = (r: RecipeView): void => {
    const at = list.querySelector<HTMLElement>(`[data-row="${CSS.escape(r.id)}"]`), next = at?.nextElementSibling?.getAttribute('data-row') ?? null;
    if (!prog.craft(r.id)) { status.textContent = 'Maud secoue la tête : travail refusé.'; return; }
    render(next); status.textContent = `${r.name} : forgée. ${prog.gear().items.find((g) => g.id === r.id)?.equipped ? 'Vous la portez.' : 'Elle vous attend dans l’équipement.'}`; flash();
  };
  const flash = (): void => { for (const el of [stock, status]) burst(el, [{ filter: 'brightness(2.4)', transform: 'scale(1.05)' }, { filter: 'none', transform: 'none' }], 420); };
  function render(focus: string | null): void {
    const { gold, matter } = prog.profile, g = prog.gear(), all = [...prog.recipes()].sort((a, b) => Number(b.ready) - Number(a.ready)), melt = prog.melting();
    purse.textContent = `${num(gold)} or`;
    stock.replaceChildren(...ORDER.map((m) => h('p', { class: 'purse', 'aria-label': `${NAME[m]} : ${matter[m]}` }, icon(m), h('strong', null, String(matter[m])))), h('p', { class: 'purse' }, icon('shard'), h('strong', null, String(g.shards))), h('p', { class: 'purse' }, icon('coin'), purse));
    list.replaceChildren(
      ...all.map((r) => row(r.id, r.name, `${slotName(r.slot)}, ${r.rarity === 'commun' ? 'commune' : 'rare'}. ${r.text}`, cost(r.need, matter, r.gold, gold), 'Forger', r.ready, () => forge(r))),
      row('fonte', 'Un éclat de fonte', 'Maud fond le tout et n’en garde que le meilleur. Un éclat améliore les pièces déjà à vous.', cost(melt.need, matter, 0, gold), 'Fondre', melt.ready, () => { if (prog.melt()) { render('fonte'); status.textContent = 'Un éclat de plus.'; flash(); } }),
    );
    if (focus !== null) list.querySelector<HTMLElement>(`[data-id="${CSS.escape(focus)}"]`)?.focus();
  }
  render(null);
  const el = h('section', { class: 'scr ledger', 'aria-label': 'Établi de Maud' },
    h('div', { class: 'page wide' },
      h('header', { class: 'page-h split' }, h('div', null, h('h1', null, 'L’établi'), h('p', null, 'Ici, vous choisissez la pièce. Ferraille, cuir et résine se ramassent sur le chemin de la montagne.')), stock),
      list,
      h('footer', { class: 'page-f' }, h('button', { class: 'ink', type: 'button', onclick: () => env.back() }, 'Retour', key('Échap')),
        h('button', { class: 'ink', type: 'button', 'data-open': 'gear', onclick: () => env.openGear() }, 'Équipement', key('G')), status)));
  return {
    el, focus: list.querySelector<HTMLElement>('button:not([aria-disabled])') ?? list.querySelector('button'),
    onKey(code) { if (code === 'Escape') { env.back(); return true; } if (code === 'KeyG') { env.openGear(); return true; } return false; },
  };
}
