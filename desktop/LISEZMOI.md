# Application de bureau

| Fichier (dans `sortie/`) | Pour |
|---|---|
| `Le-Dernier-Fourneau-mac-arm64.zip` | Mac à puce Apple |
| `Le-Dernier-Fourneau-win-x64.exe` | Windows 64 bits, sans installation |
| `serveur/` | Duels en ligne : `node serveur.mjs`, notice à côté |

Les applications ne sont pas signées par un certificat payant.
- **Mac** : au premier lancement, si macOS bloque l’ouverture, passer par Réglages Système, Confidentialité et sécurité, « Ouvrir quand même ».
- **Windows** : SmartScreen peut prévenir ; « Informations complémentaires », puis « Exécuter quand même ».

## Reconstruire

```sh
cd desktop
npm install
npm run mac
npm run windows
npm run serveur
```

L’icône se refait avec `npm run icone` (Blender).
