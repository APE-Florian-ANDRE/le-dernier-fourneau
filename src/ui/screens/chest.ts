import type { ChestLoot, GearSlot } from '../../core/types';
import type { ChestData, ScreenEnv, ScreenView } from '../data';
import { isObj, picture, wornIn } from '../data';
import { h, key, num, reducedMotion } from '../dom';
import { icon } from '../icons';
import { slotName } from '../names';

const RANK: Record<ChestLoot['rarity'], number> = { commun: 1, rare: 2, 'précieux': 3 };
export function chestScreen(env: ScreenEnv, data: unknown): ScreenView {
  const d = (isObj(data) ? data : {}) as ChestData;
  const p = env.progress;
  const stage = h('div', { class: 'chest-stage' }, h('div', { class: 'chest', 'aria-hidden': 'true' },
    ...(['ferme', 'entrouvert', 'ouvert'] as const).map((s) => h('img', { class: `c-${s}`, src: picture(`coffre_${s}`), alt: '', draggable: 'false' })), h('i', { class: 'beam' })));
  const loot = h('div', { class: 'loot', role: 'status' });
  const purse = h('strong', null);
  const open = h('button', { class: 'ink strong', type: 'button', onclick: () => tryOpen() });
  /** Emplacement de la dernière pièce sortie du coffre : l'équipement s'ouvre dessus. */
  let slot: GearSlot | undefined;
  /** De l'ouverture payée à la pièce bien vue. `won` : pièce payée, pas encore montrée. */
  let busy = false, won: ChestLoot | null = null, timer: ReturnType<typeof setTimeout> | undefined;
  const pool = d.pool ?? [];
  const found = (): number => { const own = new Set(p.profile.gear); return pool.filter((id) => own.has(id)).length; };
  const count = pool.length ? h('p', null) : null;
  /** Pièce neuve restée rangée : bouton « Porter » en attente. */
  let wear: (() => void) | null = null;
  const gear = h('button', { class: 'ink', type: 'button', 'data-open': 'gear', onclick: () => see() }, 'Voir l’équipement', key('G'));
  const see = (): void => { if (!won) env.openGear(slot); };

  const refresh = (): void => {
    const price = p.chestPrice(), gold = p.profile.gold, can = gold >= price;
    purse.textContent = `${num(gold)} or`;
    if (count) count.textContent = `Pièces trouvées : ${found()} sur ${pool.length}`;
    open.textContent = price <= 0 ? 'Ouvrir le coffre offert' : can ? `Ouvrir pour ${num(price)} or` : `Il manque ${num(price - gold)} or`;
    if (can) open.removeAttribute('aria-disabled'); else open.setAttribute('aria-disabled', 'true');
  };
  /** Une pièce neuve est portée d'office si son emplacement est libre ; sinon on le dit, et on propose de la porter. */
  const fate = (l: ChestLoot): HTMLElement | null => {
    const g = p.gear(), it = l.shards ? undefined : g.items.find((x) => x.id === l.id);
    if (!it?.owned) return null;
    if (it.equipped) return h('p', { class: 'ch-fate' }, icon('check'), 'Portée aussitôt');
    const worn = wornIn(g, it.slot), line = h('p', { class: 'ch-fate' }, worn ? `Rangée : vous portez ${worn.name}` : 'Rangée');
    const put = h('button', { class: 'ink', type: 'button', onclick: () => wear?.() }, 'Porter', key('P'));
    wear = () => {
      if (!p.equip(it.id)) { line.replaceChildren('Impossible d’y toucher pour l’instant.', put); return; }
      wear = null;
      line.replaceChildren(icon('check'), `Portée : ${it.name}`);
      open.focus();
    };
    line.append(put);
    return line;
  };
  /** La parole d'Anselin : la seconde pièce, que l'on peut prendre à la place tant que le coffre reste ouvert. */
  const choice = (l: ChestLoot): HTMLElement | null => {
    const o = l.other; if (!o || !p.swapChest) return null;
    const go = h('button', { class: 'ink', type: 'button', onclick: () => { const got = p.swapChest?.(); if (!got) return; reveal(got); refresh(); open.focus(); } }, `Prendre plutôt : ${o.name}`);
    return h('div', { class: 'ch-other' }, h('p', null, `Le père Anselin vous montre aussi, à la place : ${slotName(o.slot).toLowerCase()}, pièce ${o.rarity === 'commun' ? 'commune' : o.rarity === 'précieux' ? 'précieuse' : 'rare'}. ${o.text}`), go);
  };
  const reveal = (l: ChestLoot): void => {
    stage.classList.add('open');
    slot = l.slot;
    stage.dataset['rank'] = String(RANK[l.rarity]);
    loot.replaceChildren(
      h('p', { class: `rarity r${RANK[l.rarity]}` }, h('span', { 'aria-hidden': 'true' }, ...Array.from({ length: RANK[l.rarity] }, () => h('i', null))), `Pièce ${l.rarity === 'commun' ? 'commune' : l.rarity === 'précieux' ? 'précieuse' : 'rare'}`),
      h('h2', null, l.name), h('p', null, l.text),
      l.slot || l.shards ? h('p', { class: 'eq-loot' }, l.slot ? h('span', null, icon(l.slot), `Emplacement : ${slotName(l.slot).toLowerCase()}`) : null, l.shards ? h('span', null, icon('shard'), `+${l.shards} éclat${l.shards > 1 ? 's' : ''} de fonte`) : null) : '', fate(l) ?? '', choice(l) ?? '');
    loot.classList.add('on');
  };
  /** Un seul rappel en attente à la fois ; aucun ne survit à l'écran. */
  const gone = typeof MutationObserver === 'undefined' ? null : new MutationObserver(() => { if (!el.isConnected) rest(); });
  const rest = (): void => { clearTimeout(timer); timer = undefined; busy = false; won = null; gone?.disconnect(); stage.classList.remove('shake'); };
  const show = (): void => {
    if (!won) return;
    clearTimeout(timer);
    const l = won; won = null;
    stage.classList.remove('shake');
    reveal(l); refresh();
    // Un appui parti juste avant la révélation ne ferme rien et ne paie rien.
    timer = setTimeout(rest, 350);
  };
  /** Premier appui pendant l'ouverture : la pièce se montre aussitôt, et l'appui suivant agit normalement. */
  const hurry = (): boolean => { if (!busy) return false; show(); rest(); return true; };
  function tryOpen(): void {
    if (hurry() || p.profile.gold < p.chestPrice()) return;
    stage.classList.remove('open'); loot.classList.remove('on');
    wear = null; loot.replaceChildren();
    const l = p.openChest();
    if (!l) { loot.replaceChildren(h('p', null, 'Le coffre reste fermé.')); loot.classList.add('on'); refresh(); return; }
    busy = true; won = l;
    if (el.parentNode) gone?.observe(el.parentNode, { childList: true });
    if (reducedMotion()) { show(); return; }
    stage.classList.add('shake');
    timer = setTimeout(show, 620);
  }
  const leave = (): void => { if (!hurry()) env.actions.closePanel(); };
  refresh();
  const all = pool.length > 0 && found() === pool.length;
  // Collection complète : le mystère n'a plus lieu d'être, mais un coffre offert ou une quête en cours se dit encore.
  if (all) loot.append(h('p', null, 'Vous avez tout trouvé. Le père Anselin remet désormais vos pièces au feu, un niveau à la fois.'));
  if (d.note || !all) loot.append(h('p', null, d.note ?? 'On ne sait pas ce qu’il contient. Le père Anselin non plus, dit-il.'));
  loot.classList.add('on');
  if (d.loot) reveal(d.loot);
  const el: HTMLElement = h('section', { class: 'scr ledger', 'aria-label': 'Coffre' },
    h('div', { class: 'page narrow chest-page' },
      h('header', { class: 'page-h split' }, h('div', null, h('h1', null, 'Les coffres d’Anselin'), count), h('p', { class: 'purse' }, icon('coin'), purse)),
      stage, loot,
      h('footer', { class: 'page-f eq-foot' }, open, gear, h('button', { class: 'ink', type: 'button', onclick: leave }, 'Partir', key('Échap')))));
  return { el, focus: open, onKey(code) { if (code === 'Escape') { leave(); return true; } if (code === 'KeyG') { see(); return true; } if (code === 'KeyP' && wear) { wear(); return true; } return false; } };
}
