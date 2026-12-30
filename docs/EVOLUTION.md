# Le Dernier Fourneau : plan d'évolution

Écrit le 23 décembre 2026. À relire à chaque version. La conception actuelle est dans `DESIGN.md`, ce fichier ne dit que la suite.

## En bref

Le jeu a un combat validé, un village, cinq arènes de nuit reliées à pied, une arène de duel et une version Mac et Windows. Il lui manque trois choses, dans cet ordre :

1. **Des vrais joueurs.** L'équilibre vient surtout de robots, pas de séances de jeu.
2. **De la variété de lieux.** **Fait** : chaque nuit a son arène et sa règle, et l'on y va à pied depuis le village (`CHEMINS.md`). À voir avec des joueurs.
3. **Une raison de jouer à plusieurs.** Le duel en ligne est hébergé et réglé d'avance ; deux personnes éloignées ne l'ont pas encore essayé.

**Recommandation : la version 1.1 d'abord (consolider et faire jouer), puis « La Descente » (1.2), un lieu de plus, sous la montagne.** Ne pas commencer par la coopération : c'est l'idée la plus attirante et la plus coûteuse.

## Où en est le jeu

| Domaine | Présent | Manque |
|---|---|---|
| Combat | 4 héros, 4 directions, parade, bourrade, élan, mises à mort | L'avis de joueurs sur Ilse |
| Nuits | 5 nuits dans 5 arènes, un chemin à pied, serments, élites, veille sans fin | Un deuxième chef |
| Ennemis | 5 Sourds et Vorgar | Des ennemis qui obligent à jouer autrement |
| Village | 6 personnages, quêtes, coffres, équipement, établi | Un village qui change avec les victoires |
| Arène | 8 champions, Coupe à quatre combats, entraînement, duel par code, serveur hébergé | Classement |
| Accès | Couleurs contrastées, sang, secousses, balancement, manette, touches au choix, anglais | Relecture de l’anglais |
| Technique | 1 898 essais, couverture tenue au-dessus de 80 % par GitHub, bancs de mesure, applications | Signature, mises à jour |

## Ce qui ne change pas

- La caméra ne roule pas, ne zoome pas et ne tourne jamais seule.
- Le poids des coups validé reste intact.
- Les cinq nuits sans serment gardent leur difficulté. On ajoute à côté.
- Tout ce qui se voit est modelé dans Blender. L'univers reste original.
- Une nouveauté doit créer une décision en jeu. Un simple bonus de chiffres ne suffit pas.

## Feuille de route

Taille : **P** petite, **M** moyenne, **G** grande, comparées entre elles.

### 1.1 « Mise au feu » : consolider et faire jouer

| Chantier | Taille | Pourquoi |
|---|---|---|
| Séances avec 5 à 8 joueurs, nuits 1 à 3 puis arène | P | **À faire**, fiche prête : `docs/SEANCES.md` |
| Lancer et corriger la version Windows | P | **Fait** sur un vrai PC (i5-13600KF, GTX 1060, Windows 11) : tests, construction et ouverture jusqu'au village ; reste une partie jouée par une personne |
| Héberger le serveur de duels en `wss://`, adresse déjà réglée | P | **Fait** : offre gratuite de Render, à Francfort, adresse intégrée au jeu, duels complets rejoués dessus. Il s'endort après 15 minutes sans joueur ; réveil mesuré : 14 secondes, le jeu patiente jusqu'à 75 |
| Accueil des joueurs par le site : écrans lisibles dès 800 × 450, message sur téléphone, vignette du lien, avis après une nuit | P | **Fait** : https://ape-florian-andre.github.io/le-dernier-fourneau/. L’avis se copie ou se publie sur GitHub, rien ne part tout seul. Reste à envoyer le lien à de vrais joueurs |
| Manette, avec la direction du coup au stick droit | M | **Fait**, reste à régler avec une vraie manette |
| Touches au choix | P | **Fait** |
| Carnet de fin de nuit : ce qui a tué, parades réussies, conseil | P | **Fait** |
| Essai automatique et publication des applications à chaque étiquette | P | **Fait** ; la publication par étiquette n'a pas encore servi |

**Terminé quand** : 5 personnes sur 8 finissent la nuit 1 sans aide, et deux joueurs éloignés font un duel sans rien configurer.

### 1.2 « La Descente » : un deuxième lieu

Après Vorgar, la cloche sonne encore, plus bas. On descend dans les galeries de Haute-Fonte.

| Chantier | Taille | Ce que ça change en jeu |
|---|---|---|
| Lieu « Les Galeries mortes » : couloirs, wagonnets, puits | G | Combat étroit, l'allonge et le recul comptent autrement |
| **La lumière comme ressource (faite, veille sans fin)** : un brasero par porte, `src/world/forge/lampes.ts`. Éteint, plus personne n'en sort, mais ceux qui font le tour se hâtent ; gardé allumé, il paie. Mesuré sur 48 veilles par cas : 15,8 vagues tout allumé, 14,7 à 16,6 en éteignant | M | Choisir d'où ils viennent, ou être payé |
| **Le Porte-lanterne** : les Sourds proches sont plus vifs tant que sa lampe brûle **(fait, veille sans fin)** | M | Une cible à choisir |
| **Le Bouclier de fonte** : ne cède qu'à la bourrade ou de dos **(fait, veille sans fin)** | M | Fait servir tous les gestes |
| Trois nuits, puis **la Fondeuse**, chef qui coule du métal au sol **(fait : elle garde le dernier feu des expéditions)** | G | Un combat sur le placement, là où Vorgar teste la parade |

**Terminé quand** : une nuit de galerie ne se gagne pas avec les mêmes réflexes que la terrasse, vérifié avec des joueurs.

### 1.3 « Val-Tison se relève » : progression et récit

