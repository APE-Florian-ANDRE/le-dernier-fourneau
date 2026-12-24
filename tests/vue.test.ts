/** Vue du héros : un coup abandonné rend la main aussitôt, la Volée part de la corde tirée. */
import * as THREE from 'three';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { EventBus } from '../src/core/events';
import type { ArmsClip, Ctx, Dir, HeroGesture, HeroId, HeroStats, ModelId } from '../src/core/types';
import type { Kit } from '../src/audio/cues/kit';
import { heroCues } from '../src/audio/cues/hero';
import { HERO_BASE } from '../src/game/balance';
import { createPlayer } from '../src/player';
import { NOCK } from '../src/player/bowflex';
import { FIST, SHIELD_AWAY, SHIELD_FOREARM, SHIELD_GUARDS, SHIELD_IDLE, type Pose } from '../src/player/poses';
import { SwingMachine } from '../src/player/swing';
import { BOW, WEAPONS } from '../src/player/tuning';
import { ViewModel, type ViewState } from '../src/player/viewmodel';
import { fakeWorld } from './aide';
import { realModels } from './modeles';

const HEROES: HeroId[] = ['brenna', 'oric', 'sifa', 'ilse'], win = new EventTarget();
beforeAll(() => { vi.stubGlobal('window', win); });
afterAll(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

/** Bras factices, tenus pour de vrais bras animés : on retient chaque clip demandé. */
function spyArms(ctx: Ctx): { clip: ArmsClip; duration?: number }[] {
  const asked: { clip: ArmsClip; duration?: number }[] = [], spawn = ctx.assets.spawn.bind(ctx.assets);
  ctx.assets.spawn = (id: ModelId) => {
    const m = spawn(id);
    return id === 'fps_arms' ? { ...m, placeholder: false, play: (n, o) => { asked.push({ clip: n as ArmsClip, duration: o?.duration }); } } : m;
  };
  return asked;
}
const still = (swing: SwingMachine, o: Partial<ViewState> = {}): ViewState => ({
  swing, guardUp: false, guardDir: 'left', running: false, pace: 0, stride: 0, lookX: 0, lookY: 0, drawing: false, draw: 0, vy: 0,
  lowered: false, bare: false, nearWall: false, flaming: false, boosted: false, ...o,
});

describe('coup abandonné', () => {
  it('la garde se voit tout de suite, et seulement si le coup est interrompu', () => {
    for (const stop of [true, false]) {
      const { ctx } = fakeWorld(), asked = spyArms(ctx), view = new ViewModel(ctx), m = new SwingMachine();
      view.setHero('brenna'); m.begin('cut', 'left', 0.55, WEAPONS.brenna, false); view.swing(m);
      expect(asked.at(-1)).toEqual({ clip: 'Swing_Left', duration: 0.55 });
      m.cancel(); if (stop) view.interrupt();
      view.update(1 / 60, still(m, { guardUp: true })); expect(asked.at(-1)!.clip).toBe(stop ? 'Block' : 'Swing_Left');
    }
  });

  /** Vrai héros, vrai clavier : frappe d'estoc, puis `then` avant la phase active. */
  const strike = (id: HeroId, then: () => void, frames: number) => {
    const { ctx } = fakeWorld(), asked = spyArms(ctx); ctx.stats = () => HERO_BASE[id] as HeroStats;
    const hero = createPlayer(ctx, new EventTarget() as unknown as HTMLElement); hero.setHero(id);
    let t = 0; const run = (n: number): void => { for (let i = 0; i < n; i++) hero.update(1 / 60, t += 1 / 60); };
    run(2); win.dispatchEvent(Object.assign(new Event('keydown', { cancelable: true }), { code: 'KeyF' })); run(5);
    expect(asked.at(-1)!.clip).toBe('Thrust'); asked.length = 0;
    then(); run(frames); hero.dispose(); return asked.map((a) => a.clip);
  };
  it('garder ou esquiver pendant l’armement, pour les trois héros', () => {
    for (const id of HEROES) {
      expect(strike(id, () => { win.dispatchEvent(Object.assign(new Event('mousedown'), { button: 2 })); }, 1), id).toEqual(['Block']);
      expect(strike(id, () => { win.dispatchEvent(Object.assign(new Event('keydown', { cancelable: true }), { code: 'Space' })); }, 1), id).toEqual(['Idle']);
      // Mené à terme, le coup garde son clip.
      expect(strike(id, () => undefined, 8), id).toEqual([]);
    }
  });
});

describe('Volée', () => {
  it('lancée en premier, elle part de la corde tirée', () => {
    const { ctx } = fakeWorld(), view = new ViewModel(ctx); view.setHero('sifa');
    const { nock } = view as unknown as { nock: THREE.Object3D }; expect(nock.position.length()).toBe(0);
    view.castSkill(0.4); expect(nock.position.y).toBe(NOCK.y); expect(nock.position.z).toBeCloseTo(NOCK.rest + NOCK.draw * BOW.volleyDraw, 9);
  });
  it('aucune corde ne grince après les flèches', () => {
    const bus = new EventBus(), play = vi.fn();
    const kit = { ctx: { bus, stats: () => HERO_BASE.sifa }, voices: { play, stop: vi.fn(), chance: () => false }, mix: { duck: vi.fn(), hush: vi.fn(), lift: vi.fn() }, later: { clear: vi.fn() } } as unknown as Kit;
    heroCues(kit); bus.emit('player:skill', { name: 'Volée', duration: 0.4 }); expect(play).not.toHaveBeenCalled();
  });
});

const FRAME = 1 / 60, DIRS: Dir[] = ['up', 'down', 'left', 'right'];
type Rest = Dir | 'idle';
const guarding = (to: Rest): Partial<ViewState> => (to === 'idle' ? {} : { guardUp: true, guardDir: to });

describe('course d’Oric', () => {
  it('le marteau ne passe jamais devant le point de visée', async () => {
    const { ctx } = fakeWorld(); await realModels(ctx, ['fps_arms', 'w_marteau']);
    const cam = ctx.camera; cam.fov = 80; cam.aspect = 16 / 9; cam.updateProjectionMatrix();
    const view = new ViewModel(ctx), m = new SwingMachine(); view.setHero('oric');
    const { root } = (view as unknown as { weapon: { root: THREE.Object3D } }).weapon, ray = new THREE.Raycaster(), at = new THREE.Vector2();
    // Au repos d'abord : la mise en course fait partie de ce qu'on vérifie.
    for (let i = 0; i < 90; i++) view.update(FRAME, still(m));
    let stride = 0; const hit: number[] = [];
    for (let i = 0; i < 150; i++) {
      view.update(FRAME, still(m, { running: true, pace: 1, stride: stride += 6 / 1.45 / 60 }));
      cam.updateMatrixWorld(true);
      let seen = false;
      for (const x of [-1, 0, 1]) for (const y of [-1, 0, 1]) { ray.setFromCamera(at.set(x * 2 / 113, y * 2 / 65), cam); if (!seen && ray.intersectObject(root, true).length) seen = true; }
      if (seen) hit.push(i);
    }
    expect(hit).toEqual([]);
  });
});

describe('bouclier', () => {
  const setup = () => {
    const { ctx } = fakeWorld(), view = new ViewModel(ctx), m = new SwingMachine(); view.setHero('brenna');
    const { left, off } = view as unknown as { left: Pose; off: { root: THREE.Object3D } }, a = new THREE.Vector3(), b = new THREE.Vector3(), inv = new THREE.Matrix4();
    /** L'axe de visée traverse-t-il la planche de 0,62 sur 0,83 m ? */
    const covered = (): boolean => {
      ctx.camera.updateMatrixWorld(true); inv.copy(off.root.matrixWorld).invert();
      a.set(0, 0, 0).applyMatrix4(inv); b.set(0, 0, -1).transformDirection(inv);
      const t = -a.z / b.z; a.addScaledVector(b, t);
      return t > 0 && Math.abs(a.x) < 0.31 && Math.abs(a.y) < 0.415;
    };
    const play = (to: Rest, frames: number): boolean => { let bad = false; for (let i = 0; i < frames; i++) { view.update(FRAME, still(m, guarding(to))); bad = covered() || bad; } return bad; };
    return { view, m, left, play };
  };
  const ALL: Rest[] = ['idle', ...DIRS];
  it('aucun changement de garde ne couvre le point de visée, et la garde arrive à temps', () => {
    const bad: string[] = [];
    for (const from of ALL) for (const to of ALL) {
      if (from === to) continue;
      const { left, play } = setup(), goal = to === 'idle' ? SHIELD_IDLE : SHIELD_GUARDS[to];
      play(from, 120); if (play(to, 12)) bad.push(`${from} → ${to}`);
      if (to !== 'idle') expect(left.p.distanceTo(goal.p), `${from} → ${to}`).toBeLessThan(0.06);
      if (play(to, 120)) bad.push(`${from} → ${to}, à l’arrivée`);
      expect(left.p.distanceTo(goal.p)).toBeLessThan(1e-3); expect(left.q.angleTo(goal.q)).toBeLessThan(1e-3);
    }
    expect(bad).toEqual([]);
  });
  it('changer d’avis en plein trajet reste sûr', () => {
    const bad: string[] = [];
    for (const from of ALL) for (const via of ALL) for (const to of ALL) for (const n of [1, 2, 3, 4, 6]) {
      if (from === via || via === to) continue;
      const { play } = setup(); play(from, 120);
      if (play(via, n) || play(to, 60)) bad.push(`${from} → ${via} (${n}) → ${to}`);
    }
    expect(bad).toEqual([]);
  });
  it('frapper écarte toujours le bouclier au même endroit', () => {
    const { view, m, left } = setup(); m.begin('cut', 'left', 0.55, WEAPONS.brenna, false);
    for (let i = 0; i < 90; i++) view.update(FRAME, still(m));
    expect(left.p.distanceTo(SHIELD_AWAY.p)).toBeLessThan(1e-3);
  });
});

describe('bras gauche', () => {
  const arm = async (id: HeroId) => {
    const { ctx } = fakeWorld(); await realModels(ctx, ['fps_arms', 'w_epee', 'w_bouclier', 'w_dague', 'w_arc', 'w_fleche']);
    const view = new ViewModel(ctx), m = new SwingMachine(); view.setHero(id);
    const bone = ctx.camera.getObjectByName('upperarm_l')!, q = new THREE.Quaternion();
    return (to: Rest): THREE.Quaternion => { view.update(FRAME, still(m, guarding(to))); ctx.camera.updateMatrixWorld(true); return bone.getWorldQuaternion(q).clone(); };
  };
  it('Brenna entre en garde haute et en sort sans à-coup', async () => {
    for (const other of ['idle', 'down', 'left', 'right'] as const) {
      const step = await arm('brenna'); let last = step(other);
      for (let i = 0; i < 90; i++) last = step(other);
      for (const to of ['up', other] as const) for (let i = 0; i < 60; i++) { const q = step(to); expect(THREE.MathUtils.radToDeg(q.angleTo(last)), `${other}, vers ${to}, image ${i}`).toBeLessThan(25); last = q; }
    }
  });
  it('Brenna : poing sur la poignée, avant-bras dans la sangle, bras hors du point de visée, même en changeant de garde', async () => {
    const { ctx } = fakeWorld(); await realModels(ctx, ['fps_arms', 'w_epee', 'w_bouclier']);
    const view = new ViewModel(ctx), m = new SwingMachine(); view.setHero('brenna');
    const { off } = view as unknown as { off: { root: THREE.Object3D } }, bones = ['shield_l', 'forearm_l', 'upperarm_l'].map((n) => ctx.camera.getObjectByName(n)!);
    const [grip, elbow, shoulder] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], seg = new THREE.Line3(), p = new THREE.Vector3(), slack = { grip: 0, strap: 0, aim: 9 };
    for (const from of ['idle', ...DIRS] as Rest[]) for (const to of ['idle', ...DIRS] as Rest[]) for (const [d, n] of [[from, 60], [to, 40]] as const) for (let i = 0; i < n; i++) {
      view.update(FRAME, still(m, guarding(d))); ctx.camera.updateMatrixWorld(true);
      [grip, elbow, shoulder].forEach((v, k) => bones[k]!.getWorldPosition(v));
      // La caméra du monde de test est à l'origine, sans rotation : l'axe de visée est -Z.
      for (const [a, b] of [[grip, elbow], [elbow, shoulder]] as const) for (let k = 0; k <= 10; k++) { seg.set(a, b).at(k / 10, p); if (p.z < -0.05) slack.aim = Math.min(slack.aim, Math.hypot(p.x, p.y)); }
      slack.grip = Math.max(slack.grip, off.root.worldToLocal(grip).length());
      const e = off.root.worldToLocal(elbow), along = e.dot(SHIELD_FOREARM); slack.strap = Math.max(slack.strap, e.addScaledVector(SHIELD_FOREARM, -along).length()); expect(along).toBeGreaterThan(0.25);
    }
    expect(slack.grip).toBeLessThan(0.005); expect(slack.strap).toBeLessThan(0.05); expect(slack.aim).toBeGreaterThan(0.1);
  });
  it('Sifa garde le même bras, quel que soit le côté', async () => {
    // La main droite entraîne un peu l'ensemble : on compare la direction de l'os, pas sa torsion.
    const seen: THREE.Vector3[] = [];
    for (const d of DIRS) { const step = await arm('sifa'); let q = step(d); for (let i = 0; i < 60; i++) q = step(d); seen.push(new THREE.Vector3(0, 1, 0).applyQuaternion(q)); }
    for (const q of seen) expect(q.angleTo(seen[0]!)).toBeLessThan(1e-3);
  });
});

