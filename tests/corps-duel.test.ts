/** Corps de duel : chute d'Oric posée au sol, accessoire de chaque champion, sang humide sans éclat, porche sans neige au fond. */
import * as THREE from 'three';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { AssetLibrary } from '../src/core/assets';
import type { Ctx, ModelId } from '../src/core/types';
import { DuelBody } from '../src/duel/body';
import { Decals } from '../src/fx/decals';
import { CHAMPIONS, duelSheet } from '../src/game/arena';
import { groundMesh } from '../src/world/build/terrain';
import { porchPatch } from '../src/world/village';
import { heightAt, local, PORCH, snowAt, stairwell } from '../src/world/village/plan';
import { modelSize, realModels } from './modeles';

const LENGTH: Record<'d_oric' | 'd_brenna', Record<string, number>> = {
  d_oric: { Idle: 3.2, Walk: .6, Back: .567, Side_L: .367, Side_R: .367, Run: .533, Swing_Left: .867, Swing_Right: .867, Swing_Down: .867, Swing_Up: .867, Thrust: .7, Guard_Left: 1.8, Guard_Right: 1.8, Guard_Up: 1.8, Guard_Down: 1.8, Parry: .333, Shove: .367, Stagger: 1, Dodge: .367, Bow_Draw: .733, Bow_Release: .3, Skill: .9, Salute: 1.7, Victory: 2.6, Defeat: 2.4, Death: 2 },
  d_brenna: { Idle: 2.8, Walk: .567, Back: .533, Side_L: .333, Side_R: .333, Run: .5, Swing_Left: .533, Swing_Right: .533, Swing_Down: .533, Swing_Up: .533, Thrust: .5, Guard_Left: 1.8, Guard_Right: 1.8, Guard_Up: 1.8, Guard_Down: 1.8, Parry: .333, Shove: .367, Stagger: 1, Dodge: .367, Bow_Draw: .733, Bow_Release: .3, Skill: .9, Salute: 1.7, Victory: 2.6, Defeat: 2.4, Death: 1.7 },
};
const assets = new AssetLibrary();
beforeAll(async () => { await realModels({ assets } as unknown as Ctx, ['d_brenna', 'd_oric', 'd_sifa', 'w_epee', 'w_bouclier', 'w_marteau', 'w_dague', 'w_arc', 'w_fleche'] satisfies ModelId[]); });

describe('mort d’Oric', () => {
  it('garde tous les gestes, mêmes noms et mêmes durées, sous 3 Mo', () => {
    for (const id of ['d_oric', 'd_brenna'] as const) {
      const { clips } = assets.spawn(id);
      expect(clips.map((c) => c.name).sort()).toEqual(Object.keys(LENGTH[id]).sort());
      for (const c of clips) expect(c.duration, `${id} ${c.name}`).toBeCloseTo(LENGTH[id][c.name]!, 2);
      expect(modelSize(id)).toBeLessThan(3e6);
    }
  });
  it('repose à plat : tête, poitrine et mains au sol, aucun os dessous', () => {
    const { root, clips } = assets.spawn('d_oric'), mixer = new THREE.AnimationMixer(root), a = mixer.clipAction(clips.find((c) => c.name === 'Death')!), low = new Map<string, number>(), v = new THREE.Vector3();
    a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; a.play(); mixer.setTime(2); root.updateMatrixWorld(true);
    root.traverse((o) => {
      if ((o as THREE.Bone).isBone) expect(o.getWorldPosition(v).y, o.name).toBeGreaterThan(-.03);
      const m = o as THREE.SkinnedMesh; if (!m.isSkinnedMesh) return;
      const { skinIndex, skinWeight, position } = m.geometry.attributes;
      for (let i = 0; i < position!.count; i++) {
        let k = 0; for (let j = 1; j < 4; j++) if (skinWeight!.getComponent(i, j) > skinWeight!.getComponent(i, k)) k = j;
        const bone = m.skeleton.bones[skinIndex!.getComponent(i, k)]!.name, y = m.getVertexPosition(i, v).applyMatrix4(m.matrixWorld).y;
        low.set(bone, Math.min(low.get(bone) ?? 9, y));
      }
    });
    for (const b of ['head', 'chest', 'hand_l', 'hand_r']) expect(low.get(b), b).toBeLessThan(.05);
    // Le bas du tablier s'étale sous les cuisses ; tout le reste du corps demeure au-dessus du sol.
    for (const [b, y] of low) expect(y, b).toBeGreaterThan(b.startsWith('thigh') ? -.1 : -.005);
  });
});

