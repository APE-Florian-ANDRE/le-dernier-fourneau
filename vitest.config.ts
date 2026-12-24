import { defineConfig, mergeConfig } from 'vitest/config';
import base from './vite.config';

export default mergeConfig(base, defineConfig({
  test: {
    /** Vingt secondes : charger les vrais modèles dépasse les cinq d'origine quand la machine est occupée ailleurs. */
    testTimeout: 20_000,
    /** Istanbul, pas V8 : V8 comptait 96 fichiers sur 234 comme une seule ligne couverte. Rien n'est exclu, pas même ce qui demande un écran. */
    coverage: {
      provider: 'istanbul', all: true, include: ['src/**/*.ts', 'server/source/**/*.ts'],
      reporter: ['text-summary', 'json-summary', 'html'], reportsDirectory: 'couverture',
      // Une part seule reste forcément sous le seuil : il se juge sur le tout.
      thresholds: process.argv.some((a) => a.startsWith('--shard')) ? undefined : { lines: 80, statements: 80, functions: 80, branches: 80 },
    },
  },
}));
