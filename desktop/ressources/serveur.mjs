/** Réunit le serveur des duels et sa notice dans sortie/serveur : un seul fichier, à lancer avec Node. */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const racine = new URL('../../', import.meta.url), ici = (p) => fileURLToPath(new URL(p, racine));
const { buildSync } = createRequire(ici('package.json'))('esbuild');
mkdirSync(ici('desktop/sortie/serveur'), { recursive: true });
buildSync({
  entryPoints: [ici('server/source/index.ts')], outfile: ici('desktop/sortie/serveur/serveur.mjs'), bundle: true, platform: 'node', target: 'node20', format: 'esm',
  external: ['bufferutil', 'utf-8-validate'], banner: { js: "import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);" }, logLevel: 'warning',
});
const notice = readFileSync(ici('server/README.md'), 'utf8');
writeFileSync(ici('desktop/sortie/serveur/LISEZMOI.md'), `> Version prête à lancer : avec Node 20 ou plus, \`node serveur.mjs\` dans ce dossier remplace \`npm install\` et \`npm start\`. Les réglages sont les mêmes. Docker se construit depuis les sources du projet.\n\n${notice}`);
