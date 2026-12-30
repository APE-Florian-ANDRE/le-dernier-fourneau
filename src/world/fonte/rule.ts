/** Règle de la Cour des Moules : un coup lourd fend un plancher, le suivant le rompt après 1,2 s de craquements. Rompu, il l'est jusqu'à l'aube.
 * Aucun dégât, aucune poussée : le sol s'ouvre, la gravité fait le reste, une pente ramène dans la cour. */
import type * as THREE from 'three';
import type { GameEvents } from '../../core/events';
import type { FoeKind } from '../../core/types';
import { PLAIN, tuned } from '../../core/works';
import type { ArenaPlan } from '../build/arena-plan';

/** État d'un plancher, tel que le décor le reçoit. */
export const WHOLE = 0, SPLIT = 1, GIVING = 2, BROKEN = 3;
/** Secondes entre le second coup et la rupture, et instants des craquements. */
export const DELAY = 1.2; const CREAKS = [0.45, 0.85] as const;
/** Mètres d'écart admis entre un cercle annoncé et son choc, puis entre un choc et le sol. */
const SAME = 0.8, FLUSH = 0.12;
/** Secondes d'écart admises entre la fin d'une annonce et son choc ; secondes laissées au Coup d'enclume pour toucher le sol. */
const LATE = 0.5, ANVIL = 0.9;

interface Ring { owner: number; x: number; z: number; /** Heure du choc ; -1 : annonce éteinte. */ due: number }

/** Mètres du héros sous lesquels un Sourd marche droit sur lui, sans demander son chemin ; un peu plus, pour le prendre avant. */
const NEAR = 6.5;
/** `centres` : milieu de chaque plancher ; `ramps` : le haut et le pied de sa pente ; `on` : ce point porte-t-il sur le bois du plancher `i` ? */
export const floorRule = (centres: readonly (readonly [number, number])[], ramps: readonly (readonly [number, number, number, number])[], on: (i: number, x: number, z: number) => boolean): ArenaPlan['rule'] => (ctx, h) => {
  const zero = h.world(0, 0, 0), mids = centres.map(([x, z]) => h.world(x, z, 0)), tops = ramps.map(([x, z]) => h.world(x, z, 0)), feet = ramps.map(([, , x, z]) => h.world(x, z, 0)), state = centres.map(() => WHOLE), left = centres.map(() => 0), creaks = centres.map(() => 0), blows = centres.map(() => 0);
  // Réserve fixe : rien ne s'alloue pendant le combat.
  const rings: Ring[] = Array.from({ length: 12 }, () => ({ owner: -1, x: 0, z: 0, due: -1 })), off: (() => void)[] = [];
  let clock = 0, next = 0, anvil = -1, told = false, by = PLAIN.fonte;

  const open = (i: number): void => {
    state[i] = BROKEN; let grid = 0; for (let n = 0; n < state.length; n++) if (state[n] === BROKEN) grid |= 1 << n;
    h.grid(grid); h.on(`plancher${i}`, BROKEN); h.act('plancher', mids[i]!, 1);
    // Un corps à cheval sur le bord revient tout de suite du côté de son centre : ensuite, plus rien ne le déplace.
    const level = ctx.level(), hero = ctx.player(), { list } = ctx.foes(); level.resolve(hero.position, 0.36);
    for (let n = 0; n < list.length; n++) if (list[n]!.alive) level.resolve(list[n]!.position, list[n]!.radius);
  };
  const heavy = (x: number, z: number): void => {
    for (let i = 0; i < centres.length; i++) {
      if (state[i]! >= GIVING || !on(i, x, z)) continue;
      const at = h.world(x, z, 0);
      const n = blows[i] = blows[i]! + 1, last = n >= by.blows;
      if (state[i] === WHOLE) {
        state[i] = SPLIT; h.on(`fente${i}x`, x - centres[i]![0]); h.on(`fente${i}z`, z - centres[i]![1]); h.on(`plancher${i}`, SPLIT);
        if (!told) { told = true; h.say('Le plancher', last ? 'Le bois cède au premier bloc.' : by.blows > 2 ? 'Le bois a fendu. Encore deux blocs et il cède.' : 'Le bois a fendu. Encore un bloc et il cède.'); }
      }
      if (last) { state[i] = GIVING; left[i] = DELAY; creaks[i] = 0; h.on(`plancher${i}`, GIVING); }
      h.act('plancher', at, 0); return;
    }
  };
  const clang = ({ point }: GameEvents['world:clang']): void => {
    // Une garde ou une plaque sonne à hauteur d'homme ; un bloc et un marteau frappent le sol.
    if (Math.abs(point.y - ctx.level().heightAt(point.x, point.z)) > FLUSH) return;
    const x = point.x - zero.x, z = point.z - zero.z;
    for (const r of rings) if (r.due >= 0 && Math.abs(clock - r.due) < LATE && Math.hypot(r.x - x, r.z - z) <= SAME) { r.due = -1; heavy(x, z); return; }
    if (anvil >= 0 && clock - anvil < ANVIL && Math.hypot(point.x - ctx.player().position.x, point.z - ctx.player().position.z) < 1.6) { anvil = -1; heavy(x, z); }
  };
  /** Le héros en haut et lui en bas, ou l'inverse : la paroi les sépare, la pente les réunit. Sans cela il la pousserait du front. */
  const lure = (kind: FoeKind, p: THREE.Vector3): THREE.Vector3 | null => {
    const hero = ctx.player().position;
    for (let i = 0; i < centres.length; i++) {
      if (state[i] !== BROKEN) continue;
      const low = on(i, p.x - zero.x, p.z - zero.z); if (low === on(i, hero.x - zero.x, hero.z - zero.z)) continue;
      if (low) return tops[i]!;
      if (kind !== 'arbaletrier' && Math.hypot(hero.x - p.x, hero.z - p.z) < NEAR) return feet[i]!;
    }
    return null;
  };
  const listen = (): void => {
    off.push(
      ctx.bus.on('telegraph', (e) => { if (e.shape !== 'circle') return; const r = rings[next]!; next = (next + 1) % rings.length; r.owner = e.ownerId; r.x = e.at.x - zero.x; r.z = e.at.z - zero.z; r.due = clock + e.time; }),
      ctx.bus.on('telegraph:cancel', (e) => { for (const r of rings) if (r.owner === e.ownerId) r.due = -1; }),
      ctx.bus.on('player:skill', () => { const s = ctx.stats(); if ((s.skill ?? s.hero) === 'oric') anvil = clock; }),
      ctx.bus.on('world:clang', clang),
    );
  };
  const stop = (): void => {
    for (const f of off) f(); off.length = 0; anvil = -1; for (const r of rings) r.due = -1;
    for (let i = 0; i < centres.length; i++) { state[i] = WHOLE; left[i] = blows[i] = 0; h.on(`plancher${i}`, WHOLE); }
    h.grid(0);
  };
  return {
    rule: {
      start: () => { stop(); by = tuned(ctx, 'fonte'); listen(); }, stop, lure,
      step: (dt) => {
        clock += dt;
        for (let i = 0; i < centres.length; i++) {
          if (state[i] !== GIVING) continue;
          left[i]! -= dt; const c = creaks[i]!;
          if (c < CREAKS.length && DELAY - left[i]! >= CREAKS[c]!) { creaks[i] = c + 1; h.act('plancher', mids[i]!, 0); }
          if (left[i]! <= 0) open(i);
        }
      },
    },
    targets: [],
  };
};