| Chantier | Taille | Ce que ça change |
|---|---|---|
| Village qui se reconstruit : toits, étals, habitants de retour | M | **Fait** pour le décor : chaque nuit tenue rend quelque chose (feux et volets, toits, étal, fanions, lanternes). Deux voisins sortent aussi de chez eux : Brémond après la première nuit, Odile avec son étal. Brémond répond à une seule question par retour sur la nuit qui vient ; Odile fait choisir où poser sa fournée. À voir avec des joueurs : la réponse de Brémond change-t-elle leur nuit ? |
| Choix de quête avec une conséquence visible | M | **Fait** : un choix par personnage, sans gain chiffré, dont le village garde la trace. Celui de la poche d'Ysaure change aussi une règle : une trempe de plus, ou un feu d'expédition qui repart une fois. À voir avec des joueurs : hésitent-ils, et remarquent-ils le résultat ? |
| Une quête dont l'issue se joue à l'épée | M | **Fait** : Mathurin, l'homme sans masque (`src/game/road/mathurin.ts`). Il entre une nuit les mains vides ; l'abattre ou le laisser se chauffer décide de la suite. À voir avec des joueurs : combien le frappent avant d'avoir compris |
| Une fin qui raconte la partie de chacun | M | **Fait** : la veillée des noms (`src/game/veillee.ts`). Les cinq nuits tenues, le village vient au feu et six voix disent ce que ce héros a fait ; Tobin propose deux noms mérités, on en garde un. Le récit se relit et se copie depuis le journal. À voir avec des joueurs : attendent-ils le soir, et partagent-ils leur histoire |
| Arbre de maîtrise par héros, 6 à 8 nœuds qui changent un geste | M | **Fait** : trois paliers de deux gestes exclusifs par héros, chacun avec sa contrepartie. À voir avec des joueurs : quels gestes ne sont jamais choisis ? |
| Quatrième héros : **Ilse Morvane**, lance et chaîne, qui attire et tient à distance | G | **Fait** : modèle, armes, parures, six gestes de maîtrise et deux championnes d'arène. À voir avec des joueurs : la distance se comprend-elle sans explication ? |

### 1.3 bis « Le souffle de la montagne » : ambiance et immersion

Demandé le 24 décembre 2026, **à faire juste après Ilse et l'essai automatique**. Déjà là : vent en rafales, foyer, grondement, marteau lointain, neige, et une musique de village qui s'étoffe.

| Chantier | Taille | Ce que ça change |
|---|---|---|
| Le temps qui passe au village : matin, plein jour, soir, nuit ; ombres, ciel, fenêtres et lanternes suivent | M | **Fait** : une journée dure 14 minutes, dix fois moins sur un banc ; retour à 7 h après une nuit tenue, avant le jour après une nuit perdue. Le village a maintenant une nuit |
| Le temps qui passe pendant la nuit : la lune avance, le ciel pâlit à mesure que les vagues tombent | M | **Fait** : la lumière sur la terrasse ne baisse jamais. La veille sans fin pâlit sans atteindre l'aube |
| Bruits du lieu : corbeaux, chien, volets, bois qui craque, glace, gouttes, éboulis lointains, cloche d'en bas | M | **Fait**, à écouter par des joueurs : `src/audio/place.ts`. Le lieu se tait pendant une vague ; la chapelle sonne 7 h, midi et 18 h avec un timbre à elle |
| Pas selon le sol (neige, pavé, bois, fer) et écho selon le lieu | P | **Fait**, à écouter par des joueurs. Les cinq sols et l’écho de la voûte existaient pour le héros ; les Sourds sonnent maintenant selon le sol eux aussi, le héros pose un pied puis l’autre, la neige boit l’écho et la pierre le renvoie |
| La vie du village : gens qui changent de place selon l'heure, bribes de voix, fumées, bêtes | G | **Fait**, voix à écouter par des joueurs : `src/world/village/routine.ts`. Chacun a sa journée et marche vraiment d'une place à l'autre ; le soir, on cause autour du feu. Personne ne disparaît : armes, coffres et registre restent accessibles à toute heure. Suie, le chien, suit Tobin ; les corbeaux s'envolent quand on approche ; les cheminées fument plus au réveil et au souper |
| Météo : chute de neige, brume, vent fort, ciel clair ; elle s'entend autant qu'elle se voit | M | **Fait**, sons à écouter par des joueurs : `src/core/weather.ts`. Les quatre temps passent avant qu'un revienne ; le défi du jour a le même pour tous ; la toute première nuit reste calme |
| Corps et souffle : buée, respiration courte quand l’endurance manque, neige et suie sur les gants | P | **Fait** : un seul rythme (`src/player/lungs.ts`) que le son et la buée suivent ensemble ; `src/fx/body.ts` pour la buée, la neige et la suie des manches. La buée reste sous le viseur et s’efface à la course |
| Silences avant une vague ou Vorgar | P | **Fait** : lieu et musique s'éteignent 2 s avant la cloche d'une vague, 3,5 s avant celle de Vorgar, jusqu'à leur arrivée. Le déroulé des nuits n'a pas bougé |

Limites : la caméra ne bouge pas d'elle-même, les annonces de coups restent lisibles et audibles à toute heure, les sons sont synthétisés, et chaque effet se coupe ou se baisse dans les réglages. Les images par seconde se mesurent avant et après.

**Terminé quand** : une personne qui écoute sans regarder dit où elle est et si la nuit avance.

### 1.3 ter « Chacun son aventure » : quêtes et évolution des classes
Règle : un choix ferme une porte et en ouvre une autre. Aucun gain sans prix.

