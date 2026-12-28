/** Revoir un duel : une barre en bas, la Fosse au-dessus. Chaque coup dit d'où il venait et ce que couvrait la garde. */
import type { FilmBlow } from '../../core/duel';
import type { Dir } from '../../core/types';
import type { ScreenEnv, ScreenView } from '../data';
import { act, clock, h, key, ScaleCell, TextCell } from '../dom';

const MINE: Record<Dir, string> = { left: 'Votre coup touche par la gauche.', right: 'Votre coup touche par la droite.', up: 'Votre coup touche par le haut.', down: 'Votre coup touche par le bas.' };
const GOT: Record<Dir, string> = { left: 'Coup reçu par la gauche.', right: 'Coup reçu par la droite.', up: 'Coup reçu par le haut.', down: 'Coup reçu par le bas.' };
const HIS: Record<Dir, string> = { left: 'Sa garde couvrait la gauche.', right: 'Sa garde couvrait la droite.', up: 'Sa garde couvrait le haut.', down: 'Sa garde couvrait le bas.' };
const OWN: Record<Dir, string> = { left: 'Votre garde couvrait la gauche.', right: 'Votre garde couvrait la droite.', up: 'Votre garde couvrait le haut.', down: 'Votre garde couvrait le bas.' };
/** Ce qui s'est passé, en une ou deux phrases. */
export function tellBlow(b: FilmBlow): string {
  if (b.result === 'dodged') return b.mine ? 'Votre coup est esquivé.' : 'Vous esquivez.';
  if (b.result === 'parried') return b.mine ? 'Votre coup est paré.' : 'Vous parez.';
  if (b.result === 'blocked') return b.mine ? 'Votre coup est bloqué.' : 'Vous bloquez.';
  if (b.shove) return b.mine ? 'Votre bourrade porte.' : 'Bourrade reçue. Elle ne se pare pas, elle s’esquive.';
  if (b.kind === 'arrow') return b.mine ? 'Votre flèche touche.' : 'Flèche reçue.';
  if (b.kind === 'slam' || b.kind === 'area') return b.mine ? 'Votre compétence touche.' : 'Compétence reçue.';
  const guard = b.guard === null ? (b.mine ? 'Sa garde était baissée.' : 'Votre garde était baissée.') : b.guard === b.dir ? '' : (b.mine ? HIS : OWN)[b.guard];
  return `${(b.mine ? MINE : GOT)[b.dir]} ${guard}`.trim();
}
const SPEED: Readonly<Record<string, string>> = { '1': 'Vitesse × 1', '0.5': 'Vitesse × 1/2', '0.25': 'Vitesse × 1/4' };

export function replayScreen(env: ScreenEnv): ScreenView {
  const { replay } = env.actions.arena, rounds = replay.rounds(), rival = env.actions.arena.last()?.rival ?? 'L’adversaire';
  let from: { x: number; y: number } | null = null, shown = -1;
  const said = new TextCell(h('p', { class: 'rp-say', role: 'status' })), time = new TextCell(h('span', { class: 'rp-time' })), pace = new TextCell(h('span', null)), run = new TextCell(h('span', null));
  const lives = [new ScaleCell(h('i', { class: 'fill' })), new ScaleCell(h('i', { class: 'fill' }))] as const;
  const button = (label: string | HTMLElement, fn: () => void, ...kids: HTMLElement[]): HTMLButtonElement => h('button', { class: 'ph-b', type: 'button', onclick: fn }, label, ...kids);
  const tabs = rounds.map((r, i) => button(`Manche ${r.round}`, () => replay.pick(i)));
  const bar = h('input', { class: 'rp-bar', type: 'range', min: 0, max: 1000, step: 1, value: 0, 'aria-label': 'Instant de la manche' });
  bar.addEventListener('input', () => { const s = replay.state(); replay.play(false); replay.seek(Number(bar.value) / 1000 * s.span); });
  const marks = h('div', { class: 'rp-marks', 'aria-hidden': 'true' });
  const toggle = (): void => replay.play(!replay.state().playing);
  const play = button(run.el, toggle, key('Espace')); play.classList.add('strong');
  const life = (name: string, cell: ScaleCell): HTMLElement => h('div', { class: 'rp-life' }, h('span', null, name), h('div', { class: 'channel' }, cell.el));
  const el = h('section', { class: 'scr photo replay', 'aria-label': 'Revoir le duel' },
    h('div', { class: 'ph-bar' },
      h('div', { class: 'rp-top' }, life('Vous', lives[0]), said.el, life(rival, lives[1])),
      h('div', { class: 'rp-line' }, marks, bar), h('div', { class: 'rp-under' }, h('span', { class: 'ph-keys' }, act('avant'), act('gauche'), act('arriere'), act('droite'), 'se déplacer. Glissez la souris pour regarder.'), h('span', null, 'Marques hautes : vos coups. Marques basses : les siens.'), time.el),
      h('div', { class: 'ph-row' }, ...(tabs.length > 1 ? tabs : []), play, button('Coup précédent', () => replay.jump(-1), key('←')), button('Coup suivant', () => replay.jump(1), key('→')), button(pace.el, () => replay.pace(), key('R')), button('Autre place', () => replay.seat(), key('V')), button('Bilan', () => replay.close(), key('Échap')))));
  el.addEventListener('pointerdown', (e) => { if (e.target === el && e.button === 0) { from = { x: e.clientX, y: e.clientY }; el.setPointerCapture?.(e.pointerId); } });
  el.addEventListener('pointermove', (e) => { if (!from) return; replay.drag(e.clientX - from.x, e.clientY - from.y); from = { x: e.clientX, y: e.clientY }; });
  for (const t of ['pointerup', 'pointercancel'] as const) el.addEventListener(t, () => { from = null; });
  const paint = (): void => {
    const s = replay.state();
    if (s.at !== shown) {
      shown = s.at; tabs.forEach((b, i) => b.setAttribute('aria-pressed', String(i === s.at)));
      marks.replaceChildren(...(rounds[s.at]?.blows ?? []).map((b) => h('i', { class: `${b.mine ? 'me' : 'him'}${b.result === 'hit' ? ' hit' : ''}`, style: `left:${(b.t / Math.max(0.1, s.span) * 100).toFixed(2)}%` })));
    }
    said.set(s.blow ? tellBlow(s.blow) : ''); time.set(`${clock(s.t)} / ${clock(s.span)}`); pace.set(SPEED[String(s.pace)]!); run.set(s.playing ? 'Pause' : 'Lecture');
    lives[0].set(s.life[0]); lives[1].set(s.life[1]); bar.value = String(Math.round(s.t / Math.max(0.1, s.span) * 1000));
  };
  paint();
  return { el, focus: play, update: paint,
    onArrow(code) { if (code === 'ArrowLeft' || code === 'ArrowRight') replay.jump(code === 'ArrowLeft' ? -1 : 1); return true; },
    onKey(code) {
      if (code === 'Escape') replay.close(); else if (code === 'Space') toggle(); else if (code === 'KeyR') replay.pace(); else if (code === 'KeyV') replay.seat(); else return false;
      return true;
    } };
}
