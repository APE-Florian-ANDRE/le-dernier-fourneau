import { Game } from './game';
import { showFailure } from './game/overlay';
import { createUi } from './ui';

const need = (id: string): HTMLElement => {
  const e = document.getElementById(id);
  if (!e) throw new Error(`Élément #${id} absent de la page`);
  return e;
};

async function main(): Promise<void> {
  const game = new Game(need('app'), need('ui'), createUi);
  if (import.meta.env.DEV) (await import('./game/dev')).install(game);
  await game.boot();
}

main().catch((e: unknown) => showFailure('Le jeu n’a pas pu démarrer. Vérifiez que l’accélération graphique (WebGL 2) est activée dans votre navigateur.', e));
