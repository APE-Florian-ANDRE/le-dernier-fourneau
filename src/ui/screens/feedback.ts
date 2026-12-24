import type { ScreenEnv, ScreenView } from '../data';
import { h, key } from '../dom';
import { answers, anything, compose, issueUrl, LONGEST, type Answers } from '../feedback';

/** Trois choix, deux textes libres, puis deux façons de transmettre. */
export function feedbackScreen(env: ScreenEnv): ScreenView {
  const say = h('p', { class: 'fb-say', role: 'status' });
  const pick = (label: string, k: keyof Answers, opts: string[]) => {
    const id = `fb-${k}`, all = opts.map((o) => h('button', { type: 'button', 'aria-pressed': String(answers[k] === o), onclick: () => { answers[k] = answers[k] === o ? '' : o; all.forEach((b, i) => b.setAttribute('aria-pressed', String(answers[k] === opts[i]))); check(); } }, o));
    return h('div', { class: 'opt' }, h('div', { class: 'opt-l' }, h('span', { id }, label)), h('div', { class: 'seg', role: 'group', 'aria-labelledby': id }, ...all));
  };
  const write = (label: string, k: keyof Answers) => {
    const id = `fb-${k}`, area = h('textarea', { id, rows: 3, maxlength: LONGEST });
    area.value = answers[k]; area.addEventListener('input', () => { answers[k] = area.value; check(); });
    return h('div', { class: 'field' }, h('label', { for: id }, label), area);
  };
  const ready = (): boolean => { if (anything(answers)) return true; say.textContent = 'Répondez d’abord à une question, même une seule.'; return false; };
  const copy = async (): Promise<void> => {
    if (!ready()) return;
    try { await navigator.clipboard.writeText(compose(answers, env.ctx.settings)); say.textContent = 'Copié. Collez-le dans un message à la personne qui vous a fait connaître le jeu.'; }
    catch { say.textContent = 'La copie a été refusée. Essayez par GitHub.'; }
  };
  const publish = (): void => { if (ready()) window.open(issueUrl(compose(answers, env.ctx.settings)), '_blank', 'noopener'); };
  const send = h('button', { class: 'ink strong', type: 'button', onclick: () => { void copy(); } }, 'Copier mon avis');
  const post = h('button', { class: 'ink', type: 'button', onclick: publish }, 'Le publier sur GitHub');
  const back = h('button', { class: 'ink', type: 'button', onclick: () => env.back() }, 'Retour', key('Échap'));
  const check = (): void => { const off = String(!anything(answers)); send.setAttribute('aria-disabled', off); post.setAttribute('aria-disabled', off); say.textContent = ''; };
  const first = pick('Relanceriez-vous une nuit demain ?', 'again', ['Oui', 'Peut-être', 'Non']);
  const el = h('section', { class: 'scr ledger', 'aria-label': 'Votre avis' },
    h('div', { class: 'page feedback' },
      h('header', { class: 'page-h' }, h('h1', null, 'Votre avis'), h('p', null, 'Il décide de la suite du jeu. Répondez à ce que vous voulez.')),
      first,
      pick('Avez-vous eu mal au cœur ?', 'sick', ['Non', 'Un peu', 'Oui']),
      pick('La difficulté était', 'hard', ['Trop douce', 'Juste', 'Trop dure']),
      write('Qu’est-ce qui vous a le plus agacé ?', 'annoyed'), write('Racontez un bon moment', 'liked'),
      h('p', { class: 'fb-note' }, 'Rien n’est envoyé tout seul. Le texte contient vos réponses, le bilan de votre dernière nuit et vos réglages d’image, sans votre nom. Sur GitHub, il est public et demande un compte.'),
      say, h('footer', { class: 'page-f' }, send, post, back)));
  check();
  return { el, focus: first.querySelector('button'), onKey(code) { if (code === 'Escape') { env.back(); return true; } return false; } };
}
