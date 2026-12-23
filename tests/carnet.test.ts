/** Carnet des Sourds : pages, sauvegarde et compte des bonnes réponses. */
import { describe, expect, it } from 'vitest';
import type { FoeKind } from '../src/core/types';
import { SPECS } from '../src/foes/specs';
import { canDrill, Drill, DRILL_GOAL, FOE_BOOK, foesOf, isMet } from '../src/game/foebook';
import { createGameProgress } from '../src/game/progress';
import { FakeFoe, fakeWorld, MemoryStore } from './aide';

describe('pages du carnet', () => {
  it('une page par Sourd, une ligne par attaque du jeu, et pas une de plus', () => {
    expect(FOE_BOOK.map((p) => p.kind).sort()).toEqual(Object.keys(SPECS).sort());
    for (const p of FOE_BOOK) expect(p.moves.map((m) => m.id).sort(), p.kind).toEqual(Object.keys(SPECS[p.kind].attacks).sort());
  });
  it('textes : ni tiret long ni apostrophe droite', () => { expect(JSON.stringify(FOE_BOOK)).not.toMatch(/[—–']/); });
  it('Rôdeur connu d’avance, les autres à la rencontre, Vorgar jamais à l’exercice', () => {
    const p = { foes: {} }; expect(FOE_BOOK.filter((x) => canDrill(p, x.kind)).map((x) => x.kind)).toEqual(['rodeur']);
    const all = { foes: foesOf(5) }; expect(isMet(all, 'sonneur')).toBe(true); expect(canDrill(all, 'sonneur')).toBe(false); expect(canDrill(all, 'enclume')).toBe(true);
    expect(canDrill(all, 'inconnu' as FoeKind)).toBe(false);
  });
});

describe('compte des réponses', () => {
  it('cinq de suite, une seule annonce ; une blessure remet à zéro, garde du mauvais côté comprise', () => {
    const d = new Drill(); for (let i = 1; i < DRILL_GOAL; i++) expect(d.note('garde')).toBe(false);
    expect(d.note('travers')).toBe(false); expect(d.streak).toBe(0);
    for (let i = 1; i < DRILL_GOAL; i++) expect(d.note('ecart')).toBe(false);
    expect(d.note('parade')).toBe(true); expect(d.note('parade')).toBe(false);
    d.note('touche'); for (let i = 0; i < DRILL_GOAL; i++) expect(d.note('esquive')).toBe(false);
  });
});

describe('sauvegarde', () => {
  const load = (raw?: object) => { const w = fakeWorld(), store = new MemoryStore(), first = createGameProgress(w.ctx, store); first.save(); const k = [...store.data.keys()][0]!; if (raw) store.setItem(k, JSON.stringify({ ...JSON.parse(store.getItem(k)!), ...raw })); return { w, p: createGameProgress(w.ctx, store) }; };
  it('ancienne sauvegarde : les nuits tenues ouvrent les pages', () => {
    const { p } = load({ nightsWon: 3, foes: undefined }); expect(Object.keys(p.profile.foes).sort()).toEqual(['arbaletrier', 'fouisseur', 'piocheur', 'rodeur']);
  });
  it('valeurs folles écartées', () => {
    const { p } = load({ foes: { rodeur: { slain: -4, learned: 'oui' }, piocheur: 12, dragon: { slain: 3 }, enclume: { slain: 7, learned: true } } });
    expect(p.profile.foes).toEqual({ rodeur: { slain: 0, learned: false }, enclume: { slain: 7, learned: true } });
  });
  it('de nuit, voir ouvre la page et abattre compte ; hors nuit, rien', () => {
    const { w, p } = load(), foe = new FakeFoe(w.ctx.bus, 0, 3, 10, 'piocheur'), die = (): void => { w.ctx.bus.emit('foe:spawn', { foe }); w.ctx.bus.emit('foe:death', { foe, point: foe.position }); };
    die(); expect(p.profile.foes).toEqual({});
    p.startRun('brenna'); w.ctx.bus.emit('foe:spawn', { foe }); expect(p.profile.foes.piocheur).toEqual({ slain: 0, learned: false });
    die(); expect(p.profile.foes.piocheur!.slain).toBe(1);
  });
});
