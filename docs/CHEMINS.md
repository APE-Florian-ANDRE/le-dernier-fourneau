# Cinq arènes, et la montagne à pied

Plan de travail partagé. Mètres, secondes. x vers l'est, z vers le sud, y vers le haut ; yaw 0 regarde -Z. Le contrat est figé dans `src/core/types.ts`, `core/route.ts` et `world/build/arena-plan.ts` : en cas de doute, le code fait foi.

## Ce que l'on livre

Le joueur passe le portail de Val-Tison, marche dans la montagne, entre dans l'arène de sa nuit, allume le feu, tient, puis repart à pied vers l'arène suivante ou le village. Ni fondu, ni écran de chargement, ni téléportation sur ce trajet.

| Nuit | `NightPlace` | Lieu | Forme | Règle propre | Décision du joueur |
|---|---|---|---|---|---|
| 1 | `forge` | La Porte des Soufflets | terrasse | une herse, une fois par nuit, dès la 3e vague | couper le col, sachant qu'ils feront le tour |
| 2 | `neige` | Le Deuxième Poste | crête découverte | six murs de neige qui s'usent | quel abri dépenser |
| 3 | `sape` | Le Poste muet | cuvette à deux étages | cinq trous, deux trappes fermées à la fois | d'où sortiront les bêtes |
| 4 | `fonte` | La Cour des Moules | fonderie, allées | deux planchers qui cèdent | où attirer le bloc |
| 5 | `cloche` | Le Puits de relève | anneau autour d'un puits | trois cloches, une volée chacune | quand et où déplacer la foule |

**État** : tout est bâti. Les cinq arènes ont leur décor et leur règle, le chemin a ses passants, ses bourses et ses Sourds. Les chiffres d'équilibre sont dans `DESIGN.md`, « Mesurer l'équilibre ». Reste ce qu'aucun essai ne prouve : y faire jouer des gens. `tests/sols.test.ts` cherche les jours dans le sol de chaque lieu ; `tests/bout-en-bout.test.ts` fait le trajet et le combat de route dans le vrai jeu.

Au premier départ, avant toute nuit vécue, une ligne du village dit où est le portail et que l'on y va à pied ; au premier pas sur le chemin, une phrase dit qu'un feu de veille attend au bout. Ni flèche, ni carte.

Écarts connus : la terrasse compte 113 maillages et 227 732 triangles (106 et 222 644 avant sa herse), au-dessus du plafond commun qu'elle dépassait déjà. `tests/lieu-forge.test.ts` l'empêche de grossir.

## Règles partout

1. Vagues, PV, dégâts et délais des cinq nuits ne changent pas. Un écart d'équilibre se corrige par la géométrie ou par la règle du lieu.
2. Veille sans fin et exercice : terrasse, sans règle de lieu. Duel : `arene`, intact.
3. Jamais de roulis, de zoom, de balancement ajouté ni de rotation forcée de la caméra.
4. Tout volume visible vient de Blender ou de `src/world/build` ; particules et sprites dans `src/fx` seulement.
5. Combat à 13,5 ms par image au plus ; par arène, 190 000 triangles et 100 maillages au plus. Aucune image au-dessus de 33 ms due à un chargement en marchant.
6. Univers original. Français affiché avec ’, sans tiret long ; chaque phrase a sa traduction.
7. Les anciennes sauvegardes se chargent. Dépôt public : aucune donnée personnelle, aucun chemin absolu.
8. Aléa par `ctx.rng()`. Aucune allocation par image dans une boucle de combat.

## Comment on passe d'un lieu à l'autre