- **Fait** : Aubin et le masque ôté, deux quêtes uniques à trois issues chacune (`road/recits.ts`). Chaque issue laisse un trait (`traits.ts`) ; on n'en porte qu'un.
- **Fait** : la ronde du jour, valable un seul tour : rallumer les cairns, compter les dormeurs, dégager la route (`tale.ts`).
- **Fait** : l'imprévu, un objectif qui surgit pendant une vague, deux nuits sur trois environ (`surprises.ts`). L'un d'eux fait entrer un pillard, qui traverse les lieux avec son sac et ressort en moins d'une minute : le poursuivre, c'est quitter sa place.
- **Fait** : deux voies par héros après 40 vagues tenues, ouvertes par une épreuve en une nuit, endormies si l'on change de gestes (`voies.ts`).
- **Fait** : une quête propre à chaque héros (`propre.ts`, `road/signes.ts`) : un signe sur le chemin, une nuit à tenir à sa façon, puis un choix entre deux traits que lui seul peut porter. Quelqu'un en dit un mot au village.
- **Fait** : six lettres cachetées (`lettres.ts`), l'une après l'autre, un tour sur deux. Remise intacte, elle vaut de l'or ; ouverte, on prend ce que cachait la pierre.
- **Fait** : le dernier debout (`noms.ts`, `YIELD`). Le nom reçu à la veillée se sait chez les Sourds : le dernier d'une vague peut poser son arme, et le laisser partir change la vague suivante selon ce nom. À voir avec des joueurs : comprennent-ils qu'ils ont le choix ?
- **Fait** : les pioches posées et les masques alignés (`restes.ts`). Ce que l'on a fait des Sourds qui s'arrêtaient s'accumule au bord du chemin ; à trois, un choix change la règle pour de bon. À voir avec des joueurs : remarquent-ils la première pioche ?
- **Fait** : le palier doublé (`pickTwin`). À 60 vagues tenues avec un héros, on peut porter les deux gestes d'un des deux premiers paliers, contre le dernier. À voir avec des joueurs : trouvent-ils le bouton, et renoncent-ils volontiers au dernier palier ?
- **Fait** : le pli (`pli.ts`). Le geste que l'on fait le plus finit par marquer le héros : un avantage, un prix, et l'on peut s'en défaire. Au banc, nuits 3 à 5 : 226 nuits tenues sur 288 avec le pli de parade, 218 sans ; les quatre autres, mesurés sur 144 nuits, restent dans l'écart du hasard. À voir avec des joueurs : se reconnaissent-ils dans leur pli ?
- **Fait** : la relève (`releve.ts`). Un héros déjà joué attend sur le chemin, un tour sur trois : il prête son pli pour une nuit, ou l'on échange sa place avec lui. À voir avec des joueurs : changent-ils de héros plus souvent ainsi que par le registre ?
- **Fait** : un tirage par partie (`fateOf`). Jusque-là, le chemin ne dépendait que du nombre de retours : tous les joueurs trouvaient les mêmes choses aux mêmes tours. Chacun a maintenant son ordre, et les parties commencées reçoivent le leur en s'ouvrant.
- **Fait** : la maison de l'entrée (`logis.ts`). À la troisième nuit tenue, on dit qui en reçoit la clé, entre une et trois personnes selon son histoire. Le village change de visage, et le chemin perd ce que cette personne y faisait. À voir avec des joueurs : lisent-ils le prix avant de donner la clé ?
- **Fait** : la dette (`dette.ts`). Perdre une nuit ouvre une histoire : celui qui vous a fait tomber revient avec votre arme, et c'est à vous de le défier. À voir avec des joueurs : comprennent-ils qu'ils peuvent le laisser repartir ?
- **Fait** : la veillée des noms suit les derniers choix (`veillee.ts`). Neuf phrases de plus : qui habite la maison, comment la dette s'est réglée, ce que sont devenus les pioches et les masques. Ces choix pèsent aussi dans les deux noms proposés.
- **Fait** : le trait gardé (`traits.ts`). Vingt vagues avec le même trait, et l'on peut le garder pour toujours : il ne s'ôte plus, et laisse la place d'un second. Au banc, nuits 3 à 5 : de 103 à 114 nuits tenues sur 144 selon la paire, 111 sans trait. À voir avec des joueurs : hésitent-ils avant de garder, ou attendent-ils toujours mieux ?
- **Fait** : « À contre-main » (`surprises.ts`). À qui a pris un pli, un imprévu sur deux environ demande de finir la vague sans ce geste-là : un peu de tout et un éclat à la clé. Y céder une fois perd tout. À voir avec des joueurs : changent-ils vraiment de façon de se battre, ou se contentent-ils d'attendre ?
- **Fait** : « Deux lampes » (`lampes.ts`, `road/lampes.ts`). Un soir de départ, une seule fois, deux flammes faiblissent aux deux bouts de la clairière. En rejoindre une éteint l’autre : on choisit avec ses pas. La lampe du mineur laisse ensuite une part de matière un tour sur deux ; la lanterne du guet empêche les Sourds de fouiller celui qui tombe en route. À voir avec des joueurs : remarque-t-on les deux flammes avant de partir tout droit ?
- **Fait** : la leçon (`lecons.ts`). Un héros croisé sur le chemin peut enseigner le geste de garde ou d’épaule qu’il porte lui-même. Il remplace pour toujours le premier palier de l’élève, une seule fois par héros. La façon dont on joue l’un décide de ce que l’autre peut apprendre. Au banc, nuits 3 à 5, sur 144 nuits : 111 tenues sans leçon, 111 avec Moulinet, 107 avec Hérisson ; les autres, mesurés sur 48 nuits, restent dans l’écart du hasard. Le robot ne se sert ni de Percée ni de Renvoi : leur poids n’est pas mesuré. À voir avec des joueurs : changent-ils le geste d’un héros exprès pour l’enseigner à un autre ?
- **Fait** : la caisse des avis (`enquete.ts`). Après quatre nuits tenues, l’or du tableau disparaît. Trois suspects, trois traces à regarder, une seule accusation. Le coupable vient du tirage de la partie : deux joueurs n’ont pas forcément la même réponse. Puis il reste à choisir qui le saura. À voir avec des joueurs : comprennent-ils que l’indice qui ne dit rien de sûr parle aussi ?
- **Fait** : la cicatrice (`cicatrices.ts`). Une chute laisse la blessure de celui qui a frappé en dernier. La rebouteuse la ferme, serrée ou à l’air, une fois pour toutes : perdre fait aussi évoluer le héros. Mesuré sur 144 nuits : 111 tenues sans, de 106 à 117 avec.
- **Fait** : la grande cloche (`glas.ts`, `knell.ts`). Les cinq nuits tenues, Lise demande quoi faire d’une cloche fendue : la pendre au village, où elle arrête les Sourds une fois par nuit, ou la rendre au fond, où elle retient un quart de la dernière vague. Mesuré sur 192 nuits : 149 et 151 tenues, contre 152 sans. À voir avec des joueurs : le répit leur sert-il mieux qu’au robot ?
- **Fait** : Mathurin au feu (`renfort.ts`, `foes/companion.ts`). L’homme aux mains vides, une fois épargné et écouté, propose de monter une nuit. Il ne frappe pas, il retient un Sourd : au héros de venir à temps. Seul trois fois, il quitte le feu ; à la seconde chute, il ne se relève pas. Mesuré sur 432 nuits, avec un robot qui ne l’aide pas exprès : 350 tenues avec lui, 333 sans, et il est blessé une fois sur trois. À voir avec des joueurs : quittent-ils leur place pour lui ?
- **Fait** : le tour de main (`tour.ts`). Après vingt vagues avec un héros, Brémond lui montre un geste que le joueur compose : un moment parmi cinq, un effet parmi cinq. Un seul par retour, on passe donc une nuit avec son choix. Mesuré sur 192 nuits par réglage, avec un robot qui n’en joue pas exprès : de 140 à 155 tenues, contre 152 sans. Le même recul vaut 140 après une mise à mort et 155 après une parade : le moment compte autant que l’effet. À voir avec des joueurs : sentent-ils quand leur geste est revenu ?
- **Fait** : l’hiver d’après (`hivers.ts`). Tous les choix étaient définitifs, et il n’y avait qu’une partie : pour vivre une autre aventure, il fallait tout effacer. Une fois son nom reçu à la veillée, on peut refermer l’hiver depuis le journal. Le village, le chemin, les cinq nuits et chaque choix recommencent avec un autre tirage, et l’on ne garde qu’une moitié : ses mains ou ses affaires. L’aventure close se relit, racontée par les mêmes voix, et le village lui pose un tas de pierres. À voir avec des joueurs : que gardent-ils, et jouent-ils autrement la seconde fois ?
- **Fait** : quel hiver revient (`saisons.ts`). Après une aventure refermée, Lise demande quel hiver commence : le grand gel, l’hiver des masques, l’hiver pressé, l’hiver blanc, ou un hiver comme un autre. Chacun prend d’un côté ce qu’il rend de l’autre, pour toutes les nuits de cet hiver-là, sauf le défi du jour. Sur 192 nuits jouées par le robot : 152 tenues sans rien, de 148 à 160 selon l’hiver, ce qui reste dans la marge de la mesure.
- **Fait** : la lettre sous les pierres (`pacte.ts`). Au second hiver, une lettre attend sous les pierres, de la main de celui qui jouait le premier. Elle rappelle trois choix encore à faire, tels qu’on les avait faits, et demande de refaire le même chemin ou de faire autrement. Trois choix tenus dans ce sens laissent un trait : « Mêmes pas » ou « Chemin neuf ». Mesurés sur 192 nuits : 149 et 150 tenues, contre 152 sans.
- **Fait** : une quête par hiver (`contes.ts`). Un seau pris dans la glace, un moule à masques encore tiède, un tambour, un jalon à grelots : chacun ne se trouve que dans son hiver, au bord du chemin. Une nuit à tenir d’une certaine façon, puis une réponse qui change la règle de l’hiver jusqu’au bout. Quatre objets modelés sous Blender. Sur 192 nuits jouées par le robot, de 148 à 158 tenues selon la fin, contre 152 sans hiver choisi ; la seconde fin du grand gel, d’abord mesurée à 140, donne 265 nuits sur 336, contre 275 pour le grand gel seul.
- **Fait** : la braise noire (`noires.ts`). Toutes les cartes de la nuit ne faisaient que du bien : en prendre une ne coûtait rien. Certaines nuits, une quatrième se glisse dans la main ; elle donne beaucoup et prend quelque chose jusqu’à l’aube. Quatre viennent à tous, quatre n’appartiennent qu’à un héros. À la troisième, elle ne s’éteint plus : on la garde pour toujours avec son prix, ou on la rend au foyer contre une relance et un bannissement de plus chaque nuit. Mesurées comme si elles étaient gardées, nuits 3 à 5 : les quatre communes tiennent de 109 à 117 nuits sur 144, contre 114 attendues ; les quatre autres restent à quatre nuits près de leur héros sans elles, sur 60 à 120 nuits. À voir avec des joueurs : lisent-ils le prix avant de la prendre ?
- **Fait** : la compétence d’un autre (`passes.ts`). La touche E était la seule chose qu’aucun choix ne changeait vraiment. Un héros croisé sur le chemin peut maintenant apprendre la sienne à celui que l’on mène, au prix de son dernier palier : treize façons de jouer au lieu de quatre, puisque le cri, l’onde et la chaîne passent dans toutes les mains et que la volée reste à l’arc. Mesurées au robot, nuits 3 à 5 : le cri tient 115 nuits sur 144 et l’onde 107, contre 111 sans rien changer ; la chaîne 132 sur 192, contre 152. Elle reste la plus faible hors de la lance, surtout pour Brenna et Oric : le robot tire toujours le Sourd le plus proche, un joueur choisira l’Arbalétrier. À voir avec des joueurs : va-t-on chercher cette rencontre exprès ?
- **Fait** : l’arme gravée (`gravure.ts`). Rien ne liait l’arme à ce que l’on avait vraiment combattu. Maud lit maintenant sur le fil les deux espèces que ce héros a le plus abattues, et grave un nom, une seule fois, avec l’un de trois effets : deux joueurs du même héros n’ont pas forcément les mêmes noms à choisir. Mesuré sur 144 nuits par réglage : de 111 à 114 tenues, contre 111 sans. À voir avec des joueurs : choisissent-ils l’espèce qu’ils craignent, ou celle qu’ils croisent le plus ?
- **Fait** : les jumeaux et le témoin (`cibles.ts`), deux imprévus qui désignent des Sourds. Les autres imprévus demandent un geste ; ceux-ci demandent un ordre : faire tomber deux Sourds presque ensemble, ou en garder un pour la fin de la vague alors qu’il se bat. L’arsenal ne les blesse pas, pour que le choix reste au joueur. Mesuré au pire, chaque vague désignant ses Sourds et le robot n’en tenant aucun compte : 108 et 100 nuits tenues sur 144, contre 111. À voir avec des joueurs : huit secondes suffisent-elles quand les jumeaux sont des tireurs éloignés ?
- **Fait** : l’arme refaite (`refonte.ts`). L’arme d’un garde, trouvée en chemin, cassait au matin et ne laissait rien. Deux nuits tenues avec de telles armes, et Maud propose de refaire celle du héros sur l’une des deux dernières formes essayées, avec son défaut, une fois pour toutes. On n’adopte que ce que l’on a essayé, et le tirage de la partie décide de ce que l’on trouve. Mesuré sur 144 nuits par forme : de 106 à 110 tenues, contre 111 sans. À voir avec des joueurs : prennent-ils les armes trouvées plus souvent qu’avant ?
- **Fait** : le rendez-vous (`rendezvous.ts`). L’heure passait au village sans que rien n’en dépende. Après deux ou trois nuits tenues, un billet sans nom donne rendez-vous au puits, le soir même. Lise, Maud ou Tobin, selon le tirage de la partie, quitte le feu et y va à pied, avec un secret et deux réponses possibles : un trait, ou un petit changement au village pour tout l’hiver. Ne pas y aller est aussi une réponse : personne ne le redemande. Trois traits de plus, mesurés sur 144 nuits chacun, contre 111 sans : 112 avec le carnet de Lise, 104 avec l’oreille de Maud, 118 avec la leçon de Tobin. À voir avec des joueurs : vont-ils au rendez-vous, ou partent-ils avant le soir ?
- **Fait** : la corneille (`corneille.ts`, `road/corneille.ts`, `voyageurs/corneille.ts`). Une quête sans dialogue pour la commencer : un départ de nuit, après une ou trois nuits tenues selon la partie, une corneille attend sur une lanterne avec quelque chose qui brille dans le bec. On la suit à pied, de lanterne en lanterne ; courir près d’elle la fait fuir pour de bon. Au nid, le vider rapporte de l’or et des éclats, y laisser une pièce en fait une guide : à chaque trajet, elle se perche près de la trouvaille, du sac, puis de l’arme plantée. À voir avec des joueurs : la remarquent-ils dans la nuit, et comprennent-ils qu’il ne faut pas courir ?
- **Fait** : l’appui (`appui.ts`). L’esquive était le seul geste qui n’évoluait jamais. Le sens que l’on prend le plus souvent offre maintenant le sien, à prendre ou à laisser, avec son prix. Mesuré sur 144 nuits par réglage, avec un robot qui n’en joue pas exprès : 110 en avant, 108 de côté, 118 en arrière, contre 111 sans. À voir avec de vrais joueurs : si le pas qui entre se prend pour traverser un groupe, ou seulement pour fuir.
- **Fait** : Suie (`suie.ts`, `road/suie.ts`, `voyageurs/suie.ts`). Le chien de Tobin se laissait caresser, et rien n’en sortait. Caressé à deux retours différents, il quitte maintenant Tobin un soir de départ et suit le héros sur le chemin. Une seule chose à lui apprendre : chercher, et il déterre de la matière à chaque départ, mais ses pattes réveillent de plus loin ; garder, et il tient les Sourds du chemin un par un, mais plus personne ne dort à son approche ; ou rentrer. Le modèle a gagné un galop et un clip où il creuse. À voir avec des joueurs : pensent-ils à le caresser sans qu’on le leur dise ?
- **Fait** : les imprévus de lieu (`lieux.ts`). Les quêtes surprises de la nuit étaient les mêmes partout. Chaque arène a maintenant la sienne, qui oblige à se servir de ce qu’elle a de particulier : trois Sourds pendant que la herse est baissée, un mur de neige laissé à leurs traits, trois trappes claquées, un plancher rompu, deux Sourds le temps d’une volée de cloche. Ce qu’elle use ne revient pas avant l’aube : la saisir, c’est s’en priver pour la suite. Première version de la neige écartée après mesure (garder tous les murs debout) : au robot, un mur ne tombe que dans une vague sur sept, elle se gagnait sans y penser. À voir avec des joueurs : deux Sourds en quatre secondes de cloche, est-ce tenable pour Oric ?
- **Fait** : le portrait (`portrait.ts`, `ui/screens/portrait.ts`, `ui/portrait.ts`). Douze choses peuvent changer un héros, et aucune page ne les montrait ensemble. Le journal (touche P) dit maintenant ce que chaque héros porte, et ce qui fait venir le reste. Une image à garder réunit le tout avec ses armes : deux joueurs peuvent comparer. À voir avec des joueurs : la liste de ce qui manque donne-t-elle envie, ou gâche-t-elle la surprise ?
- **Fait** : les choix se voient sur le héros (`player/marques.ts`, `tools/blender/models/m_*.py`). Cinq marques modélisées sous Blender : la bande de la rebouteuse et le bracelet du trait gardé à gauche, le ruban de la voie (une couleur par voie) et la braise noire à droite, la virole gravée sur l’arme. Elles viennent et s’en vont avec le choix, au village comme de nuit ; l’arène reste à armes égales, donc sans marque. Le portrait dit où regarder. À voir avec des joueurs : si chacun reconnaît d’où vient ce qu’il porte.
- **Fait** : la voie qui se partage (`fourches.ts`). Une voie ouverte n’évoluait plus. Après trente vagues tenues en la suivant, son geste offre deux façons de le jouer, seize en tout, et l’on n’en garde qu’une, pour toujours. Le prix est dans le geste : plus loin mais moins longtemps, un trait plus lourd mais plus rare. Mesuré sur 48 nuits par façon : aucune ne sort de l’écart du hasard. Le robot ne tire pas au visage et ne profite pas des façons de Fauche : Franc-tir et Fauche restent à juger avec des joueurs. À voir aussi avec eux : si trente vagues viennent assez tôt.
- **Fait** : la vague de trop (`rappel.ts`). Une seule fois par partie, au bout de la deuxième, de la troisième ou de la quatrième nuit selon le tirage, ceux qui restent s’en vont avec un bien du village. La touche d’appel les fait revenir, plus rudes et menés par deux élites ; sans rien faire, le jour se lève. Repris, le bien rapporte six mesures de matière et deux éclats. Si le héros tombe, la nuit tient quand même, mais la moitié de l’or ramassé est perdue. Le journal garde ce que l’on a fait. Mesuré : le robot tombe une fois sur quatre (36 sur 137) ; à la première version, deux fois sur 132, ce n’était pas un choix.
- **Fait** : l’accent des compétences (`accent.ts`). La compétence de chaque héros ne changeait qu’au dernier palier, ou en apprenant celle d’un autre. Le jeu retient maintenant à quel moment on la lance : entouré, blessé, ou d’entrée. Au bout d’une quinzaine de lancers, le moment le plus fréquent offre un accent, à prendre ou à laisser dans la maîtrise. Il y en a douze, trois par compétence, chacun avec son prix : le cri écarte, relève ou revient plus vite ; l’onde s’élargit, rend du souffle ou s’alourdit ; la volée compte plus de flèches, fait reculer ou frappe plus fort ; la chaîne étourdit, nourrit ou va plus loin. Il se combine avec les gestes du dernier palier et suit une compétence apprise d’un autre. L’appui et l’accent partagent leur compte (`habitude.ts`). Bancs de 144 nuits : 105, 116 et 94 contre 111 sans accent ; le troisième, trop cher, a été adouci, puis 221 contre 218 sur 288. À juger avec des joueurs : le seuil de vie qui fait dire « blessé ».
- **Fait** : deux pillards (`pillards.ts`, `road/pillards.ts`), une quête unique qui se décide en courant. Un soir de départ, après deux ou trois nuits tenues selon la partie, deux Sourds s’enfuient du village, un sac sur le dos : les outils de Maud au couchant, les bocaux de la rebouteuse au levant. Dès que l’un tombe, l’autre court plus vite, et seule Sifa peut espérer rejoindre le second. Le sac rattrapé se rend ou se garde. Rendus, les outils valent deux coffres ; gardés, une mesure de fer de plus par tas de ferraille. Rendus, les bocaux donnent un remède au premier répit de chaque nuit ; laissés au gel, une bourse. Le remède ne change pas l’issue des nuits au banc (217 victoires sur 288, contre 218). À demander aux joueurs : ont-ils choisi leur pillard, ou suivi le plus proche ?
- **Fait** : le corps (`corps.ts`, `ui/screens/corps.ts`). Les attributs d’un héros n’évoluaient jamais d’une nuit à l’autre, sauf par ce qu’il achète. À dix, vingt-cinq et quarante-cinq vagues tenues, il renforce maintenant un attribut parmi cinq (coffre, souffle, bras, pied, garde) et en cède un autre, pour toujours. Le même renforcé deux fois ouvre une aptitude, un comportement et non un chiffre. Mesuré sur 288 nuits par carrure, une fois adouci : quatre carrures complètes de 221 à 240 tenues, contre 218 sans ; « pied », mesurée avant ces retouches, 212. Le robot ne souffre presque pas de céder le pied. À demander aux joueurs : le sentent-ils, eux, et lisent-ils le prix avant de confirmer ?
- **Fait** : le feu prend (`brasier.ts`, `incendie.ts`). Les quêtes du village attendaient toutes que l’on vienne leur parler. Après une à trois nuits tenues selon la partie, la charrette du père Anselin et les deux tonneaux d’avoine prennent feu au retour du héros, et il n’y a qu’un seau, au puits. Un feu se sauve sans courir ; les deux à l’eau demandent une course sans hésitation. On peut aussi en éteindre un à mains nues, tout de suite : moins de vie la prochaine nuit, et le trait « Mains brûlées ». La charrette sauvée baisse le prix des coffres, l’avoine sauvée donne un peu d’endurance, et ce qui a brûlé reste noir sur la place. Mesuré sur 288 nuits (218 tenues sans rien) : avoine 229, avoine et mains brûlées 218, trait seul 212. À vérifier avec de vrais joueurs : voient-ils la fumée avant de lire l’annonce ?
- **Fait** : l’arme à l’ordre (`ordre.ts`, `ui/screens/ordre.ts`). L’arsenal tirait tout seul, de la même façon pour tout le monde. L’arme qu’un héros nourrit le plus finit par s’offrir : elle n’agit plus qu’à un geste choisi parmi trois (parade, esquive, mise à mort), mais comme une arme deux niveaux plus haut, plus fort et plus souvent, et se présente dès la première main. Quinze réglages, à changer ou à rendre au village. Mesuré sur 144 nuits par réglage, avec un robot qui n’en joue pas exprès : de 99 à 111 tenues, contre 111 sans. À voir avec des joueurs : gardent-ils un geste pour le bon moment, ou oublient-ils l’arme ?
- **Fait** : le feu des veilleurs (`braises.ts`, `road/braises.ts`), une quête unique qui se porte à bout de bras. Un soir de départ, le feu du sentier haut est éteint et un pot de braises attend près du village. Il occupe les mains, chaque pas l’use, courir l’use trois fois plus vite, et si un Sourd se lève le pot va dans la neige. On peut rallumer le feu : on s’y chauffe à chaque montée, et la nuit suivante commence avec une carte. On peut s’approcher à pas légers des dormeurs et verser les braises sur eux : ils ne se relèvent pas, et un trait reste. Ou les perdre en route. Mesuré sur 288 nuits : 229 tenues avec la carte, 225 avec le trait, contre 218 sans. À voir avec des joueurs : comprennent-ils seuls qu’il ne faut pas courir ?
- **Fait** : l’élan qui change (`elan.ts`). Les coups enchaînés donnaient à tous le même bonus, perdu de la même façon. Le jeu retient maintenant ce qui l’arrête, un coup reçu, l’attente ou le dernier palier atteint, et offre l’un de trois élans, à prendre ou à laisser : têtu, un coup ne l’ôte plus mais il s’éteint vite ; patient, il attend deux fois plus mais un coup l’ôte tout entier ; versé, une mise à mort au sommet fait chanceler autour et rend le souffle, puis il repart de rien. Compté brut, l’attente l’emportait chez tous : chaque fin pèse donc selon sa rareté. Mesuré sur 144 nuits par élan : 112, 109 et 105 tenues, contre 111 sans. À voir avec des joueurs : gardent-ils leur élan pour le bon Sourd ?
- **Fait** : les ouvrages (`ouvrages.ts`, `works.ts`). Un lieu tenu une fois reçoit un tas de bois : on peut y bâtir un seul ouvrage sur deux, payé en matière, et il reste. Chacun change la règle du lieu au lieu d’ajouter un bonus : la herse reste baissée plus longtemps mais cède plus tard, ou tombe deux fois et remonte plus vite ; le mur, les trappes, les planchers et les cloches ont chacun leur paire. Les dix se voient sur place. Le défi du jour les ignore, pour que tous y jouent le même lieu. Mesuré sur 144 nuits par côté : 110 et 108 tenues, contre 111 sans. À voir avec des joueurs : bâtissent-ils avant d’avoir compris la règle du lieu ?
- **Fait** : le guetteur (`guetteur.ts`, `road/guetteur.ts`, `core/wary.ts`), une quête unique où l’on peut mentir. Un soir de départ, un porte-lanterne regarde le héros se battre sur le chemin et retient le geste qu’il voit le plus : parade, esquive, épaule ou coup lourd. Il court ensuite le dire aux siens. On le rattrape, et rien ne change ; ou on le laisse parler, et les Sourds se gardent de ce geste pour toute l’aventure en s’ouvrant un peu aux autres. Montrer autre chose que son vrai style devient une ruse. Mesuré sur 144 nuits par geste : de 102 à 112 tenues, contre 111 sans. Corrigé au passage : le pillard du levant butait sur la chaîne d’une galerie encore fermée. À voir avec des joueurs : pensent-ils à mentir ?
- **Fait** : la revanche (`revanche.ts`, `ui/screens/revanche.ts`), une quête unique qui relie enfin la Fosse au reste de l’aventure. Après deux ou trois nuits tenues selon la partie, le dernier champion battu redescend, mieux préparé, et chacun met un geste au milieu. Le joueur choisit lequel de ses gestes nés d’une habitude il risque : pli, appui, accent, élan ou arme à l’ordre. Gagner apprend la botte du champion, une par champion, huit en tout ; perdre, ou partir, efface le geste et tout ce qui y menait. On peut aussi refuser. Le duel reste à armes égales. Mesuré sur 144 nuits par botte : de 106 à 119 tenues, contre 111 sans. À voir avec des joueurs : que risquent-ils, et refusent-ils parfois ?
- **Fait** : la frappe (`frappe.ts`, jouée par `player/strike.ts` et `player/hero.ts`). Le jeu compte de quelle façon chaque héros porte ses coups, et la plus marquée s’offre après deux nuits environ : de côté, de haut ou de bas, d’estoc, et pour l’arc corde pleine ou lâchée tôt. Chacune déplace le bon moment au lieu d’ajouter un bonus : le large veut deux Sourds d’un coup, le premier coup veut un Sourd intact, le bout de l’arme veut la distance, la corde pleine veut tuer, la corde vive veut le contact ; hors de là, le coup y perd. Mesuré sur 48 nuits par héros et par frappe : écarts dans le bruit, sauf le large chez Oric, dont le prix a été abaissé (52 nuits sur 72, contre 58 sans). Le robot ne cherche pas le bon moment, et ne donne d’estoc qu’à la lance : ces chiffres ne disent rien de l’estoc de Brenna et d’Oric. La maîtrise range désormais les acquis au-delà de quatre lignes, et garde en vue ce qui attend un choix. À voir avec des joueurs : changent-ils vraiment de façon de frapper ?
- **Fait** : l’alarme (`alarme.ts`, jouée par `assaut.ts`). Une seule fois par partie, après deux ou trois nuits tenues, les Sourds entrent à Val-Tison, où l’on ne s’était jamais battu. Ils sortent à pied de la galerie du portail, cachés jusque-là par son tournant, et se séparent : trois vont à la forge, trois aux coffres. Un groupe qui voit le héros de près laisse son ouvrage. Avant leur sortie, un choix : les appeler tous à soi en faisant sonner l’enclume, confier la forge à Maud, qui tient deux fois plus longtemps et finit blessée si personne ne vient, ou s’occuper des deux. Ce qui est perdu reste à terre et coûte plus cher jusqu’après la nuit suivante ; tout sauver laisse un trait différent selon la façon. Mesuré avec le robot sur 144 nuits par trait : 104 à 108 tenues, contre 111 sans. À voir avec des joueurs : le combat lui-même, que le robot ne joue pas, et la durée laissée avant la casse
- **Fait** : chaque voie ajoute un geste, et ne chiffre plus que son prix. Mesuré par `VOIE=1 npx vitest run tests/nuit.test.ts -t voies`. Séisme et Fauche semblent un peu moins payantes que les autres sous la main du robot, à confirmer avec des joueurs.

