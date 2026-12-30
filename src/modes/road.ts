/** À pied : sur le chemin de la montagne, ou dans une arène au calme, avant et après la nuit. */
import { armsOf } from '../core/looks';
import type { FoeSystem, HeroId, LevelId, NightSpec, RoadSpot } from '../core/types';
import { isNight, ORIGIN } from '../core/route';
import { haltLine, HALT_SCRAP, HALTS, haltTitle } from '../game/expedition';
import { MATTERS } from '../game/matter';
import { restOf } from '../game/fireside';
import { PLACE_WORKS, SITE, YARD, yardText, mayBuild } from '../game/ouvrages';
import { wornLook } from '../game/looks';
import { createRoadLife, type RoadLife } from '../game/road';
import { NOBODY, type GameHost, type GameMode, type RoadOrder } from './mode';

/** Secondes entre la chute et le moment où l'on se relève ; le voile cache le redressement, jamais un voyage. */
const FALL = 2.6, VEIL = 0.4;
/** Part de vie en se relevant, pendant une expédition : tomber n'y soigne pas. */
const FALLEN = 0.35;
/** Écrans derrière lesquels la route continue, tant que personne ne menace. Un Sourd éveillé : tout écran la fige, comme la pause. */
const CALM: ReadonlySet<string> = new Set(['play', 'dialog', 'gear', 'journal', 'carnet', 'faits', 'maitrise']), ALERT: ReadonlySet<string> = new Set(['play']);

export class RoadMode implements GameMode<RoadOrder> {
  readonly id = 'route';
  get live(): ReadonlySet<string> { return this.out && this.life.awake ? ALERT : CALM; }
  private readonly life: RoadLife;
  /** Sur le chemin, et non dans une arène. */ private out = false;
  private armed = false; private swapping = false; /** Secondes depuis la chute ; négatif : debout. */ private fallen = -1;
  constructor(private readonly host: GameHost) {
    const { ctx } = host;
    this.life = createRoadLife({ ctx, progress: host.progress, band: () => (host.band?.ready ? host.band : null), open: (d) => { host.lock.release(); host.ui.show('dialog', d); }, swap: (who, at, then) => { void this.swap(who, at, then); } });
    ctx.bus.on('interact:use', (e) => {
      if (host.phase !== 'route' || host.ui.screen !== 'play') return;
      if (e.id === 'feu') this.light(); else if (e.id === SITE) this.site(); else if (this.out && /^(passant|butin):/.test(e.id)) this.life.use(e.id as RoadSpot);
    });
    ctx.bus.on('player:death', () => { if (host.phase === 'route') this.fallen = 0; });
  }
  /** Ceux de la route. Leurs modèles arrivent avec le chemin : ils y sont donc dès le premier pas. */
  get foes(): FoeSystem { const { band } = this.host; return this.out && band?.ready ? band.foes : NOBODY; }
  /** On n'y vient qu'en marchant : le lieu est déjà là. */
  placeOf(): LevelId { return this.host.ctx.level().id; }