- Tous les lieux partagent un repère (`ORIGIN`). Deux au plus en mémoire, **un seul** affiché et simulé.
- Une galerie en Z, bâtie à l'identique des deux côtés, cache l'échange : ni héros, ni caméra, ni particule ne bouge.
- Voisin pas prêt : herse baissée dans la galerie, et une ligne le dit au bout de 3 s. Jamais d'écran.
- **Nuit perdue ou abandonnée** : sous un voile court, les Sourds s'en vont et l'on se relève au même endroit. La grille est levée ; on ravive le feu pour la retenter, ou l'on redescend à pied.
- **Le feu de veille lance la nuit** : la grille `seuil` tombe au même instant. À l'aube elle se relève.
- La lumière change dans la galerie. L'arène quittée se remet en ordre hors de vue (`rule.stop()`).
- Restent derrière un fondu, parce que ce sont des secours : retenter depuis le bilan quand on est tombé à moins de douze mètres d'une porte des Sourds (sinon la nuit reprend sur place, sous un voile court), « Rentrer à Val-Tison » dans la pause d'une marche, le lancement de la veille depuis un écran et l'exercice ; et la porte de la Fosse, en bas de son escalier : un voile d'un quart de seconde, car l'arène est déjà prête, et le village reste en réserve pendant le duel. Une chute en route se relève sur place, sous un voile court.

## Écrire une arène

`src/world/<id>/plan.ts` exporte `PLAN: ArenaPlan`, sans image, en coordonnées locales ; `index.ts` en fait le décor. Le banc d'équilibre joue le plan seul (`bareLevel`), donc les deux ne peuvent pas diverger.

- `heightAt(x, z, grid?)` : la disposition en cours arrive en troisième paramètre. Le plan ne garde **aucun état**.
- `grids` : obstacles nommés actifs dans chaque disposition ; la navigation de chacune est calculée d'avance. `h.grid(i)` en change.
- `rule(ctx, h)` rend `{ rule, targets }`. Par `h` : `world` (local vers monde), `grid`, `toggle`, `lift`, `on(pièce, état)` pour le décor, `act(what, at, k)` pour le son et les particules (`place:act`).
- Dans `index.ts` : `st.finish(portes, [feu], { ...st.rule(PLAN), gateNames })`, et `st.shown.push((pièce, état) => …)` pour voir la règle.
- `rule.stop()` rend l'état de départ, à tout moment et autant de fois qu'on veut. À l'arrêt, les `targets` sont `enabled: false`.
- `entry` déplace une apparition sans changer le tirage de la porte. `lure` attire les Sourds jusqu'à 2,2 m du point ; leurs attaques ne regardent toujours que le héros.
- Une `target` est touchée par un coup qui n'a atteint aucun Sourd, à portée d'arme, à moins de 35° du regard, en vue ; ou par une flèche, à 12 m au plus. L'arsenal ne la touche jamais. Son `radius` déborde l'obstacle qui la porte.
- Coup lourd : rapprocher `telegraph` (cercle) et `world:clang` au même point, à 0,8 m près. Coup d'enclume d'Oric : `world:clang` moins de 0,9 s après `player:skill`, si `ctx.stats().hero === 'oric'`.
- Une phrase au premier usage : `h.say(titre, phrase)`.

Tracé commun : la bouche en (0 ; 36), à la hauteur de la galerie ; `seuil` à z = 36, au sud de tous les points de porte ; quatre points par porte, à 30 m de marche au moins du feu ; un sol jouable qui tient dans 1,8 m de haut.

| | feu | départ | portes `col`, `galerie`, `corniche` |
|---|---|---|---|
| neige | (0 ; 0) | (0 ; 2,5) | Le bout de la crête, La fente, La banquette |
| sape | (0 ; 11,4) | (0 ; 13,6) | L'ancien chemin, La galerie, Le bord |
| fonte | (0 ; 6) | (0 ; 8,5) | La porte des charrois, La voie, La passerelle |
| cloche | (0 ; -12,5) | (0 ; -15) | L'escalier, La recette, La brèche |

## Textes

Une phrase française vit dans le code du lot. Sa traduction va dans `src/langue/en/<lot>.json`, un identifiant relevé à tort dans `tools/langue/neutres/<lot>.json`. Lots : `chemin`, `rencontres`, `neige`, `sape`, `fonte`, `cloche`. Une phrase n'est écrite que dans un seul fichier ; `tests/langue.test.ts` le vérifie.