describe('mains nues', () => {
  const setup = () => {
    const { ctx } = fakeWorld(), view = new ViewModel(ctx), m = new SwingMachine(); view.setHero('brenna');
    const { fists } = view as unknown as { fists: readonly [THREE.Object3D, THREE.Object3D] }, last = [new THREE.Vector3(), new THREE.Vector3()];
    /** Plus grand déplacement d'un poing en une image. */
    const play = (time: number): number => {
      let far = 0;
      for (let i = 0; i < Math.round(time * 60); i++) { fists.forEach((f, k) => last[k]!.copy(f.position)); view.update(FRAME, still(m, { bare: true })); fists.forEach((f, k) => { far = Math.max(far, f.position.distanceTo(last[k]!)); }); }
      return far;
    };
    play(0.5); return { view, fists, play };
  };
  it('relancer ou changer de geste ne fait pas sauter les poings', () => {
    const cases: [HeroGesture, number, HeroGesture][] = [['warm', 1, 'warm'], ['drink', 0.85, 'drink'], ['reach', 0.25, 'reach'], ['rest', 0.3, 'forge'], ['strike', 0.2, 'rest'], ['strike', 0.4, 'rest'], ['warm', 1, 'drink'], ['drink', 0.85, 'reach']];
    for (const [a, t, b] of cases) { const { view, play } = setup(); view.act(a); play(t); view.act(b); expect(play(1), `${a} → ${b}`).toBeLessThan(0.08); }
  });
  it('un second geste ramène la main au repos', () => {
    for (const [g, t, end] of [['reach', 0.25, 0.7], ['warm', 1, 3], ['drink', 0.85, 1.7]] as const) {
      const { view, fists, play } = setup(); view.act(g); play(t); view.act(g); play(end); expect(fists[1].position.distanceTo(FIST.rest.p), g).toBeLessThan(0.01);
    }
  });
  it('la frappe tombe au même instant, sans fondu', () => {
    const { view, fists, play } = setup(); view.act('forge'); play(0.5); view.act('strike');
    // 0,55 de 0,4 s : quatorzième image, au tout début du rebond.
    play(13 / 60); const before = fists[1].position.y; play(1 / 60);
    expect(fists[1].position.y).toBeLessThan(before); expect(fists[1].position.distanceTo(FIST.struck.p)).toBeLessThan(0.01);
  });
});
