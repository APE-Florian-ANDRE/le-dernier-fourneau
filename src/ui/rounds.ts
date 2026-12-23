/** Duel, par-dessus le HUD : compte à rebours, départ, fin de manche. Tout vient du bus ; rien ne touche à la caméra. */
import { DUEL } from '../core/duel';
import type { Ctx } from '../core/types';
import { burst, FlagCell, h, OpacityCell } from './dom';

const GO = 0.9, FADE = 0.3;
const END = { me: ['Manche gagnée', 'Victoire'], rival: ['Manche perdue', 'Défaite'], none: ['Manche nulle', 'Égalité'] } as const;

export class Rounds {
  private readonly big = h('strong', null); private readonly small = h('span', null);
  private readonly mine = h('span', { class: 'rd-pips' }); private readonly theirs = h('span', { class: 'rd-pips' }); private readonly name = h('span', { class: 'rd-name' });
  readonly el = h('div', { class: 'rounds', 'aria-hidden': 'true' }, this.small, this.big, h('div', { class: 'rd-score' }, h('span', null, 'Vous'), this.mine, this.theirs, this.name));
  private readonly alpha = new OpacityCell(this.el);
  /** Fin de manche : plus haut et plus petit, l'adversaire reste visible. */ private readonly end = new FlagCell(this.el, 'end');
  /** Secondes avant le départ ; négatif : aucun compte. */
  private count = -1; private digit = 0; private left = 0;

  constructor(ctx: Ctx, private readonly say: (t: string) => void) {
    this.alpha.set(0);
    const b = ctx.bus;
    b.on('duel:start', (e) => { this.name.textContent = e.rival; this.score([0, 0]); });
    b.on('duel:round', (e) => {
      this.score(e.score); this.end.set(false); this.small.textContent = `Manche ${e.round}`; this.count = Math.max(0.01, e.in); this.digit = 0; this.left = 0;
      this.say(`Manche ${e.round}. ${e.score[0]} à ${e.score[1]}`);
    });
    b.on('duel:go', () => { this.count = -1; this.post('En garde', GO); });
    b.on('duel:end', (e) => {
      this.count = -1; this.score(e.score); this.end.set(true); this.small.textContent = e.final ? 'Le duel est fini' : '';
      const t = END[e.winner ?? 'none'][e.final ? 1 : 0]; this.post(t, e.final ? 2.6 : DUEL.pause - 0.6); this.say(`${t}. ${e.score[0]} à ${e.score[1]}`);
    });
  }
  clear(): void { this.count = -1; this.left = 0; this.alpha.set(0); }
  update(dt: number): void {
    if (this.count > 0) {
      const n = Math.ceil(this.count); this.count -= dt;
      // Plus long que le compte annoncé (retour de coupure) : on attend sans chiffre.
      if (n !== this.digit) { this.digit = n; if (n <= 9) this.post(String(n), 1); }
      this.alpha.set(1);
      // Départ en retard sur le réseau : le dernier chiffre reste jusqu'à « duel:go ».
      if (this.count <= 0) this.left = 1;
      return;
    }
    if (this.left <= 0) return;
    this.left -= dt; this.alpha.set(this.left / FADE);
  }
  private post(t: string, time: number): void {
    this.big.textContent = t; this.left = time; this.alpha.set(1);
    burst(this.big, [{ transform: 'scale(1.35)', opacity: 0 }, { transform: 'scale(1)', opacity: 1 }], 200);
  }
  private score(s: readonly [number, number]): void {
    const pips = (n: number): HTMLElement[] => Array.from({ length: DUEL.wins }, (_, i) => h('i', { class: i < n ? 'on' : '' }));
    this.mine.replaceChildren(...pips(s[0])); this.theirs.replaceChildren(...pips(s[1]));
  }
}
