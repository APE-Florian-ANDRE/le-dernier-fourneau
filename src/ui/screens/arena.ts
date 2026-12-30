/** L'arène : « nuit ou arène », puis le salon : champions, entraînement, duel en ligne. */
import { lookViews, wornLook, type LookView } from '../../game/looks';
import { serverOf } from '../../game/profile';
import type { NetFault, RivalView } from '../../core/duel';
import type { HeroId } from '../../core/types';
import { safeUrl } from '../../net';
import type { ArenaData, ScreenEnv, ScreenView } from '../data';
import { armsOf, digit, isObj, scenery } from '../data';
import { h, key, TextCell } from '../dom';
import { REVANCHE } from '../../game/revanche';
import { grudgePage, type GrudgePage } from './revanche';
import { nameField, field, serverField } from '../field';
import { icon } from '../icons';
import { HEROES, heroOf } from '../names';

export const FAULTS: Record<NetFault, string> = {
  version: 'Votre jeu et le serveur ne sont pas de la même version.', salon_inconnu: 'Aucun salon ne porte ce code.', salon_plein: 'Ce salon a déjà ses deux duellistes.',
  message: 'Le serveur n’a pas compris la demande.', trop_de_messages: 'Trop de demandes à la fois. Attendez un instant.', serveur_plein: 'Le serveur est plein. Réessayez plus tard.',
};

export function arenaScreen(env: ScreenEnv, data: unknown): ScreenView {
  const d = (isObj(data) ? data : {}) as ArenaData;
  return d.choice ? choice(env, d) : lounge(env, d);
}

/** Ce que demande le portail. */
function choice(env: ScreenEnv, d: ArenaData): ScreenView {
  const p = env.progress.profile;
  const way = (n: string, img: 'nuit' | 'arene', name: string, line: string, state: string, open: string, fn: () => void): HTMLButtonElement =>
    h('button', { class: 'way', type: 'button', 'data-open': open, onclick: fn }, h('img', { src: scenery(img), alt: '' }),
      h('span', { class: 'way-in' }, h('strong', null, name), h('span', null, line), h('small', null, key(n), state)));
  const night = way('1', 'nuit', 'Monter en nuit', 'Tenir le feu jusqu’à l’aube.', p.nightsWon >= 5 ? 'Les cinq nuits sont tenues' : `${p.nightsWon} nuit${p.nightsWon > 1 ? 's' : ''} tenue${p.nightsWon > 1 ? 's' : ''} sur 5`, 'nights', () => env.openNights(d.nights));
  const pit = way('2', 'arene', 'Descendre à l’arène', 'Un contre un, à forces égales, dans la Fosse aux étincelles.', 'Champions, entraînement ou duel en ligne', 'pit', () => env.goArena());
  const out = h('button', { class: 'iron', type: 'button', onclick: () => env.back() }, 'Rester à Val-Tison', key('Échap'));
  return {
    el: h('section', { class: 'scr veil ways', 'aria-label': 'Nuit ou arène' }, h('h1', null, 'Où allez-vous ?'), h('div', { class: 'ways-row' }, night, pit), out),
    focus: night,
    onKey(code) {
      if (code === 'Escape') { env.back(); return true; }
      const n = digit(code);
      if (n === 0) { night.click(); return true; }
      if (n === 1) { pit.click(); return true; }
      return false;
    },
  };
}

const POLL = 0.2;
/** Une demande restée sans suite chez un serveur qui répond : le salon n'existe pas, ou plus. */
const MUTE = 3;
type Wait = 'connexion' | 'accueil' | 'salon' | 'recherche' | 'coupe' | 'duel';

