/** Gestes d'occasion, sur les vrais modèles : morts, mise à mort, entrées, métiers et saluts ; et le repli quand un clip manque. */
import { isChief } from '../src/core/chief';
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import type { Ctx, FoeClip, FoeKind, NpcClip, OutgoingHit } from '../src/core/types';
import type { FoeBody } from '../src/foes/body';
import { SPECS } from '../src/foes/specs';
import { Foes } from '../src/foes/system';
import type { FoeUnit } from '../src/foes/unit';
import { NPC_AT } from '../src/world/village/plan';
import { Villagers } from '../src/world/village/npcs';
import { THROW, frontArm } from '../src/player/spear';
import { fakeWorld } from './aide';
import { realModels } from './modeles';

const KINDS = Object.keys(SPECS) as FoeKind[], FALLERS = KINDS.filter((k) => !isChief(k));
const NPCS = ['maud', 'anselin', 'lise', 'tobin'] as const;
const clipOf = (u: FoeUnit): string => (u.body as unknown as { clip: string }).clip;

/** Un Sourd à 6 m devant le héros, tourné vers lui (il regarde -Z, le héros est à l'origine). */
async function foe(kind: FoeKind, real = true, elite?: 'enrage'): Promise<{ u: FoeUnit; foes: Foes; ctx: Ctx }> {
  const { ctx } = fakeWorld(3);
  Object.assign(ctx.player(), { velocity: new THREE.Vector3(), eye: new THREE.Vector3(0, 1.7, 0), receiveHit: () => 'hit' });
  if (real) await realModels(ctx, [SPECS[kind].model]);
  const foes = new Foes(ctx);
  return { u: foes.spawn(kind, new THREE.Vector3(0, 0, 6), 1, elite) as FoeUnit, foes, ctx };
}
const hit = (o: Partial<OutgoingHit> = {}): OutgoingHit => ({ amount: 1e4, dir: 'up', kind: 'light', point: new THREE.Vector3(0, 1, 6), push: new THREE.Vector3(0, 0, 2), source: 'hero', ...o });
const LETHAL = (u: FoeUnit): number => u.maxHp * 2;

describe('Sourds : clips', () => {
  it.each(FALLERS)('%s : trois morts, une mise à mort, une entrée et des pas dans toutes les directions', async (kind) => {
    const { u } = await foe(kind);
    for (const c of ['Death', 'Death_B', 'Death_C', 'Executed', 'Entrance', 'Back', 'Side_L', 'Side_R'] as FoeClip[]) expect(u.body.clipLength(c), c).toBeGreaterThan(0.3);
    for (const c of ['Death', 'Death_B', 'Death_C', 'Executed'] as FoeClip[]) expect(u.body.clipLength(c), c).toBeLessThan(3.2);
  });
  it('Vorgar garde sa mort unique et gagne une entrée', async () => {
    const { u } = await foe('sonneur');
    expect(u.body.clipLength('Entrance')).toBeGreaterThan(2);
    for (const f of [SPECS.sonneur.falls.front, SPECS.sonneur.falls.heavy, SPECS.sonneur.falls.left]) expect(f).toBe('Death');
  });
});

describe('Sourds : la mort suit le coup', () => {
  const cases: [string, Partial<OutgoingHit>, keyof typeof SPECS.rodeur.falls][] = [
    ['léger de face', {}, 'front'], ['lourd de face', { kind: 'heavy' }, 'heavy'], ['écrasement', { kind: 'slam' }, 'heavy'],
    ['balayé vers la droite du héros', { dir: 'right' }, 'left'], ['balayé vers la gauche du héros', { dir: 'left' }, 'right'],
    ['dans le dos', { push: new THREE.Vector3(0, 0, -2), dir: 'left' }, 'back'], ['flèche', { kind: 'arrow', dir: 'left' }, 'front'],
  ];
  for (const kind of FALLERS) it.each(cases)(`${kind}, %s`, async (_n, o, want) => {
    const { u } = await foe(kind); if (kind === 'bouclier') u.stagger(1); u.takeHit(hit({ amount: LETHAL(u), ...o }));
    expect(u.alive).toBe(false); expect(clipOf(u)).toBe(`!${SPECS[kind].falls[want]}`);
  });
  it.each(FALLERS)('%s : achevé, il a sa propre fin', async (kind) => {
    const { u } = await foe(kind); if (kind === 'bouclier') u.stagger(1); u.takeHit(hit({ amount: u.maxHp * 10, dir: 'left' })); expect(clipOf(u)).toBe('!Executed');
  });
  it('le corps tombe bien du côté où file la lame', async () => {
    for (const dir of ['right', 'left'] as const) {
      const { u, foes } = await foe('piocheur'); u.takeHit(hit({ amount: LETHAL(u), dir, push: new THREE.Vector3() }));
      for (let i = 0; i < 130; i++) foes.update(1 / 60, i / 60);
      u.body.root.updateMatrixWorld(true);
      const head = u.body.root.getObjectByName('head')!.getWorldPosition(new THREE.Vector3()).sub(u.position);
      expect(head.y).toBeLessThan(0.7);
      // Le héros, à l'origine, regarde +Z : sa droite est -X.
      expect(Math.sign(head.x), dir).toBe(dir === 'right' ? -1 : 1);
    }
  });
  it('sans les nouveaux clips, on retombe sur la mort ordinaire', async () => {
    const { u } = await foe('piocheur', false); u.takeHit(hit({ amount: u.maxHp * 10, dir: 'right' })); expect(clipOf(u)).toBe('!Death');
  });
});

