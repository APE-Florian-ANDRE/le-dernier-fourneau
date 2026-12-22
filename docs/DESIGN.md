# Le Dernier Fourneau — conception de la tranche jouable

Mêlée 3D à la première personne, navigateur, ordinateur, solo. Français soigné, ton adulte, sang réaliste.
**Univers original.** Aucun nom, personnage, lieu, objet, citation ni silhouette d'une œuvre existante. Pas d'elfes, d'orques, de nains ni d'anneaux.

## Univers
La montagne d'Orvane abrite **Haute-Fonte**, ville de forges bâtie autour de la Mère-Fonte, un fourneau allumé depuis neuf siècles. Sous les galeries, une cloche s'est mise à sonner. Les mineurs des profondeurs qui l'ont entendue sont devenus **les Sourds** : ils se sont crevé les tympans, scellé le visage sous des masques de fonte, et remontent chaque nuit éteindre les feux. Ce sont des êtres de chair : ils saignent.
Au pied du col, le village de **Val-Tison** vit de la chaleur que la montagne lui envoie.

## Héros (3)
| id | Nom | Arme | PV | Compétence E | Passif |
|---|---|---|---|---|---|
| brenna | Brenna Valdrec, capitaine de la garde des feux | épée longue et bouclier | 110 | Cri de ralliement : 6 s, dégâts +30 %, endurance gratuite | parade : fenêtre 0,24 s au lieu de 0,20 |
| oric | Oric Tannefer, maître de forge | marteau à deux mains | 135 | Coup d'enclume : onde de 5 m qui renverse | garde encaisse 25 % de mieux |
| sifa | Sifa Corneval, éclaireuse du col | arc (clic maintenu = bander) ; dague en estoc | 90 | Volée : 5 flèches en éventail | courir coûte moitié moins |

## Ennemis : les Sourds
| kind | Nom | PV | Rôle | Annonce |
|---|---|---|---|---|
| rodeur | Rôdeur | 30 | léger, flanque, lame crochue | bras armé, 0,55 s |
| piocheur | Piocheur | 48 | base, pic de guerre, second coup si l'on reste à portée | 0,7 s, directionnel |
| arbaletrier | Arbalétrier | 34 | garde 10-16 m | trait rouge au sol 0,9 s |
| fouisseur | Fouisseur | 40 | bête aveugle à quatre pattes, tourne puis bondit | trait rouge 0,8 s, bond 4 m |
| enclume | Porte-enclume | 150 | lourd, bloc de fonte au bout d'une chaîne | cercle rouge 3,2 m, 1,1 s |
| sonneur | Vorgar, le Sonneur (chef) | 2800 | coiffé d'une cloche fêlée ; frappe directionnelle, coup circulaire 4 m (anneau rouge, 1,1 s), sonne pour appeler 4 Sourds à 66 % et 33 % (cloche à briser) ; phase 2 : charge en couloir ; phase 3 : la masse retombe après le cercle ; à découvert (+35 % de dégâts) après une parade, une cloche brisée ou un grand coup évité | barre de chef |

Démarche : le pas joué suit la direction réelle du déplacement (Walk, Back, Side_L, Side_R ; choix dans `FoeBody.walk`, vitesses `clip*` dans `specs.ts`). Porte-enclume et Fouisseur n'ont que Walk.

