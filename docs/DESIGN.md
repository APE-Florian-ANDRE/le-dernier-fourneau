# Le Dernier Fourneau : conception de la tranche jouable

Mêlée 3D à la première personne, sur ordinateur : application Mac et Windows, ou navigateur. Nuits en solo, duels contre l'ordinateur ou par Internet. Français soigné, ton adulte, sang réaliste.
**Univers original.** Aucun nom, personnage, lieu, objet, citation ni silhouette d'une œuvre existante. Pas d'elfes, d'orques, de nains ni d'anneaux.

## Univers
La montagne d'Orvane abrite **Haute-Fonte**, ville de forges bâtie autour de la Mère-Fonte, un fourneau allumé depuis neuf siècles. Sous les galeries, une cloche s'est mise à sonner. Les mineurs des profondeurs qui l'ont entendue sont devenus **les Sourds** : ils se sont crevé les tympans, scellé le visage sous des masques de fonte, et remontent chaque nuit éteindre les feux. Ce sont des êtres de chair : ils saignent.
Au pied du col, le village de **Val-Tison** vit de la chaleur que la montagne lui envoie.

## Héros (4)
| id | Nom | Arme | PV | Compétence E | Passif |
|---|---|---|---|---|---|
| brenna | Brenna Valdrec, capitaine de la garde des feux | épée longue et bouclier | 110 | Cri de ralliement : 6 s, dégâts +30 %, endurance gratuite | parade : fenêtre 0,24 s au lieu de 0,20 |
| oric | Oric Tannefer, maître de forge | marteau à deux mains | 135 | Coup d’enclume : onde de 5 m qui renverse | garde encaisse 25 % de mieux |
| sifa | Sifa Corneval, éclaireuse du col | arc (clic maintenu = bander) ; dague en estoc | 90 | Volée : 5 flèches en éventail | courir coûte moitié moins |
| ilse | Ilse Morvane, haleuse du torrent | lance et chaîne ; un clic sans mouvement pique, un mouvement balaie | 100 | Halage : la chaîne ramène jusqu'à trois Sourds au bout du fer | plus longue allonge ; à moins de 1,2 m, la hampe ne fait que la moitié des dégâts et repousse |

## Ennemis : les Sourds
| kind | Nom | PV | Rôle | Annonce |
|---|---|---|---|---|
| rodeur | Rôdeur | 30 | léger, flanque, lame crochue | bras armé, 0,55 s |
| piocheur | Piocheur | 48 | base, pic de guerre, second coup si l'on reste à portée | 0,7 s, directionnel |
| arbaletrier | Arbalétrier | 34 | garde 10-16 m | trait rouge au sol 0,9 s |
| fouisseur | Fouisseur | 40 | bête aveugle à quatre pattes, tourne puis bondit | trait rouge 0,8 s, bond 4 m |
| bouclier | Bouclier de fonte (veille sans fin) | 66 | porte de four tenue à deux mains : rien ne passe de face ; bourrade, parade ou dos | poussée vers le bas, 0,8 s ; écrasement, cercle rouge 1,9 m, 1,2 s, ventre nu |
| lanterne | Porte-lanterne (veille sans fin) | 36 | reste derrière ; sa lampe presse les Sourds à 8 m (allure × 1,3), éteinte 7 s par une bourrade ou une parade | perche, 0,75 s |
| enclume | Porte-enclume | 150 | lourd, bloc de fonte au bout d'une chaîne | cercle rouge 3,2 m, 1,1 s |
| sonneur | Vorgar, le Sonneur (chef) | 2800 | coiffé d'une cloche fêlée ; frappe directionnelle, coup circulaire 4 m (anneau rouge, 1,1 s), sonne pour appeler 4 Sourds à 66 % et 33 % (cloche à briser) ; phase 2 : charge en couloir ; phase 3 : la masse retombe après le cercle ; à découvert (+35 % de dégâts) après une parade, une cloche brisée ou un grand coup évité | barre de chef |
| fondeuse | Ysaure, la Fondeuse (chef des expéditions) | 1225 | garde le dernier feu d'une expédition, après trois vagues. Verse au sol des flaques de fonte (cercle, puis couloir de trois dès la phase 2) qui brûlent 12 s, héros et Sourds compris, puis figent. Poche vide (3, 4 puis 5 versées), elle court au feu et puise : la frapper là renverse sa poche et l'ouvre 3,4 s, la laisser faire coûte 35 % du feu. D'un feu mort elle ne tire qu'une versée. Réglages `SMELTER` (`specs.ts`), flaques `src/foes/pools.ts`, modèles chargés avec le lieu par `Places.guest` |

Allure : un feu couve derrière chaque masque (`tools/blender/lib/sourd.py`), plus vif quand le coup s'arme, éteint à la mort (`LAMP` dans `src/foes/body.ts`). Chacun se reconnaît à sa silhouette : Rôdeur torse nu et décharné, long masque pâle fendu d'une braise ; Piocheur, la tête prise dans une lampe de mine ; Arbalétrier en long manteau clair, couvercle de creuset et gros œil de verre ; Porte-enclume, une enclume enchaînée sur la nuque ; Fouisseur nu, museau en étoile et plaques osseuses ; Vorgar, cloche fêlée d'où sort le feu, robe rouge.

Squelette : pieds sous les hanches, genoux dans l'axe, cheville bornée (`Human.ankle`), bassin porté par la jambe d'appui (`Moves.gait`), semelles toujours au sol (`Human.settle`). `tests/squelette.test.ts` mesure ces règles sur les treize corps humains du jeu.

**Accueil et avis.** Toute l’interface suit la fenêtre (10 px par rem au moins) ; plus petit que 800 × 450, un bandeau demande d’agrandir. Sans souris ni manette, on prévient avant de charger (`src/ui/welcome.ts`). L’avis (`src/ui/feedback.ts`) ne part jamais seul et ne contient que les réponses, la dernière nuit et la façon de jouer.

**Souffle et manches.** Le héros respire : 0,2 de force au repos, 1 à bout de souffle ; en dessous de 0,5 on le voit sans l’entendre. La neige gagne les manches en trois quarts de minute selon le temps qu’il fait, fond sous la voûte, tombe à l’esquive ; un feu tout proche laisse de la suie. Rien ne bouge la vue, rien ne change les règles.

**Terrier.** Le Fouisseur ne sort plus d’un sol intact : la terre se soulève en 0,3 s, mottes et poussière jaillissent (avec de la neige s’il y en a), un éboulis se fait entendre, puis le terrier s’affaisse au bout de onze secondes. Cinq terriers au plus, déjà prêts au chargement. Aucun effet sur les règles, ni sur la caméra.

Démarche : le pas joué suit la direction réelle du déplacement (Walk, Back, Side_L, Side_R ; choix dans `FoeBody.walk`, vitesses `clip*` dans `specs.ts`). Chute : `falls` (`specs.ts`) choisit Death, Death_B ou Death_C selon le côté et la force du coup ; Executed pour une mise à mort au contact, Entrance pour le chef et les élites. Vorgar n'a qu'une chute.

