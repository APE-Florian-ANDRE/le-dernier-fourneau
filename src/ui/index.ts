/**
 * Interface : écrans DOM et HUD. createUi(root, ctx, progress, actions).
 *
 * Forme de `data` attendue par show(screen, data) :
 * Chaque écran est déclaré dans registry.ts ; `play` seul n'en a pas.
 *  - launch   : posé par l'interface à la place du tout premier `title` ; celui-ci suit quand le nom est coulé et le chargement fini.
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
 *  - etabli   : rien. Appelle progress.recipes(), craft(id), melt().
 *  - gear     : rien, ou { slot?: GearSlot }. Appelle progress.gear(), equip(id), improveGear(id).
 *  - journal  : rien. Lit progress.quests().
 *               Ces deux écrans reviennent au registre, à la boutique, au coffre ou à la pause d'où on les a ouverts ; sinon closePanel().
 *  - arena    : rien, ou ArenaData. Venu du portail du village (dernier `interact:use`), le choix « nuit ou arène » passe d'abord.
 *  - versus   : VersusData. duel : DuelReport, sinon actions.arena.last(). offline : rien, ou OfflineData.
 *  - dialog   : { speaker: string, text: string, choices?: string[], onChoice?: (i: number) => void }.
 *               Sans choix, un bouton « Continuer » appelle onChoice(0). Après onChoice, si le jeu n'a affiché aucun autre écran
 *               de façon synchrone, l'interface appelle actions.closePanel(). Échap ferme sans choisir.
 *  - shop     : rien, ou { note?: string }. L'interface appelle progress.shop() et progress.buy(id) ; closePanel() pour sortir.
 *  - anvil    : { onDone(coups) => phrase }. Trois frappes à placer ; l'interface émet 'anvil:strike' puis appelle onDone une fois. Si un coup a porté, elle propose `tempers` et rappelle onTemper.
 *  - chest    : rien, ou { note?: string, loot?: ChestLoot, pool?: string[] } (loot : révélation directe ; pool : pièces que les coffres peuvent contenir). L'interface appelle progress.chestPrice() et openChest(), puis equip(id) si le joueur porte la pièce.
 *
 * L'interface émet 'ui:hover' et 'ui:click'. Elle n'émet ni 'gold:spent' ni 'chest:open' : c'est à la progression de le faire.
 * RunState.cooldown01 : 1 = vient de tirer, 0 = prêt. wave:start.index : l'affichage part du premier index reçu dans la nuit.
 */
import { armsOf } from '../core/looks';
import { isChief } from '../core/chief';
import { wornLook } from '../game/looks';
import { isNight } from '../core/route';
import type { Card, Ctx, GameActions, LevelId, Progress, Screen } from '../core/types';
import type { GameUi } from '../modes/mode';
import { type ScreenEnv, type ScreenView, isObj } from './data';
import { canFullscreen, fullscreen } from './desktop';
import { readFrom } from '../core/controls';
import { burst, h, reducedMotion, repaint } from './dom';
import { cycle, moveFocus, typing } from './focus';
import { Hud } from './hud';
import { Loading, warmScenery } from './loading';
import { KINDS } from './hud/texts';
import { NIGHTS } from '../foes/nights';
import { DAILY, nightName, TRIP, VIGIL } from './names';
import { loadScreens, SCREENS } from './registry';
import { dummy, kits, rehearse } from './rehearse';
import { Rounds } from './rounds';
import { brokenScreen } from './screens/broken';
import type { LaunchData } from './screens/launch';
import './styles/base.css';
import './styles/screens.css';
import './styles/panels.css';
import './styles/gear.css';
import './styles/hud.css';
import './styles/stage.css';
import './styles/arena.css';
import './styles/overlay.css';

export type { ArenaData, CardsData, ChestData, DialogData, GearData, NightsData, OfflineData, ReportData, ShopData } from './data';

/** Écrans posés par-dessus un autre, et ceux auxquels on peut revenir (un dialogue ou le jeu ne se rejouent pas). */
const OVER: ReadonlySet<Screen> = new Set<Screen>(['settings', 'etabli', 'gear', 'journal', 'carnet', 'faits', 'maitrise', 'credits', 'avis']);
const ORIGIN: ReadonlySet<Screen> = new Set<Screen>(['title', 'hero', 'nights', 'pause', 'report', 'shop', 'chest', 'settings', 'etabli', 'gear', 'journal', 'carnet', 'faits', 'maitrise', 'arena', 'duel']);
/** Écrans posés sur le jeu, qui reste visible : la transition commune ne passe pas devant. */
const THIN: ReadonlySet<Screen> = new Set<Screen>(['play', 'cards', 'dialog', 'anvil', 'launch']);
/** Un simple rechargement de la page ne rejoue pas le lancement. */
const SEEN_KEY = 'fourneau.lance';
const seen = (): boolean => { try { const s = window.sessionStorage, old = s.getItem(SEEN_KEY) !== null; s.setItem(SEEN_KEY, '1'); return old; } catch { return false; } };

