/** Équipement : le mannequin et ses six emplacements, les pièces de l'emplacement choisi, la fiche du héros, les ensembles. */
import type { ChestLoot, GearSlot, GearView, HeroStats } from '../../core/types';
import type { GearData, ScreenEnv, ScreenView } from '../data';
import { digit, isObj, lacking, picture, setShifts, statLines, wornIn } from '../data';
import { h, key, num } from '../dom';
import { icon } from '../icons';
import { heroOf, slotName, SLOTS } from '../names';

const RANK: Record<ChestLoot['rarity'], number> = { commun: 1, rare: 2, 'précieux': 3 };
/** Pas de retour à la ligne avant « % », « : » ou « ; ». */
const tight = (t: string): string => t.replace(/ (?=[%:;])/g, '\u00a0');

export function gearScreen(env: ScreenEnv, data: unknown): ScreenView {
  const prog = env.progress, first = prog.gear();
  const asked = isObj(data) ? (data as GearData).slot : undefined;
  let slot: GearSlot = SLOTS.find((s) => s.id === asked)?.id ?? first.items.find((i) => i.owned)?.slot ?? 'arme';
  // La fiche est un objet que la progression réutilise : on garde des copies pour comparer.
  let before: HeroStats = { ...first.stats };
  const gold = h('strong', null), bits = h('strong', null), status = h('p', { class: 'wares-status', role: 'status' });
  // La liste reste la même d'une peinture à l'autre : elle garde son défilement et son observateur.
  const list = h('div', { class: 'eq-list', onscroll: () => more() }), box = h('div', { class: 'eq-list-box' }, list);
  const dummy = h('img', { class: 'eq-dummy', src: picture('mannequin'), alt: '', draggable: 'false' });
  const body = h('div', { class: 'eq-body' }), sets = h('div', { class: 'eq-sets' });
  /** Le fondu du bas ne paraît que s'il reste à lire dessous. */
  const more = (): void => { box.classList.toggle('eq-more', list.scrollHeight - list.scrollTop - list.clientHeight > 4); };
  // Prévient aussi à la première mise en page, puis quand la fenêtre change ; se tait une fois l'écran parti.
  const eye = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => { if (list.isConnected) more(); else eye?.disconnect(); });
  eye?.observe(list);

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

    /* les emplacements */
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
      const price = it.cost ? [h('span', { class: 'eq-cost' }, icon('coin'), num(it.cost.gold)), h('span', { class: 'eq-cost' }, icon('shard'), num(it.cost.shards))] : [];
      return h('article', { class: `eq-item${it.equipped ? ' eq-on' : ''}` },
        h('header', null, h('h3', null, it.name), it.equipped && h('span', { class: 'eq-tag' }, icon('check'), 'Portée'),
          h('span', { class: `rarity r${RANK[it.rarity]}` }, h('span', { 'aria-hidden': 'true' }, ...Array.from({ length: RANK[it.rarity] }, () => h('i', null))), it.rarity === 'commun' ? 'commune' : it.rarity === 'précieux' ? 'précieuse' : 'rare')),
        h('p', { class: 'eq-text' }, tight(it.text), set ? h('em', null, ` Ensemble : ${set.name}.`) : null),
        !it.equipped && (worn || set) ? h('p', { class: 'eq-vs' }, worn ? h('b', null, `Remplace ${worn.name}. `) : null,
          ...setShifts(g, it).flatMap((s) => [h('b', null, tight(`${s.name} : ${s.from} vers ${s.to}. `)), s.tiers.length ? tight(`${s.to > s.from ? 'Vous gagnez' : 'Vous perdez'} : ${s.tiers.join(' ; ').replace(/\.$/, '')}. `) : null])) : null,
        h('div', { class: 'eq-acts' }, pips(it),
          h('button', { class: `ink${it.equipped ? '' : ' strong'}`, type: 'button', 'data-key': `wear:${it.id}`, 'aria-label': `${it.equipped ? 'Retirer' : 'Porter'} ${it.name}`, onclick: () => act(it, 'wear') }, it.equipped ? 'Retirer' : 'Porter'),
          h('button', { class: 'ink', type: 'button', 'data-key': `forge:${it.id}`, 'aria-disabled': it.cost && !miss ? undefined : 'true', 'aria-label': `${it.name}, ${forge}${miss ? `, il manque ${miss}` : ''}`, onclick: () => act(it, 'forge') }, it.cost ? 'Améliorer' : forge, ...price)));
    });

    /* la fiche */
    const sheet = statLines(g.stats, before).map((l) => h('div', { class: l.trend ? 'eq-moved' : '' }, h('dt', null, l.name),
      h('dd', null, l.trend ? h('small', null, h('span', { class: 'sr' }, l.trend > 0 ? 'mieux, avant : ' : 'moins bien, avant : '), h('span', { 'aria-hidden': 'true' }, l.trend > 0 ? '▲ ' : '▼ '), l.before) : null, l.value)));

    const top = focus ? list.scrollTop : 0;
    list.replaceChildren(h('h2', null, slotName(slot)), ...cards,
      ...(owned.length ? [] : [h('p', { class: 'eq-none' }, 'Aucune pièce pour cet emplacement. Les coffres d’Anselin en cachent.')]),
      ...(owned.length && lost > 0 ? [h('p', { class: 'eq-none' }, lost > 1 ? `${lost} autres pièces restent à trouver.` : 'Une autre pièce reste à trouver.')] : []));
    body.replaceChildren(
      h('div', { class: 'eq-figure', role: 'group', 'aria-label': 'Emplacements' }, dummy, ...slots),
      box,
      h('div', { class: 'eq-sheet' }, h('h2', null, heroOf(g.stats.hero).name), h('dl', null, ...sheet)));
    /* les ensembles : une ligne chacun quand la hauteur manque, le détail au survol ou au focus (gear.css) */
    sets.replaceChildren(...g.sets.map((s) => {
      const max = Math.max(1, ...s.tiers.map((t) => t.need)), tier = s.tiers.filter((t) => t.on).length;
      const line: HTMLElement = h('button', { class: 'eq-set-l', type: 'button', 'data-key': `set:${s.id}`, 'aria-describedby': `eq-set-${s.id}`, onclick: () => line.focus() },
        h('strong', null, s.name), h('span', null, `${s.have} sur ${max}`), h('span', { class: tier ? 'eq-tier' : '' }, tier ? icon('check') : null, tier ? `Palier ${tier} actif` : 'Aucun palier'));
      return h('div', { class: 'eq-set' }, line, h('div', { class: 'eq-set-d', id: `eq-set-${s.id}` },
        ...s.tiers.map((t) => h('p', { class: t.on ? 'eq-tier-on' : '' }, t.on ? icon('check') : h('b', null, `${t.need}`), h('span', null, h('span', { class: 'sr' }, t.on ? 'Actif : ' : 'pièces : '), tight(t.text))))));
    }));
    sets.hidden = !g.sets.length;
    list.scrollTop = top; more();
    if (!focus) return;
    const at = body.querySelector<HTMLElement>(`[data-key="${CSS.escape(focus)}"]`);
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
