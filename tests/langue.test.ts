/** Traduction : lexique complet, trous respectés, phrases recomposées. */
import { describe, expect, it } from 'vitest';
// @ts-expect-error — les types de Node ne sont pas installés ; vitest, lui, tourne bien dans Node.
import { readdirSync, readFileSync } from 'node:fs';
import lexicon, { PARTS } from '../src/langue/lexique';
import { guess } from '../src/langue';
import { Translator } from '../src/langue/translate';
import { cleanSettings } from '../src/game/profile';
import neutral from '../tools/langue/neutres.json';
// @ts-expect-error outil en JavaScript, sans types
import { texts } from '../tools/langue/extraire.mjs';

/** Identifiants relevés à tort : le fichier commun, puis un par lot. */
const lots = readdirSync('tools/langue/neutres') as string[], ignored = [...neutral, ...lots.flatMap((f) => JSON.parse(readFileSync(`tools/langue/neutres/${f}`, 'utf8')) as string[])];
const words = lexicon, tr = new Translator(words), holes = (s: string): string[] => [...new Set(s.match(/\{[^{}]*\}/g) ?? [])].sort();

describe('lexique anglais', () => {
  it('contient chaque texte français du code', () => {
    const known = new Set([...Object.keys(words), ...ignored.map((s) => s.trim())]);
    // Un texte nouveau se traduit dans src/langue/en.json, ou dans en/<lot>.json ; un identifiant se range dans tools/langue/neutres.json, ou neutres/<lot>.json.
    expect([...(texts() as Map<string, string>)].filter(([s]) => !known.has(s.trim())).map(([s, f]) => `${f} : ${s}`)).toEqual([]);
  });
  it('n’écrit une phrase que dans un seul fichier, et lit tous les fichiers', () => {
    const seen = new Map<string, string>(), twice: string[] = [];
    for (const [f, part] of Object.entries(PARTS)) for (const k of Object.keys(part)) { if (seen.has(k)) twice.push(`${k} : ${seen.get(k)} et ${f}`); seen.set(k, f); }
    expect(twice).toEqual([]);
    expect(Object.keys(PARTS).slice(1).map((l) => `${l}.json`).sort()).toEqual(readdirSync('src/langue/en').sort()); expect([...lots].sort()).toEqual(readdirSync('src/langue/en').sort());
  });
  it('n’invente aucun trou et ne garde pas de ponctuation française', () => {
    const plural = /parfaite|vague|éclat|nuit|vague|pièce|duel|mise|point|abattu/;
    for (const [fr, en] of Object.entries(words)) {
      expect(en.trim(), fr).not.toBe(''); for (const x of holes(en)) expect(holes(fr), fr).toContain(x);
      if (!plural.test(fr)) expect(holes(en), fr).toEqual(holes(fr));
      expect(en, fr).not.toMatch(/ [:;!?%]|[«»—]/);
    }
  });
});

describe('traducteur', () => {
  it('rend les phrases à trous, leurs noms et leurs nombres', () => {
    expect(tr.text('Manche 3. 2 à 0')).toBe('Round 3. 2 to 0');
    expect(tr.text('Manche gagnée. 1 à 0')).toBe('Round won. 1 to 0');
    expect(tr.text('Il manque 1 250 or')).toBe('1,250 gold short');
    expect(tr.text('Vous visez : Pied ferme')).toBe('You are aiming for: Firm footing');
    expect(tr.text('PV des Sourds +12 %.')).toBe('Tolled HP +12%.');
    expect(tr.text('2 éclats de scorie')).toBe('2 slag shards'); expect(tr.text('1 éclat de scorie')).toBe('1 slag shard');
    expect(tr.text('Une zone rouge au sol ne se pare pas : Espace, pour esquiver de côté.')).toBe('A red zone on the ground cannot be parried: Space, to dodge sideways.');
  });
  it('garde les espaces du bord et met bout à bout ce qu’il connaît', () => {
    expect(tr.text('Une voix d’homme. C’est encore vous ? Bon. Bonne nuit, alors.')).toBe('A man’s voice. You again? Fine. Good night, then.');
    expect(tr.text('Garder son souffle : ne pas tomber à bout de souffle plus d’une fois, 25 or.\nPieds légers : esquiver 8 fois, 20 or.')).toBe('Save your breath: do not run out of breath more than once, 25 gold.\nLight feet: dodge 8 times, 20 gold.');
    expect(tr.text('Jurés : ')).toBe('Sworn: '); expect(tr.text('Répit. Reprendre')).toBe('Respite. Resume');
  });
  it('laisse passer nombres et noms, et retient ce qui manque', () => {
    expect(tr.text('12')).toBe('12'); expect(tr.text('37 %')).toBe('37%'); expect(tr.text('× 1,25')).toBe('× 1.25');
    expect(tr.text('Zorglub')).toBe('Zorglub'); expect(tr.missing.has('Zorglub')).toBe(true);
  });
  it('rend un texte déjà traduit tel quel', () => { for (const s of ['Maximum HP +7.', 'Round 3. 2 to 0']) expect(tr.text(s)).toBe(s); });
  it('la langue se devine sans partie, et se relit dans la sauvegarde', () => {
    expect([guess('fr-CA'), guess('en-US'), guess('de'), guess(undefined)]).toEqual(['fr', 'en', 'en', 'fr']);
    expect([cleanSettings({}).language, cleanSettings({ language: 'en' }).language, cleanSettings({ language: 'xx' }).language]).toEqual(['fr', 'en', 'fr']);
  });
});
