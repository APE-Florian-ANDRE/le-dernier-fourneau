/** Trajet à pied : le vrai aiguillage, sur les vraies galeries, avec des lieux de remplacement. Le héros n'est jamais déplacé que par ses pas. */
import * as THREE from 'three';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { GALLERY, mouthOf, PASSAGES } from '../src/core/route';
import { isNight, NIGHT_PLACES } from '../src/core/route';
import type { DoorId, Level, LevelId } from '../src/core/types';
import { NIGHTS } from '../src/foes/nights';
import { keepPrograms } from '../src/game/antechamber';
import { Trek, type TrekPlaces } from '../src/game/trek';
import { fakeWorld, flatLevel } from './aide';

const { portail, forge, sape } = PASSAGES;
/** `slow` : lieux qui n'en finissent pas de se préparer. `broken` : lieux qui échouent. */
const journey = (won = 0) => {
  const { ctx } = fakeWorld(), at = ctx.player().position, seals = new Map<string, boolean>(), log: string[] = [], calls: LevelId[] = [], slow = new Set<LevelId>(), broken = new Set<LevelId>();
  ctx.won = () => won;
  const make = (id: LevelId): Level => ({ ...flatLevel(), id, setWatch: vi.fn(), setDawn: vi.fn(), seal: (d: DoorId | 'seuil', on: boolean) => { seals.set(`${id}:${d}`, on); }, rule: { start: vi.fn(), step: vi.fn(), stop: vi.fn() }, interactables: isNight(id) ? [{ id: 'feu', label: '', position: new THREE.Vector3(), radius: 2 }] : [] }) as unknown as Level;
  let here = make('village'), next: Level | null = null, state = 'absent';
  const places: TrekPlaces = {
    get id() { return here.id; }, get spareId() { return next?.id ?? null; }, current: () => here,
    readiness: (id) => (id === here.id ? 'pret' : next?.id === id ? state : 'absent'),
    approach: async (id) => { if (next?.id === id) return; calls.push(id); if (broken.has(id)) throw new Error('hors ligne'); next = make(id); state = slow.has(id) ? 'decor' : 'pret'; },
    drop: () => { next = null; }, cross: (id) => { if (next?.id !== id) throw new Error(`pas prêt : ${id}`); const old = here; here = next; next = old; state = 'pret'; return here; },
  };
  const trek = new Trek({ ctx, places, leaving: () => log.push('sort'), entered: (from, to) => log.push(`${from}>${to}`) });
  ctx.bus.on('place:cross', (e) => log.push(`échange ${e.to}`));
  const wait = async (s: number): Promise<void> => { for (let i = Math.round(s * 20); i > 0; i--) { trek.step(0.05); await Promise.resolve(); await Promise.resolve(); } };
  const walk = async (x: number, z: number): Promise<void> => { while (Math.hypot(x - at.x, z - at.z) > 0.01) { const d = Math.hypot(x - at.x, z - at.z), k = Math.min(1, 0.25 / d); at.x += (x - at.x) * k; at.z += (z - at.z) * k; const { x: x0, z: z0 } = at; await wait(0.05); expect([at.x, at.z]).toEqual([x0, z0]); } };
  /** Franchit une galerie par ses deux jambes. */
  const through = async (p: typeof forge, north: boolean): Promise<void> => {
    const a = mouthOf(p, p.a), b = mouthOf(p, p.b), [m, n] = north ? [a, b] : [b, a]; await walk(m[0], m[1]); await walk(m[0], p.at[1]); await walk(n[0], p.at[1]); await walk(n[0], n[1]);
  };
  return { ctx, at, trek, places, seals, log, calls, slow, broken, wait, walk, through };
};
type Journey = ReturnType<typeof journey>;
const climb = async (j: Journey): Promise<void> => { await j.wait(5); await j.through(portail, true); await j.walk(-20, -90); await j.through(forge, true); };