### 1.4 « La Fosse ouverte » : l'arène en société

| Chantier | Taille | Remarque |
|---|---|---|
| Tournoi hors ligne : 4 combats, un bonus au choix entre deux | P | **Fait** : la Coupe des Braises, ouverte après trois champions. Huit trempes qui donnent et qui prennent, sans toucher au rythme des coups. Équilibre à confirmer avec des joueurs |
| Défi du jour : même nuit, mêmes tirages pour tous | P | Fait : `src/game/daily.ts`, ouvert après la nuit 3 |
| Recherche d'adversaire sans code | M | Utile seulement avec assez de joueurs |
| Revoir un duel | M | **Fait** : depuis le bilan (touche V), les manches se rejouent avec les deux corps, à trois allures, de quatre places. Chaque coup dit d'où il venait et ce que couvrait la garde. Le film reste en mémoire, rien n'est écrit sur le disque. À voir avec des joueurs : s'en servent-ils pour comprendre une défaite ? |
| Classement en ligne | G | Demande un serveur qui arbitre : aujourd'hui un client modifié peut tricher |

### 2.0 À décider plus tard

**Coopération à deux** : tenir la nuit ensemble. C'est la plus belle suite, et elle touche tout : ennemis à synchroniser, réanimation, difficulté, pause. À n'ouvrir que si le duel en ligne vit.

