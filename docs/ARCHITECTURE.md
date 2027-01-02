# Architecture technique et stack : Toukivisa

| | |
|---|---|
| **Version** | 0.2, 30 décembre 2026 |
| **Décideur** | Le lead dev |
| **Statut** | Stack validée par le lead : Astro et Preact. Le reste est à valider en revue |
| **Documents liés** | [PRD.md](PRD.md) pour le produit, [DESIGN.md](DESIGN.md) pour l'interface |

## 1. L'essentiel

Un **site statique** dont le contenu vit dans Git, est validé au build, puis servi par un réseau de diffusion. Un seul petit service serveur reçoit les signalements et compte les clics vers les sites officiels.

**Pourquoi c'est la bonne réponse :** le produit se lit beaucoup et s'écrit peu. Quelques fiches changent chaque semaine, sous relecture humaine. Une base de données de contenu et un serveur d'application ajouteraient du coût, des pannes et une surface d'attaque, sans rien apporter à l'utilisateur.

**Ce que « niveau entreprise » veut dire ici :** des règles vérifiées par des machines, des déploiements réversibles, une sécurité par défaut, des décisions écrites. Pas davantage de serveurs.

## 2. Objectifs de qualité

| Priorité | Qualité | Objectif mesurable | Contrôle |
|---|---|---|---|
| 1 | **Exactitude** | Aucune règle « Vérifié » sans source officielle ni date | Le build échoue |
| 2 | **Fraîcheur** | Une vérification de plus de 90 jours n'apparaît jamais comme « Vérifié » | Build quotidien et contrôle dans le navigateur |
| 3 | **Rapidité** | LCP sous 2,5 s en 4G, moins de 100 Ko de JavaScript compressé | Seuil bloquant en CI |
| 4 | **Accessibilité** | WCAG 2.2 AA, fiches lisibles sans JavaScript | axe et Playwright en CI |
| 5 | **Disponibilité** | 99,9 % par mois, retour arrière en moins de 5 minutes | Sonde externe, exercice de retour arrière |
| 6 | **Maintenabilité** | Un nouveau pays s'ajoute sans toucher au code | Un fichier JSON par pays |
| 7 | **Coût** | 0 € par mois, hors nom de domaine | Revue mensuelle |

En cas de conflit, la priorité la plus haute gagne.

## 3. Vue d'ensemble

```mermaid
flowchart LR
  subgraph Git["Dépôt Git"]
    F["Fiches vérifiées<br/>un JSON par pays"]
    W["Import Wikipédia<br/>régimes de visa"]
    C["Code"]
  end
  subgraph CI["GitHub Actions"]
    V["Validation et tests"] --> B["Build Astro"]
  end
  subgraph CF["Cloudflare"]
    S["Pages statiques"]
    A["Worker /api"]
    D[("D1")]
  end
  F --> V
  W --> V
  C --> V
  B --> S
  B --> A
  U["Visiteur"] -->|lit| S
  U -->|signale, clique| A
  A --> D
  R["Contrôle hebdomadaire<br/>des sources"] -->|ouvre un ticket| Git
```

Si le Worker ou D1 tombe, tout le site reste lisible. Seul l'envoi d'un signalement échoue, et l'écran prévu dans les maquettes conserve le message.

## 4. La stack

Versions relevées sur le registre npm le 30 décembre 2026. Le fichier de verrouillage fait foi ensuite.

| Rôle | Choix | Version | Raison |
|---|---|---|---|
| Exécution | Node.js LTS | 24 | Déjà installé sur ta machine, compatible avec toute la stack |
| Paquets | pnpm | 12 | Strict sur les dépendances, rapide |
| Site | Astro, sortie statique | 7.5 | HTML d'abord, JavaScript uniquement où il sert |
| Langage | TypeScript, mode strict | **6.0** | La version 7 n'est pas encore acceptée par `@astrojs/check` ni `typescript-eslint` |
| Interactions | Scripts TypeScript, puis Preact si un écran le demande | 11 | Même écriture que React, beaucoup plus léger. Pas encore installé |
| Styles | Tailwind CSS et variables CSS | 4.3 | Les variables de DESIGN.md deviennent la seule source |
| Validation | Zod, installé directement | 4.6, même version majeure que celle d'Astro | Un schéma unique pour le build, l'éditeur et l'API |
| Carte | d3-geo, topojson-client et world-atlas | 3.1, 3.1 et 2.0 | SVG calculé au build, aucune clé d'API. topojson-client lit et fusionne les tracés de world-atlas |
| Gestes de la carte | d3-zoom, d3-selection et d3-transition | 3.0 | Doigts, souris et molette sans moteur de carte |
| Police | Overpass, hébergée sur le site | 6 (Fontsource) | Aucun appel à Google |
| Hors ligne | `@vite-pwa/astro` | 2.0 | Fiches déjà ouvertes consultables |
| Tests | Vitest, Playwright, axe | 5.1, 1.66, 4.14 | Règles, parcours, accessibilité |
| Qualité | ESLint, Prettier, Knip | 10, 3, 6 | Erreurs, format, code mort |
| Hébergement | Cloudflare Workers et fichiers statiques | Wrangler 4 | Fichiers statiques gratuits et illimités |
| Données dynamiques | Cloudflare D1 | | Signalements et compteurs seulement |
| Anti-robots | Cloudflare Turnstile | | Offre gratuite, moins intrusif qu'un CAPTCHA classique |
| Audience | Compteur du site dans D1 | | Visites et clics comparables, aucun script d'un autre site. Les visites depuis Google viendront de Search Console |
| CI/CD | GitHub Actions | | Au plus près du code |

