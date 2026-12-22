/** Monde minimal pour les tests : terrain plat, héros factice, aucune dépendance au navigateur. */
import * as THREE from 'three';
import { vi } from 'vitest';
import { AssetLibrary } from '../src/core/assets';
import { EventBus } from '../src/core/events';
import { mulberry32 } from '../src/core/math';
import type { Ctx, Foe, FoeKind, FoeSystem, HeroStats, Level, OutgoingHit, PlayerSystem, RunState } from '../src/core/types';
import { HERO_BASE } from '../src/game/balance';
import { defaultSettings, type Store } from '../src/game/profile';

export class MemoryStore implements Store {
  readonly data = new Map<string, string>();
  getItem(k: string): string | null { return this.data.get(k) ?? null; }
  setItem(k: string, v: string): void { this.data.set(k, v); }
}

export function flatLevel(half = 22): Level {
  return {
    id: 'forge', group: new THREE.Group(), spawn: { position: new THREE.Vector3(), yaw: 0 },
    gates: { col: [new THREE.Vector3(0, 0, 18), new THREE.Vector3(3, 0, 18)], galerie: [new THREE.Vector3(0, 0, -18)], corniche: [new THREE.Vector3(18, 0, 0)] },
    interactables: [], heightAt: () => 0, surfaceAt: () => 'stone',
    resolve(p) { p.x = Math.max(-half, Math.min(half, p.x)); p.z = Math.max(-half, Math.min(half, p.z)); },
    steer: (a, b, out) => { out.subVectors(b, a).setY(0); return out.lengthSq() > 1e-8 ? out.normalize() : out; },
    lineOfSight: () => true, setDawn: () => undefined, update: () => undefined, dispose: () => undefined,
  };
}

export class FakeFoe implements Foe {
  static next = 1;
  readonly id = FakeFoe.next++; readonly radius = 0.4; readonly height = 1.8; alive = true; readonly hits: OutgoingHit[] = [];
  readonly position: THREE.Vector3;
  hp: number;
  constructor(private readonly bus: EventBus, x: number, z: number, readonly maxHp = 1e5, readonly kind: FoeKind = 'rodeur') { this.position = new THREE.Vector3(x, 0, z); this.hp = maxHp; }
  takeHit(h: OutgoingHit): number {
    const d = Math.min(this.hp, h.amount); this.hp -= d; this.hits.push(h);
    if (this.hp <= 0 && this.alive) { this.alive = false; this.bus.emit('foe:death', { foe: this, point: h.point }); }
    return d;
  }
  stagger(): void { /* sans objet */ }
}

export interface World { ctx: Ctx; foes: FakeFoe[]; heal: ReturnType<typeof vi.fn>; hero: { hp: number; alive: boolean }; setStats(fn: () => HeroStats): void }

export function fakeWorld(seed = 1): World {
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  const bus = new EventBus(); const level = flatLevel(); const foes: FakeFoe[] = [];
  let stats = (): HeroStats => HERO_BASE.brenna as HeroStats;
  const heal = vi.fn();
  const player = { position: new THREE.Vector3(), yaw: 0, pitch: 0, hp: 100, stamina: 100, alive: true, heal } as unknown as PlayerSystem;
  const system = { list: foes, aliveCount: () => foes.filter((f) => f.alive).length } as unknown as FoeSystem;
  const ctx: Ctx = {
    scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(), bus, assets: new AssetLibrary(), settings: defaultSettings(),
    level: () => level, player: () => player, foes: () => system, stats: () => stats(), rng: mulberry32(seed),
  };
  return { ctx, foes, heal, hero: player, setStats: (fn) => { stats = fn; } };
}

export const makeRun = (o: Partial<RunState> = {}): RunState => ({
  level: 1, xp: 0, xpNext: 4, gold: 0, kills: 0, time: 0, weapons: [{ id: 'arme_heros', level: 1, cooldown01: 0 }], gifts: [], rerolls: 2, banishes: 1, ...o,
});