## Axes d'exploration

Des essais courts, jetables. Chacun répond à une question ; si la réponse est non, on arrête.

| Essai | Question | On continue si |
|---|---|---|
| Ouïe : les Sourds n'entendent pas, mais sentent les vibrations du sol. **Posée sur la route seulement** : à pas légers, on passe près d'un dormeur | Marcher doucement devient-il une tactique ? | Les joueurs s'en servent sans qu'on leur redise |
| Forge active. **Posée** : trois coups à placer, au fer chaud ailleurs à chaque retour, puis une trempe à choisir (eau, huile, braise), un geste pour une nuit. Mesuré sur 128 nuits : 82 gagnées sans, 88, 96 et 83 avec. Une quatrième, à la fonte, se gagne auprès d'Ysaure : 87 nuits tenues sur 120, contre 89 sans trempe | Le rituel plaît-il encore à la dixième fois ? | On ne cherche pas à le passer |
| Temps de la montagne. **Posé** (`src/game/mountain.ts`) : par la neige des blocs tombent, par grand vent la garde seule tient bon, par la brume les tireurs s'approchent. Tout touche aussi les Sourds, et Brémond l'annonce. Mesuré : 134 à 145 nuits gagnées sur 192 selon le temps, 137 par temps clair | Une même nuit devient-elle différente ? | Les joueurs attirent les Sourds sous les blocs, et changent de cartes |
| Le poids du feu. **Posé** en expédition seulement (`src/game/fireside.ts`) : le feu baisse si l'on s'en éloigne, et ce qu'il en reste paie et soigne. Mesuré avec un robot : 106 expéditions sur 168 menées au bout en le tenant, 102 en l'ignorant ; il joue sur le gain, pas sur la survie | Défendre un objectif enrichit-il le combat ? | Plus de décisions, pas plus de stress |
| Expédition : enchaîner trois lieux sans revenir au village. **Posée** (`src/game/expedition.ts`) : trois feux à pied, mêmes cartes et mêmes blessures, une seule chose à faire entre deux. Mesuré avec un robot : 208 menées au bout sur 336, sans qu'un choix de halte l'emporte nettement ; neuf minutes de combat, plus la marche. Depuis, **la Fondeuse** garde le dernier feu : 116 sur 168, les quatre héros à peu de chose près | Une partie de 25 minutes tient-elle ? | On relance aussitôt |
| Écran partagé en arène | Deux images tiennent-elles la fluidité ? | 60 images par seconde |

