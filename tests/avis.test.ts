/** Avis et préparatifs d'une nuit à l'autre : rien ne se bloque, rien ne se gagne en entrant puis en sortant. */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { DOOR_GIFT, giftDoor } from '../src/game/errands';
import { VIGIL } from '../src/game/challenge';
import { createGameProgress } from '../src/game/progress';
import { VillageTalk } from '../src/game/village';
import type { Ui } from '../src/core/types';
import { FakeFoe, fakeWorld, MemoryStore } from './aide';

function setup() {
  const { ctx, hero } = fakeWorld(), store = new MemoryStore(), p = createGameProgress(ctx, store);
  // Tirage toujours favorable à un événement.
  ctx.rng = () => 0;
  const kill = (n: number): void => { for (let i = 0; i < n; i++) ctx.bus.emit('foe:death', { foe: new FakeFoe(ctx.bus, 0, 0), point: new THREE.Vector3() }); };
  const hurt = (result: 'dodged' | 'parried'): void => { ctx.bus.emit('player:hurt', { amount: 0, from: new THREE.Vector3(), dir: 'left', result }); };
  return { ctx, store, p, kill, hurt, hero };
}

describe('préparatifs et retours', () => {
  it('recharger la page en pleine nuit ne bloque ni puits, ni foyer, ni enclume', () => {
    const { ctx, store, p } = setup(); p.prepare('puits'); p.prepare('foyer'); p.sharpen(1); p.startRun('brenna');
    const again = createGameProgress(ctx, store); expect(again.village.boons).toEqual([]);
    expect(again.prepare('puits')).toBe(true); expect(again.prepare('foyer')).toBe(true); expect(again.sharpen(3)).toBe('fil3');
  });
  it('nuit abandonnée : ni second cadeau, ni événement, mais le puits ressert', () => {
    const { p, kill } = setup(); p.profile.nightsWon = 1;
    const { turn } = p.village, door = giftDoor(turn); expect(p.knock(door).gold).toBe(DOOR_GIFT); p.prepare('puits');
    for (const n of [0, 9]) {
      p.startRun('brenna'); kill(n); p.endRun(false, 1); p.rollVillageEvent();
      expect(p.village.turn).toBe(turn); expect(p.villageEvent()).toBeNull(); expect(p.knock(door).gold).toBe(0); expect(p.prepare('puits')).toBe(true);
    }
  });
  it('défaite à dix Sourds ou victoire : un vrai retour', () => {
    for (const [won, n] of [[false, 10], [true, 0]] as const) {
      const { p, kill } = setup(); p.profile.nightsWon = 1; p.knock(giftDoor(p.village.turn));
      p.startRun('brenna'); kill(n); p.endRun(won, 1); expect(p.village.turn).toBe(1); expect(p.village.used).toEqual([]);
      p.rollVillageEvent(); expect(p.villageEvent()).not.toBeNull(); expect(p.knock(giftDoor(1)).gold).toBe(DOOR_GIFT);
    }
  });
});

