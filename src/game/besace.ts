/** La besace du veilleur et sa lampe, pendant une nuit (`sac.ts` en tient les règles). Tout se joue au répit, à la touche d'action ; la lampe, elle, répond toute seule à qui revient au feu à bout de forces. */
import * as THREE from 'three';
import { isNight, ORIGIN } from '../core/route';
import type { Ctx, Interactable, NightPlace } from '../core/types';
import { taper } from '../world/build/meche';
import { LAMP, PACK, PACK_AT, PACK_SAID } from './sac';

/** Ce que la partie en sait. */
export interface PackBook { packed(night: number): boolean; burden(on: boolean): void; unseal(): void; forsake(): void; readonly lamplit: boolean }

export class Besace {
  private mood: 'absente' | 'attend' | 'posee' | 'portee' = 'absente'; private readonly off: (() => void)[] = []; private readonly mine: Interactable[] = [];
  private bag: THREE.Object3D | null = null; private lamp: THREE.Object3D | null = null; private feu: Interactable | null = null; private last = 0; private wave = false; private armed = false; private flame: ReturnType<typeof taper> | null = null; /** Où elle brille. */ private readonly at = new THREE.Vector3();
  constructor(private readonly ctx: Ctx, private readonly book: PackBook) {}
  /** Sur le dos du héros. */ get carried(): boolean { return this.mood === 'portee'; }

