import type { ChestLoot, GearSlot } from '../../core/types';
import type { ChestData, ScreenEnv, ScreenView } from '../data';
import { isObj, wornIn } from '../data';
import { h, key, markup, num, reducedMotion } from '../dom';
import { icon } from '../icons';
import { slotName } from '../names';

const RANK: Record<ChestLoot['rarity'], number> = { commun: 1, rare: 2, 'précieux': 3 };
const CHEST = `<svg class="chest" viewBox="0 0 240 190" aria-hidden="true">
  <path class="beam" d="M62 92 18 0H222L178 92z"/>
  <g class="lid"><path class="c-iron" d="M30 92 40 50 62 34H178L200 50 210 92z"/><path class="c-band" d="M72 34 64 92H84L88 34zM152 34 156 92H176L168 34z"/></g>
  <g><path class="c-iron" d="M30 92H210L202 178H38z"/><path class="c-dark" d="M30 92H210L209 103H31z"/><path class="c-band" d="M64 92H84L88 178H70zM156 92H176L170 178H152z"/>
  <path class="c-lock" d="M106 86H134L138 112 120 128 102 112z"/><path class="c-dark" d="M117 98H123L125 114H115z"/></g></svg>`;

export function chestScreen(env: ScreenEnv, data: unknown): ScreenView {
  const d = (isObj(data) ? data : {}) as ChestData;
  const p = env.progress;
  const stage = h('div', { class: 'chest-stage' }, markup(CHEST));
  const loot = h('div', { class: 'loot', role: 'status' });
  const purse = h('strong', null);
  const open = h('button', { class: 'ink strong', type: 'button', onclick: () => { void tryOpen(); } });
  /** Emplacement de la dernière pièce sortie du coffre : l'équipement s'ouvre dessus. */
  let slot: GearSlot | undefined, busy = false;
  const pool = d.pool ?? [];
  const found = (): number => { const own = new Set(p.profile.gear); return pool.filter((id) => own.has(id)).length; };
  const count = pool.length ? h('p', null) : null;
  /** Pièce neuve restée rangée : bouton « Porter » en attente. */
  let wear: (() => void) | null = null;
  const gear = h('button', { class: 'ink', type: 'button', 'data-open': 'gear', onclick: () => see() }, 'Voir l’équipement', key('G'));
  const see = (): void => { if (!busy) env.openGear(slot); };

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
  const reveal = (l: ChestLoot): void => {
    stage.classList.add('open');
    slot = l.slot;
    stage.dataset['rank'] = String(RANK[l.rarity]);
    loot.replaceChildren(
      h('p', { class: `rarity r${RANK[l.rarity]}` }, h('span', { 'aria-hidden': 'true' }, ...Array.from({ length: RANK[l.rarity] }, () => h('i', null))), `Pièce ${l.rarity === 'commun' ? 'commune' : l.rarity === 'précieux' ? 'précieuse' : 'rare'}`),
      h('h2', null, l.name), h('p', null, l.text),
      l.slot || l.shards ? h('p', { class: 'eq-loot' }, l.slot ? h('span', null, icon(l.slot), `Emplacement : ${slotName(l.slot).toLowerCase()}`) : null, l.shards ? h('span', null, icon('shard'), `+${l.shards} éclat${l.shards > 1 ? 's' : ''} de fonte`) : null) : '', fate(l) ?? '');
    loot.classList.add('on');
  };
  const wait = (ms: number) => new Promise<void>((r) => { setTimeout(r, reducedMotion() ? 0 : ms); });
  async function tryOpen(): Promise<void> {
    if (busy || p.profile.gold < p.chestPrice()) return;
    busy = true;
    stage.classList.remove('open'); loot.classList.remove('on');
    wear = null; loot.replaceChildren();
    const l = p.openChest();
    if (!l) { loot.replaceChildren(h('p', null, 'Le coffre reste fermé.')); loot.classList.add('on'); busy = false; refresh(); return; }
    stage.classList.add('shake');
    await wait(620);
    stage.classList.remove('shake');
    reveal(l); refresh();
    await wait(350);
    busy = false;
  }
  refresh();
  const all = pool.length > 0 && found() === pool.length;
  // Collection complète : le mystère n'a plus lieu d'être, mais un coffre offert ou une quête en cours se dit encore.
  if (all) loot.append(h('p', null, 'Vous avez tout trouvé. Un coffre ne rend plus que de l’or et des éclats.'));
  if (d.note || !all) loot.append(h('p', null, d.note ?? 'On ne sait pas ce qu’il contient. Le père Anselin non plus, dit-il.'));
  loot.classList.add('on');
  if (d.loot) reveal(d.loot);
  const el = h('section', { class: 'scr ledger', 'aria-label': 'Coffre' },
    h('div', { class: 'page narrow chest-page' },
      h('header', { class: 'page-h split' }, h('div', null, h('h1', null, 'Les coffres d’Anselin'), count), h('p', { class: 'purse' }, icon('coin'), purse)),
      stage, loot,
      h('footer', { class: 'page-f eq-foot' }, open, gear, h('button', { class: 'ink', type: 'button', onclick: () => env.actions.closePanel() }, 'Partir', key('Échap')))));
  return { el, focus: open, onKey(code) { if (code === 'Escape') { env.actions.closePanel(); return true; } if (code === 'KeyG') { see(); return true; } if (code === 'KeyP' && wear) { wear(); return true; } return false; } };
}
