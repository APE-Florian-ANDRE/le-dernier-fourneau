# Teaser

Tout est filmé dans le vrai moteur, avec le son du jeu. Rien n'est ajouté au montage, sauf les titres.

1. `npm run dev`, puis `node tools/teaser/serveur.mjs teaser` (il faut `ffmpeg` et les modules de `server/`).
2. Dans la page du jeu, laissée au premier plan, une fois le titre affiché, à la console :
   `__jeu.sansCapture(true); (await import('/tools/teaser/film.js')).tourner({ nom: 'final', final: true })`
   Sans `final`, un brouillon à 10 images par seconde sort en moins d'une minute ; `plans: ['vorgar']` n'en tourne que certains.
3. `sh tools/teaser/monter.sh teaser`

Le découpage est dans `plans.js`. Les durées suivent les mesures de la musique. L'avancement se lit dans `__teaser`.
Recharger la page entre deux tournages : le jeu y perd son horloge. La sauvegarde n'est pas touchée.

Sans navigateur, pour essayer un découpage à part (un tableau `[ { plan }, ... ]`) :
`desktop/node_modules/.bin/electron tools/teaser/camera.cjs <découpage.js> <nom> [--final] [--plans a,b]`. Deux tournages à la fois au plus.
