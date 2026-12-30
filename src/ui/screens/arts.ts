/** Maîtrise : trois paliers de deux gestes, puis la voie où ils mènent, et les traits rapportés du chemin. Se choisit au calme, se change quand on veut ; se lit pendant la nuit. */
import type { ArtId, GiftId, KnotId, RenonceId, HeroId, FlowWay, SkillUse, StepWay, StrikeWay, EndWay, SerieWay, BrinkWay, WaitWay, GazeWay, BreathWay, MealWay, ConvictionId, TraitId, VoieId } from '../../core/types';
import { ART_WAVES, ARTS, canTwin, openTiers, TWIN_WAVES, twinOf, wornArts } from '../../game/arts';
import { FROM, left as lost, lessonOf } from '../../game/lecons';
import { MARKS_LEFT, scarOf, woundOf } from '../../game/cicatrices';
import { FLOW_TEXT, FLOWS, offeredFlow, wornFlow } from '../../game/elan';
import { END_TEXT, ENDS, offeredEnd, wornEnd } from '../../game/fin';
import { offeredStrike, STRIKE_TEXT, STRIKES, wornStrike } from '../../game/frappe';
import { BRINK_TEXT, BRINKS, offeredBrink, wornBrink } from '../../game/sursaut';
import { offeredWait, WAIT_TEXT, WAITS, wornWait } from '../../game/attente';
import { CONVICTION_TEXT, CONVICTIONS, offeredConviction, wornConviction } from '../../game/conviction';
import { MEAL_TEXT, MEALS, offeredMeal, wornMeal } from '../../game/repas';
import { BREATH_TEXT, BREATHS, offeredBreath, wornBreath } from '../../game/souffle';
import { GAZE_TEXT, GAZES, offeredGaze, wornGaze } from '../../game/regard';
import { offeredSerie, SERIE_TEXT, SERIES, wornSerie } from '../../game/serie';
import { ACCENT_FROM, ACCENT_TEXT, accentCard, offeredAccent, wornAccent } from '../../game/accent';
import { APPUI, APPUIS, offeredAppui, wornAppui } from '../../game/appui';
import { PLIS, wornPli } from '../../game/pli';
import { cleanHands, EMBER, keptNoire, NOIRES } from '../../game/noires';
import { learntPass, PASS } from '../../game/passes';
import { pageOf } from '../../game/foebook';
import { BOONS } from '../../game/errands';
import { GRAVE, graveOf, HOWS } from '../../game/gravure';
import { formOf, REFONTE } from '../../game/refonte';
import { botteCost, botteOf, botteText, REVANCHE } from '../../game/revanche';
import { TOUR, tourOf, WHATS, WHENS } from '../../game/tour';
import { canKeep, ROOT, rootOf, suits, TRAITS, wornFor, wornTrait } from '../../game/traits';
import { KNOT_TEXT, knotCard, offeredKnot, ownKnot, wornKnot } from '../../game/noeud';
import { BORN, BORN_TEXT, offeredBorn, wornBorn } from '../../game/inne';
import { canRenounce, RENONCE, RENONCE_IDS, renonceOf, RENONCES } from '../../game/renonce';
import { TEMPER, temperDue, temperNear, temperOf, TEMPERS } from '../../game/temperament';
import { FORK, FORK_WAVES, FORKS, forkDue, forkOn, walked } from '../../game/fourches';
import { VOIE_ARTS, VOIE_WAVES, VOIES, leaning, voieState, type VoieState } from '../../game/voies';
import type { ScreenEnv, ScreenView } from '../data';
import { alloyLine } from './alliage';
import { counterLine } from './contre';
import { vowLine } from './voeu';
import { corpsLine } from './corps';
import { orderLine } from './ordre';
import { digit } from '../data';
import { h, key } from '../dom';
import { icon } from '../icons';
import { HEROES, heroOf } from '../names';

