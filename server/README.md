# Serveur des duels

Il met deux joueurs en relation, tient les manches, le score et le temps, puis relaie positions, coups et verdicts. Node 22 et le paquet `ws` suffisent : ni base de données, ni compte, ni journal. Rien n’est écrit sur le disque. L’adresse d’un joueur ne sert qu’à compter ses connexions, en mémoire, le temps qu’il est là et une quinzaine de secondes après une coupure.

## Lancer chez soi

```sh
cd server
npm install
npm start
```

Il écoute sur `ws://127.0.0.1:8790`. Donnez cette adresse au jeu (réglage du serveur), dans deux fenêtres. Vérification : `curl http://127.0.0.1:8790/sante`. `Ctrl+C` l’arrête proprement.

Pour jouer sur le réseau de la maison : `HOTE=0.0.0.0 npm start`, puis `ws://192.168.x.x:8790` dans le jeu. Le jeu refuse `ws://` ailleurs que sur `localhost` et les réseaux privés. Une page servie en `https://` n’ouvre pas de `ws://`, sauf vers `localhost`.

## Réglages

| Variable | Défaut | Rôle |
|---|---|---|
| `HOTE` | `127.0.0.1` | adresse d’écoute |
| `PORT` | `8790` | port |
| `MANDATAIRE` | absent | `1` derrière un proxy : l’adresse du joueur est la dernière de `X-Forwarded-For` |
| `SALONS` | `500` | salons ouverts au plus |
| `JOUEURS` | `1000` | connexions au plus |
| `PAR_ADRESSE` | `8` | joueurs par adresse ; après une coupure, la place reste prise jusqu’au retour ou à l’oubli, une quinzaine de secondes |

## Héberger

Par Internet, le jeu exige `wss://`. Laissez le serveur sur `127.0.0.1` et placez devant lui un proxy qui porte le certificat TLS. Avec Caddy, qui obtient le certificat seul :

```
duels.exemple.fr {
  reverse_proxy 127.0.0.1:8790
}
```

Avec nginx, dans un bloc `server` déjà en TLS :

```
location / {
  proxy_pass http://127.0.0.1:8790;
  proxy_http_version 1.1;
  proxy_set_header Upgrade $http_upgrade;
  proxy_set_header Connection "upgrade";
  proxy_set_header X-Forwarded-For $remote_addr;
  proxy_read_timeout 60s;
}
```

Lancez alors le serveur avec `MANDATAIRE=1`. Sans cette variable, tous les joueurs semblent venir du proxy et le plafond par adresse les bloque vite. Ne la mettez pas sans proxy : chacun pourrait annoncer l’adresse de son choix. Avec plusieurs proxys en chaîne, c’est l’adresse du dernier relais qui compte ; montez `PAR_ADRESSE`. Le proxy tient peut-être son propre journal d’adresses : à couper là-bas si vous n’en voulez pas.

### Le plus court : Render

L’offre gratuite s’endort après 15 minutes sans joueur et met environ une minute à se réveiller : le jeu patiente jusqu’à 75 secondes et le dit au joueur. Une offre payante ne dort pas.

`render.yaml`, à la racine, décrit le service. Sur Render : New, Blueprint, choisir ce dépôt, valider. Vérification : `https://<nom>.onrender.com/sante`. L’adresse à donner au jeu est `wss://<nom>.onrender.com`.

Le service du jeu est `wss://fourneau-duels.onrender.com`. Son adresse est dans `.env.production` : les applications construites l’utilisent, et les joueurs n’ont rien à entrer. Pour une autre : `VITE_SERVEUR=wss://… npm run mac`. Pour rejouer deux duels complets sur un serveur en ligne : `DISTANT=wss://… npx vitest run tests/bout-en-bout.test.ts`.

Avec Docker, depuis la racine du projet :

```sh
docker build -f server/Dockerfile -t fourneau-duels .
docker run --rm --init -p 127.0.0.1:8790:8790 -e MANDATAIRE=1 fourneau-duels
```

Un seul processus tient tous les salons en mémoire. Un redémarrage coupe les duels en cours, et deux instances ne partagent pas leurs salons.

## Règles tenues ici

- Deux manches gagnantes, 90 secondes, 3 secondes de décompte. À la fin du temps, la plus grande part de PV l’emporte ; à parts égales, ou si les deux tombent à un quart de seconde près, la manche est nulle. Après cinq manches, le meilleur score tranche, ou personne.
- Coupure ou silence de 4 secondes : le duel se fige, 15 secondes pour revenir, 45 au total par duel. Ensuite, l’autre l’emporte. En plein combat, le silence se mesure sur les positions envoyées : un onglet caché, dont la ligne répond encore, est absent. Il revient dès qu’il envoie une position. Si les deux joueurs sont absents, personne ne gagne.
- 60 secondes pour que les deux joueurs soient prêts, 120 pour demander une revanche.
- Messages de 2 Ko au plus, 60 par seconde. Chacun est vérifié et réécrit avant d’être relayé. Au-delà de vingt fautes rapprochées, la connexion est fermée.
- Version différente du jeu : la rencontre est refusée. `PROTOCOL`, dans `src/core/duel.ts`, change dès qu’un message change.

## Limites connues

- Un client modifié peut tricher. Le serveur vérifie la forme et les bornes des messages, pas la vérité du combat : l’attaquant annonce ses coups et le défenseur dit ce qu’il a subi. C’est pourquoi un duel en ligne ne rapporte rien.
- Pas de compte, donc pas de bannissement ni de classement. Les noms sont nettoyés et limités à 16 signes, pas modérés.
- La recherche prend le premier venu, sans regarder la distance ni le niveau.
- Le serveur ne résiste pas seul à une attaque massive : c’est le rôle de l’hébergeur ou du proxy.
