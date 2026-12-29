/** Sauvegardes d'époque : chacune a été écrite par le code de sa version, tiré de l'historique. Une partie commencée hier doit s'ouvrir demain.
 * Au changement de forme suivant, en ajouter une ici ; on ne retouche jamais celles qui existent. */
import { describe, expect, it } from 'vitest';
import { loadSave, readSave, SAVE_KEY, writeSave } from '../src/game/profile';
import { MemoryStore } from './aide';

const texts = import.meta.glob<string>('./sauvegardes/*.json', { query: '?raw', import: 'default', eager: true }), files = Object.keys(texts).sort();
type Raw = Record<string, unknown>;
const isObj = (v: unknown): v is Raw => typeof v === 'object' && v !== null && !Array.isArray(v);
/** Chemins de ce que `was` contenait et que `now` n'a plus, ou a changé. */
function lost(was: unknown, now: unknown, at = ''): string[] {
  if (isObj(was)) return Object.entries(was).flatMap(([k, v]) => lost(v, isObj(now) ? now[k] : undefined, `${at}/${k}`));
  // Les pièces possédées suivent l'ordre du catalogue, qui a été rangé depuis : seul leur contenu compte.
  if (at === '/gear' && Array.isArray(was) && Array.isArray(now)) { was = [...was].sort(); now = [...now].sort(); }
  return JSON.stringify(was) === JSON.stringify(now) ? [] : [`${at} : ${JSON.stringify(was)} devient ${JSON.stringify(now)}`];
}
const reopen = (text: string): { store: MemoryStore; now: Raw } => { const store = new MemoryStore(); store.setItem(SAVE_KEY, text); const s = loadSave(store); expect(writeSave(store, s)).toBe(true); return { store, now: JSON.parse(store.getItem(SAVE_KEY)!) as Raw }; };

describe('parties d’époque', () => {
  it('il y en a une par forme connue', () => expect(files.length).toBeGreaterThanOrEqual(21));
  for (const f of files) it(`${f.slice(14, -5)} : rien ne se perd, et relire ne change plus rien`, () => {
    const text = texts[f]!, { store, now } = reopen(text);
    expect(lost(JSON.parse(text), now)).toEqual([]); expect(readSave(text)).not.toBeNull(); expect(reopen(store.getItem(SAVE_KEY)!).now).toEqual(now);
  });
  it('avant l’équipement porté, les pièces possédées habillent le héros ; avant la maîtrise, ses nuits comptent', () => {
    const { profile, village } = loadSave(reopen(texts[files.find((f) => f.includes('fde0bec'))!]!).store);
    expect(Object.keys(profile.equipped).length).toBeGreaterThan(0); expect(profile.held.oric).toBeGreaterThan(0); expect(village.risen).toBe(4); expect(village.road.taken).toEqual([]);
  });
});