## Combat
- Clic gauche : le mouvement de souris des ~90 ms autour du clic choisit haut/bas/gauche/droite (sans mouvement : alterne gauche/droite). **Clic maintenu** : l'arme enchaîne, chaque coup suivant prend la direction courante de la souris, jusqu'au relâchement ou à l'épuisement. La caméra n'est jamais figée.
- Estoc : clic molette ou F. Garde : clic droit maintenu, orientée par la souris. Parade : garde levée moins de 0,20 s avant l'impact ; elle fait chanceler l'attaquant et ouvre une riposte (+50 %).
- Garde du bon côté : bloque 100 % ; mauvais côté : 50 %. Endurance perdue à chaque blocage.
- Esquive latérale : Espace, 22 endurance, 0,28 s d'invulnérabilité. Course : Maj. Déplacement ZQSD et WASD via `KeyboardEvent.code`.
- Endurance 100. Coup 8-14, estoc 6-10, parade réussie 4, garde 3/s. Récupération 12/s hors garde et hors coup (0,5 s de délai). À zéro : ni attaque ni garde avant 25.
- Impact : arrêt sur image 40-80 ms, recul, secousse réglable, sang.
- Aucun raccourci avec Ctrl (Ctrl+W ferme l'onglet).

## Nuits (5), chacune dans son arène
On y va à pied : voir `CHEMINS.md`, qui décrit les quatre autres lieux et leurs règles. Nuit 1, veille et exercice se jouent à La Porte des Soufflets. Terrasse fortifiée : au nord la halle des forges (intérieur jouable, coulées de métal, enclumes, soufflets géants), au sud le col enneigé. Portes d'entrée des vagues : `col`, `galerie`, `corniche`.
1. La Première Cloche, La Porte des Soufflets : 5 vagues, rodeur et piocheur. Apprentissage, « Encore debout » une fois, tant qu'aucune nuit n'a été tenue.
2. Neige rouge, Le Deuxième Poste : 6 vagues, + arbaletrier.
3. Ce qui creuse, Le Poste muet : 6 vagues, + fouisseur.
4. Le poids de la fonte, La Cour des Moules : 6 vagues, + enclume.
5. Le Sonneur, Le Puits de relève : 6 vagues, puis Vorgar.
- **La herse de la nuit 1** (`src/world/forge/rule.ts`) : dès la 3e vague, frapper le taquet au pied de la tour ouest la fait tomber 20 s, une seule fois par nuit. Ceux du col font le tour par la brèche. Elle attend tant qu'un corps est dessous. Ni la veille ni l'exercice ne l'ont.

Répit de 9 s sans soin. Flèche ambre 4 s avant la vague. Aube après la dernière. 12-28 ennemis vivants au plus. Une nuit dure 4 à 8 min.
- **Appeler la vague** (touche G, `Director.hasten`) : au répit, avant l'annonce, saute l'attente ; les 4 s d'annonce restent entières, chef compris. +2 or (`PACE.callGold`) entre deux vagues, rien à la mise en place. Mêmes vagues, mêmes tirages.
- **Faire venir la suite** (même touche, en pleine vague) : s'il reste un groupe à venir et au plus deux Sourds debout, renforts en route compris, il arrive une seconde plus tard (`PACE.callLead`, `callAlive`). Les écarts entre groupes suivants, la composition et les tirages ne changent pas ; aucun or. Refusé contre le chef, y compris Vorgar de passage en veille. La ligne ne paraît qu'après 1 s de calme et si l'appel gagne au moins 2,5 s (`callWorth`) ; la touche, elle, répond dès qu'il y a quelque chose à avancer.
- **Nuit tenue, nuit gagnée** : dès `night:dawn`, ou dès la chute de Vorgar hors veille si le héros est debout, toute sortie (pause, titre, autre nuit, page fermée) passe par le bilan gagné, payé une seule fois. Plus rien ne blesse : `Foes.hush` ôte les carreaux, éteint les ardents et annule les renforts ; le héros est intouchable de l'aube à sa remise à neuf. Page fermée en pleine veille : les vagues tenues sont payées. Page fermée après la mort, avant le bilan : la nuit perdue est soldée, une seule fois.
- **Retenter aussitôt** : après une mort hors veille, les préparatifs (puits, foyer, enclume, cotte du blessé) resservent si l'on repart du bilan. Tout retour au village les oublie. Jamais sauvegardé.
- **Partir aussitôt** : quitter vivant une nuit qui ne compte pas (ni tenue, ni 10 Sourds abattus, ni veille payée) rend la cotte du blessé et garde le rabais du marchand ; puits, foyer et enclume resservent. Une cotte resservie après une mort n'est pas rendue en plus.
- **Enchaîner** : le bilan d'une nuit tenue ou d'une veille ouvre aussi le registre ; le refermer ramène au même bilan.

## Montée en puissance dans la nuit
Renommée → niveau → 3 cartes, jeu figé. 4 armes et 4 dons au plus, niveaux 1-5. Relance ×2, bannissement ×1.
Armes : `arme_heros` (dégâts/allonge de l'arme tenue), `javelots`, `braseros` (sol en feu), `cor_de_brume` (repousse et terrifie), `chaines` (chaînes brûlantes qui tournent), `carreaux` (tireurs alliés depuis le rempart).
Dons : `souffle` (endurance), `cuir_bouilli` (armure), `coeur` (PV), `pas_leger` (vitesse), `poing` (dégâts), `allonge`.
Uniques, six en tout (arme 5 + don ; trois plus bas, « Pièces uniques ajoutées ») : arme_heros+poing = **Lame de la Mère-Fonte** (coups enflammés) ; braseros+coeur = **Coulée vive** ; javelots+pas_leger = **Pluie de pointes**.

## Village de Val-Tison (entre les nuits ; salon du jeu : portail vers la nuit, porche vers l'arène)
Exploration libre à pied, sans combat, de jour. PNJ : **Maud** l'armurière (améliorations permanentes), **Père Anselin** le coffrier (coffres : or → équipement aléatoire), **Lise** la guetteuse (tableau des nuits), **Tobin** l'enfant (événements). Deux voisins les rejoignent quand le village se relève : **Brémond**, l'ancien mineur, et **Odile**, la boulangère (`src/game/neighbours.ts`). Ils n'ont ni quête ni boutique ; ce que dit Brémond est contrôlé contre les données des nuits par `tests/voisins.test.ts`.
Événements spéciaux tirés entre les nuits : `marchand_ambulant` (rabais 30 %), `blesse_du_col` (choix : payer 40 or ou refuser ; bonus à la nuit suivante), `fete_du_feu` (coffre offert). Portail vers la montagne : « Monter en nuit » ou « Descendre à l'arène ».
Les quatre personnages travaillent (`Work`), saluent au retour (`Greet`), remettent la récompense d'une quête (`Give`) et font le public de l'arène (`Cheer`).
Sauvegarde locale `fourneau.v1` ; avant un import, l'ancienne passe dans `fourneau.v1.avant`, une sauvegarde illisible dans `fourneau.v1.abime`. `fourneau.v1.veille` est le reçu d'une veille en cours : après un arrêt brutal, les vagues tenues sont payées au lancement suivant, une seule fois.

### Vivre au village
| Lieu | Geste | Effet |
|---|---|---|
| Puits | boire | endurance +8, la nuit suivante |
| Foyer | se réchauffer | PV +6, la nuit suivante |
| Enclume de Maud | trois frappes à placer, puis une trempe à choisir | dégâts +2, +3 ou +5 %, et un geste : eau (le premier coup fait chanceler), huile (la parade rend du souffle), braise (la mise à mort embrase autour), fonte (la riposte laisse une flaque de 1,5 m pendant 4 s, qui brûle aussi le héros ; seulement si la poche d'Ysaure est à la forge), la nuit suivante |
| Tableau | prendre un avis parmi trois | promesse payée 20 à 40 or si la nuit est tenue ; gardée après une défaite |
| Mannequin d'armure, devant la forge, tourné vers l'arrivée | s'équiper | écran d'équipement : porter, retirer, améliorer |
| Maud, Père Anselin, Lise, Tobin | prendre ou rendre une quête | voir « Quêtes » |
| Bancs (3) | s'asseoir | une pensée ; on fait les deux pas jusqu'au banc, sans fondu, et le regard reste au joueur |
| Les six habitants | montrer une trouvaille | 24 or chez la seule personne qui la reconnaît, 4 or chez les autres |
| Maud | l'établi (touche E dans la forge) | forger la pièce que l'on choisit, ou fondre de la matière en éclat |
| Portes (7) | frapper | répliques selon l'avancée ; une maison donne 8 or par retour |
| Billes (5) | ramasser | rapportées à Tobin : un coffre offert, une seule fois |
| Lise, Tobin | sujets de conversation | conseils et histoire |
| Brémond, dès une nuit tenue | poser une question, une seule par retour | par où viennent les Sourds, qui craindre, ou que vaut le terrain de la nuit suivante ; la réponse se relit. Plus rien à demander après la cinquième nuit |
| Odile, dès trois nuits tenues | choisir où va sa fournée, une fois | décor seul, voir les choix |
| Habitants, trois portes, bancs | parler, frapper, s'asseoir | un mot sur la dernière nuit (tenue, perdue, avis payé), une fois par retour ; rabais, coffre offert, conseils et pièces passent d'abord |

Les préparatifs servent une fois par retour et se lisent dans le registre des nuits.

## Vue du héros
- Rien ne passe devant le point de visée : ni bouclier, ni bras, ni arc.
- Les mains se ferment réellement sur l'objet (`src/player/hold.ts`) ; la corde plie jusqu'à la main (`src/player/bowflex.ts`).
- Pas de zoom à l'arc : la tension se lit sur quatre repères autour du réticule.
- Au village, mains nues ; elles se balancent avec le pas et accomplissent chaque geste. Jamais de roulis ni de zoom de caméra.
- Gestes arme en main (`src/player/emotes.ts`, événement `hero:emote`) : dégainer au début d'une nuit ou d'une manche, saluer, victoire, défaite, et regarder son arme de près (touche R, au calme). Seuls les bras bougent ; tout ordre du joueur les coupe aussitôt.

## Rendu
Réaliste poussé, PBR, textures cuites dans Blender ou générées par code : aucun modèle ni texture téléchargés. ACES, bloom, GTAO, ombres, brume, neige, braises. Cible 60 images/s sur Mac M4. Sang : gerbe directionnelle, gouttes, taches au sol persistantes (plafonnées), éclaboussures sur l'arme ; réglage « Sang : plein, réduit, aucun ».
- **Corps en feu** : l'émission uniforme reste sous 0,05 ; la braise vient d'un motif fixe dans le repère du modèle (`body.ts`), avec un seul programme pour tous les corps, préparé au chargement, et des flammes en particules.
- **Renommée et miche** : modèles Blender `p_scorie` et `p_miche`. Instanciés par `pickups.ts`, chargés avec la forge.
- **Écrans** : coffre et mannequin sont des images rendues par `tools/blender/images_ecrans.py` vers `public/images/` ; les fonds du chargement, du choix et de l'arène viennent de `tools/blender/ecrans/rendus.py`, vers `public/images/ecrans/`.
- **Bouclier** : l'avant-bras suit la sangle (`SHIELD_FOREARM`, à garder d'accord avec `w_bouclier.py`).

## Défi, quêtes, équipement, élan (contrat commun)
Types dans `src/core/types.ts`, événements dans `src/core/events.ts`, règles de nuit lues par `modsOf(ctx)` (`src/core/mods.ts`). Sans serment, les cinq nuits gardent exactement leurs vagues, leurs PV et leurs dégâts.

### Serments (`src/game/challenge.ts`)
Choisis au registre, ouverts après la nuit 1, sauvegardés. Chaque rang ajoute de la ferveur.
| id | Nom | Par rang | Rangs | Ferveur par rang |
|---|---|---|---|---|
| fonte | Serment de fonte | PV des Sourds +8 % | 3 | 1 |
| tranchant | Serment du tranchant | dégâts des Sourds +12 % | 3 | 1 |
| hate | Serment de hâte | Sourds 5 % plus vifs, annonces 6 % plus courtes | 2 | 2 |
| meute | Serment de la meute | groupes +12 % ; un attaquant simultané de plus au rang 2 | 2 | 2 |
| elites | Serment des masques | 7 % des Sourds sont des élites | 3 | 1 |
| disette | Serment de disette | provisions deux fois plus rares, puis aucune hors chef | 2 | 1 |
| fragile | Serment de chair | PV du héros -8 %, soins -10 % | 2 | 1 |
| relache | Serment sans relâche | répits raccourcis de 28 % (jamais sous les 4 s d'annonce), endurance maximum -8 % | 2 | 1 |
Récompenses : or +7 % et renommée +2 % par point ; à la victoire, 2 éclats + ceil(ferveur × nuit / 5), pour que la cinquième nuit paie plus que la première (`nightShards`, repris à l'écran par `heatPays`) ; nouveau record de ferveur sur une nuit : +3 éclats par point gagné sur l'ancien record. Une nuit perdue ne rend pas d'éclats, sauf la veille. Le registre et la page des serments annoncent le plus gros gain parmi les nuits ouvertes, record compris (`topDawn`). La renommée est majorée au fil de la nuit, l'or seulement au bilan, si la nuit est tenue ou si la veille a duré 3 vagues.
`NightMods.healing` (chair) n'est appliqué que par `Hero.heal`.

### Élites
Quatre traits (`cuirasse`, `enrage`, `ardent`, `meneur`), lisibles de loin par la silhouette ou la lueur, jamais par la seule couleur. PV ×1,8, or ×3. Jamais le chef. La plaque du cuirassé cède à une parade, à une bourrade (sauf porte-enclume), à un coup lourd, à une riposte ou à un trait au visage, et le coup qui la brise en profite ; jamais à l'arsenal. Elle ne protège pas le dos. Un élite ardent annonce son éclatement par un cercle au sol (3 m, 1,3 s) : sa hotte s'emballe, puis une couronne de flammes va jusqu'au bord du rayon et laisse une tache de suie. La suie a ses places réservées parmi les taches et reste avec « Sang : aucun ».

### Expédition (`src/game/expedition.ts`, ouverte après la nuit 4)

Trois feux dans la même nuit, sans rentrer. Les lieux sont tirés parmi les nuits déjà tenues et changent à chaque tour du village ; quatre vagues chacun, sans chef.

- **Une seule partie.** Niveau, cartes et blessures passent d'un feu à l'autre. On marche entre les deux ; tomber en route relève à 35 % de vie.
- **La halte.** Entre deux feux, une chose, une seule : se soigner (de 20 à 65 % de la vie, selon ce qu'il reste du feu), répéter ses gestes (deux cartes au feu suivant) ou fouiller (3 ferraille, 3 cuir, 2 résine).
- **Le feu** (`src/game/fireside.ts`). Pendant une vague il s'éteint en 70 secondes si l'on s'en éloigne, plus vite si des Sourds l'entourent. À moins de 4,2 m il se refait en 7 secondes, et le souffle revient 1,4 fois plus vite. Mort, le souffle tombe à 60 % jusqu'à ce qu'on le ranime.
- **Dureté.** 1,12 puis 1,35 puis 1,65 fois celle du lieu, et un quart des vivres habituels.
- **Gains.** 40, 60 puis 100 or si le feu est vif, moitié s'il est mort, et 1, 1 puis 3 éclats, versés à chaque feu tenu : tomber ou rentrer ne reprend rien. Elle ne compte ni comme nuit tenue, ni dans les meilleurs temps des nuits.

### Défi du jour (`src/game/daily.ts`, ouvert après la nuit 3)

La date universelle donne une nuit (de 1 à 4, chacune une fois tous les quatre jours) et jusqu'à trois serments imposés, qui remplacent ceux du joueur : ferveur d'au plus 6 à la nuit 1, 3 à la nuit 4. `NightMods.seed` donne à chaque main de cartes, à chaque Sourd et à chaque entrée son propre tirage (`stream`, `src/core/math.ts`) : mêmes choix, mêmes cartes, quoi que le combat ait consommé. Les réactions au combat restent libres, et chacun vient avec son héros, son équipement et ses préparatifs. Première réussite du jour : 60 or et 3 éclats en plus de l'or de la nuit, une seule fois, même si l'horloge recule. Meilleur temps et essais sont gardés pour la journée ; ni `nightsWon`, ni `best`, ni `heatBest` ne bougent. Quêtes et avis comptent comme une nuit ordinaire. Mesure du robot sur 16 jours : 91 défis tenus sur 96, 91 sur 96 aussi sans les serments ; la nuit 2 est la seule où ils coûtent des défaites, et aucun joueur n'a encore jugé la difficulté.

### Carnet des Sourds et exercice (`src/game/foebook.ts`, `src/modes/practice.ts`)
Une page par Sourd : ses attaques, leur signe, la réponse. Elle s'ouvre à la première rencontre de nuit (le Rôdeur est connu d'avance) ; son point faible s'écrit après 10 à 1 abattus selon l'espèce. Accès : journal, touche C ; bilan d'une défaite, contre celui qui a fait tomber le héros.
L'exercice est un mode à part (`essai`) sur la terrasse, qui emprunte la population de `NightMode`. Un Sourd à la fois, remplacé à sa mort, coups et rythme de la nuit 1. On n'y meurt pas, on n'y gagne ni or, ni renommée, ni quête, ni page. Parade, garde du bon côté, esquive et pas de côté devant un trait, un bond ou un bloc comptent ; une blessure remet la série à zéro ; cinq de suite marquent la page « Appris », sans aucun bonus. Vorgar a une page mais ne se répète pas.
Veille avec le Bouclier de fonte et le Porte-lanterne, au robot, 48 parties : 18,8 vagues tenues en moyenne (± 1,3), contre 17,8 (± 1,2) sans eux.

Portraits : `tools/blender/ecrans/rendus.py`, huit rendus depuis les modèles du jeu.

### Musique du village (`src/audio/music/theme.ts`, `score.ts`)
L'air de Val-Tison compte huit mesures fixes ; il ouvre chaque retour au village, puis alterne avec des sections improvisées. Selon les nuits tenues : 0, cordes seules et deux mesures de l'air ; 1, les lames et quatre mesures ; 2, tambour et grelots ; 3, une seconde corde et six mesures ; 4, l'enclume et l'air entier ; 5, le chœur, cordes et lames ensemble. Volume mesuré : 3,6 dB d'écart entre la nuit 0 et la nuit 5. `setMood(climat, nuits)` ; les autres climats n'en dépendent pas.

### Langues (`src/langue/`)
Le français reste écrit dans le code. `en.json` associe chaque texte à sa traduction, trous compris (`Manche {0}. {1} à {2}`) ; `page.ts` traduit ce qui s'affiche, avant l'image suivante, et rend le français à la demande. Chaque lieu à pied a son fichier, `en/<lot>.json`, que `lexique.ts` réunit au premier ; une phrase n'est écrite que dans un seul. Le lexique ne se télécharge qu'en anglais. Un texte oublié s'affiche en français ; en développement, `__textes().missing` en donne la liste. `tests/langue.test.ts` refuse un texte sans traduction ; seuls les fragments tout en minuscules sans accent peuvent lui échapper. Sourd se dit « Tolled » ; le titre du jeu et les noms propres ne changent pas.

### Mode photo (`src/game/photo.ts`, `src/ui/screens/photo.ts`)
Depuis la pause, jamais en ligne puisque le combat y continue. La caméra se promène à 14 m au plus du héros, hors des murs, entre 30 cm du sol et 7 m au-dessus de l'œil. Pas de roulis ni de zoom, comme dans le reste du jeu. `stop` rend position, orientation, focale et bras exactement. L'image est celle du rendu, donc sans interface.

### Faits d'armes (`src/game/feats.ts`)
Huit façons de jouer, inscrites une fois avec le héros qui les a faites, sans aucune récompense chiffrée. Cinq se jugent à l'aube d'une nuit tenue, à partir de la nuit 3 (défi du jour compris, veille exclue) : sans esquive, sans garde avec un héros de mêlée, sans compétence, sans tomber à bout de souffle, avec une seule arme automatique. Trois s'inscrivent sur-le-champ, même si la nuit est perdue : dix parades de suite sans blessure, cinq esquives parfaites, dix mises à mort. On peut en viser un depuis le journal (touche F) : la nuit le rappelle au départ et annonce une seule fois qu'il est rompu.

### Veille sans fin (nuit 6, `VIGIL_SPEC`, ouverte après la nuit 5)
Vagues tirées par `next(wave)`, dureté croissante (`vigilHardness` : +2,5 % par vague, puis un terme quadratique passé la dixième, pour qu'une veille finisse toujours), un élite garanti toutes les 3 vagues, Vorgar toutes les 10. Se termine par la mort ou par l'abandon : or et éclats selon les vagues tenues (1 éclat par vague à partir de la 3e). N'entre ni dans `nightsWon` ni dans `best` ; son record est `bestVigil`. Vorgar y passe au milieu d'une vague : musique du chef, mais la veille continue.
Les lampes (`src/world/forge/lampes.ts`, `Level.vigil`) : un brasero par porte, qu'un coup éteint ou rallume, sauf si un Sourd debout est à moins de 3 m. Porte noire : plus personne n'en sort, ceux qui le devaient passent par une porte éclairée à l'allure × 1,5 (`DETOUR`). Une lampe allumée toute la vague paie 2 or ; la dernière ne s'éteint pas.

### Équipement
Six emplacements : arme, torse, mains, ceinture, pieds, talisman. Une pièce portée par emplacement ; seules les pièces portées agissent. Les 13 pièces d'origine gardent leur `id` et leur effet ; on en ajoute pour que chaque emplacement ait au moins 3 choix aux usages différents. Niveaux 1 à 5 (effet +25 % par niveau), payés en or et en éclats. Un doublon de coffre rend des éclats (1, 2, 4) en plus de l'or. Collection complète : le père Anselin remet au feu une pièce au hasard, une pièce portée d'abord, pour 210 or (`REFORGE_COST`) et sans éclats ; elle gagne un niveau. Trois ensembles de 3 pièces, paliers à 2 et 3 pièces, le palier 3 changeant la façon de jouer : `fondeur` (feu et dégâts), `guetteur` (parade, esquive, vitesse), `sourd` (robustesse, élan). Vieille sauvegarde : la meilleure pièce possédée de chaque emplacement est portée d'office.
Une pièce de coffre est portée d'office si son emplacement est libre ; sinon l'écran le dit et propose « Porter » (touche P). L'écran compte les pièces trouvées parmi celles des coffres. Pendant l'ouverture, le premier appui (Échap, Partir, Ouvrir) montre la pièce, le suivant agit : une ouverture ne se paie qu'une fois et ne reste jamais muette.
Lieu : un mannequin d'armure près de la forge de Maud (`mannequin`), écran `gear` ; accessible aussi depuis le registre et la boutique.

### Butin de la route (`src/game/matter.ts`, `src/game/curios.ts`)
Tout se ramasse en marchant, une fois par tour : le chemin se regarnit au retour d'une nuit qui a compté, et le même tour rend toujours le même chemin.
- **Matière** : ferraille, cuir, résine. Quatre trouvailles par tour, une de chaque et une de plus ; deux mesures à l'écart, une seule sur le passage. Un Sourd de la route en laisse aussi : de la ferraille pour un Piocheur, du cuir pour un Rôdeur.
- **Sac d'un garde** : à l'écart, deux pièces que l'on n'a pas, de places différentes. On n'en emporte qu'une, ou l'on défait le tout. Jamais de pièce précieuse ni de pièce de quête : elles restent au coffre et aux gens du village.
- **Arme d'un garde** (`src/game/road/armes.ts`) : dès la première nuit tenue, une arme du type que manie le héros est plantée dans la neige, une par tour. On l'emporte pour la nuit suivante, on la brise pour trois mesures de ferraille, ou on la laisse. Quatre sortes, chacune avec un avantage et un défaut (`BOONS` dans `errands.ts`) ; une seule à la fois. Elle suit les préparatifs : gardée si l'on retente la nuit perdue, finie sinon. Plantée ou en main, elle a sa silhouette (`SHAPES` dans `src/core/looks.ts`) : large, fine, longue ou massive ; l'arc ne s'épaissit que de côté, pour que la corde reste sous les doigts.
- **Pièces portées aux mains** : elles se voient sur les bras (`WORN` dans `src/fx/body.ts`). Le brassard cuivre le métal, les gants de suie noircissent les mains, le fil d'argent s'enroule au poignet. Rien en arène, où l'on combat sans équipement.
- **Trouvailles** : six objets sans usage, une par tour. La description laisse deviner qui en voudrait, sans le nommer ; se tromper d'acheteur coûte 20 or. Elles se relisent dans le journal (touche T), douze au plus en poche.
- **Établi** : le coffre donne au hasard, l'établi donne ce que l'on choisit. Commune : 8 mesures et 15 or ; rare : 13 mesures et 35 or. Six mesures fondues rendent un éclat.
- **Pistes** (`src/game/road/piste.ts`) : à chaque tour, des pas quittent le sentier et mènent à une cache enfouie, que rien d'autre ne signale. Des pas nets : trois mesures, personne autour. Un pied qui traîne creuse un sillon : six mesures, et un Rôdeur qui dort derrière la caisse. On le sait avant d'y aller, et Hughes l'apprend au premier départ. Avant la première nuit tenue, personne n'attend. On ne creuse pas tant qu'un Sourd est éveillé.
- **Pas légers** (touche X tenue, ou stick à peine poussé ; seulement hors combat) : les Sourds n'entendent pas, ils sentent le sol. Un pas ordinaire réveille un dormeur à huit mètres, en trois dixièmes de seconde ; un saut aussi. À pas légers ou immobile, il ne sent rien tant qu'on ne le frôle pas. On peut donc vider une cache ou prendre la bourse sans se battre. Une fois éveillé, il ne se laisse plus surprendre. Les nuits ne connaissent pas cette règle. Réglages : `GUET` (`src/game/road/guet.ts`) et `HUSH` (`src/core/hush.ts`).
- **Tomber en route** ne ramène plus au village : on se relève au même endroit, sans la bourse du tour et avec la moitié de sa matière. Pièces et trouvailles restent.

L'effet sur la durée des nuits n'est pas mesuré : ces pièces valent 2 à 10 % d'une seule valeur, et arrivent au plus une par tour. À regarder avec des joueurs.

### Quêtes (`src/game/quests.ts`)
Une suite de 4 à 6 quêtes par personnage : Maud, Père Anselin, Lise, Tobin. Une quête active au plus par personnage. L'avancement ne compte que pendant une nuit et se garde d'une nuit à l'autre, sauf mention « en une nuit ». Une nuit quittée avant 10 Sourds abattus ne compte pas ; mourir au combat garde toujours l'avancement. Tomber, même relevé, fait manquer « sans passer sous la moitié ». Champ `late` : texte de remplacement quand la nuit en cause est déjà tenue. On accepte et on rend la quête en parlant au personnage. Journal : écran `journal`, touche J au village et bouton dans la pause. Le HUD annonce les étapes et l'objectif atteint. Au village, il montre au plus deux lignes : quêtes à rendre, puis demandes ; l'invite E le précise aussi. Lise annonce une fois l'ouverture des serments, du défi du jour, puis de la veille.

### Élan, mises à mort, esquive parfaite, bourrade (`src/player`)
- **Élan** : chaque coup du héros qui touche ajoute 1 (2 pour une arme lourde, `COMBO.heavy`), une parade ou une esquive parfaite 2. Paliers à 6, 14 et 26 : dégâts +4, +8, +12 %, récupération d'endurance +5, +10, +15 %. Il tient 4 s sans coup ; être blessé fait perdre un palier. L'usure est suspendue de `wave:end` au premier gain qui suit, au plus 6 s après l'arrivée des Sourds (`COMBO.grace`). `player:combo` porte `lost` à chaque baisse, blessure ou expiration.
- **Mise à mort** : un Sourd chancelant sous 35 % de ses PV est `finishable` ; le coup suivant l'achève, rend 4 PV et 15 d'endurance, avec le plus long arrêt sur image déjà permis. Aucune prise de contrôle de la caméra. Le Sourd est repéré au départ du geste : l'arme l'achève même si le chancellement finit avant l'impact (marteau d'Oric). À l'arc, les Sourds à achever sont retenus quand la corde se bande (8 au plus par trait) : le trait achève s'ils sont encore sous 35 %. La Volée ne retient rien.
- **Riposte** : après une parade ou une esquive parfaite, le prochain coup vaut ×1,5. À l'arc, un seul trait en profite, sur sa première cible ; la Volée ne la lit ni ne la consomme. Le clic riposte même garde tenue ; la garde remonte ensuite sans parade offerte. Un clic donné à temps garde sa riposte si le délai (1,3 s) expire pendant le geste ; annuler le geste ne la prolonge pas.
- **Esquive parfaite** : esquive entamée moins de 0,16 s avant l'impact évité. Ralenti `slowmo` bref (0,45 pendant 0,22 s), riposte ouverte, endurance de l'esquive rendue. Un bond de Fouisseur ou une charge de Vorgar qui frôle le héros en pleine esquive (`PACK.leapGraze`, `chargeGraze`), ou passe là où il se trouvait, la reconnaît aussi, une fois par bond ; le même bond peut encore toucher une fois l'invulnérabilité finie.
- **Bourrade** : clic gauche en garde levée. Repousse et fait chanceler 0,5 s les légers de face, 14 d'endurance, 1,2 s de délai. Aucun effet sur porte-enclume et chef, sauf un petit recul. Pendant 0,7 s, l'appel du pied rattrape de plus loin celui qu'elle a fait chanceler (`CHASE`), toujours plus lentement qu'une esquive.
- **Allonge à l'arc** : tout bonus d'allonge accélère les traits dans la même proportion, sans changer leurs dégâts ; les textes de Sifa le disent.
- **Cloche de Vorgar** : touché ou bloqué, le coup de cloche coupe le souffle 1,1 s (`BOSS.daze`) : ni coup, ni garde, ni esquive. L'esquive l'évite, le Cri de ralliement passe outre. Il compte comme un essoufflement pour l'avis « Garder son souffle ».
- **Touches au choix** (`src/core/controls.ts`) : le jeu raisonne en touches d'origine et `canon` y ramène celles du joueur. Prendre une touche déjà servie échange les deux. Échap, Entrée, Tab, flèches et touches de fonction restent réservées. La sauvegarde ne garde que les différences.
- **Manette** (`src/game/pad.ts`) : elle joue les mêmes événements que le clavier et la souris, donc mêmes coûts et même choix de direction, donné par le stick droit. Aucune aide à la visée : la vue ne tourne que si le stick droit est poussé. Débranchée en jeu, elle met en pause.
- **Textes à trous** : écrire `{esquive}` ou `{clavier|manette}`, jamais le nom d'une touche ; `fill` et `live` suivent l'appareil en main.
- **Touches tenues** : marche, course et garde tenues pendant une carte ou une pause reprennent d'elles-mêmes ; la garde reprise ne pare pas, et l'attaque demande un nouveau clic.
- **Fluidité** : un appui pendant la fin d'un geste est retenu ; l'esquive annule l'armement et le retour, la garde annule le retour ; une cible déjà visée et à portée juste au-delà de l'allonge attire légèrement le pas du héros, jamais sa vue.
- Confort : ni roulis, ni zoom, ni balancement, ni rotation forcée. Le poids des coups (arrêts, morsure, secousses) reste celui déjà validé.

### Halage d'Ilse
- `src/player/haul.ts` décide (armement 0,3 s, 9 m, trois prises), `chain.ts` dessine, `spear.ts` tient les poses. Une masse de fonte (enclume, sonneur) arrête la chaîne ; un mur aussi. Le geste ne tourne ni ne déplace la caméra ; seul Treuil emporte l'héroïne, moins vite qu'une esquive.
- En duel, la chaîne s'annonce au sol, 0,28 s plus longtemps chez un champion, et tire au lieu de téléporter.
- Nuits tenues par le robot, sur 40 (nuits 1 à 5) : Ilse 40, 40, 40, 28, 20 ; Brenna 40, 37, 38, 26, 22 ; Oric 40, 37, 36, 26, 25.

### Le temps qui passe et les bruits du lieu

- **Village** (`src/world/village/hours.ts`, `src/game/hours.ts`) : neuf étapes de ciel entre 0 h et 24 h, une journée en 14 minutes, dix fois plus vite sur un banc. L'heure est gardée dans la sauvegarde. Nuit tenue : retour à 7 h ; nuit perdue : 4 h 36 ; nuit quittée sans se battre : l'heure ne bouge pas.
- **Terrasse** : `Director.progress` va de 0 à 1 ; le ciel passe de `NIGHT` à `LATE`, puis `DAWN` après la dernière vague. Règle tenue par un essai : la lumière reçue ne baisse jamais, les coups restent lisibles.
- **Bruits** (`src/audio/place.ts`, `src/audio/sfx/wild.ts`) : corbeaux et chien le jour, chouette et loup la nuit, volets aux portes, gouttes et bois sous la voûte, glace et éboulis dehors. Tout se tait pendant une vague. La chapelle a son propre timbre, pour ne pas être prise pour la cloche qui annonce les Sourds.
- **Météo** (`src/core/weather.ts`) : clair, neige, brume, vent. Le temps tourne à 6 h, à 18 h et après une vraie nuit ; le ciel du village annonce la nuit qui vient. De nuit, il devient une règle (`src/game/mountain.ts`) : blocs de corniche par la neige, bourrasques par grand vent, tireurs myopes par la brume. Rien par temps clair, ni face à Vorgar, ni en veille, ni en arène. L'air glisse d'un temps à l'autre (`Stage.breathe`). Quand l'astre se voile, le ciel rend la lumière perdue : un Sourd reçoit autant de lumière par tous les temps. Brouillard mesuré à la forge (85 % du contraste gardé à 15 m, tenu par `tests/meteo.test.ts`), plus franc au village.
- **Silences** (`wave:hush`) : le lieu et la musique s'éteignent, pas les effets. La cloche, la corne et les annonces de coups gardent leur niveau. Le son revient avec la vague ou le chef, ou de lui-même si rien ne vient.
- **Vie du village** (`src/world/village/routine.ts`, `npcs.ts`, `beasts.ts`, `walker.ts`) : au matin et au retour d'une nuit, chacun est à son poste ; à la veillée, tous sont au feu et parlent à tour de rôle, sans un mot distinct. La marche avance à la vitesse exacte du clip Blender, donc sans glisser ; un habitant s'arrête quand on l'aborde. Un saut d'heure le pose directement à sa place. Le chien et les corbeaux se terrent par grand vent ou forte neige. Le marteau ne sonne que si Maud est à la forge.
- **Réglages** : « Le temps passe », « La météo change » et « Bruits du lieu ».

### Couverture des essais
- `npm run couverture` ; page détaillée dans `couverture/index.html`. Seuil : 80 % des lignes, instructions, fonctions et branches, sur `src` et `server/source`, sans rien exclure. GitHub refuse l'envoi en dessous.
- Mesure par Istanbul : V8 comptait 96 fichiers sur 234 comme une seule ligne, donc couverts d'office.
- Peu couverts, et c'est attendu : le rendu WebGL (`renderer.ts`), qui demande une carte graphique. Il se vérifie à l'écran.
- Une couverture dit ce qui a tourné, pas ce qui est juste : elle ne remplace ni l'oreille, ni l'œil, ni les séances de jeu.

### Mesurer l'équilibre
`BILAN=1 npx vitest run tests/nuit.test.ts` fait jouer un robot ; `BILAN=brenna|oric|sifa|ilse` un seul héros. `GRAINES=40` nuits par case (5 par défaut, trop peu pour juger une case seule), `FERVEUR=fonte:2,meute:1` des serments, `TENUE=3` une tenue complète au niveau donné, `VEILLE=1` la veille, `DEFI=1` (ou un héros) seize défis du jour. Une case sur 20 nuits varie de trois ou quatre victoires sans qu'aucun chiffre ait bougé : comparer deux versions sur `GRAINES=100`.
`DEPUIS=20` prend les graines suivantes : un grand bilan se partage entre plusieurs lancements. Chaque nuit se joue dans son arène réelle, sans image (`bareLevel`, `src/world/plans.ts`) : obstacles, hauteurs, portes et règle du jeu, robot guidé par `Level.steer` dès qu'un mur lui cache sa cible. `LIEU=plat` rend l'ancienne salle vide ; `LIEU=forge` joue toutes les nuits sur la terrasse, `NUITS=3` une seule : de quoi comparer deux lieux à graines égales.

Référence, **les cinq nuits jouées sur la terrasse**, à laquelle se comparent les arènes : 100 nuits par case, une commande par héros et par nuit, `NUITS=3 LIEU=forge BILAN=brenna GRAINES=100 npx vitest run tests/nuit.test.ts -t équilibre`. La même commande redonne exactement les mêmes nuits, une autre découpe non. Une case s'y connaît à dix points près environ : pour trancher un écart de dix points, il en faut 400.

| Nuits tenues sur 100 | 1 | 2 | 3 | 4 | 5 |
|---|---|---|---|---|---|
| Brenna | 100 | 92 | 94 | 73 | 64 |
| Oric | 100 | 98 | 97 | 76 | 59 |
| Sifa | 100 | 100 | 99 | 81 | 73 |
| Ilse | 100 | 98 | 100 | 79 | 38 |

Les arènes finies, décors et règles en place, à graines égales avec la terrasse. « Sans » : personne n'actionne la règle. « Avec » : elle sert. Vagues, points de vie, dégâts et délais n'ont pas bougé.

| Nuits tenues | Nuits par case | Brenna | Oric | Sifa | Ilse |
|---|---|---|---|---|---|
| 1, sans herse | 100 | 100 | 100 | 100 | 100 |
| 1, avec herse | 100 | 100 | 100 | 100 | 100 |
| 1 durcie par des serments, sans herse | 100 | 81 | 91 | 84 | 96 |
| 1 durcie par des serments, avec herse | 100 | 89 | 89 | 87 | 94 |
| 2, neige, murs laissés | 400 | 373 | 381 | 400 | 398 |
| 2, neige, murs frappés | 400 | 373 | 384 | 400 | 398 |
| 3, sape, trappes laissées | 400 | 370 | 397 | 398 | 391 |
| 3, sape, trappes proches fermées | 400 | 370 | 398 | 399 | 395 |
| 3, sape, trappes lointaines fermées | 400 | 361 | 388 | 395 | 393 |
| 4, terrasse | 400 | 291 | 300 | 326 | 314 |
| 4, fonte, planchers laissés | 400 | 303 | 293 | 370 | 322 |
| 4, fonte, planchers rompus | 400 | 303 | 295 | 370 | 320 |
| 5, terrasse | 400 | 245 | 252 | 293 | 156 |
| 5, cloche, sans volée | 400 | 230 | 237 | 317 | 130 |
| 5, cloche, avec volée | 400 | 226 | 248 | 294 | 133 |

- Aucune règle n'ajoute dix points. Le plus grand gain est de 8 points, Brenna en nuit 1 durcie, sur 100 nuits seulement : c'est dans le bruit.
- Sifa gagne 11 points en nuit 4 (370 contre 326 sur 400), règle ou non : cela vient du lieu, dont les allées dégagées servent l'arc. À surveiller avec des joueurs.
- La nuit 1 est saturée à 100, d'où la mesure durcie : `FERVEUR=fonte:3,tranchant:3,hate:2,fragile:2,meute:2`.
- `TAQUET=1` actionne la règle du lieu à distance, dès qu'il reste plus de trois Sourds : le plus grand secours qu'elle puisse donner, sans le trajet jusqu'à la pièce.
- Le robot ne tire aucun plan de ces règles. Ces chiffres disent qu'elles ne cassent rien, pas qu'elles servent.

Les premières mesures donnaient la nuit 3 plus dure dans sa sape. La faute en revenait au robot : il voyait un Arbalétrier en contrebas et poussait contre le rebord au lieu de prendre la rampe, parfois dix minutes sous les carreaux. Il la prend maintenant ; toute mesure plus ancienne ne se compare pas à celles-ci.

`tests/empreintes.test.ts` garde les vagues, la dureté et le rythme des cinq nuits, et les départs, portes et ciels de la terrasse et de la Fosse.
Champions : `DUELS=20 HEROS=sifa npx vitest run tests/bout-en-bout.test.ts -t banc` ; `DISTRAIT=0.5` cache au robot la moitié des annonces, sans quoi il pare tout.
Les coutures entre systèmes sont vérifiées par `tests/coutures.test.ts`. `tests/bout-en-bout.test.ts` lance le vrai serveur et deux jeux complets : salon, duel, revanche, coupure, abandon, six défis, retour et nuit ; modèles non préchargés, clips absents et écouteurs oubliés l'arrêtent. `REGLES=vraies` y garde les durées réelles. Il faut `npm install` dans `server/`.

## Modules, arène, écrans, animations, bureau (contrat commun)
### Modules
- `src/core` : contrats et outils purs. `src/modes/` : un module par façon de jouer (`night`, `village`, `duel`), même interface `GameMode` (`enter`, `step`, `leave`). `src/game/game.ts` ne garde que l'aiguillage, la boucle et les menus.
- Dépendances à sens unique : core, puis player, foes, world, fx, audio, net, duel, puis modes, puis game, enfin ui. Aucun cycle ; un test le garde.
- Chargés à la demande par `import()` : la nuit (foes, arsenal), l'arène (duel, net, world/arena), les écrans rares. Le lancement ne télécharge que le titre et le village. Modèles et matières chargés par lieu, libérés en le quittant.
### Arène (« La Fosse aux étincelles », ancien puits de coulée au bord de Val-Tison)
- Duel à un contre un, deux manches gagnantes, 90 s par manche ; à la fin du temps, la plus grande part de PV l'emporte.
- Au plus cinq manches, nulles comprises : deux chutes à moins de 0,25 s l'une de l'autre font une manche nulle. Un départ avant la fin est une défaite ; une liaison perdue pour les deux ne condamne personne.
- Lieu (`src/world/arena`) : sol libre de 11,35 m de rayon, margelle, rigole de métal en fusion, quatorze gradins, portes closes au nord et au sud, départs face à face à 11 m. Le public (6, 10 ou 14 silhouettes selon la qualité, dont les quatre du village) réagit aux manches. Le gong sonne le départ et la fin de chaque manche.
- Forces égales : valeurs de base du héros, ni équipement, ni améliorations, ni cartes, ni préparatifs. PV ×2 et compétences actives, pour que le duel dure ; `fit` (`src/duel/rules.ts`) rapproche les quatre héros, 10 % au plus par valeur, en duel seulement (Sifa : 5 % de vie et de dégâts en moins ; Ilse : 10 % de vie, de dégâts et de souffle en plus). Mêmes gestes que la nuit : quatre directions, garde orientée, parade, esquive, bourrade, élan. Pas de mise à mort.
- Étourdissement (`Player.daze`) : le geste en cours est perdu, aucun ordre ne passe ni n'est gardé, même sous le Cri ; regard libre, marche freinée, souffle intact. Un coup d'arme ordinaire n'étourdit que 0,25 s, avec un répit de 1,3 s. Jamais appelé la nuit.
- Accès : le point `arene` du village et le portail, qui demande « Monter en nuit » ou « Descendre à l'arène ». Tout marche sans réseau.
- `entrainement` : adversaire au choix, sans gain. `defi` : huit champions originaux de rang croissant, joués par l'ordinateur ; chacun paie une seule fois (or, éclats, une pièce au dernier) et ouvre le rang suivant. `ligne` : salon à code ou premier venu, sans gain.
- L'IA et l'adversaire en ligne passent par le même `DuelLink` et le même corps `d_*`. L'IA obéit aux mêmes règles, coûts et délais que le joueur, avec un temps de réaction humain (0,2 s au moins) et un geste montré avant chaque coup.

| Rang | Champion | Héros joué | Gain | Manière |
|---|---|---|---|---|
| 1 | Perrine Lagoutte, la Souffletière | brenna | 60 or | lente, lisible |
| 2 | Nielle Corvaz, l'Œil du col | sifa | 90 or | tient la distance, visée flottante |
| 3 | Côme Brandevin, le Portefaix | oric | 120 or, 1 éclat | peu de coups, lourds |
| 4 | Solenne Ravier, la Haleuse | ilse | 140 or, 1 éclat | ramène à elle dès qu'on s'éloigne |
| 5 | Mahaut Ferrecroix, la Riposte | brenna | 160 or, 1 éclat | pare en cadence, feinte, punit |
| 6 | Gaspard Lorme, Double-Trempe | oric | 210 or, 2 éclats | presse sans relâche |
| 7 | Yselt Crampon, la Cordée | ilse | 250 or, 2 éclats | tient au bout du fer, punit l'approche |
| 8 | Hersande Tisonnier, Maîtresse de la Fosse | oric | 300 or, 3 éclats, une pièce précieuse | tout cela à la fois |

Réglages dans `CHAMPIONS` (`src/game/arena.ts`), sens de chaque nombre dans `Style` (`src/duel/brain.ts`). `poise` : une fois touché, le champion se couvre, pare en cadence ou répond au lieu de subir la série ; au-dessus de 0,5 (les derniers rangs), deux coups au même rythme annoncent le troisième, qu'il pare ou esquive avant d'en rendre deux.

Chaque champion qui partage un corps porte son accessoire : nœud `acc_<id>` du modèle `d_*`, montré par `DuelBody` pour lui seul, masqué en ligne et face à un simple partenaire d'entraînement.

Coupe des Braises (`tournoi`, `src/game/cup.ts`) : ouverte après trois champions battus. Quatre champions tirés au sort, du plus indulgent au plus rude ; entre deux combats, une trempe à choisir parmi deux, qui donne et qui prend, sans jamais toucher au rythme des coups. Une défaite ou un départ y met fin, une égalité se rejoue. 20 or par combat gagné, 80 or et 1 éclat de plus pour la Coupe, à chaque fois.

Parures (`src/game/looks.ts`, `src/core/looks.ts`) : les armes d'un héros dans une autre matière, sans aucun chiffre. Perrine, Nielle et Côme donnent l'acier bleui, Mahaut, Gaspard et Hersande l'airain (Hersande : celui de Sifa), Solenne et Yselt l'acier bleui et l'airain d'Ilse, la première Coupe donne la scorie vive à tous les héros. Chaque champion porte la sienne. La possession se lit dans `arena.beaten` et `arena.cups`, jamais enregistrée ; seul le choix l'est (`profile.looks`), à lire par `wornLook`.
- Images : `public/models/parures/<arme>_<parure>_{color,orm,emit}.webp`, posées sur le modèle livré, dont forme et relief ne changent pas. Refaire : `blender -b --python tools/blender/parures.py -- [arme] [parure]`, qui refuse d'écrire si le dépliage a bougé ; **à relancer après toute retouche d'une arme**. Portraits : `ecrans/rendus.py -- brenna_bleui …`.
- Chargées seulement si on les porte (`Assets.wear`, `coat`), rendues en changeant de lieu (`strip`).
- En ligne : champ facultatif `look` de `bonjour` et `face`. Absent ou inconnu, il s'ignore : seul, il ne change pas `PROTOCOL`. L'arrivée d'Ilse l'a passé à 2 : une version plus ancienne ne sait pas la dessiner.

Parcours : la présentation se passe d'une touche hors ligne ; un champion battu propose le suivant, sa revanche est un entraînement. En ligne, on peut renoncer jusqu'à l'entrée dans la Fosse, une panne relance la même demande (`ArenaData.ask`), la souris n'est reprise qu'à la nouvelle manche et aucun ralenti ne joue (`GameMode.shared`) ; l'arrêt sur image reste. Tout voyage passe par `GameHost.go`, qui rend faux si le jeu est occupé ; `idle()` attend la fin du voyage en cours.

Premier duel hors ligne sans `seenGuide` : le guide du HUD montre frapper, enchaîner, garder, esquiver, pendant le combat seulement, sans rien retenir.
### Réseau (`src/net`, `server/`)
- Serveur Node minuscule (paquet `ws`), sans base ni compte ni journal personnel. Il tient salons, manches, score et temps ; il relaie poses, coups et verdicts. Chaque message est vérifié des deux côtés par `src/net/verify.ts` (forme, bornes, taille 2 Ko, 60 par seconde). Le plafond par adresse compte aussi les joueurs coupés que le serveur garde en mémoire. `wss://` partout, `ws://` seulement chez soi. Réglages et hébergement : `server/README.md`.
- L'attaquant annonce le coup, le défenseur tranche. 20 poses par seconde, affichées avec 0,18 s de retard : à 150 ms de ping, une taille s'annonce 0,4 s avant le choc. L'esquive se juge chez le défenseur seul. Silence de 4 s : l'autre est déclaré absent ; en plein combat, seules les poses comptent, un onglet caché ne tient donc pas sa place. Deux absents : personne ne gagne. Coupure : 15 s pour revenir avec le jeton, 45 s au plus par duel ; la manche reprend. Limite assumée : un client modifié peut tricher, d'où l'absence de gain en ligne.
### Écrans
Lancement, chargement par lieu (gravure, conseil, avancement réel), titre, choix nuit ou arène, salon et recherche, présentation des duellistes, compte à rebours, fin de manche, bilan de duel, connexion perdue, crédits, quitter (bureau). Export et import de la sauvegarde dans les réglages, avec confirmation et copie de l'ancienne. Table : `src/ui/registry.ts` ; hors table : `loading.ts` (chargement), `rounds.ts` (compte et fin de manche), `savebox.ts` (sauvegarde), `field.ts` (champs), `desktop.ts` (pont avec l'application).
### Animations
Blender, clips nommés dans `FoeClip`, `DuelistClip`, `NpcClip`, `ArmsClip`. Tout clip absent se rabat sur un clip existant. Aucun geste ne prend la caméra ni ne retarde un ordre du joueur.
### Pièces uniques ajoutées
cor_de_brume + souffle = **Cor des profondeurs** (l'onde attire, puis rejette) ; chaines + cuir_bouilli = **Ronde de fer** (tourne plus vite, abat les carreaux) ; carreaux + allonge = **Tir de barrage** (cinq carreaux sur le Sourd que l'on frappe). `arsenal:fire` porte `mode` (`aspire`, `forge`) pour leurs effets et leurs sons.

## Val-Tison se relève

Le village dépend des nuits tenues (`src/world/village/revival.ts`). C'est du décor : aucun chiffre ne change.

| Nuits tenues | Ce que l'on voit |
|---|---|
| 0 | Trois maisons sur sept ont du feu ; volets barrés ailleurs, deux toits crevés, mâts nus |
| 1 | Deux cheminées et leurs volets de plus |
| 2 | Toits refaits, une maison rallumée, une bougie sur le seuil de la maison vide |
| 3 | Un étal près du chemin du portail (`p_etal`, modèle Blender) |
| 4 | Fanions tendus au-dessus de la place |
| 5 | Lanternes, et du feu dans la maison vide |

L'ordre des feux suit ce que disent les voix derrière les portes (`errands.ts`). Chaque étape est annoncée une fois au retour. Une partie effacée ou reprise reconstruit le village (`Level.stale`).

## Choix de quête

Une fois la quête rendue, le personnage demande de trancher (`src/game/choices.ts`). Aucune réponse ne rapporte d'or ni de points : le village en garde la trace au retour suivant (`src/world/village/deeds.ts`), et le journal la rappelle.

| Quête | Première réponse | Seconde réponse |
|---|---|---|
| Maud, « L’enclume de ma mère » | L’enclume reprend le travail dans la forge | Elle est sur la place, et chacun peut la frapper |
| Maud, « Celle qui versait » (renverser la poche d'Ysaure) | La poche est à la forge ; l'enclume propose la trempe à la fonte | Elle tient la braise sur la place ; une fois par expédition, un feu mort repart à 55 % |
| Anselin, « Les masques sans nom » | Les masques pendent près du portail | Un cairn et sa lampe, sous les sapins |
| Lise, « Le poste de la corniche » | Un feu de guet brûle sur la roche, au-dessus du portail | Quatre lanternes bordent le chemin |
| Tobin, « Le ruban bleu » | Le ruban flotte en haut du mât | Le wagonnet de son père attend près du feu |
| Odile, sans quête, dès que son étal est monté | Une maie de pain près du foyer | La même maie au portail, pour ceux du fond |

### Mathurin, l'homme sans masque

Après deux nuits tenues, un homme sans masque ni pioche entre à la deuxième vague (à la troisième si une quête surprise tombe ce soir-là). Il marche jusqu'au feu, s'y chauffe, et repart une fois la vague finie. Jamais en veille, au défi du jour ni en expédition. La vague ne l'attend pas, les armes seules ne le visent pas, et seul un coup du héros le blesse.

| Ce que l'on fait | Suite |
|---|---|
| L'abattre | Trait « Main lourde » : dégâts +5 %, souffle 8 % moins vite. Il ne revient pas |
| L'épargner | Il attend sur le chemin, sourd et muet ; ce qu'il montre dépend du sort fait au masque ôté |
| … puis lui montrer les lumières | Sous la dernière lanterne, il change deux mesures contre une autre |
| … ou le chemin | À la demande, il écarte les dormeurs du prochain trajet, et ce qu'ils gardent avec eux |
| … ou la mine | Un tour sur deux, il repasse se chauffer et laisse deux mesures ; on peut encore l'abattre |

« Je veux y réfléchir » laisse la question ouverte. Une partie qui avait déjà rendu ces quêtes la retrouve chez le personnage. La réponse donnée est définitive.

### La veillée des noms

Une fois les cinq nuits tenues, et une fois par héros. Le foyer propose d'attendre le soir : la journée file, les habitants viennent au feu à pied, et l'on est prévenu quand le rond est fait. Six voix, une par habitant, disent chacune la première chose qu'elles ont vue parmi les choix du joueur ; à défaut, une phrase vraie pour tout le monde. Tobin propose ensuite les deux noms les plus mérités.

| Nom | Ce qui le vaut |
|---|---|
| Main-Ouverte | Le cuir d'Aubin, Mathurin épargné, le pain d'Odile |
| Cœur-de-Fonte | Aubin laissé là, Mathurin abattu, le masque brisé |
| Veille-Tard | La résine d'Aubin, les feux du village, une longue veille sans fin |
| Porte-Noms | Le masque gardé, la planche de Brenna portée jusqu'au bout, les lettres intactes |
| Cire-Rompue | Plus de lettres ouvertes que remises |
| Fer-qui-Chante | Le fer refondu d'Oric, l'enclume de Maud, la poche d'Ysaure à la forge |
| Pas-de-Neige | Mathurin gardien du chemin, le fil de Sifa, les lanternes de Lise |
| Premier-Rang, Main-de-Forge, Œil-du-Col, Tient-la-Corde | Le métier du héros : toujours possible |

Le nom ne change aucun chiffre du héros. Il s'affiche au titre et au journal, page « Aventure », où le récit peut se copier. « Encore un peu de feu » remet le choix à plus tard. Si l'heure est figée dans les réglages, on n'attend pas le soir.

### Le dernier debout

Une fois nommé, le héros est connu des Sourds. Quand il n'en reste qu'un, piocheur ou rôdeur, à portée de regard, il peut poser son arme et attendre huit secondes. Une vague sur deux au plus, une sur quatre en veille ; jamais à la première, ni à la dernière avant le chef ou l'aube, ni au défi du jour. Un coup déjà parti ne l'atteint pas pendant la première seconde.

| Ce que l'on fait | Suite |
|---|---|
| Le laisser partir, nom clément (Main-Ouverte, Veille-Tard, Porte-Noms) | Deux Sourds de moins à la vague suivante, au plus un sur quatre |
| … nom craint (Cœur-de-Fonte, Cire-Rompue, Premier-Rang, Œil-du-Col) | La vague suivante ne prend qu'une seule porte |
| … nom d'atelier ou de chemin (Fer-qui-Chante, Pas-de-Neige, Main-de-Forge, Tient-la-Corde) | Il laisse deux mesures de matière |
| L'abattre, même de dos | Le butin habituel, et plus aucun ne s'arrête de la nuit |

Règles dans `YIELD` (`src/foes/specs.ts`), effets dans `src/foes/director.ts`, renoms dans `src/game/noms.ts`. Mesuré avec un robot qui laisse toujours partir, nuits 3 à 5 : 218 tenues sur 288 sans nom, 237 avec un nom clément, 216 craint, 215 de partage ; en veille, 16,4 vagues sans nom, 15,3 à 15,9 avec. Mesure : `RENOM=clemence BILAN=1 npx vitest run tests/nuit.test.ts -t équilibre`.

### Les pioches posées, les masques alignés

Chaque Sourd laissé partir plante une pioche au bord du chemin, chaque Sourd abattu alors qu'il ne se battait plus y laisse son masque. À trois, on décide une fois pour toutes ; l'effet est écrit avant le choix.

| Rangée | Choix | Suite |
|---|---|---|
| Pioches | Les laisser debout | Sur la route, un dormeur ne sent plus un pas ordinaire qu'à 4,5 m, au lieu de 8 |
| Pioches | Les emporter à la forge | Six mesures de fer, et plus aucun Sourd ne s'arrête |
| Masques | Les enterrer | Abattre l'un d'eux n'empêche plus les autres de s'arrêter la même nuit |
| Masques | Les laisser regarder | Un Sourd de moins sur la route, et plus aucun ne s'arrête |

Quand plus aucun ne s'arrête, l'autre rangée disparaît si l'on n'y a pas répondu. Le journal n'en parle qu'une fois qu'on s'est penché dessus, et quelqu'un au village en dit un mot. Textes et règles dans `src/game/restes.ts`, places dans `src/game/road/restes.ts`.

## Maîtrise

Trois paliers par héros, deux gestes par palier, un seul porté (`src/game/arts.ts`). Les paliers s'ouvrent à 5, 14 et 26 vagues tenues **avec ce héros**. Le choix est gratuit et se change au village (journal, touche M) ; de nuit, il se lit seulement. Aucun geste ne donne de chiffre dans son texte, et chacun a une contrepartie.

| Héros | Palier 1 | Palier 2 | Palier 3 |
|---|---|---|---|
| Brenna | Renvoi ou Percée | Ronde ou Fente | Cri de défi ou Serment |
| Oric | Contrecoup ou Bélier | Fracas ou Crochet | Faille ou Appel |
| Sifa | Bond ou Encoche vive | Trait clouant ou Ricochet | Faisceau ou Couronne |
| Ilse | Moulinet ou Hérisson | Repli ou Talon | Rafle ou Treuil |

- À 60 vagues tenues avec un héros, l'un des deux premiers paliers peut porter ses deux gestes ; le dernier palier se ferme alors, et la compétence E redevient celle des débuts. Les choix d'avant sont gardés. Mesuré avec le robot, nuits 3 à 5, contre un héros sans aucun geste : 188 tenues sur 240 sans geste, 182 avec le premier palier doublé, 187 avec le deuxième. Brenna seule y perd nettement avec le premier (37 sur 60 contre 47) : le robot avance avec Percée sans se soucier d'où il finit. Réglage : `TWIN_WAVES` ; mesure : `DOUBLE=0 BILAN=1 npx vitest run tests/nuit.test.ts -t équilibre`.
- Le combat de base n'est pas touché : sans maîtrise, `HeroStats.arts` est absent et chaque geste suit son chemin d'origine. Les réglages sont à part, dans `ART` (`src/player/tuning.ts`).
- La fiche de l'arène (`duelSheet`) n'a jamais de maîtrise : les duels restent à armes égales. L'exercice, lui, les garde.
- Une partie d'avant la maîtrise reçoit 6 vagues par nuit tenue, pour le héros qu'elle joue.
- Les vagues comptées s'écrivent à la fin de la nuit, jamais pendant : un onglet oublié effacerait sinon ce qu'un autre vient d'encaisser.
- Mesure : `MAITRISE=oric GRAINES=100 npx vitest run tests/nuit.test.ts -t maîtrise` (`GESTE=sans,belier`, `NUITS=3,4`). À 100 nuits par case, l'écart dû au hasard va jusqu'à dix points. Le robot ne se sert ni de Percée, ni de Bond, ni de l’estoc (Fente, Crochet), et n'achève presque personne : ces gestes se jugent avec des joueurs.
- **Le pli** (`src/game/pli.ts`) ne se choisit pas : il vient du geste que l'on fait le plus, parade, esquive parfaite, coup au visage, bourrade ou mise à mort. Un seul à la fois, avec un avantage en souffle et un prix. Le corps retient environ les cent vingt derniers gestes : se battre autrement le fait changer en quelques nuits, et l'on peut s'en défaire dans la maîtrise. Le défi du jour ne le compte pas, l'arène l'ignore. Mesure : `PLI=parade BILAN=1 npx vitest run tests/nuit.test.ts -t équilibre`.
- **L’appui** (`src/game/appui.ts`, `APPUI` dans `src/player/tuning.ts`, joué par `dodge` et `bump` dans `src/player/hero.ts`) : le jeu compte dans quel sens chaque héros esquive. Passé trente esquives, si un sens fait presque la moitié du compte, il offre son appui ; on le prend dans la maîtrise, ou non. En avant, l’esquive traverse les Sourds et bouscule le premier, chaque esquive coûte un quart de plus ; de côté, une seconde esquive enchaînée est offerte, 8 d’endurance en moins ; en arrière, moitié plus loin, garde réduite de 10 %. Les pieds retiennent les quatre-vingt-dix dernières esquives : changer d’habitude offre autre chose. Le chef ne se bouscule pas. Le défi du jour ne compte pas les esquives, l’arène ignore l’appui. Mesure : `APPUI=avant BILAN=1 npx vitest run tests/nuit.test.ts -t équilibre`.
- **La relève** (`src/game/releve.ts`, `src/game/road/releve.ts`) : un tour sur trois, après la première nuit tenue, un héros avec qui l'on a tenu au moins dix vagues attend au bord du chemin, ses armes en main. Il peut prêter son pli jusqu'au retour au village, à la place du vôtre, ou prendre la suite : l'image se voile une demi-seconde, on se retrouve à sa place, et le héros que l'on menait reste là où il se tenait. Rien en expédition ; le défi du jour ignore le prêt.
- **Le tirage d'une partie** (`fateOf`, `src/game/profile.ts`) : après sa première nuit, chaque partie reçoit un numéro, gardé dans la sauvegarde. Trouvailles, minerais, armes, traces, lettres, rondes, avis, imprévus, relève, expédition et temps partent de ce numéro et du tour : deux joueurs ne suivent pas le même ordre. Le premier trajet reste le même pour tous, et le défi du jour aussi.
- **La maison de l'entrée** (`src/game/logis.ts`, `src/world/village/logis.ts`) : à la troisième nuit tenue, une clé et une feuille paraissent sur la porte où personne ne répond. Thècle peut toujours la demander ; Aubin, s'il a été aidé et remercié ; Mathurin, s'il est resté en haut. Une seule clé, donnée pour de bon. La personne s'installe au retour suivant, avec ses affaires, la fenêtre s'allume, et elle quitte le chemin avec ce qu'elle y faisait. Aubin prête une arme par tour, et il n'y a plus de ronde. Mathurin donne deux mesures au choix, et la maison généreuse se ferme. Thècle plante une flamme près d'une trouvaille, d'une arme ou d'une cache, et ne dit plus où dorment les Sourds.
- **La dette** (`src/game/dette.ts`, `Foes.claim`) : le Sourd qui fait tomber le héros ramasse son arme. Il revient dès la nuit suivante, à la deuxième vague, l'arme en travers du dos et un repère « Votre arme » au-dessus de lui. Il se poste à cinq mètres du feu et ne frappe pas le premier ; la vague ne l'attend pas, et les armes automatiques l'ignorent. Un coup du héros le défie : il se bat, et rend l'arme avec sa matière. Laissé en paix, il s'absente un tour, puis revient d'un rang plus solide et plus chargé ; au troisième passage, il renonce et laisse deux éclats. Chaque issue laisse un trait la première fois : « Arme reprise » (allonge contre endurance) ou « Arme laissée » (vie contre vivacité). Une dette par héros. Jamais en veille, au défi du jour ni en expédition ; sa vague n'a pas de quête surprise.
- **Le trait gardé** (`src/game/traits.ts`, `profile.roots`) : après 20 vagues tenues sans changer de trait, le héros peut le garder pour toujours, dans la maîtrise. Il ne s'ôte plus, son prix non plus, et la place libérée en accueille un second, qui reste au choix. Un seul trait gardé par héros. En changer avant remet le compte à zéro. Le bouton demande deux appuis. L'arène l'ignore.
- **À contre-main** (`chanceOf`, `src/game/surprises.ts`) : l'imprévu qui dépend du pli porté. Il prend une fois sur deux environ la place d'un autre imprévu, à la même vague, jamais celle du pillard. Interdits selon le pli : la parade réussie, l'esquive (toute esquive), le coup au visage qui abat, la bourrade qui porte, la mise à mort. Les armes automatiques ne comptent pas. Gain : deux de chaque matière et un éclat.
- **Les jumeaux, le témoin** (`src/game/cibles.ts`) : l’imprévu désigne les premiers Sourds de la vague qui se battent, hors élites, chefs et pillard ; un repère les suit jusqu’au bout. Jumeaux : le second doit tomber moins de huit secondes après le premier, et son repère devient « Vite ». Témoin : il doit tomber le dernier, ou se rendre ; un Sourd entré après sa chute suffit à perdre. L’arsenal et le feu ne les blessent pas. Perdu, l’annonce dit pourquoi. À la clé, de la matière et un éclat.
- **Deux lampes** (`src/game/lampes.ts`, `road/lampes.ts`) : une seule fois, au premier départ pour une nuit après deux nuits tenues. L’huile se compte en mètres marchés (`OIL`), jamais en secondes : lire ou parler ne coûte rien. À quatre mètres d’une lampe, l’autre s’éteint. Trois issues gardées dans `tale.lampes` : mineur (une part au pied, un tour sur deux, à partir du suivant), guet (plus de fouille quand on tombe en route), ou aucune. Les deux lampes restent en place ensuite, éteintes ou non.
- **La leçon** (`src/game/lecons.ts`, `profile.learned`) : l’élève a ses trois paliers ouverts (26 vagues), l’autre héros attend sur le chemin et porte l’un des sept gestes qui se transmettent (`TAUGHT`). Encoche vive ne se transmet pas : il y faut un arc. Le geste appris tient lieu de premier palier, qui ne se choisit plus et ne se double plus ; il ne compte pas dans le penchant d’une voie. Un geste reçu ne se retransmet pas.
- **La cicatrice** (`src/game/cicatrices.ts`, `profile.scars`, `HeroStats.scar`) : une nuit perdue pour de bon laisse à ce héros la blessure de la sorte de Sourd qui a eu le dernier coup. Les deux chefs n’en laissent pas. Tant qu’elle est ouverte, la chute suivante la remplace. À la porte de la rebouteuse, on choisit une fois pour toutes.

  | Façon | Ce que cette sorte vous inflige | Ce que vos coups lui font |
  |---|---|---|
  | Serrée | 20 % de moins | 10 % de moins |
  | À l’air | 15 % de plus | 15 % de plus |

  Les armes automatiques et l’arène n’en tiennent pas compte.

- **La lettre sous les pierres** (`src/game/pacte.ts`) : après une nuit tenue d’un nouvel hiver, si l’hiver d’avant avait tranché au moins trois choix qui restent à faire. Une note l’annonce une fois. La promesse se fait une seule fois par hiver, se suit dans le journal, et se perd si l’on répond trop souvent dans l’autre sens. Seuls comptent les choix tranchés les deux hivers.
- **La quête de l’hiver** (`src/game/contes.ts`, `src/game/road/hiver.ts`) : dès la première nuit tenue d’un hiver choisi, un objet attend entre deux portes, dans la neige. Promise, elle se fait en une nuit, sauf celle du défi du jour. La réponse se donne une seule fois et remplace la règle affichée sur l’écran des nuits. Grand gel : des vivres, ou des Sourds plus lents encore. Hiver des masques : moins d’élites, ou davantage avec plus d’or. Hiver pressé : du répit, ou moins de Sourds. Hiver blanc : la neige seule, ou la brume seule.
- **La braise noire** (`src/game/noires.ts`) : dès la première nuit tenue, six nuits sur dix environ, une carte de plus entre le quatrième et le septième niveau. Elle ne se relance pas, ne se bannit pas, et ne revient pas de la nuit si on la laisse. Rien au défi du jour ni en expédition. Elle ne compte qu’une fois la nuit finie, tenue ou non. Trois prises par le même héros, et la dernière attend au foyer de Val-Tison : la garder, ou la rendre au feu, une fois pour toutes. L’écran de maîtrise dit ce qui a été choisi.
- **La compétence d’un autre** (`src/game/passes.ts`) : sur le chemin, le héros qui attend peut montrer la sienne à un héros qui a ses trois paliers, si lui-même a tenu quatorze vagues. Une seule par héros. Elle remplace la touche E et garde l’attente de son maître ; en échange, le dernier palier et le palier doublé se ferment. L’écran de maîtrise permet de reprendre la sienne, et d’y revenir, hors des nuits. La Volée ne passe pas : il lui faut l’arc. Le Halage sans la lance pose ses prises à portée de l’arme tenue, les sonne plus longtemps et ouvre une riposte. Rien en arène.
- **L’arme gravée** (`src/game/gravure.ts`) : le jeu compte ce que chaque héros abat. À quatre-vingt-dix Sourds, dont dix au moins de deux espèces, Maud propose de graver son arme au nom de l’une des deux qu’il a le plus abattues, chefs exclus. Trois effets au choix, contre cette espèce seulement : le premier coup la fait chanceler, sa chute rend du souffle et un peu de vie, ou sa chute fait chanceler les proches. Une seule fois par arme. Elle suit les affaires quand on referme un hiver. Rien en arène.
- **L’arme refaite** (`src/game/refonte.ts`) : chaque nuit tenue avec une arme trouvée compte pour le héros. À la deuxième, Maud propose les deux dernières formes essayées. Celle que l’on choisit change la silhouette et les valeurs de son arme pour toutes les nuits, avec le même avantage et le même prix qu’en chemin. Une seule fois par héros. Une arme trouvée plus tard passe devant pour une nuit : les deux ne s’ajoutent jamais. Elle suit les affaires quand on referme l’hiver, et ne sert pas dans l’arène.
- **Le rendez-vous** (`src/game/rendezvous.ts`) : entre la deuxième et la quatrième nuit tenue, un billet arrive, une seule fois. De 21 h 30 à 3 h, son auteur attend au puits, à la place qu’il y occupe à midi. Au puits, on peut laisser filer la journée jusqu’à l’heure dite. Sans l’heure qui passe (réglages), la personne attend tout de suite. Première réponse : un trait. Seconde réponse, jusqu’à la fin de l’hiver : un éclat par avis tenu (Lise), la forge moins chère de 5 % (Maud), une mesure de résine après chaque nuit (Tobin). La nuit suivante referme l’occasion.
- **La corneille** (`src/game/corneille.ts`) : elle passe après le soir des deux lampes, jamais le même jour. On la voit à 11 m, elle repart à 6 m, elle entend courir à 13 m, une fois qu’on est prévenu. Trois lanternes, puis une souche au levant. Quitter le chemin sans l’avoir suivie ne ferme rien ; le quitter en route, si. Nid vidé : 24 or et 2 éclats. Pièce laissée (6 or) : elle montre ce qui traîne à l’aller comme au retour, et passe à la suite quand on arrive. Son vol est une vraie trajectoire, elle ne disparaît jamais sous les yeux.
- **Suie** (`src/game/suie.ts`, `src/game/road/suie.ts`, son corps dans `src/world/voyageurs/suie.ts`) : une caresse comptée par retour, deux pour qu’il suive, après une nuit tenue, jamais le jour de la corneille ou des deux lampes. Il attend sous la lanterne, se lève à 6 m, demande après 11 m de marche ; partir sans répondre ne ferme rien. Il cherche : une trouvaille par tour, 2 de matière, à l’un de six endroits ; à pas légers on réveille à 2,6 m au lieu de 1,25 m. Il garde : il tient un Sourd 2,6 s, puis souffle 4 s ; le pas léger ne sert plus. Il rentre : 2 éclats. On ne le blesse pas. Il court devant celui qui marche, à 8 m/s au plus, et ne se téléporte jamais.
- **Imprévus de lieu** (`src/game/lieux.ts`) : deux imprévus sur cinq sont pris par le lieu, si la vague s’y prête et s’il reste de quoi (une herse, six murs, deux planchers, trois cloches ; les trappes servent sans fin). Jamais à la place du pillard, ni en expédition, ni en veille. Tenu : quatre de matière et un éclat. Le suivi lit `place:act` et les morts ; le glas, qui emprunte le son des cloches, ne compte pas.
- **Portrait** (`src/game/portrait.ts`) : douze entrées par héros (gestes, voie, pli, appui, traits, tour de main, leçon, compétence apprise, arme refaite, arme gravée, braise noire, cicatrice), lues dans le profil, jamais enregistrées à part. Une entrée vide dit ce qui la fait venir, sans chiffre. L’image se dessine avec les mots affichés, donc dans la langue du joueur, et ne quitte pas l’ordinateur.

  | Promesse | Trait | Effet | Prix |
  |---|---|---|---|
  | Refaire le même chemin | Mêmes pas | garde +9 % | coups 3 % plus lents |
  | Faire autrement | Chemin neuf | allure +3 %, course 6 % moins chère | garde −9 % |

- **Quel hiver revient** (`src/game/saisons.ts`) : demandé par Lise au premier soir d’un hiver nouveau, jamais à une première partie. Les règles s’ajoutent aux serments dans `startRun`, sans ferveur. Le registre des nuits rappelle l’hiver que l’on vit, et le journal garde celui des aventures refermées.

  | Hiver | Ce que l’on y perd | Ce que l’on y gagne | Nuits tenues sur 192 (152 sans) |
  |---|---|---|---|
  | Le grand gel | provisions ×0,5 | allure des Sourds ×0,94 | 160 |
  | L’hiver des masques | 7 % d’élites de plus | or ×1,2, renommée ×1,1 | 148 |
  | L’hiver pressé | répits ×0,65 | groupes ×0,9 | 150 |
  | L’hiver blanc | neige et brume se relaient | la montagne et la brume gênent aussi les Sourds | 154 par la neige, 148 par la brume |

- **L’hiver d’après** (`src/game/hivers.ts`, `turnPage` dans `src/game/progress.ts`, page « Aventure » du journal) : proposé au village à qui a tenu les cinq nuits et reçu son nom. Sans retour, donc en deux appuis.

  | Toujours remis à zéro | Toujours gardé | Au choix : ses mains | Au choix : ses affaires |
  |---|---|---|---|
  | nuits tenues, quêtes, serments, village, chemin, rencontres et réponses | records, faits d’armes, carnet, arène, parures, réglages | maîtrise, voies, traits, plis, appuis, cicatrices, leçons et tours de main des quatre héros | or, pièces, éclats, matière, trouvailles et améliorations |

  Les douze derniers hivers restent dans la sauvegarde, avec ce qu’il faut pour que les six voix les racontent. Le défi du jour, l’expédition et la veille sans fin s’ouvrent de nouveau avec les nuits.

- **Le tour de main** (`src/game/tour.ts`, `TOUR` dans `src/player/tuning.ts`, joué par `knack` dans `src/player/hero.ts`) : Brémond le montre à un héros qui a tenu vingt vagues. On choisit le moment, puis l’effet ; un autre se montre au retour suivant, et l’ancien s’oublie. Absent de l’arène.

  | Moment | Retour | | Effet | Ce qu’il fait | Prix |
  |---|---|---|---|---|---|
  | Parade | 7 s | | Les faire reculer | recul et bref chancellement à 4 m | dégâts − 3 % |
  | Esquive parfaite | 7 s | | Jeter des braises | feu de 4 s à 4 m | 4 PV |
  | Bourrade qui porte | 9 s | | Filer | marche et course + 25 % pendant 4 s | garde − 6 % |
  | Mise à mort | 6 s | | Serrer les dents | le prochain coup, dans les 3,5 s, ne fait rien | souffle − 4 % |
  | Coup reçu | 11 s | | Reprendre ses forces | compétence avancée de 4 s | endurance − 3 |

  Ni recul ni feu ne prennent sur les chefs, et le Porte-enclume ne chancelle pas.

- **Mathurin au feu** (`src/foes/companion.ts`, `HOLD` dans `src/foes/specs.ts`, `SIDE` et `sideDue` dans `src/game/tale.ts`, `src/game/renfort.ts`) : il propose sur le chemin, deux tours après qu’on lui a montré où aller, dès trois nuits tenues, puis un tour sur deux.

  | Moment | Règle |
  |---|---|
  | Il retient | toutes les 7 s environ, un Sourd léger et debout, à moins de 8 m du héros, pendant 2,8 s |
  | Le héros frappe celui-là, ou le Sourd tombe | Mathurin lâche, sans mal |
  | Personne ne vient | le coup est pour lui ; à la troisième fois, il quitte le feu |
  | Première chute | il ne propose plus avant quatre tours, et prévient |
  | Seconde chute | il reste au sol ; plus de route, plus de feu, plus de maison pour lui |
  | L’aube, debout | deux mesures de matière, et un mot d’Odile à la veillée |

  Ni les armes du héros ni celles des Sourds ne le visent. Ni veille, ni expédition, ni défi du jour. S’il habite la maison de l’entrée, il ne monte plus.

- **La grande cloche** (`src/game/glas.ts`, `src/game/knell.ts`, `GLAS` dans `src/foes/specs.ts`, `village.chosen.glas`) : une question de Lise après la cinquième nuit, une seule réponse par partie, pour tous les héros.

  | Réponse | Au village | La nuit |
  |---|---|---|
  | La pendre | la cloche fendue sur la place (`p_glas`) | sous 30 % de vie, une fois par nuit, tous les Sourds sauf les chefs chancellent 2,2 s |
  | La rendre | le traîneau vide près du portail (`p_traineau`) | un Sourd sur quatre manque à la dernière vague, ou toutes les cinq vagues en veille |

  Une expédition compte pour une seule nuit, chaque feu a sa dernière vague. Le défi du jour et l’arène n’en tiennent pas compte. Vorgar garde sa propre cloche quand on rejoue sa nuit.

- **La caisse des avis** (`src/game/enquete.ts`, `src/world/village/indices.ts`, `tale.enquete`) : ouverte à la quatrième nuit tenue. `culprit(lot)` désigne Odile, Brémond ou le père Anselin. Chaque trace innocente toujours la même personne, d’après ce qu’elle dit de sa nuit (la clé, la canne, la farine) ; si c’est elle, la trace est brouillée. Deux traces écartent donc deux suspects, et l’on peut toujours conclure.

  | Issue | Avis du tableau | Le reste |
  |---|---|---|
  | Trouver, et le taire | un quart de moins | une mesure de matière à chaque retour, de la main du coupable |
  | Trouver, et le dire | un quart de plus | la personne ne regarde plus les trouvailles ; Brémond ne dit plus rien de la mine ni du temps |
  | Accuser à tort | un quart de moins | la personne se tait trois retours, l’affaire est close |
  | Remplir la caisse soi-même | inchangés | 40 or |

  Tant que l’affaire est ouverte, rien ne change : l’ignorer ne coûte rien.

