import { defineConfig } from 'vite';

export default defineConfig({
  base: '/',
  build: {
    // three pèse à lui seul plus que le jeu : à part, il reste en cache d'une version à l'autre.
    chunkSizeWarningLimit: 800,
    rollupOptions: { output: { manualChunks: (id) => (id.includes('/node_modules/three/') ? 'three' : undefined) } },
  },
});
