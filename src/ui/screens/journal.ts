/** Journal : à gauche les quatre suites, à droite la quête visée en détail. */
import type { FolkId, NpcId, QuestView, TaleLine } from '../../core/types';
import { unpicked } from '../../game/arts';
import { CURIOS } from '../../game/curios';
import { NEIGHBOUR_NAME } from '../../game/neighbours';
import { KEEPS, PAGE, type Keep } from '../../game/hivers';
import { NPC_NAME } from '../../game/villagers';
import { canKeep } from '../../game/traits';
import { FORK, forkDue } from '../../game/fourches';
import { VOIES, voieState } from '../../game/voies';
import type { ScreenEnv, ScreenView } from '../data';
import { digit, questOf } from '../data';
import { h, key } from '../dom';
import { icon } from '../icons';
import { heroOf, VILLAGERS } from '../names';
import { PORTRAIT } from '../../game/portrait';
import { portraitPanel } from './portrait';

type Who = (typeof VILLAGERS)[number];
const FOLK: Record<FolkId, string> = { ...NPC_NAME, ...NEIGHBOUR_NAME }, SITE = 'https://ape-florian-andre.github.io/le-dernier-fourneau/';
const STATE: Record<QuestView['state'], string> = { prete: 'À rendre', active: 'En cours', offerte: 'Proposée', scellee: 'Scellée', faite: 'Rendue' };
const TOLD: Record<TaleLine['state'], string> = { encours: 'En cours', tenue: 'Faite', manquee: 'Manquée', unique: 'Une seule fois' };
const counted = (q: QuestView): boolean => q.state === 'active' || q.state === 'prete';

const where = (q: QuestView, who: Who): string => {
  switch (q.state) {
    case 'prete': return `Allez la rendre : ${who.name} vous attend ${who.where}.`;
    case 'active': return 'Elle avance pendant les nuits. Choisissez-en une au registre.';
    case 'offerte': return `Pour l’accepter, parlez à ${who.name}, ${who.where}.`;
    // Une quête scellée dit elle-même ce qui l'ouvre.
    default: return q.goalText || `${who.name} n’en parle pas encore. Tenez d’autres nuits.`;
  }
};
const gauge = (q: QuestView) => h('span', { class: 'jr-bar' },
  h('span', { class: 'jr-track', 'aria-hidden': 'true' }, h('i', { style: `transform:scaleX(${Math.min(1, Math.max(0, q.count / Math.max(1, q.goal))).toFixed(3)})` })),
  h('span', { class: 'jr-count' }, `${Math.min(q.count, q.goal)} sur ${q.goal}`));

