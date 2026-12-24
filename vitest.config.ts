import { defineConfig, mergeConfig } from 'vitest/config';
import base from './vite.config';

/** Vingt secondes : charger les vrais modèles dépasse les cinq d'origine quand la machine est occupée ailleurs. */
export default mergeConfig(base, defineConfig({ test: { testTimeout: 20_000 } }));
