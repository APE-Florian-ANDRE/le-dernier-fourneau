# Teaser

Tout est filmé dans le vrai moteur, avec le son du jeu. Rien n'est ajouté au montage, sauf les titres.

1. `npm run dev`, puis `node tools/teaser/serveur.mjs teaser` (il faut `ffmpeg` et les modules de `server/`).
2. Dans la page du jeu, laissée au premier plan, une fois le titre affiché, à la console :
   `__jeu.sansCapture(true); (await import('/tools/teaser/film.js')).tourner({ nom: 'final', final: true })`
   Sans `final`, un brouillon à 10 images par seconde sort en moins d'une minute ; `plans: ['vorgar']` n'en tourne que certains.
3. `sh tools/teaser/monter.sh teaser`

Le découpage est dans `plans.js`. Les durées suivent les mesures de la musique. L'avancement se lit dans `__teaser`.
Recharger la page entre deux tournages : le jeu y perd son horloge. La sauvegarde n'est pas touchée.

Sans navigateur, plus simple (`plans.js`, ou un tableau `[ { plan }, ... ]` à part) :
`desktop/node_modules/.bin/electron tools/teaser/camera.cjs tools/teaser/plans.js final [--final] [--plans a,b] [--pas 2]`. Deux tournages à la fois au plus.

Après chaque tournage, `<nom>-notes.json` donne les coups, les morts et la vitesse du regard de chaque plan. Rester sous 100 degrés par seconde : au-delà, la vue donne la nausée. `calm` plus bas adoucit le regard.
Le joueur automatique garde son horloge d'un plan à l'autre : après tout changement, retourner le film entier et revoir la Fosse et Vorgar.
Si le montage change, ajuster ON, IN et BACK dans `monter.sh` : ce sont les moments où le son des passages calmes monte et redescend.

Fluidité : le film se tourne en quatre pas par image, dont trois se fondent (flou de mouvement). L'arrêt sur image des coups y est presque retiré et les Sourds lointains sont animés à chaque image ; le jeu, lui, ne change pas.
Dans un plan, `fondu` enchaîne avec le précédent, qui continue de vivre dessous, et `axe` garde le regard dans un couloir de tant de degrés.
