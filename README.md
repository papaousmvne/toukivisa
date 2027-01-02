# Toukivisa

Site statique en français : pour chaque pays, la règle de visa d'un passeport sénégalais ordinaire, les démarches, la source et la date de vérification.

## Démarrer

Il faut Node 24 et pnpm 12.

```sh
pnpm install
pnpm dev
```

La page `/design` montre tous les composants. Elle n'est ni indexée ni liée depuis le site.

## Commandes

| Commande                | Action                                                  |
| ----------------------- | ------------------------------------------------------- |
| `pnpm dev`              | Lance le serveur local                                  |
| `pnpm build`            | Construit le site dans `dist/`                          |
| `pnpm preview`          | Sert le site construit                                  |
| `pnpm verify`           | Contrôle les types, le style, le code mort et les tests |
| `pnpm test:browser`     | Construit le site et le teste dans un navigateur        |
| `pnpm format`           | Met les fichiers en forme                               |
| `pnpm reports`          | Affiche les 50 derniers signalements reçus              |
| `pnpm stats`            | Affiche les visites et les clics des 30 derniers jours  |
| `pnpm import:wikipedia` | Met à jour les régimes importés de Wikipédia            |

Un travail n'est terminé que si `pnpm verify` passe. La CI lance aussi `pnpm test:browser`, qui demande une fois `pnpm exec playwright install chromium`.

`pnpm preview` sert aussi l'API. Pour y envoyer un signalement, créer une fois un fichier `.dev.vars` avec la clé de test publique de Cloudflare, qui accepte tout :

```sh
TURNSTILE_SECRET_KEY=1x0000000000000000000000000000000AA
```

## Mise en ligne

Le site est privé jusqu'au lancement. Dans GitHub, onglet Actions, lancer « Deploy » :

- champ vide : met en ligne le dernier commit de `main` ;
- numéro d'un ancien commit : revient à cette version.

Une version d'avant l'API de signalement (ticket 23a) n'a pas la tâche qui supprime les signalements après 90 jours. Si elle reste en ligne, lancer chaque jour :

```sh
pnpm exec wrangler d1 execute toukivisa --remote --command "DELETE FROM reports WHERE received_on <= date('now', '-90 days')"
```

## Statistiques

`pnpm stats` donne, par pays, les visites de la fiche, celles qui ont mené à un site officiel, et leur part en pourcentage. Ce sont des pages vues, pas des personnes. Pour repartir de zéro au lancement :

```sh
pnpm exec wrangler d1 execute toukivisa --remote --command "DELETE FROM daily_counts"
```

## Données

Les fichiers de `data/import/` viennent de Wikipédia, sous [licence CC BY-SA 4.0](data/import/LICENSE.md).

## Documents

- [Produit](docs/PRD.md)
- [Interface](docs/DESIGN.md)
- [Architecture](docs/ARCHITECTURE.md)
