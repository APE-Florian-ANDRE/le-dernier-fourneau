/** Effets visuels : tout est piloté par le bus. Cinq appels de dessin (sang, matière, taches, traces, annonces). */
import { Vector3 } from 'three';
import { isChief } from '../core/chief';
import type { GameEvents } from '../core/events';
import type { Ctx, Foe, Fx } from '../core/types';
import { clamp } from '../core/math';
import { Blood } from './blood';
import { BodyFx } from './body';
import { Burrows } from './burrows';
import { Fires } from './fire';
import { Gusts } from './gusts';
import { Impacts } from './impacts';
import { Melts } from './melts';
import { FxKit } from './kit';
import { ScreenEdges } from './screen';
import { Telegraphs } from './telegraph';
import { Tracks } from './tracks';
import { WeaponFx } from './weapon';

/** Variante d'une pièce unique, posée par l'arsenal à côté du contrat. */

export function createFx(ctx: Ctx): Fx & { dispose(): void } {
  const kit = new FxKit(ctx), blood = new Blood(kit), impacts = new Impacts(kit), fires = new Fires(kit), burrows = new Burrows(kit), body = new BodyFx(kit);
  const weapon = new WeaponFx(kit, blood), edges = new ScreenEdges(kit), tracks = new Tracks(kit), gusts = new Gusts(kit, tracks), melts = new Melts(kit);
  const tele = new Telegraphs(kit, (e) => impacts.landed(e));
  const { bus } = ctx;
  /** Chef échauffé : il sème des braises jusqu'à sa mort. */
  let glintIn = 0, pitIn = 0;
  let chief: Foe | null = null, chiefPhase = 0, emberIn = 0;
  const over = new Vector3();
  /** Dernier ardent tombé, et cercles d'ardents en cours : leur éclatement remplace l'éclair blanc commun aux annonces. */
  let fallen: Foe | null = null;
  const armed: GameEvents['telegraph'][] = [];
  const disarm = (id: number): void => { fires.douse(id); for (let i = armed.length - 1; i >= 0; i--) if (armed[i]!.ownerId === id) armed.splice(i, 1); };
  /** Le cercle s'efface à l'instant de l'éclatement. */
  const spent = (at: Vector3): void => {
    let best: GameEvents['telegraph'] | null = null;
    for (const e of armed) if (!best || e.at.distanceToSquared(at) < best.at.distanceToSquared(at)) best = e;
    if (!best) return;
    tele.drop(best.ownerId); disarm(best.ownerId);
  };

  const rival = (): Foe | null => ctx.foes().list[0] ?? null;

  const off = [
    bus.on('foe:hit', (e) => {
      const burning = e.kind === 'area' && e.push.x === 0 && e.push.z === 0;
      if (burning) { fires.burn(e.point, e.foe.radius, e.foe.height); fires.torch(e.foe); return; }
      blood.hit(e);
      // Sang coupé : une bouffée neutre garde l'impact lisible.
      if (kit.gore === 0) impacts.puff(e.point, 'dirt', e.source === 'hero' ? 4 : 2, 0.8);
      if (e.source !== 'hero') return;
      if (e.kind !== 'arrow' && e.kind !== 'slam') weapon.stain(e.amount);
      // Fonte et cloche : l'acier du héros arrache aussi quelques étincelles.
      if (e.foe.kind === 'enclume' || isChief(e.foe.kind)) impacts.sparks(e.point, -kit.forward.x, 0.4, -kit.forward.z, 9, 3.6);
      if (ctx.stats().flaming) fires.burn(e.point, 0.25, 0.4);
    }),
    bus.on('replay:hit', (e) => { blood.hit(e); if (kit.gore === 0) impacts.puff(e.point, 'dirt', 4, 0.8); }),
    bus.on('foe:death', (e) => { blood.death(e); if (e.foe.elite === 'ardent') fallen = e.foe; }),
    bus.on('boss:phase', (e) => {
      chief = e.foe; chiefPhase = e.phase;
      over.copy(e.foe.position); over.y += e.foe.height * 0.7;
      impacts.sparks(over, 0, 0.6, 0, 60, 7); fires.burn(over, e.foe.radius, e.foe.height); kit.flash(over, 0xff8a3c, 22, 0.5);
    }),
    bus.on('boss:open', (e) => {
      over.copy(e.foe.position); over.y += e.foe.height * 0.85;
      if (e.why !== 'miss') { impacts.sparks(over, 0, 0.5, 0, e.why === 'bell' || e.why === 'ladle' ? 70 : 26, 6); kit.flash(over, 0xffd9a0, e.why === 'bell' ? 24 : 10, 0.3); }
    }),
    bus.on('melt:pool', (e) => melts.open(e.at, e.radius, e.time, e.from)), bus.on('night:dawn', () => melts.clear()),
    bus.on('fire:drawn', (e) => { over.copy(e.at); over.y += 0.8; impacts.sparks(over, 0, 1, 0, 40, 5); fires.burn(over, 0.4, 0.8); kit.flash(over, 0xff8a3c, 14, 0.4); }),
    bus.on('night:kneel', (e) => { const p = e.foe.position; if (e.state === 'offre') impacts.puff(p, kit.surface(p.x, p.z), 18, 1.6); else if (e.state === 'appel') { over.copy(p); over.y += e.foe.height * 0.55; kit.flash(over, 0xffd9a0, 12, 0.6); } }),
    bus.on('boss:fall', (e) => {
      const s = kit.surface(e.foe.position.x, e.foe.position.z);
      impacts.puff(e.foe.position, s, 26, 2.4); over.copy(e.foe.position); over.y += 0.3;
      impacts.sparks(over, 0, 0.6, 0, 50, 6); kit.flash(over, 0xffa050, 18, 0.45);
    }),
    bus.on('player:hurt', (e) => {
      if (e.result === 'dodged' || e.result === 'ignored') return;
      if (e.result !== 'hit') impacts.guard(e);
      if (e.result === 'parried' || e.amount <= 0) return;
      const bite = e.result === 'hit' ? 1 : 0.55;
      blood.hero(e.from, e.amount * bite, e.dir);
      edges.hurt(e.from.x, e.from.z, clamp(0.35 + e.amount / 40, 0.35, 1) * bite);
    }),
    bus.on('player:perfect', (e) => impacts.perfect(e.at)),
    bus.on('player:shove', (e) => impacts.shove(e.hits)),
    bus.on('player:art', (e) => impacts.art(e)), bus.on('player:chain', (e) => impacts.chain(e)),
    bus.on('player:execute', (e) => {
      blood.execute(e); weapon.stain(40);
      if (kit.gore === 0) impacts.puff(e.point, 'dirt', 6, 1);
      if (e.foe.kind !== 'fouisseur') impacts.sparks(e.point, kit.forward.x * 0.5, 0.4, kit.forward.z * 0.5, 12, 4);
    }),
    bus.on('player:combo', (e) => { if (!e.lost && e.tier > 0) weapon.kindle(e.tier); }),
    bus.on('elite:burst', (e) => { spent(e.at); fires.burst(e.at, e.radius); body.scorch(e.at, e.radius); }),
    bus.on('player:breath', (e) => body.breath(e)), bus.on('player:exhausted', () => body.breath({ out: true, force: 1 })),
    bus.on('player:swing', () => { weapon.swung(); body.shake(0.05); }),
    bus.on('player:step', (e) => { impacts.step(e); tracks.step(); }), bus.on('pit:door', (e) => impacts.draught(e.at, 26)),
    bus.on('player:dodge', () => { impacts.dodge(); body.shake(0.2); }),
    bus.on('player:skill', (e) => impacts.skill(e)),
    bus.on('world:clang', (e) => impacts.clang(e)),
    // Pièce d'arène : un peu de matière quand elle prévient, davantage quand elle agit ; le fer fait des étincelles.
    bus.on('place:act', (e) => {
      if (e.what === 'plancher' && e.k) { tele.settle(); fires.settle(); kit.decals.settle((x, z) => kit.ground(x, z)); }
      const iron = e.what === 'herse' || e.what === 'trappe' || e.what === 'cloche';
      if (e.what === 'lampe') { if (e.k) impacts.sparks(e.at, 0, 1, 0, 26, 3); else { impacts.puff(e.at, 'dirt', 16, 1.6); impacts.sparks(e.at, 0, 0.5, 0, 10, 2); } return; }
      if (iron) impacts.sparks(e.at, 0, 0.6, 0, e.k ? 22 : 8, 4); else impacts.puff(e.at, e.what === 'mur' || e.what === 'bloc' ? 'snow' : 'dirt', e.k ? 22 : 8, e.k ? 2.2 : 1.1);
    }),
    bus.on('air:gust', (e) => { if (e.strong) gusts.force(e.time); }),
    bus.on('foe:spawn', (e) => e.foe.kind === 'fouisseur' ? burrows.open(e.foe) : impacts.puff(e.foe.position, kit.surface(e.foe.position.x, e.foe.position.z), 5, 1)),
    bus.on('telegraph', (e) => {
      tele.open(e);
      if (fallen && e.ownerId === fallen.id && e.shape === 'circle') { armed.push(e); fires.fuse(fallen, e.time); fallen = null; }
    }),
    bus.on('telegraph:cancel', (e) => { tele.cancel(e.ownerId); disarm(e.ownerId); }),
    bus.on('projectile', (e) => fires.track(e)),
    bus.on('arsenal:fire', (e) => {
      if (e.id === 'braseros') { fires.open(e.at, e.radius, e.duration); body.scorch(e.at, e.radius); }
      else if (e.id === 'chaines') { fires.chains(e.radius, e.duration); if (e.mode === 'forge') impacts.ring(e.at, e.radius); }
      else if (e.id === 'cor_de_brume') { if (e.mode === 'aspire') impacts.inhale(e.at, e.radius, e.duration); else impacts.horn(e.at, e.radius); }
    }),
    // Arène : le fer salue le départ, les braises saluent qui l'emporte. Rien à hauteur d'yeux, rien sur la caméra.
    bus.on('duel:go', () => { impacts.ring(ctx.player().position, 1.6); const f = rival(); if (f) impacts.ring(f.position, 1.6); }),
    bus.on('duel:end', (e) => {
      if (e.winner === 'me') { if (e.final) impacts.levelUp(); else impacts.ring(ctx.player().position, 2.2); return; }
      const f = e.winner && rival(); if (f) { over.copy(f.position); over.y += 0.2; impacts.sparks(over, 0, 1, 0, e.final ? 44 : 20, 4.5); }
    }),
    bus.on('pickup', (e) => impacts.pickup(e)), bus.on('village:fire', (e) => fires.keep(e.at, e.heat, !!e.wet, !!e.small)), bus.on('night:trip', (e) => impacts.art({ id: 'appui_avant', at: e.at, radius: 1 })), bus.on('night:peal', (e) => { over.copy(e.at); over.y = ctx.level().heightAt(e.at.x, e.at.z); impacts.ring(over, e.radius * 0.5); impacts.ring(over, e.radius); over.y += 1.3; impacts.sparks(over, 0, 1, 0, e.split ? 34 : 14, e.split ? 4 : 2.6); }), bus.on('night:lamp', (e) => { over.copy(e.at); impacts.sparks(over, 0, 1, 0, 26, 3.4); over.y = ctx.level().heightAt(e.at.x, e.at.z); impacts.ring(over, e.radius * 0.5); impacts.ring(over, e.radius); }), bus.on('village:ice', (e) => { if (e.warm) { fires.keep(e.at, 0, true); return; } over.copy(e.at); impacts.ice(over, e.open); }), bus.on('road:knock', (e) => impacts.puff(e.at, 'dirt', e.own ? 2 : 3, 0.7)), bus.on('road:take', (e) => impacts.take(e.at, e.rare)), bus.on('village:life', (e) => { if (e.what === 'gratte') impacts.scratch(e.at); }), bus.on('road:trail', (e) => tracks.trail(e.steps)),
    bus.on('gear:craft', (e) => { const maud = ctx.level().interactables.find((i) => i.id === 'enclume'); if (maud) { over.copy(maud.position); over.y += 1; impacts.forge(over, e.rarity === 'rare'); } }),
    bus.on('level:up', () => impacts.levelUp()),
    bus.on('unique:forged', () => impacts.unique()),
    bus.on('settings:changed', () => { kit.applySettings(); tele.applySettings(); }),
  ];

  return {
    update(dt) {
      kit.begin(dt);
      if (chief && !chief.alive) chief = null;
      if (chief && (emberIn -= dt) <= 0) {
        emberIn = chiefPhase > 1 ? 0.16 : 0.32;
        over.copy(chief.position); over.y += chief.height * 0.72;
        fires.burn(over, chief.radius * 0.8, 0.7);
      }
      if ((glintIn -= dt) <= 0) { glintIn = 0.32; const p = ctx.player().position; for (const i of ctx.level().interactables) if (!i.hidden && i.id.startsWith('butin:') && i.id !== 'butin:cache' && i.id !== 'butin:suie' && i.position.distanceToSquared(p) < 900) impacts.glint(i.position); }
      // L'escalier de la Fosse respire : quelques braises montent de sa porte.
      if ((pitIn -= dt) <= 0) { pitIn = 0.22; const l = ctx.level(), door = l.id === 'village' && l.interactables.find((i) => i.id === 'arene'); if (door && door.position.distanceToSquared(ctx.player().position) < 400) impacts.draught(door.position, 1); }
      gusts.update(dt); tracks.update(kit.clock); tele.update(); impacts.update(dt); fires.update(dt); melts.update(dt); burrows.update(dt); body.update(dt); blood.update(dt); weapon.update(dt); edges.update(dt);
      kit.end();
    },
    dress() { weapon.dress(); body.dress(); burrows.dress(); },
    clear() { chief = fallen = null; armed.length = 0; kit.clear(); tracks.clear(); gusts.clear(); tele.clear(); impacts.clear(); fires.clear(); burrows.clear(); body.clear(); blood.clear(); weapon.clear(); edges.clear(); },
    dispose() {
      for (const f of off) f();
      burrows.clear(); body.dispose(); tracks.dispose(); kit.dispose(); tele.dispose(); weapon.dispose(); edges.dispose();
    },
  };
}