/** Une main de cartes pour la répétition : une de chaque sorte. */
const HAND: readonly Card[] = (['weapon', 'gift', 'unique', 'noire'] as const).map((kind) => ({ kind, id: 'souffle' as Card['id'], name: 'Carte', text: 'Texte', level: 2, lastSlot: true }));

export function createUi(root: HTMLElement, ctx: Ctx, progress: Progress, asked: GameActions): GameUi {
  let screen: Screen = 'title', from: Screen = 'title', view: ScreenView | null = null, lastData: unknown;
  /** La veille ne se quitte pas comme une nuit écrite, ni une nuit déjà tenue comme une nuit en cours. */
  let vigil = false, held = false, called = false, road = false, drill: ReturnType<ScreenEnv['drill']> = null;
  let trail: { screen: Screen; data: unknown; over: Screen }[] = [];
  /** Lancement : pas encore montré, à l'écran, ou passé. `loaded` : plus rien à attendre du jeu. */
  let launch: 'avant' | 'pendant' | 'fini' = 'avant', loaded = true, part = 0;
  /** Lieu que vise la dernière demande du joueur, et ligne à y afficher : le jeu n'annonce que l'avancement. */
  let bound: { place: LevelId; line?: string } | null = null;
  /** Dernière chose du village utilisée ; et : dès le retour au village, ouvrir l'arène. */
  let used: string | null = null, toArena = false;
  /** L'affichage de combat a déjà été dessiné une fois. */
  let rehearsed = false;

  const aim = (place: LevelId, line?: string): void => { bound = { place, line }; };
  const actions: GameActions = {
    ...asked,
    startNight: (n) => { if ((levelId() === 'village' && screen !== 'title') || road) { asked.startNight(n); return; } const d = n === DAILY ? progress.daily() : null, first = n === TRIP ? progress.outing()?.stops[0] : undefined; aim(NIGHTS.find((k) => k.index === (d?.night ?? first ?? n))?.place ?? 'forge', d ? `Défi du jour : ${nightName(d.night)}` : `${n === VIGIL.n || n === TRIP ? '' : `Nuit ${n} : `}${nightName(n)}`); asked.startNight(n); },
    chooseHero: (id) => { aim('village'); asked.chooseHero(id); }, toVillage: () => { aim('village'); asked.toVillage(); }, toTitle: () => { aim('village'); asked.toTitle(); }, rescue: () => { aim('village'); asked.rescue(); },
    practice: (kind, night) => { aim('forge', `Exercice : ${KINDS[kind]}`); asked.practice(kind, night); },
    // La page se ferme avec la fenêtre : on sauvegarde d'abord.
    quit: asked.quit ?? (window.bureau ? () => { progress.save(); window.bureau?.quitter(); } : undefined),
    arena: asked.arena && {
      ...asked.arena,
      fight: (id) => { aim('arene'); asked.arena.fight(id); }, online: (c) => { aim('arene'); asked.arena.online(c); },
      rematch: () => { aim('arene'); asked.arena.rematch(); }, enterCup: () => { aim('arene'); asked.arena.enterCup(); }, temper: (id) => { aim('arene'); asked.arena.temper(id); }, leave: () => { aim('village'); asked.arena.leave(); },
    },
  };

  const live = h('div', { class: 'sr', role: 'status', 'aria-live': 'polite' });
  const say = (t: string): void => { live.textContent = t; };
  const hud = new Hud(ctx, progress, say, () => asked.arena?.state().ping ?? 0);
  const host = h('div', { class: 'host' });
  const loading = new Loading(), rounds = new Rounds(ctx, say), sweep = h('div', { class: 'sweep', 'aria-hidden': 'true' });
  root.classList.add('lf');
  root.append(hud.el, rounds.el, host, sweep, loading.el, live);

  const levelId = (): LevelId | null => { try { return ctx.level()?.id ?? null; } catch { return null; } };
  /** Le héros du village reprend ses armes ; une parure se télécharge d'abord. */
  const redress = (): void => {
    const { profile } = progress, { hero } = profile, look = wornLook(profile);
    if (!look) { ctx.player().setHero(hero); return; }
    void ctx.assets.wear(armsOf(hero), look).then(() => { if (profile.hero === hero && wornLook(profile) === look && levelId() === 'village') ctx.player().setHero(hero, look); });
  };
  const env: ScreenEnv = {
    ctx, progress, say, actions, from: () => from, cardsNote: () => hud.guide.cardsNote(),
    night: () => ({ on: isNight(levelId()) && !drill && !road, vigil, held: held && ctx.player().alive, called }),
    openSettings: () => ui.show('settings'),
    openGear: (slot) => ui.show('gear', slot && { slot }),
    openBench: () => ui.show('etabli'), openJournal: () => ui.show('journal'), openCredits: () => ui.show('credits'), openFeedback: () => ui.show('avis'), openFeats: () => ui.show('faits'), openArts: () => ui.show('maitrise'), openFoes: (kind) => ui.show('carnet', kind && { kind }),
    road: () => road,
    drill: () => (isNight(levelId()) && !road ? drill : null),
    // Le jeu, lui, ouvre le registre par show() : sans origine, le refermer rend la main au village.
    openNights: (data) => { trail = [{ screen, data: lastData, over: 'nights' }]; render('nights', data); },
    openHero: () => { trail.push({ screen, data: lastData, over: 'hero' }); render('hero', undefined); },
    setHero: (id) => {
      if (id === progress.profile.hero || !progress.setHero) return;
      progress.setHero(id);
      // Au village, le corps change tout de suite ; ailleurs, le prochain départ s'en charge.
      if (levelId() === 'village') redress();
    },
    wear: (look) => { progress.wear?.(progress.profile.hero, look); if (levelId() === 'village') redress(); },
    goArena: (leave) => {
      toArena = true;
      if (leave && levelId() === 'arene') actions.arena.leave(); else if (levelId() === 'village' && screen !== 'title') actions.closePanel(); else actions.toVillage();
    },
    place: levelId,
    back: () => {
      const b = trail.pop();
      if (!b) { if (screen === 'settings') ui.show('title'); else actions.closePanel(); return; }
      render(b.screen, b.data);
      // Le focus retrouve le bouton par lequel on était parti.
      quiet = true; host.querySelector<HTMLElement>(`[data-open="${b.over}"]`)?.focus({ preventScroll: true }); quiet = false;
    },
  };

  readFrom(ctx.settings);
  const paintSettings = (): void => { repaint(root); root.classList.toggle('safe', ctx.settings.safeColors); };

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
    // Transition commune : un filet de métal traverse l'écran.
    if (next && !THIN.has(s) && !THIN.has(from) && !reducedMotion()) burst(sweep, [{ transform: 'translateX(-75%)', opacity: 1 }, { transform: 'translateX(75%)', opacity: 1 }], 320, 'cubic-bezier(.4,0,.6,1)');
    view = next;
    root.dataset['screen'] = s;
    // Le HUD reste visible derrière les écrans qui suspendent la nuit.
    root.classList.toggle('show-hud', s === 'play' || s === 'cards');
    // Aucun bouton ne doit garder le focus en jeu : Espace le déclencherait.
    if (document.activeElement instanceof HTMLElement && document.activeElement !== document.body) document.activeElement.blur();
    host.replaceChildren(...(next ? [next.el] : []));
    if (s === 'play') { hud.setPlace(levelId()); if (levelId() !== 'arene') rounds.clear(); void loadScreens().catch(() => undefined); }
    quiet = true;
    next?.focus?.focus({ preventScroll: true });
    quiet = false;
  }

  const ui: GameUi = {
    callNext: (on) => hud.callNext(on),
    road(on) { road = on; if (on) drill = null; hud.setPlace(levelId()); hud.setRoad(on); },
    async rehearse() {
      if (rehearsed) return;
      rehearsed = true;
      try {
        await loadScreens();
        const make = SCREENS.cards, cards = 'load' in make ? make.ready : make;
        // Le mot du guide ne se lit qu'une fois : la répétition ne le consomme pas.
        const hand = cards?.({ ...env, cardsNote: () => 'Mot du guide' }, HAND).el;
        // Les cartes montent une à une, puis reposent sur leur voile : les deux façons d'être dessinées.
        await rehearse(root, [dummy(hud.el), kits(hud.el), ...(hand ? [h('div', { class: 'whole' }, hand.cloneNode(true)), h('div', { class: 'parts' }, hand)] : [])]);
      } catch (e) { console.warn('[interface] répétition impossible', e); }
    },
    get screen() { return screen; },
    show(s, data) {
      if (launch !== 'fini') {
        if (s === 'title') { if (launch === 'avant') { launch = 'pendant'; render('launch', forge()); } return; }
        launch = 'fini';
      }
      const by = screen === 'play' ? used : null;
      used = null;
      if (s !== 'play') toArena = false;
      // Le portail laisse choisir ; Lise et le tableau, eux, ouvrent le registre.
      if (s === 'nights' && by === 'portail') { data = { choice: true, nights: data }; s = 'arena'; }
      else if (s === 'arena' && by === 'portail' && !isObj(data)) data = { choice: true };
      if (!OVER.has(s) || !(ORIGIN.has(screen) || s === 'settings')) trail = [];
      else if (s !== screen) trail.push({ screen, data: lastData, over: s });
      render(s, data);
      if (s === 'play' && toArena && levelId() === 'village') { toArena = false; ctx.bus.emit('interact:use', { id: 'arene' }); }
    },
    setLoading(k) {
      loaded = k === null; part = k ?? 1;
      if (launch === 'pendant') return;
      if (k === null) { if (loading.on) { loading.close(); bound = null; } return; }
      if (!loading.on) { const p = bound?.place ?? (levelId() === 'village' ? 'forge' : 'village'); loading.open(p, bound?.line); }
      loading.set(k);
    },
    update(dt) {
      loading.update(dt); view?.update?.(dt);
      if (screen !== 'play') return;
      hud.setPlace(levelId());
      hud.update(dt); rounds.update(dt);
    },
  };
  /** Ce que le lancement attend et rend. */
  const forge = (): LaunchData => ({
    quick: seen(), part: () => (loaded ? null : part),
    done: () => { if (launch !== 'pendant') return; launch = 'fini'; render('title', undefined); warmScenery(); },
  });

  /* Sons d'interface, par délégation. Le focus posé par l'ouverture d'un écran reste muet. */
  const button = (e: Event): Element | null => (e.target instanceof Element ? e.target.closest('button') : null);
  host.addEventListener('pointerover', (e) => { const b = button(e); if (b && b !== hovered) ctx.bus.emit('ui:hover', {}); hovered = b; });
  host.addEventListener('focusin', () => { if (!quiet) ctx.bus.emit('ui:hover', {}); });
  host.addEventListener('click', (e) => { if (button(e)) ctx.bus.emit('ui:click', {}); }, true);
  host.addEventListener('contextmenu', (e) => e.preventDefault());

  window.addEventListener('keydown', (e) => {
    if (e.code === 'F11' && window.bureau && canFullscreen()) { e.preventDefault(); if (!e.repeat) fullscreen(); return; }
    if (!view || loading.on || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code === 'Tab') { e.preventDefault(); cycle(view.el, e.shiftKey); return; }
    // Dans un champ, les lettres s'écrivent ; Échap rend la main à l'écran.
    if (typing()) {
      if (e.code === 'Escape') { (document.activeElement as HTMLElement).blur(); view.focus?.focus({ preventScroll: true }); e.preventDefault(); return; }
      // Dans un texte de plusieurs lignes, les flèches déplacent le curseur.
      if ((e.code !== 'ArrowUp' && e.code !== 'ArrowDown') || document.activeElement?.tagName === 'TEXTAREA') return;
    }
    if (e.code.startsWith('Arrow')) { if (view.onArrow?.(e.code) || moveFocus(view.el, e.code)) e.preventDefault(); return; }
    // Une touche restée enfoncée ne valide pas en rafale.
    if (e.repeat) { if (e.code === 'Enter' || e.code === 'Space') e.preventDefault(); return; }
    if (view.onKey?.(e.code)) { ctx.bus.emit('ui:click', {}); e.preventDefault(); }
  });
  ctx.bus.on('settings:changed', paintSettings); ctx.bus.on('controls:changed', () => repaint(root));
  ctx.bus.on('interact:use', (e) => { used = e.id; });
  ctx.bus.on('practice:start', (e) => { drill = { kind: e.kind, night: e.night }; });
  ctx.bus.on('night:start', (e) => { drill = null; vigil = e.name === VIGIL.name; held = called = false; });
  // La dernière vague est tombée : la nuit est tenue, même si l'on en rappelle une.
  ctx.bus.on('night:recall', (e) => { held = true; called = e.state === 'prise'; }); ctx.bus.on('wave:end', () => { called = false; });
  // Relu à l'ouverture de la pause : à l'aube, le héros peut être à terre et se relever (« Encore debout »).
  ctx.bus.on('night:dawn', () => { held = true; });
  ctx.bus.on('night:kneel', () => { held = true; });
  // Vorgar à terre, la nuit est gagnée avant même l'aube.
  ctx.bus.on('foe:death', (e) => { if (isChief(e.foe.kind) && !vigil) held = true; });
  paintSettings();
  return ui;
}
