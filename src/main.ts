import { Game } from './game';
import { showFailure } from './game/overlay';
import { browserStore, hasSave } from './game/profile';
import { followLanguage, guess } from './langue';
import { createUi } from './ui';
import { ready, readySoon } from './ui/desktop';
import { askAnyway, narrowNote, playable } from './ui/welcome';

const need = (id: string): HTMLElement => {
  const e = document.getElementById(id);
  if (!e) throw new Error(`Élément #${id} absent de la page`);
  return e;
};

async function main(): Promise<void> {
  const game = new Game(need('app'), need('ui'), createUi);
  if (!hasSave(browserStore())) game.ctx.settings.language = guess(navigator.language);
  const words = await followLanguage(game.ctx);
  if (import.meta.env.DEV) Object.assign(window, { __textes: words });
  if (import.meta.env.DEV) (await import('./game/dev')).install(game);
  if (!playable()) await askAnyway(document.body);
  document.body.append(narrowNote());
  const boot = game.boot();
  readySoon();
  await boot;
}

main().catch((e: unknown) => { ready(); showFailure('Le jeu n’a pas pu démarrer. Vérifiez que l’accélération graphique (WebGL 2) est activée dans votre navigateur ou sur cet ordinateur.', e); });
