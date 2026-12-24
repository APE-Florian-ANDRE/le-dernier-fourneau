/** Accueil des joueurs venus par le site : petite fenêtre, téléphone, vignette du lien, avis après une nuit. */
// @ts-expect-error — les types de Node ne sont pas installés ; vitest, lui, tourne bien dans Node.
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ScreenEnv, ReportData } from '../src/ui/data';
import { El, fakeDocument } from './fauxdom';

type Feedback = typeof import('../src/ui/feedback');
const win = Object.assign(new EventTarget(), { innerWidth: 1280, innerHeight: 720, fine: true, matchMedia: () => ({ matches: win.fine }), open: vi.fn(), bureau: undefined as unknown }) as EventTarget & Record<string, any>;
// Chargé une fois la fausse page en place : l'interface la lit dès l'import.
let answers: Feedback['answers'], compose: Feedback['compose'], forgetAnswers: Feedback['forgetAnswers'], issueUrl: Feedback['issueUrl'], rememberNight: Feedback['rememberNight'], LONGEST: number;
let copied: string[] = [], refuse = false, pads: unknown[] = [];
beforeAll(async () => {
  vi.stubGlobal('window', win); vi.stubGlobal('document', fakeDocument()); vi.stubGlobal('location', { href: 'https://exemple.test/jeu/' });
  vi.stubGlobal('navigator', { clipboard: { writeText: async (t: string) => { if (refuse) throw new Error('non'); copied.push(t); } }, getGamepads: () => pads });
  for (const k of ['Element', 'HTMLElement']) vi.stubGlobal(k, El);
  Object.assign(El.prototype, { remove(this: El) { const p = this.parent; if (p) { p.kids = p.kids.filter((k) => k !== this); this.parent = null; } } });
  ({ answers, compose, forgetAnswers, issueUrl, rememberNight, LONGEST } = await import('../src/ui/feedback'));
});
beforeEach(() => { forgetAnswers(); copied = []; refuse = false; pads = []; win.fine = true; win.bureau = undefined; win.open.mockClear(); });
afterAll(() => { vi.unstubAllGlobals(); });
const NIGHT: ReportData = { won: false, night: 2, time: 185, kills: 14, level: 4, gold: 60, record: false, notes: { wounds: [{ kind: 'rodeur', lost: 61.6 }, { kind: null, lost: 4 }], blocked: 5, wrongSide: 2, parried: 3, dodged: 7, perfect: 1 } };
const S = { quality: 'high', language: 'fr' } as const;
const settle = (): Promise<void> => new Promise((r) => setTimeout(r, 0));

describe('texte de l’avis', () => {
  it('réponses, dernière nuit et façon de jouer ; rien d’autre', () => {
    rememberNight(NIGHT, 'brenna'); Object.assign(answers, { again: 'Oui', annoyed: ' La garde ' });
    const t = compose(answers, S);
    for (const s of ['Relancer une nuit demain ?\nOui', 'Mal au cœur ?\n(sans réponse)', 'Le plus agaçant\nLa garde\n', 'Nuit 2', 'perdue', 'Brenna Valdrec', 'Sourds abattus : 14', ' 62, Autre 4', 'parades 3', 'navigateur', '1280 × 720']) expect(t).toContain(s);
    expect(t).not.toMatch(/undefined|null|NaN|Mozilla|https?:/);
  });
  it('sans nuit jouée, il le dit ; une veille compte ses vagues', () => {
    expect(compose(answers, S)).toContain('aucune depuis'); rememberNight({ ...NIGHT, vigil: 12, notes: undefined }, 'oric'); expect(compose(answers, S)).toContain('Veille, 12 vagues');
  });
  it('l’adresse GitHub porte le texte entier, même au plus long', () => {
    Object.assign(answers, { annoyed: 'é&#?'.repeat(LONGEST / 4), liked: 'œ'.repeat(LONGEST) }); rememberNight(NIGHT, 'ilse');
    const t = compose(answers, S), u = new URL(issueUrl(t)); expect(u.host).toBe('github.com'); expect(u.searchParams.get('body')).toBe(t);
    expect(u.href.length).toBeLessThan(8000);
  });
});

