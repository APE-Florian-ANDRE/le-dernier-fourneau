/**
 * Interface : écrans DOM et HUD. createUi(root, ctx, progress, actions).
 *
 * Forme de `data` attendue par show(screen, data) :
 * Chaque écran est déclaré dans registry.ts ; `play` seul n'en a pas.
 *  - title    : rien. Lit progress.profile.
 *  - hero     : rien. Appelle actions.chooseHero(id) ou toTitle().
 *  - nights   : rien, ou { nights: { index: 1..6, name }[], ready? } pour remplacer les noms par défaut.
 *               Ouvertes si index <= profile.nightsWon + 1 ; la 6 si progress.unlocked('veille'). Meilleur temps lu dans profile.best (secondes).
 *               Serments réglés sur place par progress.setOath. Appelle startNight(1..6) ou closePanel().
 *               Le bilan l'ouvre aussi par env.openNights() : le refermer ramène alors au même bilan.
 *  - play     : rien. Le lieu (nuit ou village) vient de ctx.level().id, relu à chaque image.
 *  - pause    : rien. Reprendre, réglages, et sortie : toVillage() depuis une nuit (avec confirmation, sauf si la nuit est déjà tenue), toTitle() depuis le village.
 *  - cards    : { cards: Card[] } ou directement Card[]. Appelle pick(c), reroll(), banish(c) ; après relance ou bannissement,
 *               le jeu rappelle show('cards', nouvelles cartes). Les compteurs viennent de progress.run.
 *  - report   : ReportData, soit NightReport et, facultatifs, opened (pages du registre ouvertes par cette nuit) et prepared.
 *  - settings : rien. Ouvert par l'interface elle-même depuis le titre et la pause ; « Retour » réaffiche l'écran précédent.
 *  - gear     : rien, ou { slot?: GearSlot }. Appelle progress.gear(), equip(id), improveGear(id).
 *  - journal  : rien. Lit progress.quests().
 *               Ces deux écrans reviennent au registre, à la boutique, au coffre ou à la pause d'où on les a ouverts ; sinon closePanel().
 *  - dialog   : { speaker: string, text: string, choices?: string[], onChoice?: (i: number) => void }.
 *               Sans choix, un bouton « Continuer » appelle onChoice(0). Après onChoice, si le jeu n'a affiché aucun autre écran
 *               de façon synchrone, l'interface appelle actions.closePanel(). Échap ferme sans choisir.
 *  - shop     : rien, ou { note?: string }. L'interface appelle progress.shop() et progress.buy(id) ; closePanel() pour sortir.
 *  - anvil    : { onDone(coups) => phrase }. Trois frappes à placer ; l'interface émet 'anvil:strike' puis appelle onDone une fois.
 *  - chest    : rien, ou { note?: string, loot?: ChestLoot, pool?: string[] } (loot : révélation directe ; pool : pièces que les coffres peuvent contenir). L'interface appelle progress.chestPrice() et openChest(), puis equip(id) si le joueur porte la pièce.
 *
 * L'interface émet 'ui:hover' et 'ui:click'. Elle n'émet ni 'gold:spent' ni 'chest:open' : c'est à la progression de le faire.
 * RunState.cooldown01 : 1 = vient de tirer, 0 = prêt. wave:start.index : l'affichage part du premier index reçu dans la nuit.
 */
import type { Ctx, GameActions, LevelId, Progress, Screen } from '../core/types';
import type { GameUi } from '../modes/mode';
import type { ScreenEnv, ScreenView } from './data';
import { h, ScaleCell, TextCell } from './dom';
import { cycle, moveFocus } from './focus';
import { Hud } from './hud';
import { VIGIL } from './names';
import { loadScreens, SCREENS } from './registry';
import { brokenScreen } from './screens/broken';
import './styles/base.css';
import './styles/screens.css';
import './styles/panels.css';
import './styles/gear.css';
import './styles/hud.css';

export type { CardsData, ChestData, DialogData, GearData, NightsData, ReportData, ShopData } from './data';

/** Écrans posés par-dessus un autre, et ceux auxquels on peut revenir (un dialogue ou le jeu ne se rejouent pas). */
const OVER: ReadonlySet<Screen> = new Set<Screen>(['settings', 'gear', 'journal', 'credits']);
const ORIGIN: ReadonlySet<Screen> = new Set<Screen>(['title', 'hero', 'nights', 'pause', 'report', 'shop', 'chest', 'settings', 'gear', 'journal']);