function lounge(env: ScreenEnv, d: ArenaData): ScreenView {
  const p = env.progress.profile, { arena } = env.actions, st = env.ctx.settings;
  let asked: { code: string | 'nouveau' | null } | null = null, net = arena.state().net, idle = 0, poll = 0, waited = 0, editing = false;
  const note = h('p', { class: 'pit-note', role: 'status' });
  const tell = (t: string): void => { note.textContent = t; note.hidden = !t; };
  tell(d.fault ? FAULTS[d.fault] ?? '' : '');
  const waiting = (): boolean => net !== 'ferme';

  /* ---------- champions ---------- */
  const rivals = arena.rivals();
  const fight = (r: RivalView | null): void => {
    if (waiting()) { tell('Annulez d’abord la recherche en ligne.'); return; }
    if (r && !r.open) { tell(`${r.name} n’accepte pas encore de vous affronter : battez d’abord le rang précédent.`); return; }
    if (r && r.id === back?.who && !closed) { bet(r); return; }
    arena.fight(r ? r.id : null);
  };
  /** La page de la mise, à la place du salon. Le héros a pu changer depuis : on relit ce qu'il porte. */
  let page: GrudgePage | null = null, closed = false;
  const shut = (): void => { page?.el.replaceWith(cols); page = null; out.hidden = false; rows[rivals.findIndex((r) => r.id === back?.who)]?.focus({ preventScroll: true }); };
  const bet = (r: RivalView): void => {
    const g = arena.grudge(); if (!g) { tell(REVANCHE.bare); return; }
    tell(''); page = grudgePage(g, r, { stake: (id) => arena.stake(id), close: shut, refuse: () => { arena.refuse(); closed = true; const row = rows[rivals.indexOf(r)]!; row.classList.remove('again'); row.classList.add('beaten'); row.querySelector('.rival-s')!.replaceChildren(icon('check'), 'Défi gagné'); shut(); } });
    cols.replaceWith(page.el); out.hidden = true; page.focus.focus({ preventScroll: true });
  };
  const back = arena.grudge();
  const rows = rivals.map((r, i) => h('button', { class: `rival${r.id === back?.who ? ' again' : r.beaten ? ' beaten' : ''}`, type: 'button', 'aria-disabled': r.open ? undefined : 'true', onclick: () => fight(r) },
    h('span', { class: 'rival-n' }, r.open ? key(String(i + 1)) : icon('lock')), icon(r.hero),
    h('span', { class: 'rival-t' }, h('strong', null, r.name), h('span', null, r.title)),
    h('span', { class: 'rival-s' }, ...(r.id === back?.who ? [icon('heat'), REVANCHE.row] : [r.beaten ? icon('check') : null, r.beaten ? 'Défi gagné' : r.open ? r.reward : 'Rang scellé']))));
  const cup = arena.cup(), left = cup.need - rivals.filter((r) => r.beaten).length;
  const enter = (): void => {
    if (waiting()) { tell('Annulez d’abord la recherche en ligne.'); return; }
    if (!cup.open) { tell(`La Coupe demande ${cup.need} champions battus : encore ${left}.`); return; }
    arena.enterCup();
  };
  const cupRow = h('button', { class: 'rival cup', type: 'button', 'aria-disabled': cup.open ? undefined : 'true', onclick: enter },
    h('span', { class: 'rival-n' }, cup.open ? key('B') : icon('lock')), icon('heat'),
    h('span', { class: 'rival-t' }, h('strong', null, 'Coupe des Braises'), h('span', null, cup.won ? `Quatre combats, gagnée ${cup.won} fois` : 'Quatre combats à la suite')),
    h('span', { class: 'rival-s' }, cup.open ? cup.prize : `Après ${cup.need} champions`));
  const next = rows[rivals.findIndex((r) => r.id === back?.who)] ?? rows[rivals.findIndex((r) => r.open && !r.beaten)] ?? rows[0];

  /* ---------- héros ---------- */
  const portrait = h('img', { class: 'pit-arms', alt: '' }), who = h('p', { class: 'pit-who' });
  const heroes = HEROES.map((x) => h('button', { type: 'button', onclick: () => take(x.id) }, x.name.split(' ')[0]!));
  const paintHero = (): void => {
    const x = heroOf(p.hero);
    HEROES.forEach((o, i) => heroes[i]!.setAttribute('aria-pressed', String(o.id === p.hero)));
    portrait.setAttribute('src', armsOf(x.id, wornLook(p))); paintLooks(); who.replaceChildren(h('strong', null, x.weapon), `${x.skill} : ${x.skillText[0]!.toLowerCase()}${x.skillText.slice(1)}`);
  };
  const looks = h('div', { class: 'looks', role: 'group', 'aria-label': 'Parure des armes' }), lookSay = h('p', { class: 'look-say' });
  let chips: HTMLElement[] = [];
  const paintLooks = (): void => {
    const all = lookViews(p, p.hero), on = all.find((v) => v.worn)!;
    chips = all.map((v) => h('button', { type: 'button', class: `look ${v.look ?? 'forge'}`, 'aria-pressed': String(v.worn), 'aria-disabled': v.owned ? undefined : 'true', 'aria-label': v.owned ? v.name : `${v.name}, à gagner. ${v.how}`, title: v.owned ? v.name : v.how, onclick: () => wear(v) },
      v.owned ? null : icon('lock')));
    looks.replaceChildren(...chips);
    lookSay.replaceChildren('Parure : ', h('strong', null, on.name));
  };
  const wear = (v: LookView): void => {
    if (waiting()) { tell('Votre adversaire vous attend avec ces armes. Annulez la recherche pour en changer.'); return; }
    if (!v.owned) { tell(`${v.name} reste à gagner. ${v.how}.`); return; }
    const i = lookViews(p, p.hero).findIndex((x) => x.look === v.look);
    env.wear(v.look); tell(''); paintHero(); chips[i]?.focus({ preventScroll: true }); env.say(`Parure : ${v.name}.`);
  };
  /** La touche passe d'une parure gagnée à la suivante. */
  const turn = (): void => {
    const own = lookViews(p, p.hero).filter((v) => v.owned);
    if (own.length < 2) { const first = lookViews(p, p.hero)[1]!; tell(`Aucune parure gagnée pour ce héros. ${first.how}.`); return; }
    wear(own[(own.findIndex((v) => v.worn) + 1) % own.length]!);
  };
  const take = (id: HeroId): void => { if (waiting()) { tell('Votre adversaire vous attend avec ce héros. Annulez la recherche pour en changer.'); return; } env.setHero(id); paintHero(); };
  const train = h('button', { class: 'iron', type: 'button', onclick: () => fight(null) }, 'S’entraîner', key('T'));

  /* ---------- en ligne ---------- */
  const line = h('div', { class: 'pit-net' });
  const ask = (code: string | 'nouveau' | null): void => {
    if (!serverOf(st)) { editing = true; paintNet(); return; }
    if (!safeUrl(serverOf(st))) { tell('Par Internet, l’adresse du serveur doit commencer par wss://. ws:// ne vaut que chez vous.'); editing = true; paintNet(); return; }
    tell(''); asked = { code }; idle = 0; waited = 0; arena.online(code); refresh(true);
  };
  const stop = (): void => { asked = null; arena.cancel(); tell(''); refresh(true); };
  const button = (label: string, k: string | null, fn: () => void): HTMLButtonElement => h('button', { class: 'iron', type: 'button', onclick: fn }, label, k && key(k));
  const join = field('Code du salon', 'Cinq lettres ou chiffres.', {
    value: '', max: 5, code: true, enter: () => joinNow(),
    save: (v) => { const c = v.trim().toUpperCase(); join.input.value = c; return !c || /^[A-Z0-9]{5}$/.test(c) ? null : 'Un code compte cinq lettres ou chiffres.'; },
  });
  const joinNow = (): void => { const c = join.input.value.trim().toUpperCase(); if (/^[A-Z0-9]{5}$/.test(c)) ask(c); else { join.input.focus(); tell('Entrez le code à cinq signes de l’autre joueur.'); } };
  const ping = new TextCell(h('span', { class: 'pit-ping' })), codeOut = h('input', { type: 'text', class: 'code big', readonly: true, 'aria-label': 'Code du salon' });
  const copied = h('span', { class: 'pit-copied', role: 'status' });
  const copy = async (): Promise<void> => {
    // Le presse-papiers peut être refusé par l'application de bureau : la sélection reste, à copier à la main.
    codeOut.focus(); codeOut.select();
    let ok = false;
    try { await navigator.clipboard.writeText(codeOut.value); ok = true; } catch { try { ok = document.execCommand('copy'); } catch { ok = false; } }
    copied.textContent = ok ? 'Code copié' : 'Le code est sélectionné : copiez-le avec Ctrl ou Cmd et C';
  };
  const WAIT: Record<Wait, [string, string]> = {
    connexion: ['On joint le serveur', 'Cela prend quelques secondes au plus.'], accueil: ['Le serveur répond', 'On prépare la Fosse.'],
    salon: ['Votre salon est ouvert', 'Donnez ce code à l’autre joueur. Le duel commence dès son arrivée.'],
    recherche: ['On cherche quelqu’un à votre mesure', 'Le duel commence dès que quelqu’un d’autre cherche aussi.'],
    coupe: ['La liaison est coupée', 'On essaie de la rétablir.'], duel: ['Adversaire en vue', 'La Fosse s’ouvre.'],
  };
  function paintNet(): void {
    if (waiting()) {
      const [t, usual] = WAIT[net as Wait], sub = net === 'connexion' && serverOf(st).startsWith('wss') ? 'S’il dormait, il lui faut jusqu’à une minute pour se réveiller.' : usual, code = arena.state().code;
      codeOut.value = code ?? ''; copied.textContent = '';
      const cancel = button('Annuler', 'Échap', stop);
      line.replaceChildren(h('p', { class: 'pit-wait' }, h('i', { class: 'ember', 'aria-hidden': 'true' }), h('strong', null, t)), h('p', null, sub),
        ...(net === 'salon' && code ? [h('div', { class: 'pit-code' }, codeOut, button('Copier', 'C', () => { void copy(); })), copied] : []),
        h('div', { class: 'pit-row' }, cancel, ping.el));
      cancel.focus({ preventScroll: true });
      env.say(`${t}. ${net === 'salon' && code ? `Code ${[...code].join(' ')}` : sub}`);
      return;
    }
    if (!serverOf(st) || editing) {
      const s = serverField(env, () => { editing = false; tell(''); paintNet(); });
      line.replaceChildren(h('p', null, 'Les deux duellistes passent par le même serveur : entrez ici l’adresse partagée avec l’autre joueur. Champions et entraînement s’en passent.'), s.el,
        serverOf(st) ? h('div', { class: 'pit-row' }, button('Garder cette adresse', null, () => { editing = false; paintNet(); })) : h('span', null));
      return;
    }
    line.replaceChildren(h('div', { class: 'pit-row' }, button('Créer un salon', 'C', () => ask('nouveau')), button('Chercher un adversaire', 'V', () => ask(null))),
      h('div', { class: 'pit-two' }, nameField(env, 'Ce que verra l’adversaire.').el, join.el, button('Rejoindre', 'R', joinNow)),
      h('div', { class: 'pit-row' }, h('button', { class: 'plain', type: 'button', onclick: () => { editing = true; paintNet(); line.querySelector('input')?.focus(); } }, 'Changer de serveur')));
  }
  /** L'état vit dans le jeu : on le relit, et l'on ne redessine qu'au changement. */
  let last = '';
  function refresh(now = false): void {
    const s = arena.state(), sign = `${s.net} ${s.code ?? ''}`, was = net;
    net = s.net;
    if (sign !== last || now) {
      const first = last === ''; last = sign;
      if (net === 'ferme' && was !== 'ferme' && asked) { asked = null; tell('Le serveur n’a pas répondu. Vérifiez son adresse et votre connexion, puis réessayez.'); }
      paintNet();
      if (!waiting() && !first && was !== 'ferme') (line.querySelector('button') ?? out).focus({ preventScroll: true });
    }
    ping.set(waiting() && s.ping > 0 ? `${Math.round(s.ping)} ms${s.ping > 180 ? ', liaison lente' : ''}` : '');
  }

  /* ---------- la page ---------- */
  const leave = (): void => { if (waiting()) stop(); else env.back(); };
  const out = button('Remonter au village', 'Échap', leave);
  const { won, lost } = p.arena;
  const cols = h('div', { class: 'pit-cols' },
    h('div', { class: 'pit-col' }, h('h2', null, 'Les champions'), rows.length ? h('div', { class: 'rivals' }, ...rows, cupRow) : h('p', { class: 'pit-empty' }, 'Aucun champion n’est descendu aujourd’hui.'),
      h('p', { class: 'pit-tally' }, won + lost ? `Duels gagnés : ${won}. Perdus : ${lost}.` : 'Chaque champion paie une seule fois, à sa première défaite.')),
    h('div', { class: 'pit-col' }, h('h2', null, 'Votre duelliste'),
      h('div', { class: 'pit-hero' }, portrait, h('div', null, h('div', { class: 'seg', role: 'group', 'aria-label': 'Héros' }, ...heroes), who, h('div', { class: 'look-row' }, looks, lookSay, key('P')), train)),
      h('h2', null, 'En ligne'), line));
  const el = h('section', { class: 'scr pit', 'aria-label': 'La Fosse aux étincelles' },
    h('img', { class: 'pit-back', src: scenery('arene'), alt: '' }),
    h('header', null, h('h1', null, 'La Fosse aux étincelles'), h('p', null, 'Un contre un, à forces égales : ni équipement, ni améliorations, ni cartes.')),
    cols,
    h('footer', null, out, note));
  paintHero(); refresh(true);
  if (d.ask) { const { code } = d.ask; delete d.ask; ask(code); }
  return {
    el, focus: waiting() ? line.querySelector('button') : next ?? train,
    update(dt) {
      if ((poll += dt) < POLL) return;
      const s = poll; poll = 0; refresh();
      if (net === 'accueil' && asked) { idle += s; if (idle > MUTE) { const by = asked.code; stop(); tell(by && by !== 'nouveau' ? 'Aucun salon libre ne répond à ce code. Vérifiez-le avec l’autre joueur.' : 'Le serveur ne donne pas suite. Réessayez dans un instant.'); } } else idle = 0;
      // Passé une minute, on le dit : personne n'est peut-être là.
      if (net === 'recherche' && waited < 60 && (waited += s) >= 60) tell('Personne pour l’instant. Un salon à code est plus sûr si vous jouez avec quelqu’un que vous connaissez.');
    },
    onKey(code) {
      if (page) return page.onKey(code);
      if (code === 'Escape') { leave(); return true; }
      if (waiting()) { if (code === 'KeyC' && net === 'salon') { void copy(); return true; } return false; }
      const r = rivals[digit(code)];
      if (r) { fight(r); return true; }
      if (code === 'KeyT') { fight(null); return true; }
      if (code === 'KeyB') { enter(); return true; }
      if (code === 'KeyH') { take(HEROES[(HEROES.findIndex((x) => x.id === p.hero) + 1) % HEROES.length]!.id); return true; }
      if (code === 'KeyP') { turn(); return true; }
      if (code === 'KeyC') { ask('nouveau'); return true; }
      if (code === 'KeyV') { ask(null); return true; }
      if (code === 'KeyR' && serverOf(st)) { join.input.focus(); return true; }
      return false;
    },
  };
}
