/** Équipement : le mannequin et ses six emplacements, les pièces de l'emplacement choisi, la fiche du héros, les ensembles. */
import type { ChestLoot, GearSlot, GearView, HeroStats } from '../../core/types';
import type { GearData, ScreenEnv, ScreenView } from '../data';
import { digit, isObj, lacking, setShifts, statLines, wornIn } from '../data';
import { h, key, markup, num } from '../dom';
import { icon } from '../icons';
import { heroOf, slotName, SLOTS } from '../names';

const RANK: Record<ChestLoot['rarity'], number> = { commun: 1, rare: 2, 'précieux': 3 };
/** Mannequin d'atelier : un tronc rembourré sur pied, jamais un visage. Chaque partie s'encre quand elle porte une pièce. */
const DUMMY = `<svg class="eq-dummy" viewBox="-2 0 144 300" aria-hidden="true">
  <path class="eq-post" d="M66 14h8v30h-8zM66 196h8v78h-8zM34 286l10-12h52l10 12zM58 8h24v8H58z"/>
  <path class="eq-part" data-part="torse" d="M52 44h36l22 14-6 36-4 62H40l-4-62-6-36zM70 50v104M44 82h52M42 118h56"/>
  <path class="eq-part" data-part="talisman" d="M56 46l14 30 14-30M70 76l7 8-7 10-7-10z"/>
  <path class="eq-part" data-part="ceinture" d="M38 160h64v16H38zM62 157h16v22H62zM70 168h12"/>
  <path class="eq-part" data-part="mains" d="M14 128h14l2 26-6 10H14l-4-12zM112 128h14l4 24-4 12h-10l-6-10z"/>
  <path class="eq-arm" d="M30 62 20 124M110 62l10 62"/>
  <path class="eq-part" data-part="pieds" d="M42 234h16v26l-4 10H30l4-10 8-4zM82 234h16v22l8 4 4 10H86l-4-10z"/>
  <path class="eq-part" data-part="arme" d="M14 30l5 10v80H9V40zM2 120h24M14 120v46M9 168h10"/>
</svg>`;