## Combat
- Clic gauche : le mouvement de souris des ~90 ms autour du clic choisit haut/bas/gauche/droite (sans mouvement : alterne gauche/droite). **Clic maintenu** : l'arme enchaîne, chaque coup suivant prend la direction courante de la souris, jusqu'au relâchement ou à l'épuisement. La caméra n'est jamais figée.
- Estoc : clic molette ou F. Garde : clic droit maintenu, orientée par la souris. Parade : garde levée moins de 0,20 s avant l'impact ; elle fait chanceler l'attaquant et ouvre une riposte (+50 %).
- Garde du bon côté : bloque 100 % ; mauvais côté : 50 %. Endurance perdue à chaque blocage.
- Esquive latérale : Espace, 22 endurance, 0,28 s d'invulnérabilité. Course : Maj. Déplacement ZQSD et WASD via `KeyboardEvent.code`.
- Endurance 100. Coup 8-14, estoc 6-10, parade réussie 4, garde 3/s. Récupération 12/s hors garde et hors coup (0,5 s de délai). À zéro : ni attaque ni garde avant 25.
- Impact : arrêt sur image 40-80 ms, recul, secousse réglable, sang.
- Aucun raccourci avec Ctrl (Ctrl+W ferme l'onglet).

## Nuits (5), lieu « La Porte des Soufflets »
Terrasse fortifiée : au nord la halle des forges (intérieur jouable, coulées de métal, enclumes, soufflets géants), au sud le col enneigé. Portes d'entrée des vagues : `col`, `galerie`, `corniche`.
1. La Première Cloche : 4 vagues, rodeur et piocheur. Apprentissage, « Encore debout » une fois.
2. Neige rouge : 5 vagues, + arbaletrier.
3. Ce qui creuse : 5 vagues, + fouisseur.
4. Le poids de la fonte : 6 vagues, + enclume.
5. Le Sonneur : 6 vagues, puis Vorgar.
Répit de 9 s sans soin. Flèche ambre 4 s avant la vague. Aube après la dernière. 12-28 ennemis vivants au plus. Une nuit dure 4 à 8 min.

## Montée en puissance dans la nuit
Renommée → niveau → 3 cartes, jeu figé. 4 armes et 4 dons au plus, niveaux 1-5. Relance ×2, bannissement ×1.
Armes : `arme_heros` (dégâts/allonge de l'arme tenue), `javelots`, `braseros` (sol en feu), `cor_de_brume` (repousse et terrifie), `chaines` (chaînes brûlantes qui tournent), `carreaux` (tireurs alliés depuis le rempart).
Dons : `souffle` (endurance), `cuir_bouilli` (armure), `coeur` (PV), `pas_leger` (vitesse), `poing` (dégâts), `allonge`.
Uniques (arme 5 + don) : arme_heros+poing = **Lame de la Mère-Fonte** (coups enflammés) ; braseros+coeur = **Coulée vive** ; javelots+pas_leger = **Pluie de pointes**.

## Village de Val-Tison (entre les nuits ; futur lobby coop)
Exploration libre à pied, sans combat, de jour. PNJ : **Maud** l'armurière (améliorations permanentes), **Père Anselin** le coffrier (coffres : or → équipement aléatoire), **Lise** la guetteuse (tableau des nuits), **Tobin** l'enfant (événements).
Événements spéciaux tirés entre les nuits : `marchand_ambulant` (rabais 30 %), `blesse_du_col` (choix : payer 40 or ou refuser ; bonus à la nuit suivante), `fete_du_feu` (coffre offert). Portail vers la montagne : ouvre le choix de nuit.
Sauvegarde locale `fourneau.v1`.

### Vivre au village
| Lieu | Geste | Effet |
|---|---|---|
| Puits | boire | endurance +8, la nuit suivante |
| Foyer | se réchauffer | PV +6, la nuit suivante |
| Enclume de Maud | trois frappes à placer | dégâts +2, +3 ou +5 %, la nuit suivante |
| Tableau | prendre un avis parmi trois | promesse payée 20 à 40 or si la nuit est tenue ; gardée après une défaite |
| Bancs (3) | s'asseoir | une pensée ; bref fondu, jamais de rotation forcée |
| Portes (7) | frapper | répliques selon l'avancée ; une maison donne 8 or par retour |
| Billes (5) | ramasser | rapportées à Tobin : un coffre offert, une seule fois |
| Lise, Tobin | sujets de conversation | conseils et histoire |
| Habitants, trois portes, bancs | parler, frapper, s'asseoir | un mot sur la dernière nuit (tenue, perdue, avis payé), une fois par retour ; rabais, coffre offert, conseils et pièces passent d'abord |

Les préparatifs servent une fois par retour et se lisent dans le registre des nuits.

## Vue du héros
- Rien ne passe devant le point de visée : ni bouclier, ni bras, ni arc.
- Les mains se ferment réellement sur l'objet (`src/player/hold.ts`) ; la corde plie jusqu'à la main (`src/player/bowflex.ts`).
- Pas de zoom à l'arc : la tension se lit sur quatre repères autour du réticule.
- Au village, mains nues ; elles se balancent avec le pas et accomplissent chaque geste. Jamais de roulis ni de zoom de caméra.

## Rendu
Réaliste poussé, PBR, textures cuites dans Blender ou générées par code : aucun modèle ni texture téléchargés. ACES, bloom, GTAO, ombres, brume, neige, braises. Cible 60 images/s sur Mac M4. Sang : gerbe directionnelle, gouttes, taches au sol persistantes (plafonnées), éclaboussures sur l'arme ; réglage « Sang : plein, réduit, aucun ».
