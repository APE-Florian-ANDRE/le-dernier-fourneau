/** Effets visuels : tout est piloté par le bus. Quatre appels de dessin (sang, matière, taches, annonces). */
import type { Ctx, Fx } from '../core/types';
import { clamp } from '../core/math';
import { Blood } from './blood';
import { Fires } from './fire';
import { Impacts } from './impacts';
import { FxKit } from './kit';
import { ScreenEdges } from './screen';
import { Telegraphs } from './telegraph';
import { WeaponFx } from './weapon';

export function createFx(ctx: Ctx): Fx & { dispose(): void } {
  const kit = new FxKit(ctx), blood = new Blood(kit), impacts = new Impacts(kit), fires = new Fires(kit);
  const weapon = new WeaponFx(kit, blood), edges = new ScreenEdges(kit);
  const tele = new Telegraphs(kit, (e) => impacts.landed(e));
  const { bus } = ctx;

  const off = [
    bus.on('foe:hit', (e) => {
      const burning = e.kind === 'area' && e.push.x === 0 && e.push.z === 0;
      if (burning) { fires.burn(e.point, e.foe.radius, e.foe.height); return; }
      blood.hit(e);
      // Sang coupé : une bouffée neutre garde l'impact lisible.
      if (kit.gore === 0) impacts.puff(e.point, 'dirt', e.source === 'hero' ? 4 : 2, 0.8);
      if (e.source !== 'hero') return;
      if (e.kind !== 'arrow' && e.kind !== 'slam') weapon.stain(e.amount);
      // Fonte et cloche : l'acier du héros arrache aussi quelques étincelles.
      if (e.foe.kind === 'enclume' || e.foe.kind === 'sonneur') impacts.sparks(e.point, -kit.forward.x, 0.4, -kit.forward.z, 9, 3.6);
      if (ctx.stats().flaming) fires.burn(e.point, 0.25, 0.4);
    }),
    bus.on('foe:death', (e) => blood.death(e)),
    bus.on('player:hurt', (e) => {
      if (e.result === 'dodged' || e.result === 'ignored') return;
      if (e.result !== 'hit') impacts.guard(e);
      if (e.result === 'parried' || e.amount <= 0) return;
      const bite = e.result === 'hit' ? 1 : 0.55;
      blood.hero(e.from, e.amount * bite, e.dir);
      edges.hurt(e.from.x, e.from.z, clamp(0.35 + e.amount / 40, 0.35, 1) * bite);
    }),
    bus.on('player:swing', () => weapon.swung()),
    bus.on('player:step', (e) => impacts.step(e)),
    bus.on('player:dodge', () => impacts.dodge()),
    bus.on('player:skill', (e) => impacts.skill(e)),
    bus.on('world:clang', (e) => impacts.clang(e)),
    bus.on('foe:spawn', (e) => impacts.puff(e.foe.position, kit.surface(e.foe.position.x, e.foe.position.z), 5, 1)),
    bus.on('telegraph', (e) => tele.open(e)),
    bus.on('telegraph:cancel', (e) => tele.cancel(e.ownerId)),
    bus.on('projectile', (e) => fires.track(e)),
    bus.on('arsenal:fire', (e) => {
      if (e.id === 'braseros') fires.open(e.at, e.radius, e.duration);
      else if (e.id === 'chaines') fires.chains(e.radius, e.duration);
      else if (e.id === 'cor_de_brume') impacts.horn(e.at, e.radius);
    }),
    bus.on('pickup', (e) => impacts.pickup(e)),
    bus.on('level:up', () => impacts.levelUp()),
    bus.on('unique:forged', () => impacts.unique()),
    bus.on('settings:changed', () => { kit.applySettings(); tele.applySettings(); }),
  ];

  return {
    update(dt) {
      kit.begin(dt);
      tele.update(); impacts.update(dt); fires.update(dt); blood.update(dt); weapon.update(dt); edges.update(dt);
      kit.end();
    },
    clear() { kit.clear(); tele.clear(); impacts.clear(); fires.clear(); blood.clear(); weapon.clear(); edges.clear(); },
    dispose() {
      for (const f of off) f();
      kit.dispose(); tele.dispose(); weapon.dispose(); edges.dispose();
    },
  };
}
