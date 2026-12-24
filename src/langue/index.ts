/** Langue de l'interface. Le lexique anglais ne se télécharge que si on le demande. */
import type { Ctx, Settings } from '../core/types';
import { PageLanguage } from './page';
import { Translator } from './translate';

/** Première partie, sans réglage : la langue de l'ordinateur. */
export const guess = (tag: string | undefined): Settings['language'] => (!tag || /^fr\b/i.test(tag) ? 'fr' : 'en');

export async function followLanguage(ctx: Pick<Ctx, 'bus' | 'settings'>, root: HTMLElement = document.body): Promise<() => Translator | null> {
  let page: PageLanguage | null = null, tr: Translator | null = null, now: Settings['language'] = 'fr';
  const apply = async (): Promise<void> => {
    const want = ctx.settings.language; if (want === now) return;
    now = want;
    if (want === 'en' && !page) {
      try { tr = new Translator((await import('./en.json')).default); page = new PageLanguage(root, tr); } catch (e) { console.warn('[langue] lexique indisponible', e); now = 'fr'; return; }
      // Le joueur a pu changer d'avis pendant le chargement.
      if (now !== 'en') return;
    }
    if (want === 'en') page!.start(); else page?.stop();
    document.documentElement.lang = want;
  };
  ctx.bus.on('settings:changed', () => { void apply(); });
  await apply();
  return () => tr;
}
