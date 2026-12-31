# Toukivisa

Site statique en français : pour chaque pays, la règle de visa d'un passeport sénégalais ordinaire, les démarches, la source et la date de vérification.

## Démarrer

Il faut Node 24 et pnpm 12.

```sh
pnpm install
pnpm dev
```

## Commandes

| Commande         | Action                                              |
| ---------------- | --------------------------------------------------- |
| `pnpm dev`       | Lance le serveur local                              |
| `pnpm build`     | Construit le site dans `dist/`                      |
| `pnpm preview`   | Sert le site construit                              |
| `pnpm verifier`  | Contrôle les types, le style, le code mort et les tests |
| `pnpm formater`  | Met les fichiers en forme                           |

Un travail n'est terminé que si `pnpm verifier` passe.

## Documents

- [Produit](docs/PRD.md)
- [Interface](docs/DESIGN.md)
- [Architecture](docs/ARCHITECTURE.md)