describe('accessoires des champions', () => {
  const shown = (b: DuelBody): string[] => { const l: string[] = []; b.root.traverse((o) => { if (o.name.startsWith('acc_') && o.visible) l.push(o.name); }); return l; };
  const SHARED = ['perrine', 'mahaut', 'come', 'gaspard', 'hersande'];
  it('un seul par champion, attaché à un os ; aucun sans champion', () => {
    for (const c of CHAMPIONS) {
      const b = new DuelBody(c.hero, assets, duelSheet(c.hero), c.id);
      expect(shown(b), c.id).toEqual(SHARED.includes(c.id) ? [`acc_${c.id}`] : []);
      const o = b.root.getObjectByName(`acc_${c.id}`); if (o) expect((o.parent as THREE.Bone).isBone).toBe(true);
      b.dispose();
    }
    for (const who of [undefined, null, 'entrainement:oric', 'inconnu']) for (const h of ['brenna', 'oric', 'sifa', 'ilse'] as const) { const b = new DuelBody(h, assets, duelSheet(h), who); expect(shown(b)).toEqual([]); b.dispose(); }
  });
  it('un modèle sans accessoire ne provoque rien', () => {
    const quiet = vi.spyOn(console, 'warn').mockImplementation(() => undefined), b = new DuelBody('oric', new AssetLibrary(), duelSheet('oric'), 'come');
    expect(shown(b)).toEqual([]); b.dispose(); quiet.mockRestore();
  });
  it('se libère en entier', () => {
    const scene = new THREE.Scene(), b = new DuelBody('oric', assets, duelSheet('oric'), 'gaspard'); scene.add(b.root);
    const stop = vi.spyOn(b.model.mixer, 'stopAllAction'), freed: unknown[] = [], all: THREE.Skeleton[] = [];
    b.root.traverse((o) => { const m = o as THREE.SkinnedMesh; if (m.isSkinnedMesh) { all.push(m.skeleton); const d = m.skeleton.dispose.bind(m.skeleton); m.skeleton.dispose = () => { freed.push(m.skeleton); d(); }; } });
    b.dispose(); expect(scene.children).toHaveLength(0); expect(stop).toHaveBeenCalled(); expect(all.length).toBeGreaterThan(0); expect(freed).toEqual(all);
  });
});

it('le sang frais reste humide sans renvoyer d’éclat blanc', () => {
  const d = new Decals(new THREE.Texture()), s = { uniforms: {}, vertexShader: '', fragmentShader: '#include <roughnessmap_fragment>\n#include <lights_physical_fragment>' };
  (d.mesh.material as THREE.Material).onBeforeCompile(s as unknown as THREE.WebGLProgramParametersWithUniforms, null as unknown as THREE.WebGLRenderer);
  const [, dry, wet] = /mix\(([\d.]+), ([\d.]+), stWet\)/.exec(s.fragmentShader)!.map(Number);
  expect(wet).toBeGreaterThanOrEqual(.35); expect(wet).toBeLessThanOrEqual(.45); expect(dry).toBeGreaterThan(wet!);
  const sheen = Number(/stSheen = mix\(1\.0, ([\d.]+), stWet\)/.exec(s.fragmentShader)![1]);
  // Reflet du soleil du village (2,8) au plus fort, en balayant 20 degrés : plus sombre que le pavé éclairé autour (0,13).
  const a2 = wet! ** 4; let peak = 0;
  for (let k = -10; k <= 10; k++) { const h = Math.cos((k / 2) * Math.PI / 180), D = a2 / (Math.PI * (h * h * (a2 - 1) + 1) ** 2); peak = Math.max(peak, 2.8 * .04 * sheen * D / 4); }
  expect(peak).toBeLessThan(.13);
  d.dispose();
});

describe('porche de la Fosse', () => {
  const mat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), ray = new THREE.Raycaster(), from = new THREE.Vector3(), to = new THREE.Vector3();
  const ground = [groundMesh(-34 + .68 * 8, -34 + .68 * 36, -34 + .68 * 36, -34 + .68 * 62, .68, heightAt, snowAt, mat, stairwell), porchPatch(heightAt, mat)];
  it('aucun regard vers le fond ne touche la neige', () => {
    const [ex, ez] = local(PORCH, 0, PORCH.mouth + .6); let n = 0;
    for (let i = 0; i < 23; i++) {
      const [x, z] = local(PORCH, (i / 22 - .5) * 2 * (PORCH.half - .02), -PORCH.depth + .42);
      for (const y of [0, -.4, -1]) { from.set(ex, 1.7, ez); to.set(x, y, z).sub(from); ray.far = to.length(); ray.set(from, to.normalize()); for (const h of ray.intersectObjects(ground)) { const dx = h.point.x - PORCH.x, dz = h.point.z - PORCH.z, lz = dx * Math.sin(PORCH.ry) + dz * Math.cos(PORCH.ry); if (lz < -.9) n++; } }
    }
    expect(n).toBe(0);
  });
  it('ni trou derrière le mur, ni sur les côtés', () => {
    ray.far = 20; let n = 0;
    for (let lx = -3; lx <= 3; lx += .08) for (let lz = -6; lz <= -.9; lz += .08) {
      if (Math.abs(lx) < PORCH.w / 2 && lz > -PORCH.depth) continue;
      const [x, z] = local(PORCH, lx, lz); ray.set(from.set(x, 5, z), to.set(0, -1, 0)); if (!ray.intersectObjects(ground).length) n++;
    }
    expect(n).toBe(0);
  });
});
