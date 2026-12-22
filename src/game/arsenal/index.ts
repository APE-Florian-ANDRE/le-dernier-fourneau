import type { Ctx, RunState, WeaponId } from '../../core/types';
import { BurningChains, MistHorn } from './close';
import { ArsenalKit, type ArsenalWeapon } from './common';
import { Braziers } from './fire';
import { Javelins, RampartShooters } from './shooters';

/** Les armes automatiques. `arme_heros` n'a pas de moteur ici : elle agit par HeroStats (dégâts, allonge, vitesse, flammes). */
export class Arsenal {
  private readonly kit: ArsenalKit;
  private readonly weapons: Partial<Record<WeaponId, ArsenalWeapon>>;
  constructor(private readonly ctx: Ctx, private readonly run: RunState) {
    this.kit = new ArsenalKit(ctx);
    this.weapons = {
      javelots: new Javelins(this.kit), carreaux: new RampartShooters(this.kit), braseros: new Braziers(this.kit),
      cor_de_brume: new MistHorn(this.kit), chaines: new BurningChains(this.kit),
    };
  }
  setPower(damage: number, area: number): void { this.kit.damage = damage; this.kit.area = area; }
  update(dt: number, time: number): void {
    if (this.kit.group.parent !== this.ctx.scene) this.ctx.scene.add(this.kit.group);
    const list = this.run.weapons;
    for (let i = 0; i < list.length; i++) {
      const w = list[i];
      const a = w && this.weapons[w.id];
      if (w && a) w.cooldown01 = a.update(dt, time, w.level, w.unique !== undefined);
    }
  }
  clear(): void { for (const w of Object.values(this.weapons)) w.clear(); this.kit.group.removeFromParent(); }
  dispose(): void { this.clear(); for (const w of Object.values(this.weapons)) w.dispose(); }
}
