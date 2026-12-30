# 1. Astro et Preact

- **Date :** 30 décembre 2026
- **Statut :** accepté

## Contexte
Le site sert le même contenu à tous les visiteurs et change peu. La vitesse sur mobile et le référencement sont prioritaires. Le lead préférait d'abord Next.js, puis a choisi de commencer plus simple.

## Décision
Astro en sortie statique, avec des îles Preact pour la recherche, les filtres, la carte et les formulaires.

## Conséquences
- Peu de JavaScript : environ 6 Ko compressés pour Preact, contre 67 Ko pour React DOM.
- Une correction demande un build de quelques minutes.
- En cas de passage à Next.js, les fichiers `.astro` seraient à réécrire. Les règles de la section 13 d'ARCHITECTURE.md limitent ce coût.
- À revoir si le site devient surtout une application interactive.