## Les lots

Un lot n'écrit **que** dans ses fichiers : son dossier de `src/world`, ses deux fichiers de langue, ses modèles (`tools/blender/models/<id>.py`, `public/models/<id>.glb`), son essai. Le reste appartient au responsable du socle. `tools/blender/build_all.sh` connaît déjà les cinq modèles à venir ; tant qu'ils manquent, le jeu montre une forme de remplacement et l'annonce dans la console.

**Preuves communes à une arène** (`tests/lieu-<id>.test.ts`, en plus de `tests/arenes.test.ts`) : la règle, avec un cas nominal, un cas limite et `stop()` deux fois ; banc de 400 nuits par héros à dix points au plus de la référence de `DESIGN.md` sans actionner la règle, dix points de mieux au plus en l'actionnant ; image, triangles et maillages sous les plafonds à la pire vague ; cercle et trait rouges lisibles à 15 m ; lexique, typecheck et suite complète.

### 1. Décor du chemin : `src/world/chemin/**`
Clairière d'arrivée, zone des sapins, sentier haut, cinq baies. Deux talus obligent au détour ; leurs portillons s'ouvrent dès la première nuit tenue. Hauteurs de 0 à 4 m, 1,0 à la bouche du village, 2,3 à celle de la terrasse, 0 aux autres. Chaque porte annonce son arène : vapeur, congère et fanal, étais et lampe ambrée, lueur orange, molette sur le ciel. Ni flèche ni carte. Laisser libres les emplacements du lot 2, et garder l'appel à `placeWayfarers`.
**Fini si** : longueurs à 10 % près, coutures identiques, marche à 8 ms par image, lexique complet.

### 2. Rencontres : `src/game/road/**`, `src/world/voyageurs/**`, modèles `n_hughes`, `n_thecle`, `p_bourse`
`RoadLife` décide, `placeWayfarers` montre ; ils se parlent par `ctx.level().road.show(id, [x, z] | null)`, en local du chemin. `RoadMode` tient déjà le reste : dialogue et souris, arme sortie quand `awake`, population mise à jour et rangée, rien au sol, relèvement sur place après une chute.

**Quatre rencontres** : deux nouvelles têtes, et deux villageois dont les modèles sont déjà en mémoire.

| Qui | Où | Quand |
|---|---|---|
| Hughes, charretier | (2 ; 23,2) | à l'aller, **dès le premier trajet** ; au retour, une réplique |
| Thècle, allumeuse de postes | (-21 ; -11,6), elle marche au bord du sentier haut | dès que le but est la nuit 2 |
| Lise | (19 ; -13) | au retour, dès une nuit tenue : elle monte voir le feu à l'aube |
| Tobin | (11,9 ; 26,4), sous la première lanterne | à l'aller, dès une nuit tenue |

Les places font foi dans `SPOTS` (`src/game/road/index.ts`). La promesse de Hughes, le côté qu'il a dit libre, est tenue au départ suivant du village où des Sourds barrent la route, et pour tout ce tour : lui reparler entre-temps ne la change pas ; elle est sauvegardée (`village.road.hughes`, facultatif).

Lise et Tobin sont aussi au village : ne les montrer sur la route que lorsque leur présence s'explique. Leur nom, leur rôle et leur modèle (`n_lise`, `n_tobin`) existent déjà.

