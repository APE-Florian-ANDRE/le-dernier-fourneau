# Le Dernier Fourneau

Mêlée 3D à la première personne, en application Mac et Windows ou dans le navigateur. Tranche jouable : 4 héros, 5 types d’ennemis et un chef, 5 nuits, un village, une arène à un contre un (huit champions, entraînement, duels en ligne).

- Jouer en ligne : https://ape-florian-andre.github.io/le-dernier-fourneau/ (mis à jour à chaque envoi sur `main` dont les essais passent)
- Jouer en local : `npm install`, puis `npm run dev`, et ouvrir http://localhost:5183
- Duels en ligne : ils passent par le petit serveur de `server/` (`server/README.md`) ; son adresse se donne dans les réglages
- Application de bureau : `desktop/`
- Tests : `npm test`, après `npm install` dans `server/` · Couverture (80 % au moins) : `npm run couverture` · Version finale : `npm run build` (dossier `dist`)
- Conception : `docs/DESIGN.md` · Modules : `docs/MODULES.md` · Suite du projet : `docs/EVOLUTION.md` · Séances de jeu : `docs/SEANCES.md`
- Publier : pousser une étiquette `v1.1.0` ; GitHub construit, ouvre le jeu sur Mac et Windows, puis prépare la publication en brouillon
- Régénérer les modèles : `tools/blender/build_all.sh` (Blender 4.5)

| Action | Commande |
|---|---|
| Se déplacer, courir | ZQSD ou WASD, Maj |
| Marcher à pas légers, hors combat | X maintenu (manette : stick à peine poussé) |
| Frapper | clic gauche + mouvement de souris ; maintenir pour enchaîner |
| Estoc | F ou clic molette |
| Garde, parade | clic droit, du côté du coup ; juste avant l'impact pour parer |
| Esquiver, sauter | Espace, C (au village : Espace saute) |
| Bourrade | clic gauche, garde levée |
| Compétence, interagir | E |
| Appeler la vague suivante | G, pendant un répit |
| Regarder son arme de près | R, au calme |
| Journal des quêtes | J, au village |
| Pause | Échap |

Toutes ces touches se changent dans Réglages, « Touches et manette ». Le jeu se joue aussi à la manette, menus compris : la page donne la liste des boutons.
