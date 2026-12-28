/** À pied : sur le chemin de la montagne, ou dans une arène au calme, avant et après la nuit. */
import type { FoeSystem, LevelId, RoadSpot } from '../core/types';
import { isNight } from '../core/route';
import { createRoadLife, type RoadLife } from '../game/road';
import { NOBODY, type GameHost, type GameMode, type RoadOrder } from './mode';

/** Secondes entre la chute et le réveil au village. */
const FALL = 2.6;
/** Écrans derrière lesquels la route continue, tant que personne ne menace. Un Sourd éveillé : tout écran la fige, comme la pause. */
const CALM: ReadonlySet<string> = new Set(['play', 'dialog', 'gear', 'journal', 'carnet', 'faits', 'maitrise']), ALERT: ReadonlySet<string> = new Set(['play']);

export class RoadMode implements GameMode<RoadOrder> {
  readonly id = 'route';
  get live(): ReadonlySet<string> { return this.out && this.life.awake ? ALERT : CALM; }
  private readonly life: RoadLife;
  /** Sur le chemin, et non dans une arène. */ private out = false;
  private armed = false; /** Secondes depuis la chute ; négatif : debout. */ private fallen = -1;
  constructor(private readonly host: GameHost) {
    const { ctx } = host;
    this.life = createRoadLife({ ctx, progress: host.progress, band: () => (host.band?.ready ? host.band : null), open: (d) => { host.lock.release(); host.ui.show('dialog', d); } });
    ctx.bus.on('interact:use', (e) => {
      if (host.phase !== 'route' || host.ui.screen !== 'play') return;
      if (e.id === 'feu') this.light(); else if (this.out && /^(passant|butin):/.test(e.id)) this.life.use(e.id as RoadSpot);
    });
    ctx.bus.on('player:death', () => { if (host.phase === 'route') this.fallen = 0; });
  }
  /** Ceux de la route. Leurs modèles arrivent avec le chemin : ils y sont donc dès le premier pas. */
  get foes(): FoeSystem { const { band } = this.host; return this.out && band?.ready ? band.foes : NOBODY; }
  /** On n'y vient qu'en marchant : le lieu est déjà là. */
  placeOf(): LevelId { return this.host.ctx.level().id; }

  enter({ from }: RoadOrder): void {
    const { host } = this, p = host.ctx.player();
    // Au bout d'une nuit tenue, plus rien ne menace : l'arme se range, la vie revient.
    if (from === null) { host.trek.dawned = true; p.renew(); }
    p.setCombat(false, true); host.phase = 'route'; this.armed = false; this.fallen = -1;
    // L'affichage d'abord : en changeant de lieu il s'efface, et ce que la route annonce en entrant doit rester à l'écran.
    host.ui.road?.(true); this.out = host.ctx.level().id === 'chemin'; if (this.out && from) this.life.enter(host.trek.goal, from);
    if (host.ui.screen !== 'play') host.ui.show('play');
  }
  leave(): void {
    if (this.out) { this.life.leave(); this.host.band?.tidy(); this.out = false; }
    this.host.ui.road?.(false);
  }
  step(dt: number, time: number): void {
    const { host, life } = this; if (!this.out) return;
    // Tombé en route : réveil au village, préparatifs gardés, aucune nuit comptée.
    if (this.fallen >= 0) { const was = this.fallen; this.fallen += dt; if (was < FALL && this.fallen >= FALL) void host.go('village', { back: host.trek.fought, onFoot: false }); }
    // Même quand il n'en reste aucun debout : c'est ce pas qui fait tomber le dernier, puis l'efface.
    const { foes } = this; if (foes !== NOBODY) { host.band!.quiet(true); foes.update(dt, time); }
    life.step(dt, time);
    if (life.awake !== this.armed) { this.armed = life.awake; host.ctx.player().setCombat(this.armed, true); }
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