**Écarts avec le PRD initial :** Preact remplace React pour tenir le budget de 100 Ko. Workers remplace Pages, car le site et l'API se déploient ensemble.

## 5. Organisation du code

Un seul paquet. Un monorepo n'a pas d'intérêt pour un site et une API de deux routes.

```
.
├── data/
│   ├── countries/         Fiches vérifiées, un JSON par pays (ma.json, tr.json…)
│   ├── import/            Instantané Wikipédia, généré, jamais édité à la main
│   ├── reference.json     Nom, adresse, région, synonymes et tracé de chaque pays
│   └── territories.json   Affichage des territoires contestés
├── src/
│   ├── domain/            Règles métier pures : niveau, confiance, recherche
│   ├── content/           Chargement, fusion et validation des données
│   ├── components/        Composants Astro, sans JavaScript client
│   ├── islands/           Code du navigateur : fraîcheur, recherche et filtres, retour à la liste, carte, cases à cocher, partage
│   ├── pages/             Routes
│   ├── styles/            Variables et styles globaux
│   └── worker/            API : signalements, clics, purge
├── scripts/               Import, contrôle des sources
├── migrations/            Schéma D1
├── tests/                 Parcours Playwright (tests unitaires à côté du code)
├── docs/adr/              Décisions d'architecture
└── CLAUDE.md              Règles de travail pour Claude Code
```

### Sens des dépendances
```
pages → components, islands → content → domain
worker ───────────────────→ content → domain
scripts ──────────────────→ content → domain
```
- `scripts` tourne dans Node, hors du site. Il n'importe que des types de `src/`.
- `domain` n'importe rien d'autre : ni Astro, ni Preact, ni Cloudflare. Il se teste en quelques millisecondes.
- `worker` lit `content` pour valider un signalement avec Zod. Le formulaire, lui, n'utilise que les contrôles du navigateur : Zod ne tiendrait pas dans ses 15 Ko. La longueur maximale, commune aux deux, est dans `domain`.
- Une règle ESLint bloque tout import dans le mauvais sens.

### Langue
Le code est en anglais : noms, fichiers, dossiers, scripts, champs et valeurs JSON, commentaires, tests et commits. Restent en français les textes affichés, les adresses des pages (`/pays/maroc`), le contenu des fiches et les documents.

| Terme du PRD | Dans le code |
|---|---|
| Fiche | `CountrySheet` |
| Régime | `regime` : `visa_free`, `visa_on_arrival`, `online_authorization`, `e_visa`, `embassy_visa`, `entry_refused` |
| Niveau | `level` : `easy`, `simple`, `needs_preparation`, `difficult`, `impossible` |
| Confiance | `confidence` : `verified`, `to_confirm`, `unverified` |
| Démarches | `steps` |
| Signalement | `report` |
| Visite d'une fiche | `visit` |
| Clic vers un site officiel | `outbound_click` |

## 6. Les données

### Origine et licence