export function createUi(root: HTMLElement, ctx: Ctx, progress: Progress, actions: GameActions): GameUi {
  let screen: Screen = 'title', from: Screen = 'title', view: ScreenView | null = null, lastData: unknown;
  /** La veille ne se quitte pas comme une nuit écrite, ni une nuit déjà tenue comme une nuit en cours. */
  let vigil = false, held = false;
  let trail: { screen: Screen; data: unknown; over: Screen }[] = [];

  const live = h('div', { class: 'sr', role: 'status', 'aria-live': 'polite' });
  const say = (t: string): void => { live.textContent = t; };
  const hud = new Hud(ctx, progress, say);
  const host = h('div', { class: 'host' });
  const bar = h('i', { class: 'fill' }), pct = h('span', null);
  const loadBar = new ScaleCell(bar), loadText = new TextCell(pct);
  const loading = h('div', { class: 'loading', role: 'progressbar', 'aria-label': 'Chargement', 'aria-valuemin': 0, 'aria-valuemax': 100, hidden: true },
    h('div', null, h('p', null, 'On ranime le feu'), h('div', { class: 'channel' }, bar), pct));
  root.classList.add('lf');
  root.append(hud.el, host, loading, live);

  const levelId = (): LevelId | null => { try { return ctx.level()?.id ?? null; } catch { return null; } };
  const env: ScreenEnv = {
    ctx, progress, say, actions, from: () => from, cardsNote: () => hud.guide.cardsNote(),
    night: () => ({ on: levelId() === 'forge', vigil, held: held && ctx.player().alive }),
    openSettings: () => ui.show('settings'),
    openGear: (slot) => ui.show('gear', slot && { slot }),
    openJournal: () => ui.show('journal'), openCredits: () => ui.show('credits'),
    // Le jeu, lui, ouvre le registre par show() : sans origine, le refermer rend la main au village.
    openNights: () => { trail = [{ screen, data: lastData, over: 'nights' }]; render('nights', undefined); },
    back: () => {
      const b = trail.pop();
      if (!b) { if (screen === 'settings') ui.show('title'); else actions.closePanel(); return; }
      render(b.screen, b.data);
      // Le focus retrouve le bouton par lequel on était parti.
      quiet = true; host.querySelector<HTMLElement>(`[data-open="${b.over}"]`)?.focus({ preventScroll: true }); quiet = false;
    },
  };

  const paintSettings = (): void => { root.classList.toggle('safe', ctx.settings.safeColors); };

  let quiet = false, hovered: Element | null = null;
  function render(s: Screen, data: unknown): void {
    from = screen; screen = s; lastData = data;
    open(s, data);
  }
  function open(s: Screen, data: unknown): void {
    const make = s === 'play' ? null : SCREENS[s];
    mount(s, make && 'load' in make ? make.ready?.(env, data) ?? wait(s, data) : make?.(env, data) ?? null);
  }
  /** L'écran n'est pas encore là : il se posera dès son arrivée, si le joueur l'attend toujours. */
  function wait(s: Screen, data: unknown): null {
    const still = (): boolean => screen === s && lastData === data;
    loadScreens(s).then(() => { if (still()) open(s, data); }, (e: unknown) => {
      console.warn('[interface] écran indisponible', s, e);
      if (still()) mount(s, brokenScreen(env, () => open(s, data)));
    });
    return null;
  }
  function mount(s: Screen, next: ScreenView | null): void {
    view = next;
    root.dataset['screen'] = s;
    // Le HUD reste visible derrière les écrans qui suspendent la nuit.
    root.classList.toggle('show-hud', s === 'play' || s === 'cards');
    // Aucun bouton ne doit garder le focus en jeu : Espace le déclencherait.
    if (document.activeElement instanceof HTMLElement && document.activeElement !== document.body) document.activeElement.blur();
    host.replaceChildren(...(next ? [next.el] : []));
    if (s === 'play') { hud.setPlace(levelId()); void loadScreens().catch(() => undefined); }
    quiet = true;
    next?.focus?.focus({ preventScroll: true });
    quiet = false;
  }

  const ui: GameUi = {
    callNext: (on) => hud.callNext(on),
    get screen() { return screen; },
    show(s, data) {
      if (!OVER.has(s) || !(ORIGIN.has(screen) || s === 'settings')) trail = [];
      else if (s !== screen) trail.push({ screen, data: lastData, over: s });
      render(s, data);
    },
    setLoading(k) {
      loading.hidden = k === null;
      if (k === null) return;
      loadBar.set(k); loadText.set(`${Math.round(k * 100)} %`);
      loading.setAttribute('aria-valuenow', String(Math.round(k * 100)));
    },
    update(dt) {
      if (screen !== 'play') return;
      hud.setPlace(levelId());
      hud.update(dt);
    },
  };

  /* Sons d'interface, par délégation. Le focus posé par l'ouverture d'un écran reste muet. */
  const button = (e: Event): Element | null => (e.target instanceof Element ? e.target.closest('button') : null);
  host.addEventListener('pointerover', (e) => { const b = button(e); if (b && b !== hovered) ctx.bus.emit('ui:hover', {}); hovered = b; });
  host.addEventListener('focusin', () => { if (!quiet) ctx.bus.emit('ui:hover', {}); });
  host.addEventListener('click', (e) => { if (button(e)) ctx.bus.emit('ui:click', {}); }, true);
  host.addEventListener('contextmenu', (e) => e.preventDefault());

  window.addEventListener('keydown', (e) => {
    if (!view || !loading.hidden || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code === 'Tab') { e.preventDefault(); cycle(view.el, e.shiftKey); return; }
    if (e.code.startsWith('Arrow')) { if (view.onArrow?.(e.code) || moveFocus(view.el, e.code)) e.preventDefault(); return; }
    // Une touche restée enfoncée ne valide pas en rafale.
    if (e.repeat) { if (e.code === 'Enter' || e.code === 'Space') e.preventDefault(); return; }
    if (view.onKey?.(e.code)) { ctx.bus.emit('ui:click', {}); e.preventDefault(); }
  });
  ctx.bus.on('settings:changed', paintSettings);
  ctx.bus.on('night:start', (e) => { vigil = e.name === VIGIL.name; held = false; });
  // Relu à l'ouverture de la pause : à l'aube, le héros peut être à terre et se relever (« Encore debout »).
  ctx.bus.on('night:dawn', () => { held = true; });
  // Vorgar à terre, la nuit est gagnée avant même l'aube.
  ctx.bus.on('foe:death', (e) => { if (e.foe.kind === 'sonneur' && !vigil) held = true; });
  paintSettings();
  return ui;
}
