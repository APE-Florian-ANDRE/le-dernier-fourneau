/** Sur le chemin : Suie, le chien du village. Il suit une première fois pour qu'on lui dise quoi faire, puis il cherche ou il garde. */
import type { Vector3 } from 'three';
import { ORIGIN } from '../../core/route';
import type { Foe, RoadDog } from '../../core/types';
import { COLLAR, flairOf, SUIE, suieDue, type Suie } from '../suie';
import type { RoadHost } from '.';
import type { Guet } from './guet';
import type { Around } from './recits';

type At = readonly [x: number, z: number];
/** Au pied de Tobin, sous la lanterne du portail. */
export const HEEL: At = [10.4, 25];
/** Mètres et secondes. `greet` : il se lève. `walk` : chemin fait avant qu'il demande. `smell` : il file vers sa trouvaille ; `lose` : il y renonce pour l'instant. `dig` : il creuse. `reach` : il voit un Sourd debout ; `bite` : il le tient, `hold` secondes, puis souffle `rest`. `paws` : à pas légers, distance où ses pattes réveillent. */
export const DOG = { greet: 6, walk: 11, smell: 18, lose: 28, dig: 2.4, scratch: 0.5, reach: 16, bite: 0.95, hold: 2.6, rest: 4, paws: 2.6 } as const;

export class Compagnon {
  private mood: 'absent' | 'attend' | 'suit' | 'creuse' | 'assis' | 'tient' = 'absent';
  /** Il a fait assez de chemin pour demander. */ private asks = false; private t = 0; private tick = 0; private rest = 0; private told = false; private prey: Foe | null = null; private x = 0; private z = 0;
  constructor(private readonly host: RoadHost, private readonly around: Around, private readonly guets: readonly Guet[]) {}
  private get suie(): Suie | undefined { return this.host.progress.village.tale.suie; }
  private get dog(): RoadDog | undefined { return this.host.ctx.level().road?.dog; }
  private note(title: string, line: string, time: number): void { this.host.ctx.bus.emit('village:note', { title, line, time }); }
  private noise(what: 'chien' | 'gratte', at: Vector3): void { this.host.ctx.bus.emit('village:life', { what, at }); }
  /** Il gronde : personne ne dort près de lui. */ get growls(): boolean { return this.mood !== 'absent' && this.suie?.did === 1; }

  /** Ce soir, c'est lui la surprise. */ get comes(): boolean { return this.mood === 'attend'; }

  /** `out` : on quitte le village pour une nuit. `busy` : ce départ a déjà sa surprise. */
  enter(out: boolean, won: number, busy: boolean): void {
    const { suie: s, dog } = this, p = this.host.ctx.player().position, x = p.x - ORIGIN.chemin[0], z = p.z - ORIGIN.chemin[1];
    this.asks = this.told = false; this.prey = null; this.t = this.tick = this.rest = 0; this.x = p.x; this.z = p.z;
    if (s?.did === 0 || s?.did === 1) { this.mood = 'suit'; dog?.put([x + 1, z - Math.sign(z || 1) * 3.2]); dog?.go('suit'); }
    else if (out && !busy && suieDue(s, won)) { this.mood = 'attend'; dog?.put(HEEL); } else { this.mood = 'absent'; dog?.put(null); }
    this.around.show('butin:suie', null); this.train(); this.paint(false);
  }
  /** Ce que son pas et sa voix changent au sommeil des Sourds. */
  private train(): void { const { mood, suie } = this, did = mood === 'absent' ? undefined : suie?.did; for (const g of this.guets) { g.brush = did === 0 ? DOG.paws : null; g.bark = did === 1; } }
  private get flair() { return flairOf(this.host.progress.roadFate); }
  private paint(dug: boolean): void { const { at, what } = this.flair; for (const m of ['fer', 'cuir', 'resine'] as const) this.around.show(`butin:flair:${m}`, dug && m === what ? at : null); }