describe('trajet à pied', () => {
  let j: Journey; beforeEach(() => { j = journey(); j.at.set(0, 1, -15); });
  it('du village à la terrasse et retour, chaque lieu change une seule fois, dans l’ordre', async () => {
    await climb(j); expect(j.places.id).toBe('forge'); expect(j.log).toEqual(['sort', 'échange chemin', 'village>chemin', 'sort', 'échange forge', 'chemin>forge']);
    j.log.length = 0; await j.through(forge, false); await j.walk(0, -60); await j.through(portail, false);
    expect(j.places.id).toBe('village'); expect(j.log.filter((l) => l.startsWith('échange'))).toEqual(['échange chemin', 'échange village']);
  });
  it('l’échange attend le dépassement du plan : piétiner dessus ne fait rien clignoter', async () => {
    await j.wait(5); await j.walk(...mouthOf(portail, 'village') as [number, number]); await j.walk(mouthOf(portail, 'village')[0], portail.at[1]);
    for (let i = 0; i < 5; i++) { await j.walk(portail.at[0] + GALLERY.slack - 0.1, portail.at[1]); await j.walk(portail.at[0] - GALLERY.slack + 0.1, portail.at[1]); } expect(j.log).toEqual([]);
    await j.walk(portail.at[0] + GALLERY.slack + 0.1, portail.at[1]); expect(j.places.id).toBe('chemin');
    for (let i = 0; i < 5; i++) { await j.walk(portail.at[0] - GALLERY.slack + 0.1, portail.at[1]); await j.walk(portail.at[0] + GALLERY.slack - 0.1, portail.at[1]); } expect(j.log.filter((l) => l.startsWith('échange'))).toHaveLength(1);
  });
  it('près de l’escalier de la Fosse, c’est elle qui se prépare ; en s’éloignant, le chemin reprend sa place', async () => {
    j.places.current().interactables.push({ id: 'arene', label: '', position: new THREE.Vector3(-20, 0, -2), radius: 1.5 });
    await j.wait(5); expect(j.places.spareId).toBe('chemin'); await j.walk(-14, -2); expect(j.places.spareId).toBe('arene'); await j.walk(-10, -2); expect(j.places.spareId).toBe('arene');
    await j.walk(0, -15); expect(j.places.spareId).toBe('chemin'); await j.wait(1); expect(j.seals.get('village:portail')).toBe(false);
  });
  it('un lieu pas prêt garde sa herse baissée, puis on dit pourquoi', async () => {
    const said: unknown[] = []; j.ctx.bus.on('place:wait', (e) => said.push([e.door, e.on, e.failed])); j.slow.add('chemin');
    await j.wait(5); await j.walk(0, -27.5); expect(j.seals.get('village:portail')).toBe(true); expect(j.places.id).toBe('village');
    await j.wait(2); expect(said).toEqual([]); await j.wait(2); expect(said).toEqual([['portail', true, false]]);
    await j.walk(0, -15); expect(said.at(-1)).toEqual(['portail', false, false]);
  });
  it('un lieu qui échoue est redemandé, sans insister à chaque image', async () => {
    j.broken.add('chemin'); await j.wait(5); const n = j.calls.length; expect(n).toBeGreaterThan(0); expect(n).toBeLessThan(3); await j.wait(6); expect(j.calls.length).toBeLessThan(5);
    j.broken.clear(); await j.wait(6); expect(j.places.readiness('chemin')).toBe('pret');
  });
  it('sur la route, le village reste prêt près du portail, puis la terrasse prend sa place ; les arènes des nuits à venir restent closes', async () => {
    await j.wait(5); await j.through(portail, true); expect(j.places.spareId).toBe('village'); await j.walk(-20, -90); expect(j.places.spareId).toBe('forge'); await j.wait(1);
    expect(j.seals.get('chemin:forge')).toBe(false); for (const d of ['neige', 'sape', 'fonte', 'cloche', 'portail'] as const) expect(j.seals.get(`chemin:${d}`), d).toBe(true);
  });
  it('le feu ne se rallume qu’après être ressorti, et l’arène revient à la nuit hors de vue', async () => {
    await climb(j); const feu = j.places.current().interactables[0]!; expect(feu.hidden).toBe(false);
    j.trek.dawned = true; await j.wait(0.1); expect(feu.hidden).toBe(true);
    await j.through(forge, false); await j.through(forge, true); const back = j.places.current(); expect(back.interactables[0]!.hidden).toBe(false); expect(back.setDawn).toHaveBeenLastCalledWith(0);
    // Hors de vue, l'arène quittée s'est remise en ordre.
    expect(back.rule!.stop).toHaveBeenCalled();
  });
  it('le but est la première nuit à tenir, ou celle qu’on choisit ; rentrer l’efface jusqu’au village', async () => {
    const k = journey(2); k.at.set(0, 1, -15); expect(k.trek.goal).toBe(NIGHTS[2]); k.trek.aim(NIGHTS[0]!); expect(k.trek.goal).toBe(NIGHTS[0]); expect(k.trek.specAt('forge')).toBe(NIGHTS[0]);
    k.trek.aim(null); expect(k.trek.goal).toBeNull(); k.trek.aim(NIGHTS[2]!); await k.wait(5); await k.through(portail, true); await k.walk(0, -90); await k.through(sape, true); expect(k.places.id).toBe('sape');
    k.trek.aim(null); expect(k.trek.goal).toBeNull(); expect(k.trek.specAt('sape')).toBe(NIGHTS[2]); expect(k.trek.specAt('forge')).toBe(NIGHTS[0]); expect(k.trek.specAt('cloche')).toBeNull();
    await k.through(sape, false); await k.walk(0, -60); await k.through(portail, false); expect(k.trek.goal).toBe(NIGHTS[2]);
    expect(journey(5).trek.goal).toBeNull(); expect(journey(5).trek.specAt('cloche')).toBe(NIGHTS[4]);
  });
  it('d’une arène à la suivante sans repasser au village, les cinq d’affilée', async () => {
    const k = journey(5); k.at.set(0, 1, -15); await k.wait(5); await k.through(portail, true);
    for (const [i, id] of NIGHT_PLACES.entries()) { k.trek.aim(NIGHTS[i]!); await k.walk(0, -90); await k.walk(mouthOf(PASSAGES[id], 'chemin')[0], -100); await k.through(PASSAGES[id], true); expect(k.places.id).toBe(id); expect(k.trek.specAt(id)).toBe(NIGHTS[i]); await k.through(PASSAGES[id], false); }
    expect(k.log.filter((l) => l.startsWith('échange'))).toEqual(['échange chemin', ...NIGHT_PLACES.flatMap((id) => [`échange ${id}`, 'échange chemin'])]);
  });
});

describe('préparation du lieu voisin', () => {
  it('un programme compilé est retenu une seule fois : le lieu parti, il reste, et rien ne s’accumule', () => {
    const a = { usedTimes: 2 }, b = { usedTimes: 1 }, r = { info: { programs: [a] } } as unknown as THREE.WebGLRenderer;
    keepPrograms(r); keepPrograms(r); expect(a.usedTimes).toBe(3); (r.info.programs as unknown[]).push(b); keepPrograms(r); expect([a.usedTimes, b.usedTimes]).toEqual([3, 2]);
    expect(() => keepPrograms({} as THREE.WebGLRenderer)).not.toThrow();
  });
});