/** Ce que l'on peut faire d'une voie, en un mot. */
const PATH: Record<VoieState, string> = { scellee: 'Scellée', gestes: '', libre: 'Tenter l’épreuve', epreuve: 'Épreuve en cours', ouverte: 'Ouverte', portee: 'Suivie', endormie: 'Endormie' };

/** Lignes d'acquis que la page montre sans rien ranger. */
const ROWS = 4;

export function artsScreen(env: ScreenEnv): ScreenView {
  const p = env.progress.profile, still = env.night().on;
  let hero: HeroId = p.hero, cards: HTMLElement[] = [], sure = false; /** Façon de suivre sa voie que l'on s'apprête à garder. */ let split: 0 | 1 | null = null; /** Ce que l'on s'apprête à faire de son tempérament. */ let nature: 0 | 1 | null = null; /** Le geste que l'on s'apprête à laisser, ou à reprendre. */ let loss: RenonceId | 'retour' | null = null, muse = false;
  const body = h('div', { class: 'ar-tiers' }), sub = h('p', null), fork = h('p', { class: 'ar-fold', 'data-fork': '' }), temper = h('p', { class: 'ar-fold', 'data-temper': '' }), choice = h('p', { class: 'ar-fold', 'data-nature': '' }), less = h('p', { class: 'ar-fold', 'data-renonce': '' }), born = h('p', { class: 'ar-fold', 'data-inne': '' }), knot = h('p', { class: 'ar-fold', 'data-noeud': '' }), fold = h('p', { class: 'ar-fold' }), step = h('p', { class: 'ar-fold', 'data-appui': '' }), tone = h('p', { class: 'ar-fold', 'data-accent': '' }), surge = h('p', { class: 'ar-fold', 'data-elan': '' }), edge = h('p', { class: 'ar-fold', 'data-frappe': '' }), last = h('p', { class: 'ar-fold', 'data-fin': '' }), chain = h('p', { class: 'ar-fold', 'data-serie': '' }), brink = h('p', { class: 'ar-fold', 'data-sursaut': '' }), wait = h('p', { class: 'ar-fold', 'data-attente': '' }), gaze = h('p', { class: 'ar-fold', 'data-regard': '' }), creed = h('p', { class: 'ar-fold', 'data-conviction': '' }), air = h('p', { class: 'ar-fold', 'data-souffle': '' }), meal = h('p', { class: 'ar-fold', 'data-repas': '' }), scar = h('p', { class: 'ar-fold', 'data-scar': '' }), grave = h('p', { class: 'ar-fold', 'data-grave': '' }), forme = h('p', { class: 'ar-fold', 'data-forme': '' }), knack = h('p', { class: 'ar-fold', 'data-tour': '' }), botte = h('p', { class: 'ar-fold', 'data-botte': '' }), pass = h('p', { class: 'ar-fold', 'data-pass': '' }), ember = h('p', { class: 'ar-fold', 'data-noire': '' }), marks = h('div', { class: 'ar-marks' });
  const first = (id: HeroId): string => heroOf(id).name.split(' ')[0]!;
  const tabs = HEROES.map((x) => h('button', { class: 'ink', type: 'button', 'data-hero': x.id, onclick: () => { hero = x.id; sure = false; split = nature = loss = null; muse = false; spread = false; corps.clear(); alloy.clear(); vow.clear(); counter.clear(); paint(); } }, first(x.id)));
  const pick = (id: ArtId): void => { if (!still && env.progress.setArt(hero, id)) { paint(); body.querySelector<HTMLElement>(`[data-art="${id}"]`)?.focus(); } };
  const pair = (tier: 0 | 1): void => { if (!still && env.progress.setTwin(hero, tier)) again(`[data-twin="${tier}"]`); };
  const unfold = (): void => { if (!still && env.progress.unfold(hero)) again(`[data-hero="${hero}"]`); };
  const tread = (way: StepWay | null): void => { if (!still && env.progress.setAppui(hero, way)) again('[data-appui] button'); };
  const speak = (use: SkillUse | null): void => { if (!still && env.progress.setAccent(hero, use)) again('[data-accent] button'); };
  const hit = (way: StrikeWay | null): void => { if (!still && env.progress.setStrike(hero, way)) again('[data-frappe] button'); };
  const close = (way: EndWay | null): void => { if (!still && env.progress.setEnd(hero, way)) again('[data-fin] button'); };
  const tie = (id: KnotId | null): void => { if (!still && env.progress.setKnot(hero, id)) again('[data-noeud] button'); };
  const grow = (gift: GiftId | null): void => { if (!still && env.progress.setBorn(hero, gift)) again('[data-inne] button'); };
  const abide = (way: WaitWay | null): void => { if (!still && env.progress.setWait(hero, way)) again('[data-attente] button'); };
  const side = (c: ConvictionId | null): void => { if (!still && env.progress.setConviction(hero, c)) again('[data-conviction] button'); };
  const dine = (way: MealWay | null): void => { if (!still && env.progress.setMeal(hero, way)) again('[data-repas] button'); };
  const lung = (way: BreathWay | null): void => { if (!still && env.progress.setBreath(hero, way)) again('[data-souffle] button'); };
  const eye = (way: GazeWay | null): void => { if (!still && env.progress.setGaze(hero, way)) again('[data-regard] button'); };
  const rise = (way: BrinkWay | null): void => { if (!still && env.progress.setBrink(hero, way)) again('[data-sursaut] button'); };
  const link = (way: SerieWay | null): void => { if (!still && env.progress.setSerie(hero, way)) again('[data-serie] button'); };
  const pour = (way: FlowWay | null): void => { if (!still && env.progress.setFlow(hero, way)) again('[data-elan] button'); };
  const turn = (): void => { if (!still && env.progress.flipPass(hero)) again('[data-pass-flip]'); };
  /** Le bouton visé reste en vue, même si sa ligne vient de rejoindre les acquis. */
  const again = (sel: string): void => { paint(); const b = el.querySelector<HTMLElement>(sel); if (b) for (const l of settled) if ([...l.querySelectorAll('button')].includes(b as HTMLButtonElement)) l.classList.remove('ar-tucked'); b?.focus(); };
  const corps = corpsLine(env, still, (sel) => again(sel.startsWith('[data-attr') ? `[data-corps] ${sel}` : sel));
  const order = orderLine(env, still, again), alloy = alloyLine(env, still, again), vow = vowLine(env, still, again), counter = counterLine(env, still, again);
  /** Les acquis, dans l'ordre de la page. Au-delà de quelques lignes, ils se rangent pour laisser la place aux gestes ; ce qui attend un choix reste en vue. */
  const settled = [creed, alloy.el, vow.el, counter.el, temper, less, knot, born, fold, order.el, step, pass, tone, surge, edge, chain, last, brink, wait, gaze, air, meal, forme, grave, knack, botte, ember, scar], held = h('p', { class: 'ar-fold', 'data-held': '' }); let spread = false;
  const tuck = (): void => {
    const on = settled.filter((l) => !l.hidden), many = on.length > ROWS || (!choice.hidden && on.length > 1), done = on.filter((l) => !l.dataset['due']);
    for (const l of settled) l.classList.toggle('ar-tucked', many && !spread && done.includes(l));
    held.hidden = !many || !done.length; if (held.hidden) return;
    held.replaceChildren(h('strong', null, 'Ce que ce héros a retenu'), h('button', { class: 'ink', type: 'button', 'data-spread': '', 'aria-expanded': String(spread), onclick: () => { spread = !spread; again('[data-spread]'); } }, spread ? 'Ranger' : `Tout voir (${done.length})`));
  };
  const follow = (id: VoieId): void => { if (!still && env.progress.setVoie(hero, id)) again(`[data-voie="${id}"]`); };
  /** Sans retour, comme le trait gardé : le premier appui prévient. */
  const part = (side: 0 | 1): void => { if (still) return; if (split !== side) { split = side; again(`[data-side="${side}"]`); return; } split = null; const id = forkDue(p, hero); if (env.progress.setFork(hero, side)) again(`[data-voie="${id}"]`); };
  const settle = (side: 0 | 1): void => { if (still) return; if (nature !== side) { nature = side; again(`[data-temper-side="${side}"]`); return; } nature = null; if (env.progress.setTemper(hero, side)) { again(`[data-hero="${hero}"]`); temper.classList.remove('ar-tucked'); } };
  const forgo = (what: RenonceId | null): void => { if (still) return; const ask = what ?? 'retour'; if (loss !== ask) { loss = ask; again(`[data-forgo="${ask}"]`); return; } loss = null; if (env.progress.setRenonce(hero, what)) { again(`[data-hero="${hero}"]`); less.classList.remove('ar-tucked'); } };
  const bend = (id: TraitId): void => { if (!still && env.progress.setTrait(hero, id)) { sure = false; again(`[data-trait="${id}"]`); } };
  /** Sans retour : le premier appui prévient, le second garde. */
  const keep = (): void => { if (still) return; if (!sure) { sure = true; again('[data-keep]'); return; } sure = false; const id = wornTrait(p, hero); if (env.progress.keepTrait(hero)) again(`[data-trait="${id}"]`); };
  /** Les deux voies du héros : ce qu'elles changent, ce qu'elles coûtent, ce qu'il manque pour les suivre. */
  function paths(): HTMLElement {
    const held = p.held[hero] ?? 0, shut = held < VOIE_WAVES;
    return h('section', { class: `ar-tier ar-path${shut ? ' ar-shut' : ''}`, 'aria-label': 'Votre voie' },
      h('h2', null, 'Votre voie', h('span', { class: 'jr-state' }, shut ? icon('lock') : null, shut ? `${held} vagues sur ${VOIE_WAVES}` : '')),
      ...VOIES[hero].map((v, i) => {
        const side = i as 0 | 1, st = voieState(p, hero, side), n = cards.length + 1, on = st === 'portee' || st === 'epreuve' || st === 'endormie', cut = forkOn(p, hero, v.id), way = cut === null ? null : FORKS[v.id][cut], gone = st === 'portee' ? walked(p, hero, v.id) : 0;
        const need = st === 'gestes' || st === 'endormie' ? `Il faut ${VOIE_ARTS} de ces gestes : ${ARTS[hero].slice(lessonOf(p, hero) ? 1 : 0).map((t) => t.arts[side].name).join(', ')}. Vous en portez ${leaning(p, hero, side)}.` : st === 'libre' || st === 'epreuve' ? `Épreuve : ${v.trial}` : '';
        const c = h('button', { class: 'ar-card', type: 'button', 'data-voie': v.id, 'aria-pressed': String(on), 'aria-disabled': String(still || st === 'scellee' || st === 'gestes'), onclick: () => follow(v.id) },
          h('span', { class: 'ar-name' }, key(String(n)), h('strong', null, v.name), h('span', { class: 'jr-state' }, st === 'portee' ? icon('check') : null, shut ? '' : PATH[st])),
          h('span', { class: 'ar-text' }, v.text), h('span', { class: 'ar-cost' }, v.cost), way ? h('span', { class: 'ar-text' }, h('strong', null, way.name), ' ', way.text, ' ', h('span', { class: 'ar-cost' }, way.cost)) : gone > 0 && gone < FORK_WAVES ? h('span', { class: 'ar-cost' }, `${gone} vagues sur ${FORK_WAVES}`) : null, need ? h('span', { class: 'ar-need' }, need) : null);
        cards.push(c);
        return c;
      }));
  }
  /** Les traits : rien tant qu'aucune rencontre n'en a laissé. */
  function traits(): void {
    const worn = wornTrait(p, hero), kept = rootOf(p, hero), since = wornFor(p, hero), mine = p.traits.filter((id) => suits(id, hero));
    marks.hidden = mine.length === 0; foot.hidden = !marks.hidden;
    marks.replaceChildren(...(mine.length ? [h('h2', null, kept ? 'Un trait gardé, un autre au choix' : 'Un trait, au plus',
      canKeep(p, hero) && !still ? h('button', { class: 'ink ar-keep', type: 'button', 'data-keep': '', onclick: keep }, sure ? 'On n’y revient pas. Le garder ?' : 'Garder ce trait pour toujours') : null,
      canKeep(p, hero) && !still ? h('span', { class: 'ar-cost' }, 'Il ne s’ôtera plus, son prix non plus. Vous pourrez en porter un second.') : null, quit)] : []), ...mine.map((id) => {
      const t = TRAITS[id], own = kept === id, on = worn === id || own;
      return h('button', { class: 'ar-mark', type: 'button', 'data-trait': id, title: t.from, 'aria-pressed': String(on), 'aria-disabled': String(still || own), onclick: () => bend(id) },
        h('strong', null, t.name), h('span', null, t.text), h('span', { class: 'ar-cost' }, t.cost), h('span', { class: 'jr-state' }, own ? icon('lock') : on ? icon('check') : null, own ? 'Gardé' : on ? (since > 0 && since < ROOT ? `Porté, ${since} vagues sur ${ROOT}` : 'Porté') : ''));
    }));
    if (!mine.length) foot.append(quit);
  }
  /** Une habitude : offerte, prise, ou rendue. Une offre passe devant celle que l'on porte. */
  function habitLine<W extends string>(line: HTMLElement, say: Record<'title' | 'offer' | 'take' | 'swap' | 'now', string>, on: W | null, offer: W | null, card: (w: W) => { name: string; from: string; text: string; cost: string }, act: (w: W | null) => void): void {
    const way = offer ?? on; line.hidden = !way; line.dataset['due'] = offer ? '1' : ''; if (!way) return; const a = card(way);
    line.replaceChildren(h('strong', null, `${offer ? say.offer : say.title} : ${a.name}`), h('span', { title: a.from }, a.text), h('span', { class: 'ar-cost' }, a.cost), offer && on ? h('span', null, say.now) : '', still ? '' : h('button', { class: 'ink', type: 'button', onclick: () => act(offer) }, offer ? (on ? say.swap : say.take) : 'S’en défaire'));
  }
  function paint(): void {
    const held = p.held[hero] ?? 0, open = openTiers(p, hero), worn = wornArts(p, hero), twin = twinOf(p, hero), able = canTwin(p, hero), got = lessonOf(p, hero);
    tabs.forEach((t) => t.setAttribute('aria-pressed', String(t.dataset['hero'] === hero)));
    sub.textContent = still ? 'Vos gestes de cette nuit. Ils se changent au village.' : open === 0 ? `Tenez cinq vagues avec ${first(hero)} pour apprendre un premier geste.` : able ? 'Un geste par palier, ou les deux gestes d’un palier contre le dernier. Ils ne servent pas dans l’arène.' : open === 3 ? `Un geste par palier. À ${TWIN_WAVES} vagues, un palier pourra porter les deux. Vous en êtes à ${held}.` : 'Un geste par palier. Changez-en quand vous voulez, au village. Ils ne servent pas dans l’arène.';
    // Ce que le corps a retenu : on le lit, on s'en défait, on ne le choisit pas.
    const lent = hero === p.hero ? env.progress.borrowed : null, id = lent ?? wornPli(p, hero), pli = id && PLIS[id]; fold.hidden = !pli; sub.hidden = !!pli && open > 0;
    if (pli) fold.replaceChildren(h('strong', null, `Pli : ${pli.name}`), h('span', { title: pli.from }, pli.text), h('span', { class: 'ar-cost' }, pli.cost), lent ? h('span', null, 'Jusqu’à votre retour au village.') : still ? '' : h('button', { class: 'ink', type: 'button', 'data-unfold': '', onclick: unfold }, 'S’en défaire'));
    // L'esquive que les pieds préfèrent : offerte, prise, ou rendue. Une offre passe devant celle que l'on porte.
    habitLine(step, APPUI, wornAppui(p, hero), still ? null : offeredAppui(p, hero), (w) => APPUIS[w], tread);
    habitLine(tone, ACCENT_TEXT, wornAccent(p, hero), still ? null : offeredAccent(p, hero), (w) => ({ ...accentCard(p, hero, w), from: ACCENT_FROM[w] }), speak);
    habitLine(surge, FLOW_TEXT, wornFlow(p, hero), still ? null : offeredFlow(p, hero), (w) => FLOWS[w], pour);
    habitLine(edge, STRIKE_TEXT, wornStrike(p, hero), still ? null : offeredStrike(p, hero), (w) => STRIKES[w], hit);
    habitLine(last, END_TEXT, wornEnd(p, hero), still ? null : offeredEnd(p, hero), (w) => ENDS[w], close);
    habitLine(knot, KNOT_TEXT, ownKnot(p, hero), still ? null : offeredKnot(p, hero), (k) => { const c = knotCard(k); return { ...c, text: `${c.from} ${c.text}`, cost: k === ownKnot(p, hero) && !wornKnot(p, hero) ? KNOT_TEXT.asleep : c.cost }; }, tie);
    habitLine(born, BORN_TEXT, wornBorn(p, hero), still ? null : offeredBorn(p, hero), (w) => BORN[w], grow);
    habitLine(wait, WAIT_TEXT, wornWait(p, hero), still ? null : offeredWait(p, hero), (w) => WAITS[w], abide);
    habitLine(creed, CONVICTION_TEXT, wornConviction(p, hero), still ? null : offeredConviction(p, hero, env.progress.lean), (c) => CONVICTIONS[c], side);
    habitLine(meal, MEAL_TEXT, wornMeal(p, hero), still ? null : offeredMeal(p, hero), (w) => MEALS[w], dine);
    habitLine(air, BREATH_TEXT, wornBreath(p, hero), still ? null : offeredBreath(p, hero), (w) => BREATHS[w], lung);
    habitLine(gaze, GAZE_TEXT, wornGaze(p, hero), still ? null : offeredGaze(p, hero), (w) => GAZES[w], eye);
    habitLine(brink, BRINK_TEXT, wornBrink(p, hero), still ? null : offeredBrink(p, hero), (w) => BRINKS[w], rise);
    habitLine(chain, SERIE_TEXT, wornSerie(p, hero), still ? null : offeredSerie(p, hero), (w) => SERIES[w], link);
    corps.paint(hero); order.paint(hero); alloy.paint(hero); vow.paint(hero); counter.paint(hero);
    const due = still ? null : forkDue(p, hero); fork.hidden = !due;
    if (due) fork.replaceChildren(h('strong', null, FORK.title), h('span', null, FORK.once), ...FORKS[due].map((f, i) => h('span', { class: 'ar-way' }, h('button', { class: 'ink', type: 'button', 'data-side': String(i), onclick: () => part(i as 0 | 1) }, split === i ? FORK.sure : f.name), ' ', f.text, ' ', h('span', { class: 'ar-cost' }, f.cost))));
    const nascent = still ? null : temperDue(p, hero), kept = temperOf(p, hero), near = still ? null : temperNear(p, hero); choice.hidden = !nascent; temper.hidden = !kept && !near;
    if (nascent) choice.replaceChildren(h('strong', null, `${TEMPER.title} : ${TEMPERS[nascent].name}`), h('span', null, TEMPERS[nascent].from), h('span', null, TEMPER.once), ...TEMPERS[nascent].ways.map((f, i) => h('span', { class: 'ar-way' }, h('button', { class: 'ink', type: 'button', 'data-temper-side': String(i), onclick: () => settle(i as 0 | 1) }, nature === i ? TEMPER.sure : TEMPER.ways[i]!), ' ', h('strong', null, f.name), ' ', f.text, ' ', h('span', { class: 'ar-cost' }, f.cost))));
    if (kept) temper.replaceChildren(h('strong', null, `${TEMPER.title} : ${kept.way.name}`), h('span', { title: TEMPERS[kept.id].from }, kept.way.text), h('span', { class: 'ar-cost' }, kept.way.cost), kept.awake ? '' : h('span', null, TEMPER.asleep));
    else if (near) temper.replaceChildren(h('strong', null, `${TEMPER.near} : ${TEMPERS[near].name}`), h('span', null, TEMPERS[near].from), h('span', null, TEMPER.more));
    const left = renonceOf(p, hero), able2 = !still && canRenounce(p, hero); less.hidden = !left && !able2; less.dataset['due'] = loss ? '1' : '';
    if (left) less.replaceChildren(h('strong', null, `${RENONCE.title} : ${RENONCES[left].name}`), h('span', null, RENONCES[left].text), h('span', { class: 'ar-cost' }, RENONCES[left].cost), still ? '' : h('button', { class: 'ink', type: 'button', 'data-forgo': 'retour', onclick: () => forgo(null) }, loss === 'retour' ? RENONCE.last : RENONCE.back));
    else if (able2) less.replaceChildren(h('strong', null, RENONCE.offer), h('span', null, RENONCE.once), h('button', { class: 'ink', type: 'button', 'data-muse': '', 'aria-expanded': String(muse), onclick: () => { muse = !muse; loss = null; again('[data-muse]'); } }, muse ? RENONCE.leave : RENONCE.think), ...(muse ? RENONCE_IDS : []).map((id) => h('span', { class: 'ar-way' }, h('button', { class: 'ink', type: 'button', 'data-forgo': id, onclick: () => forgo(id) }, loss === id ? RENONCE.sure : RENONCE.take), ' ', h('strong', null, RENONCES[id].name), ' ', RENONCES[id].text, ' ', h('span', { class: 'ar-cost' }, RENONCES[id].cost))));
    const mark = scarOf(p, hero), raw = woundOf(p, hero); scar.hidden = !mark && !raw;
    if (mark) scar.replaceChildren(h('strong', null, mark.name), h('span', null, MARKS_LEFT[mark.kind]!), h('span', null, mark.text), h('span', { class: 'ar-cost' }, mark.cost));
    else if (raw) scar.replaceChildren(h('strong', null, 'Une blessure ouverte'), h('span', null, MARKS_LEFT[raw]!), h('span', null, 'La rebouteuse peut la fermer, au village.'));
    const shape = formOf(p, hero); forme.hidden = !shape;
    if (shape) forme.replaceChildren(h('strong', null, REFONTE.name), h('span', null, BOONS[shape].name), h('span', null, BOONS[shape].text));
    const cut = graveOf(p, hero); grave.hidden = !cut;
    if (cut) grave.replaceChildren(h('strong', null, GRAVE.name), h('span', null, `${HOWS[cut.how].name} : ${pageOf(cut.kind).name}`), h('span', null, HOWS[cut.how].text), h('span', { class: 'ar-cost' }, HOWS[cut.how].cost));
    const tour = tourOf(p, hero); knack.hidden = !tour;
    if (tour) knack.replaceChildren(h('strong', null, TOUR.name), h('span', { title: TOUR.rest }, `${WHENS[tour.on].text} :`), h('span', null, WHATS[tour.what].text), h('span', { class: 'ar-cost' }, WHATS[tour.what].cost));
    const bout = botteOf(p, hero); botte.hidden = !bout;
    if (bout) botte.replaceChildren(h('strong', null, `${REVANCHE.name} : ${bout.name}`), h('span', null, botteText(bout)), h('span', { class: 'ar-cost' }, botteCost(bout)));
    const other = learntPass(p, hero); pass.hidden = !other;
    if (other) pass.replaceChildren(h('strong', null, `${other.from} : ${other.name}`), h('span', null, other.more ?? other.text), h('span', { class: 'ar-cost' }, PASS.cost), still ? '' : h('button', { class: 'ink', type: 'button', 'data-pass-flip': '', 'aria-pressed': String(other.on), onclick: turn }, other.on ? PASS.leave : PASS.use));
    const dark = keptNoire(p, hero), free = cleanHands(p, hero); ember.hidden = !dark && !free;
    if (dark) ember.replaceChildren(h('strong', null, `Braise noire : ${NOIRES[dark].name}`), h('span', null, NOIRES[dark].text), h('span', { class: 'ar-cost' }, NOIRES[dark].cost));
    else if (free) ember.replaceChildren(h('strong', null, EMBER.clean), h('span', null, EMBER.cleanText), h('span', { class: 'ar-cost' }, EMBER.cleanCost));
    cards = [];
    body.replaceChildren(...ARTS[hero].map((t, i) => {
      const left = i === 2 && (twin !== null || !!other?.on), shut = i >= open || left, both = twin === i;
      if (i === 0 && got) {
        const c = h('button', { class: 'ar-card', type: 'button', 'data-art': got.id, 'aria-pressed': 'true', 'aria-disabled': 'true' },
          h('span', { class: 'ar-name' }, key(String(cards.length + 1)), h('strong', null, got.name), h('span', { class: 'jr-state' }, icon('lock'), FROM[got.by])),
          h('span', { class: 'ar-text' }, got.text), h('span', { class: 'ar-cost' }, got.cost), h('span', { class: 'ar-need' }, `À la place de : ${lost(hero)}.`));
        cards.push(c); return h('section', { class: 'ar-tier', 'aria-label': 'Votre leçon' }, h('h2', null, 'Votre leçon'), c);
      }
      return h('section', { class: `ar-tier${shut ? ' ar-shut' : ''}`, 'aria-label': t.name },
        h('h2', null, t.name, h('span', { class: 'jr-state' }, shut ? icon('lock') : null, left ? 'Laissé' : shut ? `${held} vagues sur ${ART_WAVES[i]!}` : ''),
          able && i < 2 ? h('button', { class: 'ink ar-twin', type: 'button', 'data-twin': String(i), 'aria-pressed': String(both), 'aria-disabled': String(still), onclick: () => pair(i as 0 | 1) }, 'Les deux') : null),
        ...t.arts.map((a) => {
          const on = worn.includes(a.id), n = cards.length + 1;
          const c = h('button', { class: 'ar-card', type: 'button', 'data-art': a.id, 'aria-pressed': String(on), 'aria-disabled': String(shut || both || still), onclick: () => pick(a.id) },
            h('span', { class: 'ar-name' }, key(String(n)), h('strong', null, a.name), h('span', { class: 'jr-state' }, on ? icon('check') : null, on ? 'Choisi' : '')),
            h('span', { class: 'ar-text' }, a.text), h('span', { class: 'ar-cost' }, a.cost));
          cards.push(c);
          return c;
        }));
    }), paths());
    traits(); tuck();
  }

  // Avec des traits, le bouton rejoint leur titre : la page tient alors sans défiler.
  const quit = h('button', { class: 'ink', type: 'button', onclick: () => env.back() }, 'Refermer', key('Échap')), foot = h('footer', { class: 'page-f' }, quit);
  const el = h('section', { class: 'scr ledger', 'aria-label': 'Maîtrise' },
    h('div', { class: 'page wide' },
      h('header', { class: 'page-h split' }, h('div', null, h('h1', null, 'Maîtrise'), sub), h('div', { class: 'ar-heroes', role: 'group', 'aria-label': 'Héros' }, ...tabs)),
      h('div', { class: 'page-h ar-lines' }, corps.el, fork, choice, held, ...settled),
      body, marks, foot));
  paint();
  return {
    el, focus: cards[0],
    onKey(code) {
      const c = cards[digit(code)];
      if (c) { c.focus(); c.click(); return true; }
      if (code === 'Escape' || code === 'KeyM') { env.back(); return true; }
      return false;
    },
  };
}