## Petites nouveautés à fort effet

Chacune est de taille P et peut se glisser entre deux chantiers.

- Salle d'entraînement : choisir un Sourd et répéter sa parade. **Fait** (depuis le carnet, ou depuis le bilan d'une nuit perdue).
- Mode photo, caméra libre pendant la pause. **Fait** : au village, la nuit et en duel hors ligne, image PNG sans interface. Le héros n'y figure pas : le jeu n'a que ses bras.
- Carnet des Sourds : une page par ennemi, remplie en le combattant. **Fait** (touche C dans le journal).
- Apparences gagnées en arène, sans effet sur les chiffres. **Fait** : trois parures par héros (acier bleui, airain de cloche, scorie vive), données par les champions et la Coupe, choisies au salon (touche P), vues aussi par l'adversaire en ligne.
- Succès liés au style : une nuit sans esquive, dix parades de suite. **Fait** : huit faits d'armes (touche F dans le journal), dont un que l'on vise avant la nuit.
- Musique du village qui s'étoffe à mesure qu'on gagne. **Fait** : un air de huit mesures, dont le village ne sait d'abord que deux ; chaque nuit tenue lui rend une phrase ou une voix.
- Butin en marchant : matière, équipement et trouvailles à vendre. **Fait** : le chemin se regarnit à chaque tour, Maud forge la pièce choisie, et chaque trouvaille a un seul vrai acheteur. Une arme plantée dans la neige se prend pour une seule nuit, avec son avantage et son défaut.
- Plus de voyage forcé à pied. **Fait** pour le banc, la chute en route et la nuit perdue ou abandonnée ; on descend aussi soi-même l'escalier de la Fosse jusqu'à sa porte, et l'on en ressort au pied des marches. L'arène se prépare à l'approche de l'escalier : la porte se passe en un quart de seconde, sans écran de chargement, dans les deux sens.
- Traces de pas dans la neige. **Fait** : celles du héros et celles des Sourds, 75 secondes, puis la neige les comble. Une piste par tour mène à une cache ; la forme des pas dit si quelqu'un la garde.
- Rafales. **Fait** (`src/fx/gusts.ts`) : un front de neige basse passe par grand vent, et de loin en loin par temps calme ou neigeux. On l'entend au même moment, il comble les pas laissés en marchant, et l'air reste clair dès qu'un Sourd est à portée.
- Aurores. **Fait** (`src/world/sky/atmosphere.ts`) : par temps clair, deux rideaux ondulent au nord, au-dessus de la montagne, dès que la nuit est pleine. Elles vont et viennent, et pâlissent avant l'aube.
- Traduction anglaise, à faire avant une page publique. **Fait** : réglage Langue, et langue de l'ordinateur à la toute première partie. À faire relire par une personne anglophone.

