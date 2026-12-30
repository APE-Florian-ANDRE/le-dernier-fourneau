/** Les marques : ce que le héros a choisi se voit sur lui, à sa place, et s'en va avec le choix. */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { HeroId, HeroStats, ModelId, Profile } from '../src/core/types';
import { duelSheet } from '../src/game/arena';
import { HERO_BASE } from '../src/game/balance';
import { marksOn } from '../src/game/portrait';
import { createGameProgress } from '../src/game/progress';
import { TRAITS } from '../src/game/traits';
import { VOIES } from '../src/game/voies';
import { Marques, WOOL } from '../src/player/marques';
import { SwingMachine } from '../src/player/swing';
import { ViewModel, type ViewState } from '../src/player/viewmodel';
import { fakeWorld, MemoryStore } from './aide';
import { realModels } from './modeles';

const MARKS = ['m_bande', 'm_ruban', 'm_bracelet', 'm_braise', 'm_virole'] as const, HEROES: HeroId[] = ['brenna', 'oric', 'sifa', 'ilse'];
const FULL: Partial<HeroStats> = { scar: { kind: 'rodeur', hurts: 1, deals: 1 }, voie: 'rempart', kept: 'sang_froid', noire: 'faim', grave: { kind: 'rodeur', how: 'effroi' } };
const still: ViewState = { swing: new SwingMachine(), guardUp: false, guardDir: 'left', running: false, pace: 0, stride: 0, lookX: 0, lookY: 0, drawing: false, draw: 0, vy: 0, lowered: false, bare: false, nearWall: false, flaming: false, boosted: false };
async function dressed(hero: HeroId, more: Partial<HeroStats>) {
  const { ctx } = fakeWorld(); await realModels(ctx, ['fps_arms', 'w_epee', 'w_bouclier', 'w_marteau', 'w_arc', 'w_dague', 'w_lance', 'w_fleche', 'w_maillon', ...MARKS] as ModelId[]);
  let st = { ...HERO_BASE[hero], ...more } as HeroStats; ctx.stats = () => st; const view = new ViewModel(ctx); view.setHero(hero); view.update(1 / 60, still); ctx.camera.updateMatrixWorld(true);
  const find = (id: string): THREE.Object3D | undefined => ctx.camera.getObjectByName(id);
  return { ctx, view, find, set: (s: Partial<HeroStats>) => { st = { ...HERO_BASE[hero], ...s } as HeroStats; view.update(1 / 60, still); } };
}
describe('sur les bras', () => {
  it('un héros neuf n’a rien ; chaque choix ajoute la sienne, et elle s’en va avec lui', async () => {
    const d = await dressed('oric', {}); for (const id of MARKS) expect(d.find(id), id).toBeUndefined();
    const by: Record<(typeof MARKS)[number], Partial<HeroStats>> = { m_bande: { scar: FULL.scar }, m_ruban: { voie: 'seisme' }, m_bracelet: { kept: FULL.kept }, m_braise: { noire: 'faim' }, m_virole: { grave: FULL.grave } };
    for (const id of MARKS) { d.set(by[id]); expect(MARKS.filter((m) => d.find(m)), id).toEqual([id]); } d.set({}); expect(MARKS.some((m) => d.find(m))).toBe(false);
  });
  it('chacune entoure ce qui la porte, chez les quatre héros', async () => {
    for (const h of HEROES) {
      const d = await dressed(h, FULL);
      for (const id of MARKS) {
        const o = d.find(id)!; expect(o, `${h} ${id}`).toBeDefined(); const on = o.parent!.name;
        expect(on, id).toBe(id === 'm_virole' ? '' : id === 'm_bande' || id === 'm_bracelet' ? 'forearm_l' : 'forearm_r');
        if (id !== 'm_virole') { const c = new THREE.Box3().setFromObject(o).getCenter(new THREE.Vector3()); expect(o.parent!.worldToLocal(c).setY(0).length(), id).toBeLessThan(0.02); }
      }
      d.view.dispose(); expect(MARKS.some((m) => d.find(m))).toBe(false);
    }
  });
  it('le ruban prend la couleur de la voie sans teindre celui des autres', async () => {
    const all = HEROES.flatMap((h) => VOIES[h].map((v) => v.id)); expect(new Set(all.map((v) => WOOL[v])).size).toBe(all.length);
    const d = await dressed('brenna', FULL), color = (): number => { let c = -1; d.find('m_ruban')!.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) c = (m.material as THREE.MeshStandardMaterial).color.getHex(); }); return c; };
    expect(color()).toBe(WOOL.rempart); d.set({ ...FULL, voie: 'fer_de_lance' }); expect(color()).toBe(WOOL.fer_de_lance);
    d.ctx.assets.spawn('m_ruban').root.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) expect((m.material as THREE.MeshStandardMaterial).color.getHex()).not.toBe(WOOL.fer_de_lance); });
  });
  it('un modèle manquant ne montre pas de volume de remplacement, et l’arène reste nue', () => {
    const { ctx } = fakeWorld(), m = new Marques(ctx.assets), arms = ctx.assets.spawn('fps_arms'), w = new THREE.Group(); m.attach('sifa', arms, w); m.show({ ...HERO_BASE.sifa, ...FULL } as HeroStats); expect(w.children).toHaveLength(0);
    for (const h of HEROES) { const s = duelSheet(h) as Partial<HeroStats>; for (const k of ['scar', 'voie', 'kept', 'noire', 'grave'] as const) expect(s[k], k).toBeUndefined(); }
  });
});
describe('dans la partie', () => {
  const book = (): { p: Profile; stats: () => HeroStats } => { const g = createGameProgress(fakeWorld().ctx, new MemoryStore()); return { p: g.profile, stats: () => { g.setHero('oric'); return g.stats(); } }; };
  it('les valeurs portent le trait gardé et la braise gardée', () => {
    const { p, stats } = book(), t = Object.keys(TRAITS)[0] as keyof typeof TRAITS; expect(stats().kept).toBeUndefined(); expect(stats().noire).toBeUndefined();
    p.traits = [t]; p.roots = { oric: { n: 20, kept: t } }; p.noires = { oric: { n: 3, last: 'faim', kept: true } }; expect(stats()).toMatchObject({ kept: t, noire: 'faim' });
    p.noires.oric!.kept = false; expect(stats().noire).toBeUndefined();
  });
  it('le portrait dit où la voir, et seulement quand elle s’y voit', () => {
    const { p } = book(), t = Object.keys(TRAITS)[0] as keyof typeof TRAITS, seen = (w: string): string | undefined => marksOn(p, 'oric').find((m) => m.what === w)!.seen;
    p.traits = [t]; p.bent = { oric: t }; expect(seen('Traits')).toBeUndefined(); p.roots = { oric: { n: 20, kept: t } }; expect(seen('Traits')).toMatch(/bracelet/);
    p.noires = { oric: { n: 3, last: 'faim', kept: false } }; expect(seen('Braise noire')).toBeUndefined(); p.noires.oric!.kept = true; expect(seen('Braise noire')).toMatch(/poignet droit/); expect(seen('Voie')).toBeUndefined();
  });
});
