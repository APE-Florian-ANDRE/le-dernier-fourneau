import { defineConfig, type Plugin } from 'vite';

/** Le jeton de style ne sert qu'au développement : fixe, il ne protégerait rien une fois publié. */
const noNonce: Plugin = { name: 'sans-jeton', apply: 'build', transformIndexHtml: { order: 'post', handler: (html) => html.replace(/ 'nonce-[^']*'/, '').replace(/<meta property="csp-nonce"[^>]*>\n?/, '') } };

export default defineConfig({
  base: '/',
  plugins: [noNonce],
  build: {
    // three pèse à lui seul plus que le jeu : à part, il reste en cache d'une version à l'autre.
    chunkSizeWarningLimit: 800,
    rollupOptions: { output: { manualChunks: (id) => (id.includes('/node_modules/three/') ? 'three' : undefined) } },
  },
});