  /** `fresh` : une nuit neuve ; d'un feu d'expédition à l'autre, la lampe ne sert qu'une fois. */
  start(night: number, fresh: boolean): void {
    this.stop(); const { ctx } = this, { bus } = ctx, level = ctx.level(); this.feu = level.interactables.find((i) => i.id === 'feu') ?? null; if (fresh) this.armed = this.book.lamplit;
    if (this.armed && this.feu) this.plant(this.feu.position);
    if (this.armed) this.off.push(bus.on('wave:start', () => { this.wave = true; }), bus.on('boss:start', () => { this.wave = true; }), bus.on('wave:end', () => { this.wave = false; }), bus.on('night:dawn', () => { this.wave = false; }));
    if (!isNight(level.id) || !this.book.packed(night)) return; this.mood = 'attend';
    this.off.push(
      bus.on('wave:start', (e) => { this.last = e.total - 1; if (this.mood === 'posee') { this.clear(); this.mood = 'absente'; this.book.forsake(); this.say(PACK_SAID.left, PACK_SAID.leftLine); } }),
      bus.on('wave:end', (e) => { if (this.mood === 'attend' && e.index >= PACK.from && e.index < this.last) this.lay(level.id as NightPlace); }),
      bus.on('interact:use', (e) => { if (e.id === 'butin:besace') this.take(); else if (e.id === 'veilleur:cachet') this.open(); }), bus.on('night:dawn', () => this.clear()));
  }
  stop(): void {
    for (const f of this.off) f(); this.off.length = 0; this.clear(); this.flame?.dispose(); this.flame = null; this.lamp?.removeFromParent(); this.lamp = null; this.feu = null; this.mood = 'absente'; this.wave = false;
  }
  step(): void {
    if (!this.lamp || !this.armed) return; const { ctx } = this; if (!this.wave || !this.feu) return;
    const hero = ctx.player(), at = this.feu.position; if (!hero.alive || hero.hp >= ctx.stats().maxHp * LAMP.low || Math.hypot(hero.position.x - at.x, hero.position.z - at.z) > LAMP.near) return;
    let n = 0; const { list } = ctx.foes(); for (let i = 0; i < list.length; i++) if (list[i]!.alive && this.lit(list[i]!.position)) n++; if (n >= LAMP.crowd) this.flare();
  }
  private lit(p: THREE.Vector3): boolean { const { at } = this; return Math.hypot(p.x - at.x, p.z - at.z) < LAMP.radius; }
  private flare(): void {
    this.armed = false; const { ctx, at } = this, { list } = ctx.foes(); this.flame?.dispose(); this.flame = null; ctx.bus.emit('night:lamp', { at: at.clone(), radius: LAMP.radius }); this.say(PACK_SAID.lamp, PACK_SAID.lampLine);
    for (let i = list.length - 1; i >= 0; i--) {
      const f = list[i]!; if (!f.alive || !this.lit(f.position)) continue; const push = f.position.clone().sub(at).setY(0); if (push.lengthSq() < 1e-4) push.set(1, 0, 0);
      f.takeHit({ amount: 1, dir: 'up', kind: 'area', source: 'arsenal', point: f.position.clone().setY(f.position.y + f.height * 0.6), push: push.setLength(LAMP.push), fear: LAMP.fear });
    }
  }
  /** Contre le feu, du côté d'où l'on arrive, hors des pierres. */
  private plant(fire: THREE.Vector3): void {
    const { ctx } = this, level = ctx.level(), p = level.spawn.position.clone().sub(fire).setY(0); if (p.lengthSq() < 1e-4) p.set(0, 0, 1); p.setLength(1.2).applyAxisAngle(new THREE.Vector3(0, 1, 0), 1.1).add(fire); level.resolve(p, 0.3); p.y = level.heightAt(p.x, p.z);
    const { root } = ctx.assets.spawn('p_lampe_guet'); root.position.copy(p); root.rotation.y = 0.7; this.flame = taper(); root.add(this.flame.root); ctx.scene.add(root); this.lamp = root; root.updateMatrixWorld(true); this.at.set(0, 0.79, 0.17).applyMatrix4(root.matrixWorld);
  }
  private lay(place: NightPlace): void {
    const { ctx } = this, level = ctx.level(), [x, z] = PACK_AT[place], [ox, oz] = ORIGIN[place], at = new THREE.Vector3(ox + x, level.heightAt(ox + x, oz + z), oz + z);
    const { root } = ctx.assets.spawn('p_besace'); root.position.copy(at); if (this.feu) root.rotation.y = Math.atan2(this.feu.position.x - at.x, this.feu.position.z - at.z); ctx.scene.add(root); this.bag = root;
    this.offer({ id: 'butin:besace', label: PACK_SAID.take, position: at, radius: PACK.reach, repos: true }); this.mood = 'posee'; this.say(PACK_SAID.title, PACK_SAID.seen);
  }
  private take(): void {
    if (this.mood !== 'posee') return; const { ctx, feu } = this, at = this.bag!.position.clone(); this.clear(); this.mood = 'portee'; this.book.burden(true);
    ctx.bus.emit('road:take', { at, rare: true }); ctx.bus.emit('hero:gesture', { what: 'reach' }); this.say(PACK_SAID.got, PACK_SAID.gotLine);
    if (feu) this.offer({ id: 'veilleur:cachet', label: PACK_SAID.open, position: feu.position.clone(), radius: feu.radius, repos: true });
  }
  private open(): void {
    if (this.mood !== 'portee') return; const { ctx } = this, hero = ctx.player(), max = ctx.stats().maxHp; this.clear(); this.mood = 'absente'; this.book.burden(false); this.book.unseal();
    hero.heal(max * PACK.heal); ctx.bus.emit('hero:gesture', { what: 'reach' }); ctx.bus.emit('road:take', { at: hero.position.clone(), rare: false }); this.say(PACK_SAID.opened, PACK_SAID.openedLine);
  }
  private offer(i: Interactable): void { this.mine.push(i); this.ctx.level().interactables.push(i); }
  /** Range la besace et ses invites. */
  private clear(): void {
    const { interactables } = this.ctx.level(); for (const i of this.mine) { const n = interactables.indexOf(i); if (n >= 0) interactables.splice(n, 1); } this.mine.length = 0; this.bag?.removeFromParent(); this.bag = null;
  }
  private say(title: string, line: string): void { this.ctx.bus.emit('village:note', { title, line, time: 6 }); }
}