describe('écran d’avis', () => {
  const open = async (): Promise<{ el: El; back: ReturnType<typeof vi.fn>; press(t: string): void; say(): string; key(c: string): boolean }> => {
    const { feedbackScreen } = await import('../src/ui/screens/feedback'), back = vi.fn(), v = feedbackScreen({ back, ctx: { settings: S } } as unknown as ScreenEnv), el = v.el as unknown as El;
    return { el, back, say: () => el.querySelector('.fb-say')!.textContent, key: (c) => !!v.onKey?.(c), press: (t) => { const b = el.querySelectorAll('button').find((x) => x.textContent.startsWith(t)); expect(b, t).toBeDefined(); b!.click(); } };
  };
  it('vide, rien ne part ; une réponse suffit, et se retrouve en revenant', async () => {
    const s = await open(); s.press('Copier mon avis'); s.press('Le publier'); await settle(); expect(copied).toEqual([]); expect(win.open).not.toHaveBeenCalled(); expect(s.say()).toContain('Répondez d’abord');
    s.press('Peut-être'); s.press('Copier mon avis'); await settle(); expect(copied).toHaveLength(1); expect(copied[0]).toContain('Peut-être'); expect(s.say()).toContain('Copié');
    const again = await open(); expect(again.el.querySelectorAll('button').find((b) => b.textContent === 'Peut-être')!.getAttribute('aria-pressed')).toBe('true');
    again.press('Peut-être'); expect(answers.again).toBe('');
  });
  it('publier ouvre GitHub ; copie refusée, il le dit ; Échap revient', async () => {
    const s = await open(); s.press('Trop dure'); s.press('Le publier'); expect(win.open.mock.calls[0]![0]).toContain('github.com'); expect(win.open.mock.calls[0]![2]).toBe('noopener');
    refuse = true; s.press('Copier mon avis'); await settle(); expect(s.say()).toContain('refusée'); expect(s.key('Escape')).toBe(true); expect(s.back).toHaveBeenCalledOnce();
  });
});

describe('avant de charger', () => {
  it('souris, manette ou application : on joue ; au doigt seul, on demande', async () => {
    const { playable } = await import('../src/ui/welcome'); expect(playable()).toBe(true); win.fine = false; expect(playable()).toBe(false);
    pads = [null, {}]; expect(playable()).toBe(true); pads = [null]; win.bureau = {}; expect(playable()).toBe(true);
  });
  it('on peut insister, ou brancher une manette ; l’écran s’efface', async () => {
    const { askAnyway } = await import('../src/ui/welcome');
    for (const how of ['bouton', 'manette']) {
      const root = new El('div'); let gone = false; void askAnyway(root as unknown as HTMLElement).then(() => { gone = true; }); await settle(); expect(gone).toBe(false);
      root.querySelectorAll('button')[0]!.click(); await settle(); expect(copied.at(-1)).toBe('https://exemple.test/jeu/');
      if (how === 'bouton') root.querySelectorAll('button')[1]!.click(); else win.dispatchEvent(new Event('gamepadconnected'));
      await settle(); expect(gone).toBe(true); expect(root.kids).toHaveLength(0);
    }
  });
});

describe('page', () => {
  it('vignette et icône existent aux bonnes tailles', () => {
    const page: string = readFileSync('index.html', 'utf8'), at = /og:image" content="([^"]+)"/.exec(page)![1]!; expect(at).toMatch(/^https:\/\//);
    const jpg: Uint8Array = readFileSync(`public/${at.split('/le-dernier-fourneau/')[1]!}`), png: Uint8Array = readFileSync('public/icone.png');
    let i = 2; while (jpg[i + 1]! < 0xc0 || jpg[i + 1]! > 0xc2) i += 2 + jpg[i + 2]! * 256 + jpg[i + 3]!;
    expect([jpg[i + 7]! * 256 + jpg[i + 8]!, jpg[i + 5]! * 256 + jpg[i + 6]!]).toEqual([1200, 630]); expect([...png.slice(1, 4)]).toEqual([80, 78, 71]);
  });
});
