/** Téléchargement d'avance : discret, un à la fois, et jamais au détriment du vrai chargement. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ModelId } from '../src/core/types';
import { Ahead, PATIENCE, worthIt } from '../src/game/ahead';
import { modelsOf } from '../src/game/places';

const IDS: ModelId[] = ['f_rodeur', 'f_enclume', 'p_terrier'];
let asked: string[], live: number, most: number, fail: string | null;
const page = (protocol = 'https:', connection?: object): void => { vi.stubGlobal('location', { protocol }); vi.stubGlobal('navigator', { connection }); };
beforeEach(() => {
  vi.useFakeTimers(); asked = []; live = most = 0; fail = null; page();
  vi.stubGlobal('fetch', async (url: string, o: { signal: AbortSignal }) => {
    asked.push(url); most = Math.max(most, ++live);
    try { await new Promise<void>((go, no) => { setTimeout(go, 100); o.signal.addEventListener('abort', () => no(new Error('arrêt'))); }); } finally { live--; }
    return { ok: url !== fail, arrayBuffer: async () => new ArrayBuffer(1) };
  });
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

describe('téléchargement d’avance', () => {
  it('attend, puis demande un fichier à la fois, chacun une seule fois', async () => {
    const a = new Ahead(); a.start(IDS); await vi.advanceTimersByTimeAsync(PATIENCE - 1); expect(asked).toEqual([]);
    await vi.advanceTimersByTimeAsync(1000); expect(asked).toEqual(IDS.map((i) => `models/${i}.glb`)); expect(most).toBe(1);
    a.start(IDS); await vi.advanceTimersByTimeAsync(PATIENCE + 1000); expect(asked).toHaveLength(3);
  });
  it('s’arrête dès que le joueur part, avant comme pendant, et reprend où il en était', async () => {
    const a = new Ahead(); a.start(IDS); a.stop(); await vi.advanceTimersByTimeAsync(PATIENCE * 2); expect(asked).toEqual([]);
    a.start(IDS); await vi.advanceTimersByTimeAsync(PATIENCE + 150); expect(asked).toHaveLength(2); a.stop(); await vi.advanceTimersByTimeAsync(1000); expect(asked).toHaveLength(2);
    a.start(IDS); await vi.advanceTimersByTimeAsync(PATIENCE + 1000); expect(asked.slice(2)).toEqual(['models/f_enclume.glb', 'models/p_terrier.glb']);
  });
  it('un fichier refusé arrête tout sans erreur', async () => {
    fail = 'models/f_rodeur.glb'; new Ahead().start(IDS); await vi.advanceTimersByTimeAsync(PATIENCE + 1000); expect(asked).toHaveLength(1);
  });
  it('rien dans l’application, ni avec un forfait à ménager', () => {
    expect(worthIt()).toBe(true); page('jeu:'); expect(worthIt()).toBe(false); page('https:', { saveData: true }); expect(worthIt()).toBe(false);
    page('https:', { effectiveType: '2g' }); expect(worthIt()).toBe(false); page('https:', { effectiveType: '4g' }); expect(worthIt()).toBe(true);
  });
  it('la nuit a bien des modèles que le village n’a pas', () => { expect(modelsOf('forge').filter((m) => !modelsOf('village').includes(m)).length).toBeGreaterThan(8); });
});