- Sourds : aucun avant la première nuit tenue, trois au plus, au repos à l'ouest (-34 ; 6) ou à l'est (34 ; 6). Éveil à 8 m, abandon à 25 m ou dans une galerie. Dureté 0,85, aucun élite, Rôdeurs et Piocheurs seulement (`ROAD_FOES`) : leurs modèles sont ceux du chemin, prêts dès le premier pas, et l'arène voisine peut partir sans les emporter. Jamais d'apparition à moins de 22 m du héros.
- Butin : `progress.takeLoot('bourse', or)`, 8 à 16 or, une par retour au village après une nuit qui a compté : enchaîner les arènes à pied n'en rend pas d'autre ; `takeLoot('jeton:<arène>', 0, 1)`, une seule fois par partie. Versé et sauvegardé aussitôt ; `looted(id)` dit s'il faut encore le montrer. Bourse derrière le groupe : (-38 ; 6) ou (40 ; 6), sans groupe (-38 ; 24).
- Matière, sac et trouvaille du tour : voir `DESIGN.md`, « Butin de la route ». Leurs places (`LODES`, `PACKS`, `PLACES`) restent à plus de 2,5 m de tout le reste, essai à l'appui.

**Fini si** : éveil, abandon et arme sortie testés aux distances exactes ; un trajet au plus court n'éveille personne ; les quatre passants vus de près ; 3,1 Mo de modèles au plus.

### Nuit 1 : `src/world/forge/rule.ts`, `gate.ts`
La grande porte du col a une vraie herse, `porte` dans le plan. Le taquet est au pied de la tour ouest, près du brasero. Frappé dès la 3e vague, il la fait tomber 20 s, une fois par nuit ; ceux du col passent par la brèche et marchent une vingtaine de mètres de plus. Elle ne tombe sur personne. « Frappez le taquet : la herse tombe. Ils feront le tour. »

### 3. Nuit 2 : `src/world/neige/**`
Poste de pierre au centre, banquette à +1,6 et ses deux rampes. Six murs, `mur0` à `mur5` : quatre traits, amis ou ennemis, ou un coup lourd à moins de 2,5 m, le tassent (`lift(nom, 0.5)`). Le talus bloque toujours le passage. « La neige arrête quatre traits. Pas cinq. »

### 4. Nuit 3 : `src/world/sape/**`, modèle `p_trappe` (clip `Rabat`)
Fond à -1,7, couronne à 0, trois rampes, tunnel ouest. Cinq trous (`HOLES`), en cercle à 14,9 m du centre, toutes trappes ouvertes au départ ; frappée, une trappe se rabat ; deux tiennent, la troisième rouvre la plus ancienne. `entry` : pour un Fouisseur, le trou ouvert le plus loin du héros. « Deux trappes tiennent. La troisième rouvre la première. »

### 5. Nuit 4 : `src/world/fonte/**`
Cour, poche de coulée, passerelle à +0,9. Deux planchers (`PITS`) : un coup lourd fend, le second rompt après 1,2 s. Fosse à -0,8, sortie en pente, sans dégât. Quatre dispositions, déjà dans le plan. Un corps à cheval sur le bord est ramené du côté de son centre. « Le bois a fendu. Encore un bloc et il cède. »

### 6. Nuit 5 : `src/world/cloche/**`, modèle `p_cloche` (clip `Frappe`)
Anneau plat, margelle, chevalement, trois cloches (`BELLS`). Frappée, une cloche attire 4 s les Sourds à moins de 18 m, puis se fend pour la nuit. Vorgar va la briser s'il est à moins de 18 m et n'a rien d'annoncé. « Une volée par cloche. Lui aussi l’entendra. »

## Assemblage

Chaque lot part de la fin du socle, dans sa propre copie. On réunit un lot à la fois : 1, 3, 2, 4, 6, 5. Après chacun : typecheck, suite complète, `__jeu.marcher(n)` pour n de 1 à 5 (le robot va du village au feu de la nuit n, puis revient), un trajet vu à l'écran. Ensuite la herse de la nuit 1, par le socle : le banc ne la montre pas plus facile, elle reste. Enfin l'équilibre complet, la fluidité, le poids (4 Mo de modèles ajoutés au plus), la relecture dans les deux langues et la note de version : les records d'avant ont été obtenus sur la terrasse.

Plaisir, confort et lisibilité ne se prouvent pas par des essais : il faut y jouer.
