import type { ShopData, ScreenEnv, ScreenView } from '../data';
import { isObj } from '../data';
import { burst, h, key, num } from '../dom';
import { icon } from '../icons';

export function shopScreen(env: ScreenEnv, data: unknown): ScreenView {
  const note = isObj(data) ? (data as ShopData).note : undefined;
  const purse = h('strong', null), list = h('div', { class: 'wares' });
  const status = h('p', { class: 'wares-status', role: 'status' });

  const render = (focusId?: string): void => {
    const gold = env.progress.profile.gold;
    purse.textContent = `${num(gold)} or`;
    const rows = env.progress.shop().map((it) => {
      const full = it.level >= it.max, short = it.price - gold;
      const can = !full && short <= 0;
      const label = full ? 'Au maximum' : can ? `Forger pour ${num(it.price)} or` : `Il manque ${num(short)} or`;
      const b = h('button', {
        class: 'ink', type: 'button', 'data-id': it.id, 'aria-disabled': can ? undefined : 'true', 'aria-label': `${it.name}, ${label}`,
        onclick: () => {
          if (!can) { status.textContent = full ? `${it.name} : niveau maximum atteint.` : `Il manque ${num(short)} or pour ${it.name}.`; return; }
          if (!env.progress.buy(it.id)) { status.textContent = 'Maud secoue la tête : achat refusé.'; return; }
          status.textContent = `${it.name} : niveau ${it.level + 1} sur ${it.max}.`;
          render(it.id);
        },
      }, label);
      return h('div', { class: `ware${full ? ' full' : ''}`, 'data-row': it.id },
        h('div', { class: 'ware-t' }, h('h2', null, it.name), h('p', null, it.text)),
        h('div', { class: 'ware-l', 'aria-label': `Niveau ${it.level} sur ${it.max}` }, ...Array.from({ length: it.max }, (_, i) => h('i', { class: i < it.level ? 'on' : '' }))),
        b);
    });
    list.replaceChildren(...rows);
    if (focusId) {
      const row = list.querySelector<HTMLElement>(`[data-row="${CSS.escape(focusId)}"]`);
      row?.querySelector('button')?.focus();
      const pips = row?.querySelectorAll<HTMLElement>('.ware-l .on');
      const last = pips?.[pips.length - 1];
      if (last) burst(last, [{ transform: 'scale(2.6)', opacity: 0.2 }, { transform: 'scale(1)', opacity: 1 }], 260);
    }
  };
  render();
  const el = h('section', { class: 'scr ledger', 'aria-label': 'Forge de Maud' },
    h('div', { class: 'page' },
      h('header', { class: 'page-h split' }, h('div', null, h('h1', null, 'La forge de Maud'), h('p', null, note ?? 'Ce qu’elle forge reste acquis, nuit après nuit.')), h('p', { class: 'purse' }, icon('coin'), purse)),
      list,
      h('footer', { class: 'page-f' }, h('button', { class: 'ink', type: 'button', onclick: () => env.actions.closePanel() }, 'Quitter la forge', key('Échap')),
        h('button', { class: 'ink', type: 'button', 'data-open': 'etabli', onclick: () => env.openBench() }, 'L’établi', key('E')),
        h('button', { class: 'ink', type: 'button', 'data-open': 'gear', onclick: () => env.openGear() }, 'Équipement', key('G')), status)));
  return {
    el, focus: list.querySelector<HTMLElement>('button:not([aria-disabled])') ?? list.querySelector('button'),
    onKey(code) { if (code === 'Escape') { env.actions.closePanel(); return true; } if (code === 'KeyG') { env.openGear(); return true; } if (code === 'KeyE') { env.openBench(); return true; } return false; },
  };
}