## Technique

| Sujet | Action | Quand |
|---|---|---|
| Fluidité | GTX 1060 en 1904 × 985 : 144 images par seconde, plafond de l'écran, nuits 1 et 5. Reste à fixer une machine plus modeste | 1.1 |
| À-coups | **Fait** : première image de la nuit, de 175 à 27 ms. Sous Windows, la matière de l'arme coûtait 208 ms en pleine nuit : corrigé. L'interface affichée pour la première fois coûtait 70 à 250 ms : elle est dessinée une fois pendant le chargement. Mesuré sur le PC Windows, premier lancement, 25 s de nuit 1 : environ 850 ms d'arrêts cumulés avant, 49 ms après. Il reste parfois un arrêt isolé d'environ 60 ms | 1.1 |
| Chargement par le site | Mesuré : 23 Mo pour le premier village, 11,9 Mo de plus pour la première nuit. **Fait** : ces derniers se téléchargent pendant la visite du village (`src/game/ahead.ts`). Réencoder les modèles ne gagnerait que 8 %, GitHub les compresse déjà | 1.1 |
| Équilibre | Garder les bancs, mais trancher avec des joueurs | Toujours |
| Taille du code | Environ 21 600 lignes : pas de nouveau lieu sans partager le code des nuits | 1.2 |
| Signature | Certificats Apple et Windows, payants, avant toute diffusion large | Avant la page publique |
| Sauvegarde | **Fait** : quarante-neuf parties écrites par le code de leur époque (`tests/sauvegardes`), relues sans perte à chaque essai. En ajouter une quand la forme change | Chaque version |
| Mesures de jeu | Seulement avec accord du joueur, sans identité | 1.1 |

