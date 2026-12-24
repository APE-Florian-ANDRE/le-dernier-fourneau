/** Gestes arme en main : ils se voient, s'effacent au premier ordre, ne changent aucune règle et ne touchent jamais la caméra. */
import * as THREE from 'three';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { Ctx, Dir, HeroEmote, HeroId, HeroStats } from '../src/core/types';
import { HERO_BASE } from '../src/game/balance';
import { EMOTES, FINISHES } from '../src/player/emotes';
import { Hero } from '../src/player/hero';
import { FIST_ELBOW, SHIELD_GUARDS, type Pose } from '../src/player/poses';
import { SwingMachine } from '../src/player/swing';
import { WEAPONS } from '../src/player/tuning';
import { ViewModel, type ViewState } from '../src/player/viewmodel';
import { FakeFoe, fakeWorld } from './aide';
import { realModels } from './modeles';

const HEROES: HeroId[] = ['brenna', 'oric', 'sifa', 'ilse'], WHAT: HeroEmote[] = ['unsheathe', 'inspect', 'salute', 'victory', 'defeat'], FRAME = 1 / 60, win = new EventTarget();
const MODELS = ['fps_arms', 'w_epee', 'w_bouclier', 'w_marteau', 'w_dague', 'w_arc', 'w_fleche'] as const;
beforeAll(() => { vi.stubGlobal('window', win); });
afterAll(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });
const still = (swing: SwingMachine, o: Partial<ViewState> = {}): ViewState => ({
  swing, guardUp: false, guardDir: 'left', running: false, pace: 0, stride: 0, lookX: 0, lookY: 0, drawing: false, draw: 0, vy: 0,
  lowered: false, bare: false, nearWall: false, flaming: false, boosted: false, ...o,
});
interface Inside { weapon: { root: THREE.Object3D }; off: { root: THREE.Object3D } | null; left: Pose; emotes: { k: number }; lower: number }
const inside = (v: ViewModel): Inside => v as unknown as Inside;

async function scene(id: HeroId) {
  const { ctx } = fakeWorld(); await realModels(ctx, [...MODELS]);
  const cam = ctx.camera; cam.fov = 80; cam.aspect = 16 / 9; cam.updateProjectionMatrix();
  const view = new ViewModel(ctx), m = new SwingMachine(); view.setHero(id);
  const bones = ['upperarm_l', 'forearm_l', 'hand_l', 'upperarm_r', 'forearm_r', 'hand_r'].map((n) => cam.getObjectByName(n)!), ray = new THREE.Raycaster(), at = new THREE.Vector2();
  const [a, b, p] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  /** Une arme sous le réticule, ou un bras à moins de 7 cm de l'axe. */
  const covered = (): boolean => {
    cam.updateMatrixWorld(true);
    const { weapon, off } = inside(view), items = [weapon.root, off?.root].filter((o): o is THREE.Object3D => !!o?.visible);
    for (const [x, y] of [[0, 0], [2, 0], [-2, 0], [0, 2], [0, -2]] as const) { ray.setFromCamera(at.set(x / 113, y / 65), cam); if (ray.intersectObjects(items, true).length) return true; }
    for (const i of [0, 1, 3, 4]) { bones[i]!.getWorldPosition(a); bones[i + 1]!.getWorldPosition(b); for (let k = 0; k <= 8; k++) { p.lerpVectors(a, b, k / 8); if (p.z < -0.05 && Math.hypot(p.x, p.y) < 0.07) return true; } }
    return false;
  };
  return { ctx, cam, view, m, covered, run: (n: number, o: Partial<ViewState> = {}, each?: (i: number) => void) => { for (let i = 0; i < n; i++) { view.update(FRAME, still(m, o)); each?.(i); } } };
}

