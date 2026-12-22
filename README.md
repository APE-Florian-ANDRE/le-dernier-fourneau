# Le Dernier Fourneau

Mêlée 3D à la première personne, dans le navigateur. Tranche jouable : 3 héros, 5 types d'ennemis et un chef, 5 nuits, un village.

- Jouer : `npm install`, puis `npm run dev`, et ouvrir http://localhost:5183
- Tests : `npm test` · Version finale : `npm run build` (dossier `dist`)
- Conception : `docs/DESIGN.md` · Modules : `docs/MODULES.md`
- Régénérer les modèles : `tools/blender/build_all.sh` (Blender 4.5)

| Action | Commande |
|---|---|
| Se déplacer, courir | ZQSD ou WASD, Maj |
| Frapper | clic gauche + mouvement de souris ; maintenir pour enchaîner |
| Estoc | F ou clic molette |
| Garde, parade | clic droit, du côté du coup ; juste avant l'impact pour parer |
| Esquiver, sauter | Espace, C (au village : Espace saute) |
| Bourrade | clic gauche, garde levée |
| Compétence, interagir | E |
| Appeler la vague suivante | G, pendant un répit |
| Journal des quêtes | J, au village |
| Pause | Échap |
