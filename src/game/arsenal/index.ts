import type { Ctx, RunState, Signal, WeaponId } from '../../core/types';
import { MAX_LEVEL } from '../balance';
import { HEARD, LIFT, SIGNALS } from '../ordre';
import { BurningChains, MistHorn } from './close';
import { ArsenalKit, type ArsenalWeapon } from './common';
import { Braziers } from './fire';
import { Javelins, RampartShooters } from './shooters';

/** Les armes automatiques. `arme_heros` n'a pas de moteur ici : elle agit par HeroStats (dégâts, allonge, vitesse, flammes). */
export class Arsenal {
  private readonly kit: ArsenalKit;
  private readonly weapons: Partial<Record<WeaponId, ArsenalWeapon>>;
  /** Temps pendant lequel le dernier signal reste entendu. */ private heard = 0;
  private readonly off: (() => void)[];
  constructor(private readonly ctx: Ctx, private readonly run: RunState) {
    this.kit = new ArsenalKit(ctx);
    this.weapons = {
      javelots: new Javelins(this.kit), carreaux: new RampartShooters(this.kit), braseros: new Braziers(this.kit),
      cor_de_brume: new MistHorn(this.kit), chaines: new BurningChains(this.kit),
    };
    const { bus } = ctx, hear = (s: Signal): void => { if (this.run.ordre?.by === s) this.heard = HEARD; };
    this.off = [
      bus.on('player:hurt', (e) => { if (e.result === 'parried') hear('parade'); }), bus.on('player:dodge', () => hear('esquive')), bus.on('foe:hit', (e) => { if (e.killed && e.source === 'hero') hear('mort'); }),
      // Un signal, une salve.
      bus.on('arsenal:fire', (e) => { if (e.id === this.run.ordre?.id) this.heard = 0; }),
    ];
  }
  setPower(damage: number, area: number): void { this.kit.damage = damage; this.kit.area = area; }
  update(dt: number, time: number): void {
    if (this.kit.group.parent !== this.ctx.scene) this.ctx.scene.add(this.kit.group);
    const list = this.run.weapons, { ordre } = this.run, { kit } = this; if (this.heard > 0) this.heard -= dt;
    for (let i = 0; i < list.length; i++) {
      const w = list[i];
      const a = w && this.weapons[w.id];
      if (!w || !a) continue;
      const told = ordre?.id === w.id ? SIGNALS[ordre.by] : null; kit.boost = told?.power ?? 1; kit.rest = told?.rest ?? 1; kit.called = told !== null && this.heard > 0; kit.free = !told || kit.called;
      w.cooldown01 = a.update(dt, time, told ? Math.min(MAX_LEVEL, w.level + LIFT) : w.level, w.unique !== undefined);
    }
  }
  clear(): void { this.heard = 0; for (const w of Object.values(this.weapons)) w.clear(); this.kit.group.removeFromParent(); }
  dispose(): void { this.clear(); for (const f of this.off) f(); for (const w of Object.values(this.weapons)) w.dispose(); }
}