describe('retenter la nuit perdue', () => {
  /** Tout préparer, partir, puis finir la nuit : mort, victoire ou départ. */
  const lose = (o: { won?: boolean; alive?: boolean; night?: number; kills?: number } = {}) => {
    const s = setup(), { p, hero, kill } = s, bare = { ...p.stats() }; p.prepare('puits'); p.prepare('foyer'); p.sharpen(3); (p.village as { blessed: boolean }).blessed = true;
    p.startRun('brenna'); const ready = { ...p.stats() }; expect(ready.maxHp).toBe(bare.maxHp + 21); kill(o.kills ?? 0);
    const end = (won = o.won ?? false, night = o.night ?? 1) => { hero.alive = o.alive ?? false; const r = p.endRun(won, night); hero.alive = true; return r; };
    return { ...s, bare, ready, end, first: end() };
  };
  it('reprise immédiate : les mêmes préparatifs, autant de fois qu’on retombe', () => {
    const { p, ready, bare, end, first, store } = lose(); expect(first.prepared).toBe(true); expect(p.stats()).toEqual(bare); expect(store.getItem('fourneau.v1')).not.toMatch(/fil3|"blessed":true/);
    for (let i = 0; i < 2; i++) { p.startRun('brenna'); expect(p.stats()).toEqual(ready); expect(end().prepared).toBe(true); }
    p.startRun('brenna'); expect(end(true).prepared).toBeUndefined(); p.startRun('brenna'); expect(p.stats()).toEqual(bare);
  });
  it('rentrer au village, changer de héros ou effacer la partie : tout est oublié', () => {
    const talk = (s: ReturnType<typeof lose>) => new VillageTalk(s.ctx, s.p, { show: () => undefined } as unknown as Ui, () => undefined, () => undefined);
    for (const back of [(s) => s.p.rollVillageEvent(), (s) => talk(s).tidy(), (s) => s.p.setHero('brenna'), (s) => s.p.resetProfile()] as ((s: ReturnType<typeof lose>) => void)[]) { const s = lose(); back(s); s.p.startRun('brenna'); expect(s.p.stats()).toEqual(s.bare); expect(s.end().prepared).toBeUndefined(); }
  });
  it('victoire, veille et départ volontaire après dix Sourds ne gardent rien', () => {
    for (const o of [{ won: true }, { night: VIGIL }, { alive: true, kills: 10 }]) { const s = lose(o); expect(s.first.prepared).toBeUndefined(); s.p.startRun('brenna'); expect(s.p.stats()).toEqual(s.bare); }
  });
  it('départ volontaire avant dix Sourds : la cotte reste au village, les autres préparatifs se refont', () => {
    const s = lose({ alive: true, kills: 9 }), { p, bare } = s; expect(s.first.prepared).toBeUndefined(); expect(p.village.blessed).toBe(true); expect(p.village.boons).toEqual([]);
    expect(p.prepare('puits')).toBe(true); expect(p.prepare('foyer')).toBe(true); expect(p.sharpen(3)).toBe('fil3'); p.startRun('brenna'); expect(p.stats()).toEqual(s.ready); expect(p.stats().maxHp).toBe(bare.maxHp + 21);
  });
  it('un nouveau passage au puits ne s’ajoute pas aux anciens préparatifs', () => {
    for (const home of [true, false]) { const { p, bare } = lose(); if (home) p.rollVillageEvent(); expect(p.prepare('puits')).toBe(true); p.startRun('brenna'); expect(p.stats()).toMatchObject({ maxStamina: bare.maxStamina + 8, maxHp: bare.maxHp, damage: bare.damage }); }
  });
});

describe('avancement de l’avis', () => {
  it('une esquive compte une fois, même si elle évite deux coups', () => {
    const { ctx, p, hurt } = setup(); p.accept('esquives'); p.startRun('brenna');
    ctx.bus.emit('player:dodge', { way: 'cote' }); hurt('dodged'); hurt('dodged'); expect(p.pledge?.()).toBe('Avis : esquiver 8 fois, 1 sur 8');
    for (let i = 0; i < 6; i++) ctx.bus.emit('player:dodge', { way: 'cote' }); expect(p.endRun(true, 1).contract).toMatchObject({ done: false });
  });
  it('se lit pendant la nuit seulement', () => {
    const { ctx, p, hurt } = setup(); p.startRun('brenna'); expect(p.pledge?.()).toBeNull(); p.endRun(false, 1);
    p.accept('parades'); expect(p.pledge?.()).toBeNull(); p.startRun('brenna');
    for (let i = 0; i < 3; i++) hurt('parried'); expect(p.pledge?.()).toBe('Avis : parer 5 attaques, 3 sur 5');
    for (let i = 0; i < 4; i++) hurt('parried'); expect(p.pledge?.()).toMatch(/5 sur 5$/);
    p.endRun(false, 1); expect(p.pledge?.()).toBeNull();
    p.accept('souffle'); p.startRun('brenna'); ctx.bus.emit('player:exhausted', {}); expect(p.pledge?.()).toMatch(/tenu jusqu’ici$/);
    ctx.bus.emit('player:exhausted', {}); expect(p.pledge?.()).toMatch(/manqué$/);
  });
});
