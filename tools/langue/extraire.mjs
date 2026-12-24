/** Relève les textes français du code, trous compris : `Nuit ${n}` devient « Nuit {0} ». node tools/langue/extraire.mjs [dossier…] */
import ts from 'typescript';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const walk = (d) => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : p.endsWith('.ts') ? [p] : []; });
/** Un texte lu par le joueur : des lettres accentuées, une espace entre deux mots, ou une majuscule suivie de minuscules. */
const spoken = (s, t = s.replace(/\{[^{}]*\}/g, '').trim()) => /\p{L}{2}/u.test(t) && (/[àâéèêëîïôùûüçœÀÉÈÊÎÔÇŒ’«]/.test(s) || /^[A-ZÀ-Ü][a-zà-ü]+([ -][\wà-ü].*)?$/.test(t) || (t !== s.trim() && /^(or|PV|pièces?|niveau|nuits?|vagues?|vague|sur|manches?|ferveur|rang|points?|coups?|dégâts|souffle|touche|avant|reste|encore|de|en|h|min|s)\b/i.test(t)) || (/\p{L}[,.:!?]? \p{L}/u.test(s) && /[A-ZÀ-Ü.,!?]|\b(de|la|le|les|des|du|un|une|et|en|au|par|sur|pour|sans)\b/.test(s))) && !/[{}<>=]|\bvec[234]\b|\b(uniform|attribute)\b|;\S|;$|cubic-|rgb|\dpx|https?:/.test(s.replace(/\{[\w|,:éÉ .'’-]*\}/g, ''));
export function texts(root = 'src', skip = /src\/(langue|main)/) {
  const out = new Map();
  for (const file of walk(root)) {
    if (skip.test(file)) continue;
    const src = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true);
    const visit = (n) => {
      if (ts.isImportDeclaration(n) || ts.isTypeNode(n) || ts.isInterfaceDeclaration(n) || ts.isTypeAliasDeclaration(n) || ts.isThrowStatement(n)) return;
      if (ts.isCallExpression(n) && /^console\./.test(n.expression.getText(src))) return;
      let s = null;
      if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) s = n.text;
      else if (ts.isTemplateExpression(n)) s = n.head.text + n.templateSpans.map((t, i) => `{${i}}` + t.literal.text).join('');
      if (s !== null && spoken(s) && !(ts.isPropertyAssignment(n.parent) && n.parent.name === n)) { const w = relative('.', file); if (!out.has(s)) out.set(s, w); }
      ts.forEachChild(n, visit);
    };
    visit(src);
  }
  return out;
}
if (process.argv[1]?.endsWith('extraire.mjs')) { let last = ''; for (const [s, f] of [...texts()].sort((a, b) => a[1].localeCompare(b[1]))) { if (f !== last) console.log(`\n# ${last = f}`); console.log(JSON.stringify(s).slice(1, -1)); } }
