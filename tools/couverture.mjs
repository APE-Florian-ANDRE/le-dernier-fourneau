/** Résumé de la couverture en Markdown : les quatre totaux, puis les fichiers les moins essayés. */
import { readFileSync } from 'node:fs';
import { relative } from 'node:path';

const FLOOR = 80, NAMES = { lines: 'Lignes', statements: 'Instructions', functions: 'Fonctions', branches: 'Branches' };
let all;
try { all = JSON.parse(readFileSync('couverture/coverage-summary.json', 'utf8')); } catch { console.log('Pas de mesure de couverture : les essais ont échoué avant.'); process.exit(0); }
const { total, ...files } = all;
console.log(`### Couverture (seuil : ${FLOOR} %)\n\n| Mesure | Couvert | Part |\n|---|---|---|`);
for (const [k, label] of Object.entries(NAMES)) console.log(`| ${label} | ${total[k].covered} / ${total[k].total} | ${total[k].pct} % ${total[k].pct >= FLOOR ? '✅' : '❌'} |`);
const worst = Object.entries(files).map(([f, v]) => ({ f: relative(process.cwd(), f), miss: v.statements.total - v.statements.covered, pct: v.statements.pct })).sort((a, b) => b.miss - a.miss).slice(0, 15);
console.log('\n<details><summary>Fichiers les moins essayés</summary>\n\n| Fichier | Instructions non essayées | Couvert |\n|---|---|---|');
for (const w of worst) console.log(`| ${w.f} | ${w.miss} | ${w.pct} % |`);
console.log('\n</details>');
