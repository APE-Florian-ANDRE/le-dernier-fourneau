import { defineConfig, mergeConfig } from 'vitest/config';
import base from './vite.config';

export default mergeConfig(base, defineConfig({
  test: {
    /** Une minute : charger les vrais modèles dépasse les cinq secondes d'origine, et une machine de GitHub peut être sept fois plus lente que la veille. */
    testTimeout: 60_000, hookTimeout: 60_000,
    /** Istanbul, pas V8 : V8 comptait 96 fichiers sur 234 comme une seule ligne couverte. Rien n'est exclu, pas même ce qui demande un écran. */
    coverage: {
      provider: 'istanbul', all: true, include: ['src/**/*.ts', 'server/source/**/*.ts'],
      reporter: ['text-summary', 'json-summary', 'html'], reportsDirectory: 'couverture',
      // Une part seule reste forcément sous le seuil : il se juge sur le tout.
      thresholds: process.argv.some((a) => a.startsWith('--shard')) ? undefined : { lines: 80, statements: 80, functions: 80, branches: 80 },
    },
  },
}));