## Équilibre : ce que l'on sait et ce que l'on ignore

- Un robot **qui défend** gagne au moins 7 duels sur 10 contre les six premiers champions écrits (avant Solenne et Yselt), sauf Sifa contre Nielle, environ un sur deux.
- Un robot **qui ne défend pas** perd toujours contre Gaspard et Hersande avec Brenna et Oric, et gagne environ un duel sur deux avec Sifa contre les trois derniers. L'arc reste donc l'arme la plus indulgente.
- Pour Oric, Mahaut (17 victoires sur 20) est redevenue plus facile que Hersande (14 sur 20).
- Le duel entre deux humains n'a jamais été mesuré. C'est la première chose à observer.

## Risques

| Risque | Parade |
|---|---|
| Ajouter sans fin et ne jamais montrer le jeu | Pas de 1.2 avant les séances de jeu |
| Régler pour des robots | Un réglage d'équilibre se confirme avec trois joueurs |
| Arène en ligne vide | Tournoi hors ligne (fait) et défi du jour (fait) avant la recherche d'adversaire |
| Coût des modèles 3D | Partir des squelettes et des gestes existants |

## Les cinq prochaines actions

1. Jouer une nuit entière sur le PC Windows, son et manette compris, et noter ce qui cloche.
2. Faire jouer cinq personnes 20 minutes, sans les aider, et noter où elles bloquent.
3. Faire jouer un duel à deux personnes, chacune chez soi, et mesurer la liaison.
4. Régler la manette avec un vrai boîtier en main.
5. Prendre la décision sur « La Descente » avec ces retours en main.
