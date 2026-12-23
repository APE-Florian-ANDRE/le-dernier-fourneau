/** Export et import : rien ne remplace une partie sans vérification ni copie. */
import { describe, expect, it, vi } from 'vitest';
import { cleanSave, cleanSettings, defaultProfile, defaultVillage, exportSave, FORMER_KEY, formerSave, loadSave, readSave, replaceSave, SAVE_KEY, serverOf, writeSave, type SaveData } from '../src/game/profile';
import { MemoryStore } from './aide';

const save = (gold: number, nightsWon = 2): SaveData => { const profile = defaultProfile(); Object.assign(profile, { gold, nightsWon }); return { profile, village: defaultVillage() }; };
const stored = (gold: number): MemoryStore => { const s = new MemoryStore(); writeSave(s, save(gold)); return s; };

describe('import', () => {
  it('ce qui sort relit à l’identique', () => {
    const text = exportSave(stored(120))!;
    expect(readSave(text)).toEqual(save(120)); expect(exportSave(new MemoryStore())).toBeNull(); expect(exportSave(null)).toBeNull();
  });
  it('refuse ce qui n’est pas une sauvegarde du jeu', () => {
    for (const t of [null, '', '{', '[]', 'null', '12', '{}', '{"version":2,"gold":1,"nightsWon":1}', '{"version":1,"gold":"9","nightsWon":1}', JSON.stringify({ ...save(1).profile, bourrage: 'x'.repeat(200_000) })]) expect(readSave(t), String(t).slice(0, 40)).toBeNull();
  });
  it('un fichier trafiqué est ramené dans les bornes', () => {
    const p = readSave('{"version":1,"gold":1e12,"nightsWon":99,"gear":["<b>"],"settings":{"server":"javascript:1","name":"\\u0000Li\\nse"},"__proto__":{"x":1}}')!.profile;
    expect(p).toMatchObject({ gold: 999_999, nightsWon: 5, gear: [], settings: { server: '', name: 'Li se' } }); expect((p as unknown as { x?: number }).x).toBeUndefined();
  });
  it('une vieille sauvegarde passe sans perte', () => {
    const old = { version: 1, gold: 77, hero: 'oric', nightsWon: 3, best: { 1: 200 }, upgrades: {}, gear: ['gants_suie'], seenGuide: true, settings: { volume: 0.4 } };
    expect(readSave(JSON.stringify(old))).toEqual(cleanSave(old));
  });
});

describe('remplacement', () => {
  it('met l’ancienne de côté, et le jeu encore ouvert ne réécrit plus par-dessus', () => {
    const s = stored(10); expect(replaceSave(s, save(900))).toBe(true);
    expect(loadSave(s).profile.gold).toBe(900); expect(formerSave(s)!.profile.gold).toBe(10);
    // `pagehide` sauvegarde la partie en mémoire : elle ne doit plus rien écraser.
    expect(writeSave(s, save(10))).toBe(false); expect(loadSave(s).profile.gold).toBe(900);
  });
  it('revenir à la partie d’avant échange les deux', () => {
    const s = stored(10); replaceSave(s, save(900));
    const after = new MemoryStore(); for (const [k, v] of s.data) after.setItem(k, v);
    expect(replaceSave(after, formerSave(after)!)).toBe(true); expect(loadSave(after).profile.gold).toBe(10); expect(formerSave(after)!.profile.gold).toBe(900);
  });
  it('sans place pour la copie, rien ne change', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    for (const full of [FORMER_KEY, SAVE_KEY]) {
      const s = stored(10), put = s.setItem.bind(s); s.setItem = (k, v) => { if (k === full) throw new Error('plein'); put(k, v); };
      expect(replaceSave(s, save(900))).toBe(false); expect(loadSave(s).profile.gold).toBe(10);
    }
    expect(replaceSave(null, save(1))).toBe(false);
  });
});

it('serveur : celui du joueur passe avant celui du jeu, qui n’entre jamais dans la sauvegarde', () => {
  expect(serverOf({ server: '' }, 'wss://jeu.fr')).toBe('wss://jeu.fr'); expect(serverOf({ server: 'ws://localhost:8790' }, 'wss://jeu.fr')).toBe('ws://localhost:8790');
  expect(cleanSettings({}).server).toBe('');
});