describe('Sourds : entrée en scène', () => {
  it('Vorgar et les élites entrent en courant, puis reprennent leurs pas', async () => {
    for (const [kind, elite] of [['sonneur', undefined], ['piocheur', 'enrage']] as const) {
      const { u, foes } = await foe(kind, true, elite); u.place(new THREE.Vector3(0, 0, 20));
      const seen: string[] = [];
      for (let i = 0; i < 420 && u.state === 'move'; i++) { foes.update(1 / 60, i / 60); if (seen.at(-1) !== clipOf(u)) seen.push(clipOf(u)); }
      expect(seen[0], kind).toBe('!Entrance'); expect(seen.filter((c) => c === '!Entrance')).toHaveLength(1);
      expect(seen.length, kind).toBeGreaterThan(1);
    }
  });
  it('un Sourd ordinaire n’en a pas', async () => {
    const { u, foes } = await foe('piocheur'); for (let i = 0; i < 60; i++) { foes.update(1 / 60, i / 60); expect(clipOf(u)).not.toBe('!Entrance'); }
  });
  it('ni l’aléa, ni les états, ni le chemin n’en dépendent', async () => {
    const play = async (mute: boolean): Promise<string> => {
      const { u, foes, ctx } = await foe('sonneur'); const rng = vi.fn(ctx.rng); (ctx as { rng: () => number }).rng = rng;
      // Le balancement du cercle dépend du numéro du Sourd : le même des deux côtés.
      Object.defineProperty(u, 'id', { value: 77 });
      if (mute) vi.spyOn(u.body as FoeBody, 'enter').mockReturnValue(false);
      u.place(new THREE.Vector3(0, 0, 20)); const log: string[] = [];
      for (let i = 0; i < 900; i++) { foes.update(1 / 60, i / 60); log.push(`${u.state}${u.position.z.toFixed(4)}`); }
      return `${rng.mock.calls.length}|${log.join()}`;
    };
    expect(await play(false)).toBe(await play(true));
  });
});

describe('habitants', () => {
  async function folk(real = true): Promise<{ v: Villagers; ctx: Ctx; clip: (id: string) => string; go(id: (typeof NPCS)[number], d: number, s: number): void }> {
    const { ctx } = fakeWorld(1); if (real) await realModels(ctx, NPCS.map((n) => `n_${n}` as const));
    const v = new Villagers(ctx), all = (v as unknown as { all: { id: string; clip: string }[] }).all;
    return { v, ctx, clip: (id) => all.find((n) => n.id === id)!.clip, go(id, d, s) { const [x, z] = NPC_AT[id]; ctx.camera.position.set(x + d, 1.7, z); ctx.camera.updateMatrixWorld(true); for (let i = 0; i < s * 60; i++) v.update(1 / 60); } };
  }
  it.each(NPCS)('%s : au travail, salue une fois, parle, remet son dû, retourne à l’ouvrage', async (id) => {
    const { ctx, clip, go } = await folk();
    for (const c of ['Idle', 'Talk', 'Work', 'Greet', 'Give', 'Cheer'] as NpcClip[]) expect(ctx.assets.spawn(`n_${id}`).clips.some((k) => k.name === c), c).toBe(true);
    go(id, 60, 0.1); expect(clip(id)).toBe('Work');
    go(id, 5, 0.1); expect(clip(id)).toBe('Greet');
    go(id, 5, 4); expect(clip(id)).toBe('Idle');
    go(id, 2, 0.1); expect(clip(id)).toBe('Talk');
    ctx.bus.emit('quest:claimed', { id: `${id}_1`, title: '', reward: '' }); go(id, 2, 0.1); expect(clip(id)).toBe('Give');
    go(id, 2, 4); expect(clip(id)).toBe('Talk');
    go(id, 12, 0.1); expect(clip(id)).toBe('Work');
    go(id, 5, 0.1); expect(clip(id)).toBe('Idle');
    go(id, 40, 0.1); go(id, 5, 0.1); expect(clip(id)).toBe('Greet');
  });
  it('sans les nouveaux clips, repos et parole suffisent', async () => {
    const { ctx, clip, go } = await folk(false); const real = ctx.assets.spawn('n_maud').clips.map((c) => c.name);
    expect(real).not.toContain('Work');
    go('maud', 60, 0.1); expect(clip('maud')).toBe('Idle'); go('maud', 5, 0.1); expect(clip('maud')).toBe('Idle');
    ctx.bus.emit('quest:claimed', { id: 'maud_1', title: '', reward: '' }); expect(clip('maud')).toBe('Idle');
  });
  it('partis, ils n’écoutent plus', async () => {
    const { v, ctx, clip } = await folk(); v.dispose(); ctx.bus.emit('quest:claimed', { id: 'lise_1', title: '', reward: '' }); expect(clip('lise')).toBe('Work');
  });
});

describe('le Halage d’Ilse', () => {
  it('le poing prolonge l’avant-bras à chaque pose : jamais de poignet cassé', () => {
    const elbow = new THREE.Vector3(), upper = new THREE.Vector3(), fore = new THREE.Vector3(), palm = new THREE.Vector3(), shaft = new THREE.Vector3();
    for (const [t, pose] of THROW) {
      frontArm(pose.p, elbow, upper); fore.copy(pose.p).sub(elbow).normalize();
      shaft.set(0, 1, 0).applyQuaternion(pose.q); palm.copy(fore).addScaledVector(shaft, -fore.dot(shaft)).normalize();
      expect(palm.angleTo(fore), `${t} s`).toBeLessThan(0.35);
    }
  });
});