export function gearScreen(env: ScreenEnv, data: unknown): ScreenView {
  const prog = env.progress, first = prog.gear();
  const asked = isObj(data) ? (data as GearData).slot : undefined;
  let slot: GearSlot = SLOTS.find((s) => s.id === asked)?.id ?? first.items.find((i) => i.owned)?.slot ?? 'arme';
  // La fiche est un objet que la progression réutilise : on garde des copies pour comparer.
  let before: HeroStats = { ...first.stats };
  const gold = h('strong', null), bits = h('strong', null), status = h('p', { class: 'wares-status', role: 'status' });
  const body = h('div', { class: 'eq-body' }), sets = h('div', { class: 'eq-sets' });

  const act = (it: GearView, what: 'wear' | 'forge'): void => {
    const g = prog.gear(), old: HeroStats = { ...g.stats };
    if (what === 'wear') {
      if (!prog.equip(it.id)) { status.textContent = 'Impossible d’y toucher pour l’instant.'; return; }
      status.textContent = `Pièce ${it.equipped ? 'retirée' : 'portée'} : ${it.name}.`;
    } else {
      if (!it.cost) { status.textContent = `${it.name} : niveau maximum atteint.`; return; }
      const miss = lacking(it.cost, prog.profile.gold, g.shards);
      if (miss) { status.textContent = `Il manque ${miss} pour ${it.name}.`; return; }
      if (!prog.improveGear(it.id)) { status.textContent = 'Maud secoue la tête : travail refusé.'; return; }
      status.textContent = `${it.name} : niveau ${it.level + 1} sur ${it.max}.`;
    }
    before = old;
    paint(`${what}:${it.id}`);
  };
  const choose = (s: GearSlot): void => { slot = s; before = { ...prog.gear().stats }; paint(null); (body.querySelector<HTMLElement>('.eq-list button') ?? body.querySelector<HTMLElement>(`[data-key="slot:${s}"]`))?.focus(); };

  const pips = (it: GearView) => h('span', { class: 'ware-l', role: 'img', 'aria-label': `Niveau ${it.level} sur ${it.max}` }, ...Array.from({ length: it.max }, (_, i) => h('i', { class: i < it.level ? 'on' : '' })));

  function paint(focus: string | null): void {
    const g = prog.gear();
    gold.textContent = `${num(prog.profile.gold)} or`; bits.textContent = `${num(g.shards)} éclat${g.shards > 1 ? 's' : ''}`;

    /* le mannequin */
    const dummy = markup(DUMMY);
    for (const part of dummy.querySelectorAll<SVGElement>('[data-part]')) {
      const id = part.dataset['part'] as GearSlot;
      part.classList.toggle('eq-worn', !!wornIn(g, id)); part.classList.toggle('eq-seen', id === slot);
    }
    const slots = SLOTS.map((s, i) => {
      const w = wornIn(g, s.id), own = g.items.filter((x) => x.slot === s.id && x.owned).length;
      return h('button', { class: `eq-slot eq-at-${s.id}${w ? ' eq-full' : ''}`, type: 'button', 'data-key': `slot:${s.id}`, 'aria-pressed': String(s.id === slot), onclick: () => choose(s.id) },
        h('span', { class: 'eq-slot-h' }, icon(s.id), s.name, key(String(i + 1))),
        h('span', { class: 'eq-slot-n' }, w ? w.name : own ? 'Rien de porté' : 'Aucune pièce'),
        w ? h('span', { class: 'eq-slot-l' }, `niveau ${w.level}`) : own ? h('span', { class: 'eq-slot-l' }, `${own} au coffre`) : null);
    });

    /* les pièces : celle qui est portée d'abord, les autres en regard */
    const here = g.items.filter((x) => x.slot === slot), owned = here.filter((x) => x.owned).sort((a, b) => Number(b.equipped) - Number(a.equipped) || RANK[b.rarity] - RANK[a.rarity]);
    const worn = wornIn(g, slot), lost = here.length - owned.length;
    const cards = owned.map((it) => {
      const miss = it.cost && lacking(it.cost, prog.profile.gold, g.shards), set = g.sets.find((s) => s.id === it.set);
      const forge = !it.cost ? 'Niveau maximum' : `Améliorer : ${num(it.cost.gold)} or, ${it.cost.shards} éclat${it.cost.shards > 1 ? 's' : ''}`;
      return h('article', { class: `eq-item${it.equipped ? ' eq-on' : ''}` },
        h('header', null, h('h3', null, it.name), it.equipped && h('span', { class: 'eq-tag' }, icon('check'), 'Portée'),
          h('span', { class: `rarity r${RANK[it.rarity]}` }, h('span', { 'aria-hidden': 'true' }, ...Array.from({ length: RANK[it.rarity] }, () => h('i', null))), it.rarity === 'commun' ? 'commune' : it.rarity === 'précieux' ? 'précieuse' : 'rare')),
        h('p', { class: 'eq-text' }, it.text, set ? h('em', null, ` Ensemble : ${set.name}.`) : null),
        ...(it.equipped ? [] : [
          worn ? h('p', { class: 'eq-vs' }, h('b', null, `Remplace ${worn.name} : `), worn.text) : null,
          ...setShifts(g, it).map((s) => h('p', { class: 'eq-vs' }, h('b', null, `${s.name} : ${s.from} vers ${s.to}. `), s.tiers.length ? `${s.to > s.from ? 'Vous gagnez' : 'Vous perdez'} : ${s.tiers.join(' ; ')}` : null)),
        ]),
        h('div', { class: 'eq-acts' }, pips(it),
          h('button', { class: `ink${it.equipped ? '' : ' strong'}`, type: 'button', 'data-key': `wear:${it.id}`, 'aria-label': `${it.equipped ? 'Retirer' : 'Porter'} ${it.name}`, onclick: () => act(it, 'wear') }, it.equipped ? 'Retirer' : 'Porter'),
          h('button', { class: 'ink', type: 'button', 'data-key': `forge:${it.id}`, 'aria-disabled': it.cost && !miss ? undefined : 'true', 'aria-label': `${it.name}, ${forge}${miss ? `, il manque ${miss}` : ''}`, onclick: () => act(it, 'forge') }, forge)));
    });

    /* la fiche */
    const sheet = statLines(g.stats, before).map((l) => h('div', { class: l.trend ? 'eq-moved' : '' }, h('dt', null, l.name),
      h('dd', null, l.trend ? h('small', null, h('span', { class: 'sr' }, l.trend > 0 ? 'mieux, avant : ' : 'moins bien, avant : '), h('span', { 'aria-hidden': 'true' }, l.trend > 0 ? '▲ ' : '▼ '), l.before) : null, l.value)));

    const top = body.querySelector('.eq-list')?.scrollTop ?? 0;
    body.replaceChildren(
      h('div', { class: 'eq-figure', role: 'group', 'aria-label': 'Emplacements' }, dummy, ...slots),
      h('div', { class: 'eq-list' }, h('h2', null, slotName(slot)), ...cards,
        owned.length ? null : h('p', { class: 'eq-none' }, 'Aucune pièce pour cet emplacement. Les coffres d’Anselin en cachent.'),
        owned.length && lost > 0 ? h('p', { class: 'eq-none' }, lost > 1 ? `${lost} autres pièces restent à trouver.` : 'Une autre pièce reste à trouver.') : null),
      h('div', { class: 'eq-sheet' }, h('h2', null, heroOf(g.stats.hero).name), h('dl', null, ...sheet)));
    sets.replaceChildren(...g.sets.map((s) => {
      const max = Math.max(1, ...s.tiers.map((t) => t.need));
      return h('div', { class: 'eq-set' }, h('h3', null, s.name, h('span', null, `${s.have} sur ${max}`)),
        ...s.tiers.map((t) => h('p', { class: t.on ? 'eq-tier-on' : '' }, t.on ? icon('check') : h('b', null, `${t.need}`), h('span', null, t.on && h('span', { class: 'sr' }, 'Actif : '), t.text))));
    }));
    sets.hidden = !g.sets.length;
    if (!focus) return;
    const list = body.querySelector('.eq-list'), at = body.querySelector<HTMLElement>(`[data-key="${CSS.escape(focus)}"]`);
    if (list) list.scrollTop = top;
    at?.focus({ preventScroll: true }); at?.scrollIntoView({ block: 'nearest' });
  }
  paint(null);
  const quit = h('button', { class: 'ink', type: 'button', onclick: () => env.back() }, 'Retour', key('Échap'));
  const el = h('section', { class: 'scr ledger', 'aria-label': 'Équipement' },
    h('div', { class: 'page wide eq-page' },
      h('header', { class: 'page-h split' }, h('div', null, h('h1', null, 'Équipement'), h('p', null, 'Seules les pièces portées agissent. Les éclats viennent des nuits tenues, de la veille, des quêtes et des doublons.')),
        h('div', { class: 'eq-purses' }, h('p', { class: 'purse' }, icon('coin'), gold), h('p', { class: 'purse' }, icon('shard'), bits))),
      body, sets,
      h('footer', { class: 'page-f' }, quit, status)));
  return {
    el, focus: body.querySelector<HTMLElement>(`[data-key="slot:${slot}"]`),
    onKey(code) {
      const s = SLOTS[digit(code)];
      if (s) { choose(s.id); return true; }
      if (code === 'Escape' || code === 'KeyG') { env.back(); return true; }
      return false;
    },
  };
}
