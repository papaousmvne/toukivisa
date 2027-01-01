# Toukivisa

Site statique en français : pour chaque pays, la règle de visa d'un passeport sénégalais ordinaire, les démarches, la source et la date de vérification.

L'utilisateur est le lead dev. Il décide du périmètre, valide chaque plan et chaque fusion.

## Documents de référence
Lire celui qui concerne la tâche avant de commencer :
- `docs/PRD.md` : fonctionnalités et critères d'acceptation
- `docs/DESIGN.md` : tout travail d'interface
- `docs/ARCHITECTURE.md` : stack, données, tests, tickets des lots. Il fait foi pour la technique
- `docs/maquettes/index.html` : rendu attendu. S'en inspirer visuellement, ne pas recopier son HTML

Si deux documents se contredisent, le signaler au lieu de choisir.

## Stack
Node 24, pnpm 12, Astro 7 (sortie statique), Preact, TypeScript 6.0 strict, Tailwind 4, Zod 4, Vitest, Playwright.
Ne pas passer à TypeScript 7 : `@astrojs/check` et `typescript-eslint` ne l'acceptent pas encore.

## Commandes
- `pnpm dev` : serveur local
- `pnpm verify` : types, style, code mort (Knip) et tests unitaires. Un travail n'est terminé que si elle passe

## Règles de code
- Dépendances dans un seul sens : `pages` → `components`, `islands` → `content` → `domain`. `domain` n'importe aucun framework.
- Aucune règle métier dans un fichier `.astro`.
- Preact : hooks classiques, pas de signals. Une île seulement si l'interaction l'exige.
- Zod s'importe depuis `zod`, jamais depuis Astro.
- Couleurs, tailles et espacements viennent du thème Tailwind, défini d'après `docs/DESIGN.md`.
- En anglais : code, vocabulaire métier, noms de fichiers et de dossiers, scripts, champs et valeurs JSON, commentaires, tests, commits. Termes métier : glossaire de `docs/ARCHITECTURE.md`, section 5.
- En français : textes affichés, adresses des pages (`/pays/maroc`), contenu des fiches, documents.
- Interface vérifiée en thèmes clair et sombre, au clavier, à 360 et 1440 px.

## Règles de données
- Aucune règle de visa sans page officielle réellement lue. Un résultat de recherche ou la mémoire ne suffisent pas.
- `null` signifie « la source ne le dit pas ». Ne jamais deviner une valeur.
- Le niveau et la confiance sont calculés, jamais stockés.
- Les données de Wikipédia restent dans `data/import/`, avec leur licence, et s'affichent « Non vérifié ».
- Ne pas utiliser `passport-index-data` : droits non garantis sur les données.

## Méthode
- Un ticket, une branche, une pull request. Commits au format Conventional Commits.
- Proposer un plan et attendre l'accord avant de coder un ticket.
- Demander avant : nouvelle dépendance, migration, déploiement, affaiblissement d'un test ou d'un budget de performance.
- Un bug corrigé s'accompagne d'un test qui échouait avant.