  enter({ from, lost, halt, drill }: RoadOrder): void {
    const { host } = this, p = host.ctx.player();
    // Au bout d'une nuit tenue, plus rien ne menace : l'arme se range, la vie revient.
    if (from === null) { host.trek.dawned = !lost; if (lost) { p.teleport(p.position.clone(), p.yaw); host.ctx.level().setWatch?.(0); } p.renew(!!halt); }
    p.setCombat(false, true); host.phase = 'route'; this.armed = false; this.fallen = -1;
    // L'affichage d'abord : en changeant de lieu il s'efface, et ce que la route annonce en entrant doit rester à l'écran.
    host.ui.road?.(true); this.out = host.ctx.level().id === 'chemin'; if (this.out && from) this.life.enter(host.trek.goal, from);
    if (host.ui.screen !== 'play') host.ui.show('play');
    if (halt) this.rest(halt);
    if (drill) { host.ctx.bus.emit('village:note', { title: 'L’exercice est fini', line: 'La grille est levée. Redescendez au village quand vous voulez.', time: 6 }); return; }
    if (!lost) return; const { last } = host.trek, vigil = !!last?.next;
    host.ctx.bus.emit('village:note', { title: vigil ? 'La veille est finie' : 'La nuit est perdue', line: vigil || last?.daily ? 'La grille est levée. Redescendez au village quand vous voulez.' : 'Ravivez le feu pour la retenter, ou redescendez au village par la grille.', time: 6 });
  }
  leave(): void {
    if (this.out) { this.life.leave(); this.host.band?.tidy(); this.out = false; }
    this.host.ui.road?.(false);
  }
  step(dt: number, time: number): void {
    const { host, life } = this; if (!this.out) return;
    // Tombé en route : on se relève là où l'on est tombé, plus léger, et les Sourds sont partis. Aucune nuit comptée.
    if (this.fallen >= 0) {
      const was = this.fallen, { overlay, ctx } = host; this.fallen += dt;
      if (was < FALL - VEIL && this.fallen >= FALL - VEIL) overlay.fade(true);
      if (was < FALL && this.fallen >= FALL) { this.fallen = -1; host.band?.tidy(); life.spared(); const p = ctx.player(); p.teleport(p.position.clone(), p.yaw); p.renew(); if (host.progress.trip) { p.hp = Math.ceil(p.hp * FALLEN); p.renew(true); } overlay.fade(false); }
    }
    // Même quand il n'en reste aucun debout : c'est ce pas qui fait tomber le dernier, puis l'efface.
    const { foes } = this; if (foes !== NOBODY) { host.band!.quiet(true); foes.update(dt, time); }
    life.step(dt, time);
    if (life.awake !== this.armed) { this.armed = life.awake; host.ctx.player().setCombat(this.armed, true); }
  }
  /** D'un héros à l'autre : le voile tombe, on ouvre les yeux à sa place, tourné vers celui que l'on était. */
  private async swap(who: HeroId, [x, z]: readonly [x: number, z: number], then: (left: readonly [x: number, z: number]) => void): Promise<void> {
    const { host } = this, { ctx, progress, overlay } = host, look = wornLook(progress.profile, who); if (this.swapping) return; this.swapping = true; overlay.fade(true);
    try {
      await Promise.all([new Promise((r) => { setTimeout(r, VEIL * 1000); }), look && ctx.assets.wear(armsOf(who), look)]);
      // Entre-temps, un Sourd a pu s'éveiller, ou le joueur s'en aller.
      if (host.phase !== 'route' || !this.out || this.life.awake || this.fallen >= 0 || progress.relay !== who || !progress.handOver()) return;
      const p = ctx.player(), [ox, oz] = ORIGIN.chemin, was = p.position.clone(), to = was.clone().set(x + ox, 0, z + oz); to.y = ctx.level().heightAt(to.x, to.z);
      p.setHero(who, look); p.teleport(to, Math.atan2(to.x - was.x, to.z - was.z)); p.setCombat(false, true); then([was.x - ox, was.z - oz]);
    } finally { this.swapping = false; overlay.fade(false); }
  }
  /** Entre deux feux : une chose, une seule, puis l'on repart. */
  private rest(next: NightSpec): void {
    const { host } = this, { ctx, progress } = host, heat = progress.trip?.heat ?? 1;
    host.lock.release();
    host.ui.show('dialog', { speaker: haltTitle(progress.trip?.held ?? 1), text: haltLine(heat), must: true, choices: HALTS.map((o) => o.choice), onChoice: (i: number) => {
      const { id, said } = HALTS[i]!;
      if (id === 'repos') ctx.player().heal(progress.stats().maxHp * restOf(heat)); else if (id === 'gestes') progress.study(); else progress.scavenge(HALT_SCRAP);
      ctx.bus.emit('village:note', { title: next.name, line: said, time: 5 });
    } });
  }
  /** Le bois de Brémond : un ouvrage, un seul, et il reste. Le voile couvre le travail. */
  private site(): void {
    const { host } = this, { ctx, progress, overlay } = host, { id } = ctx.level(), won = progress.profile.nightsWon; if (!isNight(id) || this.swapping) return;
    const two = PLACE_WORKS[id], ready = mayBuild(id, won); host.lock.release();
    host.ui.show('dialog', { speaker: YARD.title, text: yardText(id, won), ...(ready && { choices: [...two.map((w) => w.name), YARD.later], onChoice: (i: number) => {
      const w = two[i]; if (!w) return;
      const { matter } = progress.profile; if (MATTERS.some((m) => matter[m] < (w.need[m] ?? 0))) { ctx.bus.emit('village:note', { title: YARD.short, line: YARD.shortLine, time: 5 }); return; }
      this.swapping = true; overlay.fade(true);
      setTimeout(() => {
        this.swapping = false; overlay.fade(false); if (host.phase !== 'route' || ctx.level().id !== id || !progress.raise(id, i === 0 ? 0 : 1)) return;
        ctx.bus.emit('village:note', { title: w.name, line: w.done, time: 6 });
      }, VEIL * 1000);
    } }) });
  }
  mood(): 'calm' { return 'calm'; }

  key(code: string): void {
    const { ui, lock } = this.host;
    if (code !== 'KeyJ') return;
    if (ui.screen === 'journal') this.host.closePanel();
    else if (ui.screen === 'play') { lock.release(); ui.show('journal'); }
  }
  /** Le feu de veille lance la nuit : la grille tombe au même instant. */
  private light(): void {
    const { host } = this, { id } = host.ctx.level(), spec = isNight(id) && !host.trek.dawned ? host.trek.specAt(id) : null;
    if (spec) host.slip('night', { spec, onFoot: true });
  }
}