export function journalScreen(env: ScreenEnv): ScreenView {
  const all = env.progress.quests();
  const lines = VILLAGERS.map((who) => ({ who, ...questOf(all, who.id) }));
  const detail = h('div', { class: 'jr-detail', id: 'jr-detail', role: 'region', 'aria-live': 'polite', 'aria-label': 'Quête choisie' });

  const show = (id: NpcId): void => {
    const l = lines.find((x) => x.who.id === id);
    if (!l) return;
    const { who, now, done } = l, sealed = now?.state === 'scellee';
    for (const r of rows) r.setAttribute('aria-pressed', String(r.dataset['npc'] === id));
    detail.replaceChildren(
      h('p', { class: 'jr-who' }, `${who.name}, ${who.role}`),
      ...(now ? [
        h('h2', null, sealed ? 'Quête à venir' : now.title),
        h('p', { class: 'jr-step' }, `${STATE[now.state]}, quête ${now.step} sur ${now.steps}`),
        // Le personnage dit sa demande de vive voix : le journal ne la rappelle qu'ensuite.
        counted(now) && now.text ? h('blockquote', { class: 'jr-text' }, now.text) : '',
        sealed ? '' : h('p', { class: 'jr-goal' }, h('b', null, 'Objectif'), h('span', null, now.goalText)),
        counted(now) ? gauge(now) : '',
        sealed ? '' : h('p', { class: 'jr-goal' }, h('b', null, 'Récompense'), h('span', null, now.reward)),
        h('p', { class: 'jr-hint' }, where(now, who)),
      ] : [
        h('h2', null, done.length ? 'Tout est rendu' : 'Rien pour l’instant'),
        h('p', { class: 'jr-hint' }, done.length ? `${who.name} ne vous demande plus rien.` : `Passez voir ${who.name}, ${who.where}.`),
      ]),
      done.length ? h('p', { class: 'jr-done' }, h('b', null, 'Déjà rendues : '), done.map((q) => q.title).join(', '), '.') : '',
      ...done.flatMap((q) => (q.chosen ? [h('p', { class: 'jr-done' }, h('b', null, 'Votre choix : '), h('span', null, q.chosen))] : [])));
  };

  const rows = lines.map(({ who, now, done }, i) => {
    const mark = now?.state === 'prete' ? icon('check') : now?.state === 'scellee' ? icon('lock') : null;
    const b = h('button', { class: `jr-row${now ? ` jr-${now.state}` : ''}`, type: 'button', 'data-npc': who.id, 'aria-controls': 'jr-detail', onclick: () => show(who.id), onfocus: () => show(who.id) },
      h('span', { class: 'jr-row-h' }, key(String(i + 1)), h('strong', null, who.name), h('span', { class: 'jr-state' }, mark, now ? STATE[now.state] : done.length ? 'Tout est rendu' : 'Rien')),
      h('span', { class: 'jr-row-t' }, now ? (now.state === 'scellee' ? 'Quête à venir' : now.title) : ''),
      now && counted(now) ? gauge(now) : null);
    return b;
  });
  /** Les trouvailles, avec ce qu'on peut en lire. À qui les montrer, c'est à soi de le deviner. */
  const pockets = (): void => {
    for (const r of rows) r.setAttribute('aria-pressed', 'false');
    const { curios } = env.progress.profile, mine = CURIOS.filter((c) => curios.includes(c.id));
    detail.replaceChildren(h('p', { class: 'jr-who' }, 'Dans vos poches'), h('h2', null, 'Trouvailles'),
      ...mine.flatMap((c) => { const n = curios.filter((k) => k === c.id).length; return [h('p', { class: 'jr-goal' }, h('b', null, c.name), n > 1 ? h('span', null, `× ${n}`) : ''), h('p', { class: 'jr-done' }, c.text)]; }),
      h('p', { class: 'jr-hint' }, mine.length ? 'Tout le monde vous en donnera quelques pièces. Une seule personne en donnera le vrai prix.' : 'Rien pour l’instant. Le chemin de la montagne est plein de choses perdues.'));
  };
  /** Une aventure refermée, telle qu'on la raconte. */
  const past = (w: ReturnType<typeof env.progress.past>[number]): void => {
    detail.replaceChildren(h('p', { class: 'jr-who' }, PAGE.past), h('h2', null, w.name), h('p', { class: 'jr-step' }, w.saison && `${w.saison}. `, w.told),
      ...w.voices.flatMap((v) => [h('p', { class: 'jr-from' }, FOLK[v.who]), h('blockquote', { class: 'jr-text' }, v.text)]), h('button', { class: 'ink jr-copy', type: 'button', 'data-back': '', onclick: story }, PAGE.back));
    detail.scrollTop = 0; detail.querySelector<HTMLElement>('[data-back]')?.focus({ preventScroll: true });
  };
  /** Refermer le registre : sans retour, donc en deux appuis. */
  const page = (sure: Keep | null = null): void => {
    detail.replaceChildren(h('p', { class: 'jr-who' }, 'Votre aventure'), h('h2', null, PAGE.title), ...PAGE.what.map((t) => h('p', { class: 'jr-done' }, t)),
      ...(Object.keys(KEEPS) as Keep[]).flatMap((k) => [
        h('button', { class: `ink${sure === k ? ' strong' : ''}`, type: 'button', 'data-keep': k, onclick: () => { if (sure !== k) page(k); else if (env.progress.turnPage(k)) env.actions.toVillage(); } }, sure === k ? PAGE.sure : KEEPS[k].say),
        h('p', { class: 'jr-done' }, KEEPS[k].stays), h('p', { class: 'jr-done' }, KEEPS[k].goes)]),
      h('button', { class: 'ink jr-copy', type: 'button', onclick: story }, PAGE.no));
    detail.scrollTop = 0; detail.querySelector<HTMLElement>(`[data-keep="${sure ?? 'mains'}"]`)?.focus({ preventScroll: true });
  };
  /** Ce que ce héros est devenu. */
  function face(): void { for (const r of rows) r.setAttribute('aria-pressed', 'false'); portraitPanel(env, detail, story, SITE); }
  /** Ce que le chemin a donné à vivre, et ce que l'on y a répondu. */
  function story(): void {
    for (const r of rows) r.setAttribute('aria-pressed', 'false');
    const told = env.progress.tale(), legend = env.progress.legend(), gone = env.progress.past(), say = h('p', { class: 'jr-hint', role: 'status' });
    const copy = async (): Promise<void> => {
      // Ce qui est affiché, dans la langue affichée.
      const text = [...detail.querySelectorAll('h2, blockquote, .jr-from')].map((e) => e.textContent).join('\n');
      try { await navigator.clipboard.writeText([text, SITE].join('\n\n')); say.textContent = 'Copié. L’histoire est à vous, racontez-la.'; } catch { say.textContent = 'La copie a été refusée.'; }
      say.scrollIntoView({ block: 'nearest' });
    };
    detail.replaceChildren(h('p', { class: 'jr-who' }, 'Sur le chemin'), h('h2', null, legend ? legend.name : 'Votre aventure'), ...(legend ? [h('p', { class: 'jr-step' }, legend.told)] : []), h('button', { class: 'ink', type: 'button', 'data-portrait': '', onclick: face }, PORTRAIT.open, key('P')),
      ...told.flatMap((t) => [h('p', { class: 'jr-goal' }, h('b', null, TOLD[t.state]), h('span', null, t.title)), h('p', { class: 'jr-done' }, t.text)]),
      h('p', { class: 'jr-hint' }, told.length ? 'Ce que vous avez choisi ne se choisit pas deux fois.' : 'Rien pour l’instant. Le chemin de la montagne n’est pas toujours désert.'),
      ...(legend ? [h('p', { class: 'jr-who' }, 'Ce que l’on raconte de vous'), ...legend.voices.flatMap((v) => [h('p', { class: 'jr-from' }, FOLK[v.who]), h('blockquote', { class: 'jr-text' }, v.text)]), h('button', { class: 'ink jr-copy', type: 'button', onclick: () => { void copy(); } }, 'Copier votre histoire'), say] : []),
      ...(env.progress.pageDue && env.place() === 'village' ? [h('p', { class: 'jr-from' }, PAGE.title), h('button', { class: 'ink', type: 'button', 'data-page': '', onclick: () => page() }, PAGE.open)] : []),
      ...(gone.length ? [h('p', { class: 'jr-from' }, PAGE.past), ...gone.reverse().map((w) => h('button', { class: 'ink', type: 'button', 'data-winter': '', onclick: () => past(w) }, `${w.name}, ${heroOf(w.hero).name.split(' ')[0]!}`))] : []));
  }
  const turnIn = lines.filter((l) => l.now?.state === 'prete').length;
  const best = lines.find((l) => l.now?.state === 'prete') ?? lines.find((l) => l.now?.state === 'active') ?? lines.find((l) => l.now?.state === 'offerte') ?? lines[0]!;
  show(best.who.id);
  const quit = h('button', { class: 'ink', type: 'button', onclick: () => env.back() }, 'Refermer', key('Échap'));
  const foes = h('button', { class: 'ink', type: 'button', 'data-open': 'carnet', onclick: () => env.openFoes() }, 'Carnet des Sourds', key('C'));
  const feats = h('button', { class: 'ink', type: 'button', 'data-open': 'faits', onclick: () => env.openFeats() }, 'Faits d’armes', key('F'));
  const odd = h('button', { class: 'ink', type: 'button', 'data-open': 'trouvailles', onclick: pockets }, 'Trouvailles', key('T'));
  const tale = h('button', { class: 'ink', type: 'button', 'data-open': 'aventure', onclick: story }, 'Aventure', key('A'));
  const me = env.progress.profile, free = unpicked(me, me.hero), trial = ([0, 1] as const).some((s) => voieState(me, me.hero, s) === 'libre') && VOIES[me.hero].every((v) => me.voies[me.hero]?.trial !== v.id);
  const arts = h('button', { class: 'ink', type: 'button', 'data-open': 'maitrise', onclick: () => env.openArts() }, free > 0 ? 'Maîtrise, un geste à choisir' : trial ? 'Maîtrise, une épreuve vous attend' : forkDue(me, me.hero) ? FORK.open : canKeep(me, me.hero) ? 'Maîtrise, un trait à garder' : 'Maîtrise', key('M'));
  const el = h('section', { class: 'scr ledger', 'aria-label': 'Journal des quêtes' },
    h('div', { class: 'page wide' },
      h('header', { class: 'page-h' }, h('h1', null, 'Journal'), h('p', null, turnIn > 1 ? `${turnIn} quêtes sont à rendre au village.` : turnIn ? 'Une quête est à rendre au village.' : 'Ce que Val-Tison attend de vous.')),
      h('div', { class: 'jr-body' }, h('div', { class: 'jr-list' }, ...rows), detail),
      h('footer', { class: 'page-f' }, quit, foes, feats, arts, odd, tale)));
  return {
    el, focus: rows[lines.indexOf(best)],
    onKey(code) {
      const r = rows[digit(code)];
      if (r) { r.focus(); return true; }
      if (code === 'KeyC') { env.openFoes(); return true; }
      if (code === 'KeyM') { env.openArts(); return true; }
      if (code === 'KeyT') { pockets(); return true; }
      if (code === 'KeyA') { story(); return true; }
      if (code === 'KeyP') { face(); return true; }
      if (code === 'KeyF') { env.openFeats(); return true; }
      if (code === 'Escape' || code === 'KeyJ') { env.back(); return true; }
      return false;
    },
  };
}
