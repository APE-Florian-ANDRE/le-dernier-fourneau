/** Squelette et marche de tous les corps humains : pieds sous les hanches, genoux dans l’axe, chevilles jamais cassées. */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { AssetLibrary } from '../src/core/assets';
import type { Ctx, ModelId } from '../src/core/types';
import { SPECS, YIELD } from '../src/foes/specs';
import { realModels } from './modeles';

const BODIES: ModelId[] = ['f_rodeur', 'f_piocheur', 'f_arbaletrier', 'f_enclume', 'f_sonneur', 'f_fondeuse', 'f_bouclier', 'f_lanterne', 'n_maud', 'n_anselin', 'n_lise', 'n_tobin', 'n_hughes', 'n_mathurin', 'n_blaise', 'n_thecle', 'n_odile', 'n_bremond', 'n_aubin', 'd_brenna', 'd_oric', 'd_sifa', 'd_ilse'];
const STEPS = 24, DEG = 180 / Math.PI;

interface Legs { knee: number; yaw: number; ankle: [number, number]; width: number; hips: number }
/** Mesures d’un cycle : écart du genou à la ligne hanche-cheville (m), pied tourné (°), angle de cheville (°), demi-écart des pieds et des hanches (m). */
async function legs(id: ModelId, name: string): Promise<Legs> {
  const assets = new AssetLibrary();
  await realModels({ assets } as unknown as Ctx, [id]);
  const m = assets.spawn(id), clip = m.clips.find((c) => c.name === name);
  if (!clip) throw new Error(`${id} : pas de clip ${name}`);
  const { mixer } = m; mixer.clipAction(clip).play();
  const at = (b: string): THREE.Vector3 => m.root.getObjectByName(b)!.getWorldPosition(new THREE.Vector3());
  let knee = 0, yaw = 0, width = 0, hips = 0; const ankle: [number, number] = [180, 0];
  for (let i = 0; i < STEPS; i++) {
    mixer.setTime((clip.duration * i) / STEPS); m.root.updateMatrixWorld(true);
    for (const [s, x] of [['l', 1], ['r', -1]] as const) {
      const h = at(`thigh_${s}`), k = at(`shin_${s}`), a = at(`foot_${s}`), t = at(`toe_${s}`);
      const f = t.clone().sub(a), u = (h.y - k.y) / (h.y - a.y);
      knee += Math.abs(k.x - (h.x + (a.x - h.x) * u)); yaw += Math.atan2(f.x * x, f.z) * DEG;
      width += a.x * x; hips += h.x * x;
      const bend = a.clone().sub(k).angleTo(f) * DEG; ankle[0] = Math.min(ankle[0], bend); ankle[1] = Math.max(ankle[1], bend);
    }
  }
  const n = STEPS * 2; return { knee: knee / n, yaw: yaw / n, ankle, width: width / n, hips: hips / n };
}

describe('squelette', () => {
  it.each(BODIES)('%s marche droit : ni genoux écartés, ni pieds en canard, ni cheville cassée', async (id) => {
    const l = await legs(id, 'Walk');
    expect(l.knee, 'genou dans l’axe').toBeLessThan(0.025);
    expect(l.yaw, 'pied vers l’avant').toBeLessThan(12);
    expect(l.width, 'pieds sous le corps').toBeLessThan(l.hips * 1.15);
    expect(l.width, 'pieds qui ne se croisent pas').toBeGreaterThan(0.03);
    expect(l.ankle[0], 'cheville en extension').toBeGreaterThan(50); expect(l.ankle[1], 'cheville en flexion').toBeLessThan(102);
  });
  it.each(BODIES)('%s attend debout, bien campé sans être à califourchon', async (id) => {
    const l = await legs(id, 'Idle');
    expect(l.knee).toBeLessThan(0.045); expect(l.yaw).toBeLessThan(24); expect(l.width).toBeLessThan(l.hips * 1.75);
    expect(l.ankle[0]).toBeGreaterThan(55); expect(l.ankle[1]).toBeLessThan(102);
  });
  it.each(YIELD.kinds.map((k) => SPECS[k].model))('%s sait s’arrêter : debout, les pieds à leur place', async (id) => {
    const l = await legs(id, 'Yield'); expect(l.knee).toBeLessThan(0.05); expect(l.yaw).toBeLessThan(24); expect(l.ankle[0]).toBeGreaterThan(50); expect(l.ankle[1]).toBeLessThan(104);
  });
  it('le Rôdeur s’assied pour de bon : bassin près du sol, genoux au-dessus, pieds devant', async () => {
    const assets = new AssetLibrary(); await realModels({ assets } as unknown as Ctx, ['f_rodeur']); const m = assets.spawn('f_rodeur'), clip = m.clips.find((c) => c.name === 'Sit')!; m.mixer.clipAction(clip).play();
    for (let i = 0; i < 6; i++) {
      m.mixer.setTime(clip.duration * i / 6); m.root.updateMatrixWorld(true); const at = (b: string): THREE.Vector3 => m.root.getObjectByName(b)!.getWorldPosition(new THREE.Vector3()), hips = at('hips');
      expect(hips.y).toBeLessThan(0.3); expect(at('head').y).toBeLessThan(1); for (const s of ['l', 'r']) { expect(at(`shin_${s}`).y).toBeGreaterThan(hips.y); expect(at(`foot_${s}`).y).toBeLessThan(0.2); expect(at(`foot_${s}`).z).toBeGreaterThan(hips.z + 0.25); }
    }
  });
  it('le Rôdeur sait refaire une garde : la main de la lame monte devant la poitrine, puis tout revient', async () => {
    const assets = new AssetLibrary(); await realModels({ assets } as unknown as Ctx, ['f_rodeur']); const m = assets.spawn('f_rodeur'), clip = m.clips.find((c) => c.name === 'Parry')!; m.mixer.clipAction(clip).play();
    const hand = (k: number): THREE.Vector3 => { m.mixer.setTime(clip.duration * k); m.root.updateMatrixWorld(true); return m.root.getObjectByName('hand_r')!.getWorldPosition(new THREE.Vector3()); }, rest = hand(0), up = hand(0.45); expect(up.y - rest.y).toBeGreaterThan(0.2); expect(hand(0.98).distanceTo(rest)).toBeLessThan(0.06);
  });
  it.each(Object.values(SPECS).map((s) => s.model).filter((m) => m !== 'f_fouisseur'))('%s court sans se tordre', async (id) => {
    const l = await legs(id, 'Run');
    expect(l.knee).toBeLessThan(0.035); expect(l.ankle[0]).toBeGreaterThan(40); expect(l.ankle[1]).toBeLessThan(104);
  });
});