describe('poses', () => {
  it('chaque geste part du repos et y revient, poignets plausibles', () => {
    const y = new THREE.Vector3(), x = new THREE.Vector3(), fore = new THREE.Vector3(), bad: string[] = [];
    const check = (name: string, t: (typeof FINISHES)['epee']): void => {
      for (const track of [t.r, t.l]) if (track) { for (let i = 1; i < track.length; i++) expect(track[i]![0], name).toBeGreaterThan(track[i - 1]![0]); expect(track.at(-1)![0], name).toBeLessThanOrEqual(t.time); }
      for (const [at, k] of t.r ?? []) { x.set(1, 0, 0).applyQuaternion(k.q); y.set(0, 1, 0).applyQuaternion(k.q); fore.copy(k.p).sub(new THREE.Vector3(...FIST_ELBOW)); const a = THREE.MathUtils.radToDeg(x.angleTo(fore)); if (a > 95) bad.push(`${name} ${at} : ${a.toFixed(0)}°`); }
    };
    for (const h of HEROES) for (const w of WHAT) check(`${h} ${w}`, EMOTES[h][w]);
    for (const [n, f] of Object.entries(FINISHES)) check(n, f);
    expect(bad).toEqual([]);
  });
});

describe('à l’écran', () => {
  it('le geste se voit, laisse le point de visée libre et ne saute pas', async () => {
    const bad: string[] = [];
    for (const id of HEROES) for (const what of WHAT) {
      const s = await scene(id); s.run(what === 'unsheathe' ? 0 : 60);
      s.view.emote(what); const w = inside(s.view), item = id === 'sifa' ? w.off!.root : w.weapon.root, from = new THREE.Vector3(), now = new THREE.Vector3(), last = new THREE.Vector3(), before = s.cam.matrixWorld.clone();
      const tip = (o: THREE.Vector3): THREE.Vector3 => item.localToWorld(o.set(0, 0.3, 0));
      s.cam.updateMatrixWorld(true); tip(from); const hidden: number[] = []; let far = 0, jump = 0;
      s.run(Math.round(EMOTES[id][what].time * 60) + 40, {}, (i) => { if (s.covered()) hidden.push(i); tip(now); far = Math.max(far, now.distanceTo(from)); if (i > 0) jump = Math.max(jump, now.distanceTo(last)); last.copy(now); });
      if (hidden.length) bad.push(`${id} ${what} : images ${hidden.join()}`);
      if (jump > 0.1) bad.push(`${id} ${what} : saut de ${jump.toFixed(2)} m`);
      if (far < 0.1) bad.push(`${id} ${what} : invisible, ${far.toFixed(2)} m`);
      expect(s.cam.matrixWorld.equals(before)).toBe(true); expect(s.view.showing, `${id} ${what}`).toBe(what === 'defeat' ? 'defeat' : null);
    }
    expect(bad).toEqual([]);
  }, 60_000);
  it('depuis n’importe quel instant, la garde arrive à temps ; au pire, l’arme croise le point de visée une seule image', async () => {
    const bad: string[] = [], s = await scene('brenna');
    for (const what of WHAT) for (const at of [0.3, 0.7, 1.2, 1.9]) for (const dir of ['up', 'down', 'left', 'right'] as Dir[]) {
      s.view.setHero('brenna'); s.run(60); s.view.emote(what); s.run(Math.round(at * 60));
      let hidden = 0; const guard = { guardUp: true, guardDir: dir };
      s.run(1, guard, () => { if (s.covered()) hidden++; }); expect(s.view.showing).toBeNull();
      s.run(11, guard, () => { if (s.covered()) hidden++; });
      const d = inside(s.view).left.p.distanceTo(SHIELD_GUARDS[dir].p);
      if (hidden > 1 || d > 0.06 || inside(s.view).emotes.k > 0) bad.push(`${what} ${at} → ${dir} : ${hidden} images, ${d.toFixed(2)} m`);
    }
    expect(bad).toEqual([]);
  }, 60_000);
  it('mise à mort : la vue change, jamais plus longtemps devant le réticule qu’un coup ordinaire', async () => {
    const bad: string[] = [];
    for (const id of HEROES) for (const dir of ['up', 'down', 'left', 'right'] as Dir[]) {
      const seen = [0, 0], ends: THREE.Vector3[] = [];
      for (const kill of [0, 1] as const) {
        const s = await scene(id); s.run(60); s.m.begin('cut', dir, WEAPONS[id].time, WEAPONS[id], false); s.view.swing(s.m); let done = false; const p = new THREE.Vector3();
        s.run(100, {}, () => {
          s.m.advance(FRAME); if (kill && !done && s.m.phase === 'active' && s.m.to > 0.5) { s.m.bite(WEAPONS[id].bite, WEAPONS[id].biteRate); s.view.finish(false); done = true; }
          if (s.covered()) seen[kill]!++; if (s.m.phase === 'recover') inside(s.view).weapon.root.getWorldPosition(p);
        });
        ends.push(p); expect(s.view.showing).toBeNull();
      }
      if (seen[1]! > seen[0]! + 6) bad.push(`${id} ${dir} : ${seen[0]} → ${seen[1]} images`);
      if (ends[0]!.distanceTo(ends[1]!) < 0.03) bad.push(`${id} ${dir} : rien ne change`);
    }
    expect(bad).toEqual([]);
  }, 60_000);
});

