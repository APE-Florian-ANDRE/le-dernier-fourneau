/** Parures d'arène : gagnées, portées, montrées, et sans effet sur les chiffres. */
// @ts-expect-error — les types de Node ne sont pas installés ; vitest, lui, tourne bien dans Node.
import { readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ARMS, armsOf, LOOKS } from '../src/core/looks';
import { AssetLibrary } from '../src/core/assets';
import { claim, CHAMPIONS, duelSheet } from '../src/game/arena';
import { HERO_IDS } from '../src/game/balance';
import { GIFTS, giftText, LOOK_NAMES, lookViews, ownsLook, wornLook } from '../src/game/looks';
import { cleanSave } from '../src/game/profile';
import { computeStats, type StatsInput } from '../src/game/stats';
import { readToClient, readToServer } from '../src/net/verify';

const fresh = (o: object = {}) => cleanSave(o).profile;

describe('parures', () => {
  it('chaque champion en donne une, chaque héros peut toutes les gagner', () => {
    expect(GIFTS.map((g) => [g.champion, g.name])).toEqual(CHAMPIONS.map((c) => [c.id, c.name]));
    expect(new Set(GIFTS.map((g) => `${g.hero} ${g.look}`)).size).toBe(HERO_IDS.length * 2);
    const p = fresh(); for (const h of HERO_IDS) for (const l of LOOKS) expect(ownsLook(p, h, l)).toBe(false);
    for (const g of GIFTS) { claim(p, g.champion); expect(ownsLook(p, g.hero, g.look)).toBe(true); expect(giftText(g.champion)).toContain(LOOK_NAMES[g.look]); }
    for (const h of HERO_IDS) expect(lookViews(p, h).filter((v) => !v.owned).map((v) => v.look)).toEqual(['braise']);
    p.arena.cups = 1; for (const h of HERO_IDS) expect(lookViews(p, h).every((v) => v.owned)).toBe(true);
    expect(giftText('coupe')).toContain('tous vos héros');
  });
  it('une vieille sauvegarde retrouve ce qu’elle a gagné ; un choix sans victoire ne se porte pas', () => {
    const old = fresh({ arena: { beaten: ['perrine'], won: 1, lost: 0 } }); expect(old.looks).toEqual({}); expect(ownsLook(old, 'brenna', 'bleui')).toBe(true); expect(wornLook(old, 'brenna')).toBeNull();
    const p = fresh({ looks: { brenna: 'bleui', oric: 'or', sifa: 'braise', autre: 'bleui' }, arena: { beaten: ['perrine'] } });
    expect(p.looks).toEqual({ brenna: 'bleui', sifa: 'braise' }); expect(wornLook(p, 'brenna')).toBe('bleui'); expect(wornLook(p, 'sifa')).toBeNull();
    expect(cleanSave(JSON.parse(JSON.stringify(p))).profile.looks).toEqual(p.looks);
    for (const bad of [null, 3, 'bleui', ['bleui']]) expect(fresh({ looks: bad }).looks).toEqual({});
  });
  it('rien n’en dépend dans les chiffres, ni la nuit ni dans la Fosse', () => {
    const read = (look: 'braise' | null): unknown => { const p = fresh({ arena: { cups: 1 }, looks: look ? { oric: look } : {} }), out = { ...duelSheet('oric') };
      computeStats(out, { hero: 'oric', run: { weapons: [], gifts: [] }, upgrades: p.upgrades, equipped: p.equipped, gearLevels: p.gearLevels, blessed: false, boons: [], mods: {}, surge: null } as unknown as StatsInput); return [out, duelSheet('oric')]; };
    expect(read('braise')).toEqual(read(null));
  });
  it('les textures livrées sont au complet, et le portrait de chacune', () => {
    const got = new Set(readdirSync('public/models/parures')), seen = new Set(readdirSync('public/images/ecrans'));
    const want = HERO_IDS.flatMap((h) => LOOKS.flatMap((l) => armsOf(h).flatMap((a) => ['color', 'orm', ...(l === 'braise' ? ['emit'] : [])].map((k) => `${a}_${l}_${k}.webp`))));
    expect([...got].sort()).toEqual(want.sort()); for (const h of HERO_IDS) for (const l of LOOKS) expect(seen.has(`${h}_${l}.webp`)).toBe(true);
    expect(armsOf('oric')).toEqual([ARMS.oric[0]]);
  });
  it('en ligne, elle voyage ; absente ou inconnue, le message passe quand même', () => {
    const hi = { k: 'bonjour', v: 1, hero: 'oric', name: 'Max' }, face = { k: 'face', side: 1, hero: 'oric', name: 'Max' };
    for (const [m, read] of [[hi, readToServer], [face, readToClient]] as const) {
      expect(read(m)).toEqual(m); expect(read({ ...m, look: 'airain' })).toEqual({ ...m, look: 'airain' });
      for (const look of ['diamant', 3, null, '__proto__']) expect(read({ ...m, look })).toEqual(m);
    }
  });
  it('sans modèle chargé, demander une parure ne casse rien', async () => {
    const a = new AssetLibrary(); await a.wear(['w_epee'], 'bleui'); const { root } = a.spawn('w_epee'); expect(a.coat(root, 'w_epee', 'bleui')).toBe(false); a.strip([], null);
  });
});