| Couche | Source | Licence | Affichage |
|---|---|---|---|
| **Fiches vérifiées** | Sites officiels, lus un par un | Textes rédigés par nous, sources citées | « Vérifié » ou « À confirmer » |
| **Import** | [Wikipédia, exigences de visa pour les Sénégalais](https://en.wikipedia.org/wiki/Visa_requirements_for_Senegalese_citizens) | CC BY-SA 4.0 | « Non vérifié », avec lien, version et licence |

**La base `passport-index-data` est écartée.** Son dépôt précise que la licence MIT couvre le code, **pas les données**, extraites du site Passport Index. Un autre jeu connu, `ilyankou/passport-index-dataset`, a la même origine. Le risque juridique est inutile, car Wikipédia donne le régime de chaque pays avec une licence claire.

**Règles pour respecter CC BY-SA :**
- L'import reste dans son dossier, avec sa licence et le numéro de version de la page.
- Une fiche vérifiée part des sources officielles. Elle ne recopie pas les remarques de Wikipédia.
- Toute page issue de l'import affiche l'attribution et signale les modifications.
- Point à faire confirmer par un juriste avant de tirer un revenu du site.

La page Wikipédia sert à remplir la carte, jamais à vérifier une règle.

### Import de Wikipédia
`pnpm import:wikipedia` télécharge la page et réécrit `data/import/wikipedia.json`. La commande se lance à la main, et le lead relit les changements dans Git.

- Seuls le régime et la durée de séjour sont repris.
- Quand un pays propose un e-visa et un visa à l'arrivée, l'import garde l'e-visa : une donnée non vérifiée ne doit pas promettre plus facile que la réalité.
- Un texte inconnu, ou accompagné d'un autre texte, n'est jamais deviné : il devient une anomalie, avec sa raison. Si la colonne des durées disparaît, l'import s'arrête sans rien écrire. Les tests exigent que chaque pays du référentiel ait un régime ou une anomalie.

### Référentiel et territoires
`data/reference.json` contient 196 pays : les 192 autres membres de l'ONU, le Vatican, la Palestine, le Kosovo et Taïwan. Le Sénégal n'y figure pas.

| Cas | Traitement |
|---|---|
| Palestine, Kosovo, Taïwan | Des entrées comme les autres, sans commentaire sur leur statut |
| Sahara occidental | Zone neutre sur la carte, « Statut contesté », sans page ni règle |
| Crimée | Dessinée en Ukraine, comme pour l'ONU |
| Golan | Dessiné en Syrie, comme pour l'ONU |
| Gaza | Dessinée avec la Palestine : elle manque aux tracés d'origine |
| Abkhazie, Ossétie du Sud, Transnistrie, Somaliland, Chypre du Nord | Aucune entrée. Sur la carte, rattachés à la Géorgie, à la Moldavie, à la Somalie et à Chypre |
| Territoires dépendants, comme Hong Kong ou La Réunion | Hors du MVP, listés dans les anomalies de l'import. Ceux que le fond dessine à part sont neutres, comme le Groenland, la Nouvelle-Calédonie et la Guyane |

Le fond de Natural Earth montre qui contrôle le terrain. `src/content/country-outlines.ts` le corrige au build, et ses tests contrôlent un point dans chaque zone. Le champ `outlineId` du référentiel relie chaque pays à son tracé par son numéro ISO. Le Kosovo n'en a pas : il est relié par son nom.

### Contrat d'une fiche
Le schéma Zod `CountrySheet` est dans [`src/content/schema.ts`](../src/content/schema.ts). Astro l'applique à chaque fichier de `data/countries/`, déclaré dans [`src/content.config.ts`](../src/content.config.ts) : une fiche invalide fait échouer le build.

- Une fiche exige au moins une source officielle, et chaque adresse est en HTTPS.
- Toutes les sources d'une fiche sont lues le jour de `verifiedOn`. Pour changer cette date, il faut donc toutes les relire.
- `summary` est la phrase du bandeau. Sans fiche, elle est déduite du régime.
- « Ouvrir le site officiel » mène au lien de la première démarche qui en a un, sinon à la première source officielle.
- Une démarche ou un document a un `title`, et si besoin un `detail` et un `url`. Une case cochée est retenue par ce titre, unique dans sa liste : le changer la décoche chez les visiteurs.
- La durée de validité du passeport s'écrit dans le document « Passeport », pas dans un champ à part.
- `durationText` reprend la source et s'affiche. `durationDays` ne sert qu'au filtre de durée : un mois y compte pour 30 jours.
- Le fichier porte le code du pays en minuscules : `gb.json` pour `GB`.
- `null` signifie « la source ne le dit pas ». L'interface affiche « Non précisé ».
- `toConfirm` contient la raison et non plus un simple oui ou non : on ne peut pas douter sans expliquer.
- Le nom, la région, l'adresse et les synonymes d'un pays sont dans un référentiel commun, pour ne pas les répéter.
- Une date dans le futur, un champ manquant, un champ en trop ou un code absent du référentiel font échouer le build.

### Règles calculées, jamais stockées
**Niveau :** déduit du régime, dans [`src/domain/level.ts`](../src/domain/level.ts).

**Confiance :** calculée dans [`src/domain/confidence.ts`](../src/domain/confidence.ts).

| Situation | Résultat |
|---|---|
| Aucune fiche | `unverified` |
| Vérifiée depuis 0 à 90 jours inclus, et `toConfirm` vaut `null` | `verified` |
| Tout le reste, y compris une date illisible ou future | `to_confirm` |

La date du jour et `verifiedOn` sont des dates **UTC**, donc l'heure de Dakar, au build comme dans le navigateur. Avec la date locale du visiteur, une fiche du jour pourrait sembler datée du lendemain.

**Le piège du site statique :** une page construite aujourd'hui afficherait encore « Vérifié » dans six mois. Deux protections :
1. Un court script compare la date dans le navigateur et déclasse la fiche, sans nouveau build : [`src/islands/outdated-sheet.ts`](../src/islands/outdated-sheet.ts). Il ne peut jamais rendre une fiche « Vérifié ».
2. À partir du lancement, un build automatique chaque jour recalcule la confiance, pour les moteurs de recherche et les visiteurs sans JavaScript.

### Cycle de vie d'une règle
1. Claude Code lit la source officielle et propose une modification du JSON.
2. La CI valide le format, les dates et les liens.
3. Le lead ouvre la source, compare, puis fusionne. **C'est le seul contrôle de fond : aucune machine ne le remplace.**
4. Le site se met à jour en quelques minutes. L'historique Git garde qui a changé quoi, et quand.

### Contrôle hebdomadaire des sources
Un script vérifie chaque lien et cherche les fiches de plus de 75 jours, puis met à jour un seul ticket GitHub.

Trois résultats distincts : **accessible**, **introuvable**, **accès refusé au robot**. Plusieurs sites officiels bloquent les programmes : c'est arrivé pour le Maroc, Chypre et l'Albanie pendant le prototype. Un refus demande une vérification manuelle et ne dégrade pas la fiche.

## 7. Rendu et performance

| Page | Rendu | JavaScript visé (compressé) |
|---|---|---|
| Accueil | Liste et carte en HTML et SVG, puis recherche et filtres | 40 Ko |
| Fiche pays | HTML complet | 10 Ko |
| Pages thématiques | HTML complet | 10 Ko |
| Signalement | HTML, puis envoi | 15 Ko, hors Turnstile |

- **Carte :** le SVG est calculé au build. Il ajoute environ 20 Ko compressés à l'accueil, limité à 45 Ko en tout par un test. Chaque point y est écrit par rapport au précédent : les mêmes tracés pèsent plus du double avec les coordonnées de `d3-geo`. `d3-geo` n'est jamais envoyé au navigateur. Les silhouettes de la liste réutilisent ces tracés par `<use>`.
- **Gestes de la carte :** `d3-zoom` calcule le déplacement et le zoom, et la carte bouge d'un seul bloc. Les noms ne sont replacés que si le zoom change. Le script de l'accueil pèse environ 22 Ko, limité à 40 Ko par un test.
- **Recherche :** environ 200 pays tiennent en mémoire. Une comparaison sans accents suffit, sans bibliothèque ni serveur.
- **Filtres :** leur état vit dans l'URL. Une adresse partagée rouvre donc la même liste. Sur une fiche, un petit script redonne cette adresse aux liens vers la liste.
- **Turnstile** ne se charge que sur la page de signalement, quand le visiteur entre dans le champ : environ 29 Ko compressés.
- **Cache :** une heure pour les fichiers dont le nom contient une empreinte, revalidation à chaque visite pour le HTML. Pas un an : `_headers` applique aussi la durée aux erreurs 404, qu'un navigateur garderait après un déploiement. À revoir au lot 3, quand un Worker pourra les exclure.
- **Images de partage :** une par pays, dessinée au build par `sharp` avec la police de `src/assets/overpass/`, environ 13 Ko chacune. Une messagerie a besoin de leur adresse complète : elle part du réglage `site` de `astro.config.mjs`, provisoire jusqu'au choix du domaine.

## 8. L'API

Le Worker ne répond qu'à `/api/*`. Les pages passent directement par les fichiers statiques, sans consommer le quota gratuit de 100 000 requêtes par jour.

| Route | Rôle | Réponse |
|---|---|---|
| `POST /api/reports` | Enregistre un problème | `201`, ou `400`, `403`, `429`, `503` |
| `POST /api/events` | Compte une visite de fiche, ou son premier clic vers un site officiel | `204`, toujours |
| Tâche quotidienne, 02 h 15 UTC | Supprime les signalements de 90 jours | |

Les tables sont dans [`migrations/`](../migrations/), une migration numérotée par changement. `deploy.yml` applique les migrations avant de déployer.

**Un signalement est refusé** s'il est invalide (`400`), au-delà de 5 envois par minute depuis la même connexion (`429`), si Turnstile y voit un robot (`403`), ou au-delà de 200 par jour en tout (`429`). `503` veut dire que Turnstile ou la base ne répond pas : le visiteur n'y est pour rien.

**Une visite** est une fiche ouverte. Un rechargement ou un retour sur la même page n'en ajoute pas, et plusieurs clics officiels comptent pour un : la marque reste dans l'historique de l'onglet. La base garde deux totaux par pays et par jour, sans limite de durée. Au-delà de 30 événements par minute depuis la même connexion, rien n'est compté : une seule connexion ne peut pas épuiser les 100 000 écritures gratuites par jour, que les signalements partagent. Le lead lit les totaux avec `pnpm stats`.

- Le Worker revérifie tout avec Zod, et retire du message les caractères invisibles.
- Erreurs au format `application/problem+json`, sans détail interne.
- Un signalement ne modifie jamais une fiche.
- Le lead lit les signalements avec `pnpm reports`. Une interface d'administration viendrait avec un vrai volume.

## 9. Sécurité et vie privée

| Risque | Protection |
|---|---|
| Fausse règle publiée | Relecture du lead, source obligatoire, historique Git |
| Script injecté dans une page | CSP stricte dans `public/_headers`, aucun style ni script en ligne, aucun HTML brut depuis les données |
| Envois automatiques | Turnstile vérifié côté serveur, limite de débit, taille maximale |
| Injection SQL | Requêtes préparées uniquement |
| Dépendance compromise | Versions verrouillées, délai avant adoption d'une nouvelle version, scripts d'installation bloqués par défaut |
| Fuite d'un secret | Aucun secret dans Git, jeton Cloudflare limité à ce projet, analyse à chaque push |
| Actions GitHub détournées | Actions fixées par empreinte, droits en lecture par défaut |
| Lien officiel remplacé par un site malveillant | HTTPS exigé, domaine affiché, contrôle hebdomadaire |

**En-têtes :** `Content-Security-Policy`, `Strict-Transport-Security`, `X-Content-Type-Options`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy` minimale. Ils sont dans [`public/_headers`](../public/_headers). Toutes les pages peuvent appeler notre API, et rien d'autre. Seules les pages `/signaler/` autorisent aussi `challenges.cloudflare.com`, pour Turnstile. Les tests de navigateur tournent sur `wrangler dev`, qui les applique comme Cloudflare.

**Données personnelles :**
- Aucune donnée personnelle n'est demandée. Un signalement contient un pays, un message et un jour. Il est supprimé après 90 jours, puis disparaît des sauvegardes de Cloudflare 7 jours plus tard.
- La base est dans l'Union européenne : D1 ne propose aucun lieu en Afrique.
- Les visites et les clics sont des totaux anonymes : ni cookie, ni identifiant.
- L'adresse IP sert à limiter les envois. Elle n'est ni enregistrée ni écrite dans nos journaux. Les journaux de Cloudflare (`observability`) restent coupés, car ils gardent des détails de chaque requête.
- Les cases cochées restent dans le navigateur, une entrée `localStorage` par pays.
- La politique de confidentialité cite Cloudflare comme sous-traitant.
- Le formulaire rappelle de n'écrire ni nom ni numéro de passeport.

## 10. Tests

| Niveau | Outil | Ce qu'il protège |
|---|---|---|
| Types et style | TypeScript, ESLint, Prettier | Erreurs évidentes, sens des dépendances |
| Données | Zod | Chaque fiche, à chaque build |
| Unitaires | Vitest | Niveau, confiance, recherche, filtres, dates limites |
| API | Vitest avec la vraie table dans SQLite, puis Playwright sur le Worker local | Validation, quotas, purge |
| Parcours | Playwright | Chercher, filtrer, ouvrir une fiche, signaler, hors ligne |
| Accessibilité | axe, puis test manuel au lecteur d'écran | WCAG, dans les deux thèmes |
| Performance | Lighthouse et poids des fichiers | Budgets de la section 7 |

- **Couverture :** 95 % sur `domain`. Aucun objectif global, qui pousserait à écrire des tests inutiles.
- **Cas limites obligatoires :** 90 et 91 jours, durée inconnue, pays sans fiche, recherche avec accents et apostrophes.
- Un bug corrigé s'accompagne d'un test qui échouait avant.

## 11. Livraison

### Environnements
| Environnement | Déclencheur | Données |
|---|---|---|
| Local | `pnpm dev` | D1 locale |
| Préversion | Chaque pull request, à partir du ticket 16 | D1 de test, non indexée par Google |
| Production | Validation manuelle du lead après fusion | D1 de production |

Exception, à partir du lancement : le build quotidien se déploie seul, car il ne change que l'état de confiance. Il repart de la dernière version déjà en production, jamais de `main`, et échoue s'il ne la trouve pas.

### Contrôles bloquants
```
installation verrouillée → types, style, tests unitaires → build et données
→ parcours, accessibilité → budgets → préversion (ticket 16) → revue → production
```
Objectif : moins de 8 minutes.

- **Branche principale toujours déployable**, branches courtes, un ticket par pull request, messages au format Conventional Commits.
- **Déploiement :** le lead lance `deploy.yml` à la main dans GitHub. Seul un commit de `main` dont le contrôle `verify` a réussi est accepté, et chaque version en ligne porte le numéro de son commit.
- **Retour arrière :** relancer `deploy.yml` avec le numéro d'un ancien commit. Si GitHub est en panne ou si un déploiement reste bloqué : dans Cloudflare, onglet « Deployments » du Worker, ou `wrangler rollback`. À tester avant le lancement, pas le jour d'une panne.
- **Accès privé :** Cloudflare Access protège tous les Workers du compte jusqu'au lancement.
- **Migrations D1 :** toujours compatibles avec la version précédente du code, pour que le retour arrière reste possible.
- **Mises à jour :** une pull request groupée par semaine, les correctifs de sécurité sans attendre.

> Les branches protégées exigent GitHub Pro sur un dépôt privé. Avec un compte gratuit : dépôt public, ou protection remplacée par la discipline et l'approbation manuelle du déploiement.

### Obligatoire avant le lancement
Le détail est dans les tickets 16 et 26 à 29 de la section 17.
- Build quotidien, reporté le 31 décembre 2026 : tant que le site est privé, le script du navigateur suffit.
- Préversions et test avec 5 personnes, reportés du lot 2 le 1er janvier 2027. Le mode hors ligne, reporté aussi, reste facultatif.
- Mesures Lighthouse et vitesse de chargement, sections 7 et 10 : aujourd'hui, seul le poids des fichiers est contrôlé.
- Essai sur un iPhone et avec un lecteur d'écran : les tests automatiques n'utilisent que Chromium.
- Nom de domaine et sonde de disponibilité.
- Retrait de Cloudflare Access et de `X-Robots-Tag: noindex` dans `public/_headers`, en dernier.

## 12. Exploitation

| Signal | Alerte | Réaction |
|---|---|---|
| Site indisponible | 2 échecs consécutifs de la sonde | Retour arrière |
| Build quotidien en échec | Immédiate | Corriger dans la journée |
| Erreurs de l'API | Plus de 1 % sur une heure | Lire les journaux |
| Fiche de plus de 75 jours | Ticket hebdomadaire | Revérifier la source |
| Quota gratuit à 70 % | Contrôle mensuel | Optimiser ou changer d'offre |

- Journaux structurés, sans le texte des signalements.
- **Perte de données :** le contenu est dans Git, donc reconstructible. La perte des signalements est acceptable.
- Un guide d'une page par incident dans `docs/`, écrit au premier incident ou avant le lancement pour le retour arrière.

## 13. Décisions

| # | Décision | Alternative écartée | Quand la revoir |
|---|---|---|---|
| 1 | Site statique | Rendu serveur | Contenu propre à chaque utilisateur |
| 2 | Astro | Next.js : plus de JavaScript pour un site de contenu | Le produit devient une application |
| 3 | Preact | React : plus lourd | Besoin d'une bibliothèque incompatible |
| 4 | Contenu dans Git | CMS ou base : moins de contrôle, plus de coût | Un rédacteur non technique rejoint le projet |
| 5 | Import depuis Wikipédia | Passport Index : droits non garantis | Accord écrit ou source ouverte officielle |
| 6 | Cloudflare Workers | Vercel, Netlify | Limites ou conditions modifiées |
| 7 | TypeScript 6.0 | Version 7 | `@astrojs/check` et `typescript-eslint` l'acceptent |
| 8 | Un seul paquet | Monorepo | Un deuxième produit partage le domaine |
| 9 | Carte SVG au build | Mapbox, MapLibre : clé ou poids | Zoom à l'échelle d'une ville |
| 10 | Recherche sans Preact : un script masque et trie les lignes déjà dans la page | Composant Preact : deux versions de chaque ligne, CSP à adapter | Ticket 13, aperçu sur la carte |

Chaque décision validée devient un fichier court dans `docs/adr/` : contexte, choix, conséquences.

### Garder la porte ouverte vers Next.js
Astro sait aussi faire du rendu serveur, page par page. Des comptes ou des paiements n'imposent donc pas de migrer. Une migration se justifierait si le site devenait surtout une application interactive. Pour qu'elle reste abordable :
1. **Aucune règle métier dans un fichier `.astro`.** Il affiche, il ne décide pas.
2. **Hooks classiques dans Preact** (`useState`, `useEffect`). Pas de signals.
3. **Zod importé depuis `zod`**, pas depuis Astro.
4. **Adresses stables**, comme `/pays/maroc`.

### Volontairement exclu
Microservices, Kubernetes, GraphQL, CMS, comptes utilisateur, cache applicatif, multi-région géré à la main et indicateurs de fonctionnalité. Chacun résout un problème que le produit n'a pas.

### Évolutions prévues sans refonte
- **Autre passeport :** ajouter `passport` à la clé d'une fiche, et un niveau dans l'adresse.
- **Titre de séjour :** un tableau d'exceptions par fiche, évalué dans `domain`.
- **Wolof et anglais :** les textes d'interface sont regroupés dès le départ. La traduction des fiches sera une décision à part.

## 14. Travailler avec Claude Code

`CLAUDE.md` tient en une page : commandes, sens des dépendances, règles de données, liens vers les trois documents.

- Un plan avant chaque ticket, validé par le lead.
- `pnpm verify` lance localement les mêmes contrôles rapides que la CI. Rien n'est « terminé » tant qu'il échoue.
- Interdit sans accord : nouvelle dépendance, migration, déploiement en production, affaiblissement d'un test ou d'un budget.
- Une règle de visa sans URL réellement lue est refusée, même si elle semble exacte.

## 15. Lot 1 : le socle

| # | Ticket | Terminé quand |
|---|---|---|
| 1 | Projet, TypeScript strict, qualité, `CLAUDE.md` | `pnpm verify` passe sur un projet vide |
| 2 | CI et contrôles bloquants | Une erreur volontaire bloque la fusion |
| 3 | Domaine : niveau, confiance, recherche | Cas limites couverts |
| 4 | Schémas et deux fiches réelles : Royaume-Uni, Cap-Vert | Une fiche invalide fait échouer le build |
| 5 | Import Wikipédia, attribution, référentiel des pays | Chaque pays a un régime ou une anomalie listée |
| 6 | Variables de design, composants de base, deux thèmes | Conformes à DESIGN.md |
| 7 | Page pays statique | Lisible sans JavaScript, axe sans erreur. À 360 px, aucun mot coupé dans les chiffres clés, et aucun tampon rogné avec un texte à 200 % |
| 8 | Déploiement privé et retour arrière, script qui déclasse une fiche ancienne | Retour arrière chronométré sous 5 minutes, fiche de 91 jours déclassée sans nouveau build |

Les tickets 1 à 3 se suivent. Ensuite, 4 et 5 d'un côté, 6 de l'autre, puis 7 et 8. La carte, la recherche, les filtres, les cases à cocher mémorisées et le mode hors ligne appartiennent au lot 2, le partage et l'API au lot 3.

## 16. Lot 2 : l'expérience

Validé par le lead le 1er janvier 2027, sans les tickets 15 et 16, reportés avant le lancement (section 11).

| # | Ticket | Terminé quand |
|---|---|---|
| 9 | Accueil : liste des pays avec niveau et état de confiance | Lisible sans JavaScript, une fiche de 91 jours est déclassée aussi dans la liste |
| 10 | Recherche | « cote » trouve la Côte d'Ivoire, « Dubaï » les Émirats, tout se fait au clavier |
| 11 | Filtres : niveau, région, durée, fiches vérifiées. Lien « Retour à la liste » sur les fiches | Recherche et filtres gardés dans l'adresse, et retrouvés par « Retour à la liste ». Aucun résultat jamais sans solution proposée |
| 12 | Carte dessinée au build, avec légende | Couleurs et symboles par niveau, territoires contestés conformes à la section 6, liste affichée si la carte manque |
| 13a | Nouvelle mise en page : carte en plein écran, liste en panneau ou en deux colonnes, filtres en fenêtre | Silhouettes sans tracé envoyé deux fois, liste complète sans JavaScript |
| 13b | Carte interactive : déplacement, zoom, aperçu d'un pays, liée aux filtres | Utilisable au doigt et au clavier, accueil sous 40 Ko de JavaScript |
| 14 | Démarches à cocher | Cases gardées sur l'appareil, fiche lisible sans JavaScript |
| 15, reporté | Mode hors ligne | Une fiche déjà ouverte se relit sans réseau, sa fraîcheur reste contrôlée |
| 16, reporté | Préversion par pull request, puis test avec 5 personnes | Chaque pull request a son adresse privée, les retours sont triés en tickets |

La suite de ces deux tickets est dans la section 17.

**À prévoir :**
- **Si Preact est utilisé :** les composants interactifs d'Astro ajoutent du code dans la page, que la CSP bloque. Régler ce point sans affaiblir la CSP.
- **Ticket 16 :** autoriser les adresses e-mail des 5 personnes dans Cloudflare Access.

## 17. Lot 3 : contenu et lancement

### Les fiches
| # | Pays |
|---|---|
| 17 | Turquie, Émirats arabes unis, Maroc, France, Côte d'Ivoire |
| 18 | Espagne, Italie, États-Unis, Canada, Arabie saoudite |
| 19 | Gambie, Mauritanie, Mali, Guinée, Guinée-Bissau |
| 20 | Ghana, Tunisie, Égypte, Rwanda, Kenya |
| 21 | Afrique du Sud, Brésil, Chine |

Terminé quand chaque règle vient d'une page officielle lue, et que le lead a comparé chaque fiche à sa source. Si un site est inaccessible, la fiche reste « À confirmer » ou « Non vérifié ».

### Les fonctions
| # | Ticket | Terminé quand |
|---|---|---|
| 22 | Partage | Partage natif sur mobile, lien copié sur ordinateur, aperçu WhatsApp avec le pays, le niveau et la durée |
| 23a | API de signalement : Worker, D1, Turnstile | Envois automatiques refusés, message supprimé après 90 jours |
| 23b | Formulaire de signalement | Accessible depuis chaque fiche, un seul champ, message conservé si l'envoi échoue |
| 24 | Mesure : clics vers les sites officiels et visites | Comptage par pays et par jour, sans donnée personnelle |
| 25 | Référencement | Titres, pages `/sans-visa`, `/visa-a-l-arrivee` et `/e-visa`, plan du site, données structurées |

### Le lancement
| # | Ticket | Terminé quand |
|---|---|---|
| 26 | Mentions légales, confidentialité, avertissement | Textes validés par le lead |
| 27 | Qualité : Lighthouse, vitesse, iPhone, lecteur d'écran | Objectifs du PRD atteints et contrôlés en CI |
| 28 | Exploitation : build quotidien, sonde, alerte sur les quotas de Cloudflare, contrôle hebdomadaire des sources | Chaque alerte a été testée une fois |
| 16 | Préversions et test avec 5 personnes | Retours triés en tickets |
| 15 | Mode hors ligne, facultatif | Une fiche déjà ouverte se relit sans réseau |
| 29 | Ouverture publique | Domaine branché et inscrit dans `site`, aperçu vérifié dans WhatsApp, puis Access et `noindex` retirés |

**Ordre**, revu par le lead le 1er janvier 2027 :
1. Application : 22, 23a, 23b, 24, 25.
2. Préparation : 26, 27, 28.
3. Contenu : 17 à 21, d'un bloc et le plus tard possible, car une fiche expire au bout de 90 jours.
4. Lancement : 16, puis 29. Le 15 reste facultatif.

**À prévoir :**
- **Domaine :** à choisir avant le ticket 25. Jusque-là, l'adresse du site tient dans un seul réglage.
- **Maroc, à vérifier en premier :** l'import de Wikipédia dit « sans visa », mais la presse signale une autorisation électronique pour les Sénégalais depuis septembre 2025. À trancher avec une page officielle.
- **Turquie :** visa en ambassade, mais e-visa possible avec un visa ou un titre de séjour Schengen, américain, britannique ou irlandais. Un bon essai pour le modèle de fiche.
- **Sites officiels fermés aux programmes :** le lead ouvre la page et en copie le texte. C'est le cas du Maroc et de France-Visas.

## 18. À trancher par le lead

1. **Dépôt public ou privé :** tranché le 31 décembre 2026, dépôt public. La protection des branches est donc gratuite.
2. **Compte Cloudflare :** à créer par toi, avec un jeton limité à ce projet.
3. **Territoires contestés :** tranché le 31 décembre 2026, voir la section 6.
4. **Nom de domaine :** à choisir avant le ticket 25, après vérification de la marque à l'INPI et à l'OAPI.

## Sources

[Limites de Cloudflare Workers](https://developers.cloudflare.com/workers/platform/limits/) · [Fichiers statiques sur Workers](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/) · [Offre D1](https://developers.cloudflare.com/d1/platform/pricing/) · [Offre Turnstile](https://developers.cloudflare.com/turnstile/plans/) · [Cloudflare Web Analytics](https://www.cloudflare.com/web-analytics/) · [Installation d'Astro](https://docs.astro.build/en/install-and-setup/) · [Collections de contenu Astro](https://docs.astro.build/en/guides/content-collections/) · [Branches protégées GitHub](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches) · [Licence de passport-index-data](https://github.com/imorte/passport-index-data)