/** Vrai héros, vrai clavier, bras factices. */
function live(id: HeroId, combat = true) {
  const w = fakeWorld(), ctx: Ctx = w.ctx; ctx.stats = () => HERO_BASE[id] as HeroStats;
  const hero = new Hero(ctx, new EventTarget() as unknown as HTMLElement), said: HeroEmote[] = []; ctx.bus.on('hero:emote', (e) => { said.push(e.what); });
  hero.setHero(id); hero.setCombat(combat);
  let t = 0; const run = (n: number): void => { for (let i = 0; i < n; i++) hero.update(FRAME, t += FRAME); };
  const { view } = hero as unknown as { view: ViewModel };
  return { ...w, hero, view, said, run };
}
const key = (code: string, type = 'keydown'): void => { win.dispatchEvent(Object.assign(new Event(type, { cancelable: true }), { code })); };
const mouse = (button: number, type = 'mousedown'): void => { win.dispatchEvent(Object.assign(new Event(type), { button })); };

describe('héros', () => {
  it('la nuit, la manche et l’aube appellent leurs gestes', () => {
    const h = live('brenna'), { bus } = h.ctx; h.run(5);
    bus.emit('night:start', { name: '', intro: '' }); h.run(2); expect(h.view.showing).toBe('unsheathe'); h.run(80); expect(h.view.showing).toBeNull();
    bus.emit('night:dawn', {}); h.run(2); expect(h.view.showing).toBe('victory'); h.run(170);
    bus.emit('duel:round', { round: 1, score: [0, 0], in: 3 }); h.run(80); expect(h.view.showing).toBe('salute'); expect(h.hero.posture.anim).toBe('salute'); h.run(110);
    bus.emit('duel:round', { round: 2, score: [1, 0], in: 3 }); h.run(100); expect(h.view.showing).toBeNull();
    bus.emit('duel:end', { winner: 'rival', final: true, score: [1, 2] }); h.run(2); expect(h.view.showing).toBe('defeat');
    expect(h.said).toEqual(['unsheathe', 'victory', 'unsheathe', 'salute', 'unsheathe', 'defeat']); h.hero.dispose();
  });
  it('R inspecte au calme seulement, y compris au village où l’arme sort puis disparaît', () => {
    const h = live('oric'); h.run(5); const foe = new FakeFoe(h.ctx.bus, 0, -8); h.foes.push(foe);
    const press = (): void => { key('KeyR'); key('KeyR', 'keyup'); h.run(1); };
    press(); expect(h.said).toEqual([]); foe.position.z = -20; press(); expect(h.view.showing).toBe('inspect'); h.hero.dispose();
    const v = live('brenna', false), sword = (): boolean => inside(v.view).weapon.root.visible; v.run(60); expect(sword()).toBe(false);
    press(); key('KeyR'); key('KeyR', 'keyup'); v.run(20); expect(v.view.showing).toBe('inspect'); expect(sword()).toBe(true);
    v.run(220); expect(sword()).toBe(false); expect(v.view.showing).toBeNull();
    key('KeyR'); key('KeyR', 'keyup'); v.run(40); expect(sword()).toBe(true); key('KeyE'); key('KeyE', 'keyup'); v.run(1); expect(sword()).toBe(false); v.hero.dispose();
  });
  it('tout ordre coupe le geste dans l’image, sans retarder l’action d’une seule image', () => {
    const orders: [string, () => void, () => void][] = [['clic', () => mouse(0), () => mouse(0, 'mouseup')], ['garde', () => mouse(2), () => mouse(2, 'mouseup')],
      ...['KeyF', 'Space', 'KeyE', 'KeyC'].map((c): [string, () => void, () => void] => [c, () => key(c), () => key(c, 'keyup')])];
    for (const id of HEROES) for (const [name, down, up] of orders) {
      const trace = (emote: boolean): string => {
        const h = live(id); h.run(60); if (emote) { h.ctx.bus.emit('hero:emote', { what: 'inspect' }); h.run(40); expect(h.view.showing).toBe('inspect'); } else h.run(40);
        const log: string[] = []; down();
        for (let i = 0; i < 70; i++) { h.run(1); if (i === 0) expect(h.view.showing, `${id} ${name}`).toBeNull(); if (i === 10) up(); const p = h.hero.posture; log.push(`${p.anim} ${p.dir} ${p.guard} ${p.draw.toFixed(3)} ${h.hero.stamina.toFixed(3)} ${h.ctx.camera.matrix.elements.map((n) => n.toFixed(6)).join()}`); }
        h.hero.dispose(); return log.join('\n');
      };
      expect(trace(true), `${id} ${name}`).toBe(trace(false));
    }
  });
  it('la mise à mort garde la durée du coup et son arrêt sur image', () => {
    for (const id of HEROES) {
      const measure = (finishable: boolean): { frames: number; stops: number[]; shown: unknown } => {
        const h = live(id), stops: number[] = []; h.ctx.bus.on('hitstop', (e) => stops.push(e.ms)); h.run(5);
        h.foes.push(Object.assign(new FakeFoe(h.ctx.bus, 0, -1.6, 1), { finishable })); key('KeyF'); let frames = 0, shown: unknown = null;
        for (let i = 0; i < 90; i++) { h.run(1); if (h.hero.posture.anim === 'thrust') { frames++; shown = h.view.showing ?? shown; } }
        key('KeyF', 'keyup'); h.hero.dispose(); return { frames, stops, shown };
      };
      const plain = measure(false), kill = measure(true);
      expect(kill.frames, id).toBe(plain.frames); expect(kill.shown).toBe({ brenna: 'epee', oric: 'marteau', sifa: 'dague', ilse: 'lance' }[id]); expect(plain.shown).toBeNull(); expect(kill.stops.at(-1)).toBe(105);
    }
  });
  it('la posture parle la langue de l’arène, sans allouer', () => {
    const h = live('brenna'), at = (): string => h.hero.posture.anim; h.run(5); expect(at()).toBe('idle'); expect(h.hero.posture).toBe(h.hero.posture);
    mouse(0); h.run(3); expect(at()).toBe('windup'); mouse(0, 'mouseup'); const seen = new Set<string>(); for (let i = 0; i < 40; i++) { h.run(1); seen.add(at()); } expect([...seen]).toEqual(['windup', 'swing', 'recover', 'idle']);
    mouse(2); h.run(2); expect(at()).toBe('guard'); expect(h.hero.posture.guard).toBe(true); mouse(2, 'mouseup'); h.run(2);
    key('Space'); h.run(2); expect(at()).toBe('dodge'); key('Space', 'keyup'); h.run(60); key('KeyW'); h.run(30); expect(at()).toBe('move'); key('ShiftLeft'); h.run(30); expect(at()).toBe('run'); key('KeyW', 'keyup'); key('ShiftLeft', 'keyup'); h.run(60);
    h.hero.receiveHit({ amount: 1e4, dir: 'up', kind: 'heavy', from: new THREE.Vector3(0, 0, -1), sourceId: -1 } as never); expect(at()).toBe('dead'); h.hero.dispose();
    const s = live('sifa'); s.run(5); mouse(0); s.run(30); expect(s.hero.posture.anim).toBe('draw'); expect(s.hero.posture.draw).toBeGreaterThan(0.5); mouse(0, 'mouseup'); s.run(3); expect(s.hero.posture.anim).toBe('loose'); s.hero.dispose();
  });
});
