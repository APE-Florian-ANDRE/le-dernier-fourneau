/** Arsenal (4 armes, 4 dons) avec recharges, et compétence du héros. */
import type { Ctx, Progress } from '../../core/types';
import { act, burst, FlagCell, h, ScaleCell, TextCell } from '../dom';
import { icon, type IconId } from '../icons';
import { skillName } from '../names';

class Slot {
  readonly el: HTMLElement;
  private art = h('span', { class: 'slot-i' });
  private veil: ScaleCell;
  private id: IconId | '' = ''; private level = -1; private last = 0; private told = false;
  constructor(cls: string) {
    const v = h('i', { class: 'veil-i' });
    this.veil = new ScaleCell(v, 'Y');
    this.el = h('div', { class: `slot ${cls} empty` }, this.art, v, h('span', { class: 'pips' }, ...[1, 2, 3, 4, 5].map(() => h('i', null))));
  }
  /** `told` : l'arme attend un geste du héros. */
  set(id: IconId | '', level: number, cooldown: number, told = false): void {
    if (told !== this.told) { this.told = told; this.el.classList.toggle('told', told); }
    if (id !== this.id) {
      this.id = id;
      this.art.replaceChildren(...(id ? [icon(id)] : []));
      this.el.classList.toggle('empty', !id);
      if (id) burst(this.el, [{ transform: 'scale(1.35)', opacity: 0.3 }, { transform: 'scale(1)', opacity: 1 }], 320);
    }
    if (level !== this.level) { this.level = level; this.el.dataset['level'] = String(level); }
    this.veil.set(cooldown);
    if (this.last > 0.05 && cooldown <= 0.001) burst(this.art, [{ transform: 'scale(1.18)', opacity: 0.6 }, { transform: 'scale(1)', opacity: 1 }], 180);
    this.last = cooldown;
  }
}

export class Kit {
  readonly el: HTMLElement;
  private weapons = [0, 1, 2, 3].map(() => new Slot('w'));
  private gifts = [0, 1, 2, 3].map(() => new Slot('g'));
  private skillArt = h('span', { class: 'slot-i' });
  private skillVeil: ScaleCell; private skillTime: TextCell; private name: TextCell; private active: FlagCell; private wait: FlagCell;
  private skillEl: HTMLElement; private hero = ''; private wasReady = true;

  constructor(private ctx: Ctx, private progress: Progress) {
    const v = h('i', { class: 'veil-i' }), t = h('span', { class: 'skill-t' }), n = h('span', { class: 'skill-n' });
    this.skillEl = h('div', { class: 'skill' }, h('div', { class: 'slot s' }, this.skillArt, v, t), h('div', { class: 'skill-k' }, act('action'), n));
    this.el = h('div', { class: 'kit' },
      h('div', { class: 'kit-c' }, h('div', { class: 'kit-r gifts' }, ...this.gifts.map((s) => s.el)), h('div', { class: 'kit-r' }, ...this.weapons.map((s) => s.el))),
      this.skillEl);
    this.skillVeil = new ScaleCell(v, 'Y'); this.skillTime = new TextCell(t); this.name = new TextCell(n);
    this.active = new FlagCell(this.skillEl, 'is-active'); this.wait = new FlagCell(this.skillEl, 'is-waiting');
  }

  update(): void {
    const run = this.progress.run, st = this.ctx.stats(), sk = this.ctx.player().skill;
    for (let i = 0; i < 4; i++) {
      const w = run.weapons[i], g = run.gifts[i];
      this.weapons[i]!.set(w ? (w.unique ?? w.id) : '', w ? w.level : 0, w && w.id !== 'arme_heros' ? w.cooldown01 : 0, !!w && w.id === run.ordre?.id);
      this.gifts[i]!.set(g ? g.id : '', g ? g.level : 0, 0);
    }
    const who = sk.waves !== undefined ? 'onde' : st.skill ?? st.hero; if (who !== this.hero) { this.hero = who; this.skillArt.replaceChildren(icon(who === 'onde' ? 'skill_oric' : `skill_${who}`)); this.name.set(who === 'onde' ? 'Onde' : skillName(st)); }
    const ready = sk.cooldown <= 0 && sk.active <= 0;
    this.skillVeil.set(st.skillCooldown > 0 ? sk.cooldown / st.skillCooldown : 0);
    this.skillTime.set(sk.waves !== undefined ? sk.waves || '' : sk.active > 0 || sk.cooldown <= 0 ? '' : Math.ceil(sk.cooldown));
    this.active.set(sk.active > 0); this.wait.set(!ready && sk.active <= 0);
    if (ready && !this.wasReady) burst(this.skillEl, [{ transform: 'scale(1.2)', opacity: 0.5 }, { transform: 'scale(1)', opacity: 1 }], 280);
    this.wasReady = ready;
  }
}
