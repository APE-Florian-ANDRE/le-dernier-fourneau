import { Game } from './game';
import { showFailure } from './game/overlay';
import { createUi } from './ui';
import { ready, readySoon } from './ui/desktop';

const need = (id: string): HTMLElement => {
  const e = document.getElementById(id);
  if (!e) throw new Error(`Élément #${id} absent de la page`);
  return e;
};

async function main(): Promise<void> {
  const game = new Game(need('app'), need('ui'), createUi);
  if (import.meta.env.DEV) (await import('./game/dev')).install(game);
  const boot = game.boot();
  readySoon();
  await boot;
}

main().catch((e: unknown) => { ready(); showFailure('Le jeu n’a pas pu démarrer. Vérifiez que l’accélération graphique (WebGL 2) est activée dans votre navigateur ou sur cet ordinateur.', e); });
