import type { OathView } from '../../core/types';
import type { NightsData, ScreenEnv, ScreenView } from '../data';
import { dawnPay, digit, heatOf, heatPays, isObj, topDawn, type DawnPay } from '../data';
import { clock, h, key } from '../dom';
import { icon } from '../icons';
import { heroOf, DAILY, TRIP, NIGHT_TEXTS, nightName, VIGIL } from '../names';

const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V'];
/** « 30 éclats à l’aube, dont 21 de record », ou la forme courte s'il n'y a plus de record à battre. */
const dawn = (d: DawnPay): string => `${d.total} éclat${d.total > 1 ? 's' : ''} à l’aube${d.record ? `, dont ${d.record} de record` : ''}`;
const short = (name: string): string => name.replace(/^Serment (?:de la |des |du |de )?/, '');

export function nightsScreen(env: ScreenEnv, data: unknown): ScreenView {
  const prog = env.progress, p = prog.profile;
  const given = isObj(data) ? (data as NightsData).nights : undefined;
  const ready = isObj(data) ? ((data as NightsData).ready ?? []) : [];
  const vigil = prog.unlocked('veille'), sworn = prog.unlocked('serments');
  const open = (n: number) => (n === VIGIL.n ? vigil : n <= p.nightsWon + 1);
  const start = (n: number) => { if (open(n)) env.actions.startNight(n); };
  const texts = vigil ? [...NIGHT_TEXTS, VIGIL] : NIGHT_TEXTS;
  let swearing = false, rows: HTMLElement[] = [];

  /* ---------- les nuits ---------- */
  const list = h('div', { class: 'nights' });
  const paintNights = (): void => {
    const heat = sworn ? heatOf(prog.oaths()) : 0;
    rows = texts.map((t) => {
      const name = given?.find((x) => x.index === t.n)?.name ?? t.name, last = t.n === VIGIL.n;
      const best = p.best[t.n], won = last ? p.bestVigil > 0 : t.n <= p.nightsWon, ok = open(t.n), held = p.heatBest[t.n] ?? 0, gain = dawnPay(heat, t.n, held);
      const state = last ? (won ? `${p.bestVigil} vague${p.bestVigil > 1 ? 's' : ''} au mieux` : 'À veiller') : won ? (best ? `Tenue en ${clock(best)}` : 'Tenue') : ok ? 'À tenir' : `Tenez d’abord la nuit ${t.n - 1}`;
      // La veille paie à la vague : pas de gain connu d'avance.
      const pay = !ok || last ? null : `${dawn(gain)}${!gain.record && held ? `, ferveur record : ${held}` : ''}`;
      return h('button', { class: `night${won ? ' won' : ''}${ok ? '' : ' locked'}`, type: 'button', 'aria-disabled': ok ? undefined : 'true', onclick: () => start(t.n) },
        h('span', { class: 'night-n' }, ok ? key(String(t.n)) : icon('lock')),
        h('span', { class: 'night-t' }, h('strong', null, name), h('span', null, ok ? t.text : 'Page encore scellée.')),
        h('span', { class: 'night-w' }, ok ? t.waves : '', h('br', null), ok ? t.foe : ''),
        h('span', { class: 'night-s' }, h('span', { class: 'oa-state' }, won && icon('check'), state), pay && h('span', { class: 'oa-pay' }, pay)));
    });
    list.replaceChildren(...rows);
  };

  /* ---------- les serments ---------- */
  const swear = h('button', { class: 'ink', type: 'button', onclick: () => setView(true) }, 'Serments', key('S'));
  const strip = h('div', { class: 'oa-strip' });
  const pays = (heat: number): string => { const r = heatPays(heat); return `or +${r.gold} %, renommée +${r.xp} %, jusqu’à ${dawn(topDawn(heat, p.nightsWon, p.heatBest))}`; };
  const paintStrip = (): void => {
    const on = sworn ? prog.oaths().filter((o) => o.rank > 0) : [], heat = heatOf(on);
    strip.replaceChildren(
      icon(sworn ? 'heat' : 'lock'),
      h('p', null, ...(!sworn ? [h('strong', null, 'Serments scellés. '), 'Tenez la première nuit : vous pourrez alors durcir les suivantes, contre plus d’or et des éclats.']
        : !heat ? [h('strong', null, 'Aucun serment. '), 'Jurez-en un : la nuit durcit, l’or et les éclats montent.']
          : [h('strong', null, `Ferveur ${heat} : ${pays(heat)}. `), 'Jurés : ', on.map((o) => `${short(o.name)} ${ROMAN[o.rank] ?? o.rank}`).join(', '), '.'])),
      ...(sworn ? [swear] : []));
  };

  /* ---------- l'hiver que l'on vit ---------- */
  const year = prog.saison(), winter = year && h('div', { class: 'oa-strip oa-daily' }, icon('heat'), h('p', null, h('strong', null, `${year.name}. `), year.text));

  /* ---------- le défi du jour ---------- */
  const d = prog.daily(), trial = d && h('div', { class: 'oa-strip oa-daily' }, icon('heat'),
    h('p', null, h('strong', null, `Défi du jour : ${nightName(d.night)}. `), `Imposés : ${d.oaths.map((o) => `${short(o.name)} ${ROMAN[o.rank] ?? o.rank}`).join(', ')}. `,
      d.time ? `Tenu en ${clock(d.time)}. ` : d.tries ? `${d.waves} vague${d.waves > 1 ? 's' : ''} au mieux. ` : '',
      d.paid ? 'Gain du jour touché. ' : `${d.gold} or et ${d.shards} éclats de plus à la première réussite. `, h('em', null, `Le suivant dans ${d.hours} h.`)),
    h('button', { class: 'ink', type: 'button', onclick: () => env.actions.startNight(DAILY) }, 'Relever', key('J')));

  /* ---------- l'expédition ---------- */
  const o = prog.outing(), outing = o && h('div', { class: 'oa-strip oa-daily' }, icon('heat'),
    h('p', null, h('strong', null, 'L’expédition. '), 'Trois feux dans la même nuit, sans rentrer : ', o.stops.map(nightName).join(', '), '. Quelqu’un garde le dernier. ',
      o.time ? `Menée au bout en ${clock(o.time)}. ` : '', `Jusqu’à ${o.gold} or et ${o.shards} éclats si les trois tiennent.`),
    h('button', { class: 'ink', type: 'button', onclick: () => env.actions.startNight(TRIP) }, 'Partir', key('X')));

  const total = h('p', { class: 'oa-total', role: 'status' });
  const set = (id: OathView['id'], rank: number): void => {
    const o = prog.oaths().find((x) => x.id === id);
    if (!o || rank < 0 || rank > o.max || rank === o.rank) return;
    prog.setOath(id, rank);
    paintOaths();
  };
  const oathRows = new Map<string, HTMLElement>();
  const table = h('div', { class: 'oa-list' });
  const paintOaths = (): void => {
    const all = prog.oaths(), heat = heatOf(all);
    for (const o of all) {
      let row = oathRows.get(o.id);
      if (!row) { row = h('div', { class: 'oa-row', role: 'slider', tabindex: 0, 'data-oath': o.id, 'aria-label': o.name, 'aria-valuemin': 0, 'aria-valuemax': o.max }); oathRows.set(o.id, row); table.append(row); }
      const at = row, step = (d: number, sign: string) => h('button', { class: 'oa-step', type: 'button', tabindex: -1, 'aria-hidden': 'true', disabled: d < 0 ? o.rank <= 0 : o.rank >= o.max, onclick: () => { set(o.id, o.rank + d); at.focus(); } }, sign);
      row.classList.toggle('on', o.rank > 0);
      row.setAttribute('aria-valuenow', String(o.rank));
      row.setAttribute('aria-valuetext', `${o.rank ? `Rang ${o.rank} sur ${o.max}` : 'Non prêté'}. ${o.text}`);
      row.replaceChildren(
        h('strong', null, o.name),
        h('span', { class: 'oa-text' }, o.rank ? o.text : `Rang I : ${o.text}`),
        h('span', { class: 'oa-heat' }, o.rank ? `ferveur ${o.rank * o.heat}` : `+${o.heat} par rang`),
        h('span', { class: 'oa-set' }, step(-1, '−'), h('span', { class: 'oa-pips' }, ...Array.from({ length: o.max }, (_, i) => h('i', { class: i < o.rank ? 'on' : '' }))), step(1, '+')));
    }
    total.replaceChildren(h('strong', null, `Ferveur ${heat}`), ` ${pays(heat)}`);
    if (heat) clear.removeAttribute('aria-disabled'); else clear.setAttribute('aria-disabled', 'true');
  };
  const clearAll = (): void => { for (const o of prog.oaths()) if (o.rank) prog.setOath(o.id, 0); paintOaths(); };
  const clear = h('button', { class: 'ink', type: 'button', onclick: clearAll }, 'Tout lever', key('0'));
  const oaths = h('div', { class: 'oa-view', hidden: true }, table,
    h('div', { class: 'oa-sum' }, icon('heat'), total),
    h('p', { class: 'oa-note' }, 'Chaque nuit garde sa plus haute ferveur tenue : la dépasser rend 3 éclats de plus par point gagné. La veille sans fin paie ses éclats à la vague, dès la troisième.'));

  /* ---------- la page ---------- */
  const title = h('h1', null), sub = h('p', null);
  const quit = h('button', { class: 'ink', type: 'button', onclick: () => leave() });
  const gear = h('button', { class: 'ink', type: 'button', 'data-open': 'gear', onclick: () => env.openGear() }, 'Équipement', key('G'));
  const hero = h('button', { class: 'ink', type: 'button', 'data-open': 'hero', onclick: () => env.openHero() }, `Changer de héros : ${heroOf(p.hero).name.split(' ')[0]}`, key('H'));
  const prep = ready.length ? h('p', { class: 'ready' }, h('strong', null, 'Prêt pour cette nuit : '), ready.join(' ; '), '.') : null;
  const nights = h('div', null, list, winter, strip, trial, outing, prep);
  function setView(on: boolean): void {
    if (on && !sworn) return;
    swearing = on;
    nights.hidden = on; oaths.hidden = !on; clear.hidden = !on; gear.hidden = hero.hidden = on;
    title.textContent = on ? 'Serments' : 'Registre des nuits';
    sub.textContent = on ? 'Ce que vous jurez durcit toutes vos nuits, jusqu’à ce que vous le leviez. Rien ne vous y oblige.' : 'Tenir jusqu’à l’aube ouvre la page suivante.';
    quit.replaceChildren(on ? 'Revenir au registre' : 'Refermer le registre', key('Échap'));
    if (on) { paintOaths(); (table.firstElementChild as HTMLElement | null)?.focus(); } else { paintNights(); paintStrip(); }
  }
  const leave = (): void => { if (swearing) { setView(false); swear.focus(); } else env.back(); };
  setView(false);
  const el = h('section', { class: 'scr ledger', 'aria-label': 'Choix de la nuit' },
    h('div', { class: `page oa-page${(vigil && d) || o ? ' oa-full' : ''}` }, h('header', { class: 'page-h' }, title, sub), nights, oaths, h('footer', { class: 'page-f' }, quit, gear, hero, clear)));

  /** Serment qui a le focus. */
  const held = (): OathView | undefined => {
    const id = swearing ? (document.activeElement as HTMLElement | null)?.dataset?.['oath'] : undefined;
    return id ? prog.oaths().find((o) => o.id === id) : undefined;
  };
  return {
    el, focus: rows[Math.min(rows.length - 1, p.nightsWon)],
    onArrow(code) {
      const o = code === 'ArrowLeft' || code === 'ArrowRight' ? held() : undefined;
      if (!o) return false;
      set(o.id, o.rank + (code === 'ArrowRight' ? 1 : -1));
      env.ctx.bus.emit('ui:click', {});
      return true;
    },
    onKey(code) {
      if (code === 'Escape') { leave(); return true; }
      if (code === 'KeyS' && sworn) { if (swearing) leave(); else setView(true); return true; }
      if (swearing) {
        const o = code === 'Enter' || code === 'NumpadEnter' || code === 'Space' ? held() : undefined;
        if (o) { set(o.id, o.rank < o.max ? o.rank + 1 : 0); return true; }
        if (code === 'Digit0' || code === 'Numpad0') { clearAll(); return true; }
        return false;
      }
      if (code === 'KeyJ' && d) { env.actions.startNight(DAILY); return true; }
      if (code === 'KeyX' && o) { env.actions.startNight(TRIP); return true; }
      if (code === 'KeyG') { env.openGear(); return true; }
      if (code === 'KeyH') { env.openHero(); return true; }
      const n = digit(code);
      if (n >= 0 && n < rows.length) { rows[n]!.focus(); start(n + 1); return true; }
      return false;
    },
  };
}