  step(dt: number): void {
    const { dog, mood, suie } = this; if (mood === 'absent' || !dog) return; const { ctx, progress } = this.host, p = ctx.player().position, d = Math.hypot(p.x - dog.at.x, p.z - dog.at.z);
    if (mood === 'attend') {
      if (d > DOG.greet) return; this.mood = 'suit'; this.x = p.x; this.z = p.z; dog.go('suit'); this.noise('chien', dog.at); this.note(SUIE.come, SUIE.comeLine, 6); return;
    }
    if (suie?.did === undefined) {
      if (!this.asks && Math.hypot(p.x - this.x, p.z - this.z) > DOG.walk && !this.around.awake()) { this.asks = true; this.around.show('butin:suie', [dog.at.x - ORIGIN.chemin[0], dog.at.z - ORIGIN.chemin[1]]); this.note(SUIE.wait, SUIE.waitLine, 7); }
      return;
    }
    if (suie.did === 1) { this.guard(dt, dog); return; } if (suie.did !== 0 || progress.looted('flair')) return;
    const { at } = this.flair, far = Math.hypot(p.x - ORIGIN.chemin[0] - at[0], p.z - ORIGIN.chemin[1] - at[1]);
    if (this.mood === 'suit') { if (far < DOG.smell && !this.around.awake()) { this.mood = 'creuse'; this.t = 0; dog.go('creuse', at); } return; }
    if (far > DOG.lose) { this.mood = 'suit'; dog.go('suit'); return; } if (this.mood !== 'creuse' || !dog.there) return;
    if (!this.told) { this.told = true; this.noise('chien', dog.at); this.note(SUIE.found, SUIE.foundLine, 5); }
    this.t += dt; if ((this.tick -= dt) <= 0) { this.tick = DOG.scratch; this.noise('gratte', dog.at); }
    if (this.t >= DOG.dig) { this.mood = 'assis'; dog.go('assis'); this.paint(true); }
  }
  /** Le Sourd debout le plus proche de lui ; il lui prend la jambe, le temps d'un coup ou deux. */
  private guard(dt: number, dog: RoadDog): void {
    this.rest -= dt; const free = (): void => { this.prey = null; this.mood = 'suit'; dog.go('suit'); };
    if (this.mood === 'tient') { const f = this.prey; if (!f?.alive || (this.t -= dt) <= 0) { this.rest = DOG.rest; free(); } else dog.go('tient', [f.position.x - ORIGIN.chemin[0], f.position.z - ORIGIN.chemin[1]]); return; }
    if (!this.around.awake()) { if (this.prey) free(); this.told = false; return; }
    if (this.prey && !this.prey.alive) free();
    if (!this.prey) { if (this.rest > 0) return; let best: number = DOG.reach; for (const f of this.host.ctx.foes().list) { const d = Math.hypot(f.position.x - dog.at.x, f.position.z - dog.at.z); if (f.alive && d < best) { best = d; this.prey = f; } } if (!this.prey) return; this.noise('chien', dog.at); }
    const f = this.prey, gap = Math.hypot(f.position.x - dog.at.x, f.position.z - dog.at.z); dog.go('tient', [f.position.x - ORIGIN.chemin[0], f.position.z - ORIGIN.chemin[1]]); if (gap > f.radius + DOG.bite) return;
    this.mood = 'tient'; this.t = DOG.hold; f.stagger(DOG.hold); this.host.ctx.bus.emit('foe:voice', { foe: f, what: 'pain' }); if (!this.told) { this.told = true; this.note(SUIE.hold, SUIE.holdLine, 4); }
  }
  /** Vrai si l'objet est à lui. */
  take(loot: string): boolean {
    const { host, around } = this;
    if (loot.startsWith('flair:')) { const { what, n } = this.flair; if (loot === `flair:${what}` && host.progress.takeMatter('flair', { [what]: n })) { around.took(`butin:${loot}`, false); this.mood = 'suit'; this.dog?.go('suit'); } return true; }
    if (loot !== 'suie') return false; if (around.awake() || !this.asks || this.suie?.did !== undefined) return true;
    host.open({ speaker: SUIE.title, text: [SUIE.ask, SUIE.seek, SUIE.guard, SUIE.home].join('\n'), choices: [...SUIE.choices], onChoice: (i) => {
      if ((i !== 0 && i !== 1 && i !== 2) || this.suie?.did !== undefined) return; const { progress, ctx } = host;
      progress.retell((t) => { if (t.suie) t.suie = { ...t.suie, did: i }; }); ctx.bus.emit('hero:gesture', { what: 'reach' }); around.show('butin:suie', null); around.say(SUIE.title, SUIE.reply[i]);
      if (i === 2) { progress.takeLoot('suie', 0, COLLAR); this.dog?.go('assis', HEEL); }
      this.train();
    } });
    return true;
  }
  leave(): void { this.mood = 'absent'; this.prey = null; this.train(); }
}
