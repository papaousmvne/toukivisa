# PRD : Toukivisa

| | |
|---|---|
| **Nom** | Toukivisa, choisi le 30 décembre 2026 |
| **Version** | 0.1, 30 décembre 2026 |
| **Lead dev et décideur** | Toi |
| **Exécution** | Claude Code, sous ta revue |
| **Statut** | À valider |

## 1. En bref

Un site gratuit, en français, qui répond en moins de 10 secondes à la question : **« Avec mon passeport sénégalais, puis-je aller dans ce pays, et que dois-je préparer ? »**

L'utilisateur cherche un pays ou explore une carte. Il voit un niveau de facilité, puis une fiche avec les démarches, les coûts, les délais et la source officielle.

**Ce qui nous distingue :** des conditions pratiques, en français, avec pour chaque règle une source et une date de vérification. Visalogy, Wikipédia et au-senegal.com listent déjà les pays sans visa. On gagne sur la préparation du voyage et la confiance, pas sur la liste.

## 2. Problème

- L'information est dispersée entre ambassades, blogs et forums, souvent en anglais.
- Les sites se contredisent et indiquent rarement la date de leur vérification.
- « Visa requis » ne dit pas si la démarche prend 10 minutes en ligne ou deux mois en ambassade.
- Une erreur coûte un billet, ou un refus à l'embarquement.

## 3. Utilisateurs

| Profil | Question principale | Contexte |
|---|---|---|
| **Awa, Dakar** | « Où partir une semaine sans visa ? » | Téléphone Android, données mobiles limitées |
| **Moussa, Milan** | « Puis-je aller en Turquie, et que dois-je fournir ? » | Compare plusieurs pays, cherche vite |
| **Fatou, commerçante** | « Combien coûte le visa pour Dubaï, et sous quel délai ? » | Veut un chiffre, un délai et un lien officiel |

Ces profils sont des hypothèses, à valider avec 5 utilisateurs avant le lancement public.

## 4. Objectifs et mesures

| Objectif | Mesure | Cible (hypothèse) |
|---|---|---|
| Répondre vite | Temps pour trouver la règle d'un pays, en test | Moins de 10 s pour 4 personnes sur 5 |
| Être fiable | Fiches complètes avec source officielle et date | 100 % |
| Rester à jour | Fiches complètes vérifiées depuis moins de 90 jours | Au moins 90 % |
| Être trouvé | Visites mensuelles depuis Google, lues dans Google Search Console | 1 000 fin avril 2027, 10 000 fin septembre 2027 |
| Être utile | Visites de fiche avec un clic vers un site officiel | Au moins 15 % des visites de fiche |

**Seuil d'arrêt :** moins de 1 000 visites par mois fin avril, on change d'angle ou on arrête.

## 5. Périmètre

### Dans le MVP
- Passeport sénégalais **ordinaire**, séjours touristiques courts
- Tous les pays sur la carte et dans la liste, avec un niveau de facilité
- 25 fiches complètes et vérifiées
- Recherche, filtres, partage, signalement d'une erreur

### Hors du MVP
- Option « J'ai aussi un titre de séjour ou un visa » : lot 5
- Autres passeports, passeports diplomatiques et de service
- Travail, études, installation à l'étranger
- Compte utilisateur, application mobile, chatbot
- Vue vacances et partages des voyageurs : après le lancement, voir la section 13
- Réservation, dépôt de visa, conseil personnalisé
- Publicité, affiliation, dons ou paiement : **aucun revenu avant décision explicite du lead**

### Les 25 premières fiches

| Zone | Pays |
|---|---|
| Afrique de l'Ouest (8) | Gambie, Mauritanie, Mali, Guinée, Guinée-Bissau, Cap-Vert, Côte d'Ivoire, Ghana |
| Reste de l'Afrique (6) | Maroc, Tunisie, Égypte, Rwanda, Kenya, Afrique du Sud |
| Moyen-Orient et Turquie (3) | Turquie, Émirats arabes unis, Arabie saoudite |
| Europe (4) | France, Espagne, Italie, Royaume-Uni |
| Amériques et Asie (4) | États-Unis, Canada, Brésil, Chine |

Liste de départ, à ajuster selon les entretiens et les recherches des visiteurs.

## 6. Niveaux de facilité

Le niveau est **calculé** à partir du régime de visa. Il n'est jamais saisi à la main.

| Niveau | Régime | Icône | Promesse |
|---|---|---|---|
| **Facile** | Sans visa | Cercle | « Partez avec votre passeport » |
| **Simple** | Visa à l'arrivée, autorisation de voyage en ligne | Losange | « Une formalité rapide » |
| **À préparer** | E-visa | Triangle | « À demander en ligne avant de partir » |
| **Difficile** | Visa en ambassade ou consulat | Carré | « Dossier à déposer » |
| **Impossible** | Entrée refusée | Croix | « Voyage non autorisé actuellement » |

Trois niveaux de confiance, toujours visibles :

| Confiance | Condition |
|---|---|
| **Vérifié** | Source officielle lue, règle claire, 90 jours au plus |
| **À confirmer** | Source ancienne, incomplète ou contradictoire, ou vérification de plus de 90 jours |
| **Non vérifié** | Donnée issue de Wikipédia uniquement |

## 7. Fonctionnalités et critères d'acceptation

### F1. Rechercher un pays (priorité 1)
- Le champ est visible sans défiler, sur mobile comme sur ordinateur.
- Les résultats apparaissent dès la 1re lettre. Accents et casse sont ignorés : « cote » trouve « Côte d'Ivoire ».
- Les noms courants fonctionnent : « Dubaï » mène aux Émirats, « Londres » au Royaume-Uni.
- Chaque résultat affiche déjà le niveau de facilité.
- Utilisable entièrement au clavier.

### F2. Explorer la carte (priorité 1)
- Chaque pays est coloré selon son niveau, avec une légende qui sert aussi de filtre.
- Un toucher ouvre un aperçu : nom, niveau, durée, bouton « Voir les conditions ».
- Les petits pays restent accessibles par la recherche et la liste.
- La page reste complète et utilisable si la carte ne charge pas.

### F3. Filtrer la liste (priorité 1)
- Filtres : niveau, région, durée minimale, fiches vérifiées uniquement.
- Le nombre de résultats se met à jour immédiatement.
- Les filtres sont dans l'URL, donc partageables.
- Zéro résultat : on propose de retirer le filtre le plus restrictif.

### F4. Lire une fiche pays (priorité 1)
- Dans cet ordre : réponse, durée, coût, délai, démarches, documents, santé, sources.
- Une information inconnue s'affiche « Non précisé par la source ». Elle n'est jamais devinée.
- Chaque règle renvoie à sa source. La date de vérification est visible sans défiler.
- Les démarches sont une liste à cocher, mémorisée sur l'appareil.
- Une fiche non vérifiée l'annonce en haut et n'affiche que le régime de visa et la durée.

### F5. Partager (priorité 2)
- Partage natif sur mobile, copie du lien sur ordinateur.
- L'aperçu WhatsApp montre le pays, le niveau et la durée.

### F6. Signaler une erreur (priorité 2)
- Accessible depuis chaque fiche, avec un seul champ : ce qui est faux. Aucun e-mail n'est demandé, décision du lead du 1er janvier 2027.
- Aucune modification publique automatique : le lead valide.

## 8. Design et expérience

### Principes
1. **La réponse d'abord.** Le verdict se lit avant les détails.
2. **Une main, un pouce.** Actions principales en bas d'écran sur mobile.
3. **La confiance se voit.** Source et date font partie du design, pas des petites lignes.
4. **Zéro jargon.** « À demander en ligne », pas « eTA requise ».
5. **Léger.** Le site doit rester agréable sur un téléphone d'entrée de gamme.

### Direction visuelle
L'esprit d'un **bel objet de voyage** : page de passeport, tampon, signalétique d'aéroport. Contemporain et chaleureux, sans cliché touristique ni drapeau omniprésent.

| Élément | Proposition de départ |
|---|---|
| Fond | Blanc franc le jour, encre profonde `#14121A` la nuit |
| Couleur de marque | Violet tampon `#5B2A86`, sur de grands aplats |
| Facile / Simple | `#5B2A86` / `#1677A8` |
| À préparer / Difficile | `#B84F0A` / `#B01F35` |
| Impossible | `#5D5468` |
| Titres | Overpass 800, police issue de la signalétique routière |
| Texte | Overpass 400 et 600, 16 px minimum |
| Formes | Rayon de 12 px, bordures fines, ombres rares |
| Signature | Le verdict apparaît comme un tampon posé sur la fiche |

La couleur n'est jamais le seul repère : chaque niveau a aussi une icône et un libellé.

### Accueil, mobile
```
┌──────────────────────────────┐
│ Logo                    Menu │
│                              │
│ Où aller avec un passeport   │
│ sénégalais ?                 │
│ ┌──────────────────────────┐ │
│ │ Rechercher un pays       │ │
│ └──────────────────────────┘ │
│ Maroc · Turquie · Dubaï      │
│                              │
│ [        carte          ]    │
│ [                       ]    │
│                              │
│ ● Facile  ◆ Simple           │
│ ▲ À préparer  ■ Difficile    │
├──────────────────────────────┤
│   Carte    Liste    Filtres  │
└──────────────────────────────┘
```

### Fiche pays, mobile (valeurs fictives)
```
┌──────────────────────────────┐
│ ← Retour            Partager │
│ Nom du pays                  │
│ ▲ À PRÉPARER                 │
│ E-visa à demander en ligne   │
│ Vérifié le 12 janvier 2027   │
│                              │
│ Séjour    Coût      Délai    │
│ 30 jours  50 €      5 jours  │
│                              │
│ Avant de partir              │
│ ☐ Passeport valable 6 mois   │
│ ☐ Photo d'identité           │
│ ☐ Réservation d'hôtel        │
│                              │
│ Santé · Sources · Signaler   │
├──────────────────────────────┤
│  Ouvrir le site officiel  ↗  │
└──────────────────────────────┘
```

Sur ordinateur, l'accueil passe en deux colonnes : recherche et liste à gauche, carte fixe à droite. L'aperçu du pays s'ouvre sans quitter la carte.

### Détails attendus
- **États :** chargement, vide, erreur, hors ligne et donnée manquante sont dessinés pour chaque écran.
- **Mouvement :** 150 à 250 ms, utile à la compréhension, coupé si l'utilisateur préfère moins d'animations.
- **Tactile :** cibles de 44 px au minimum.
- **Accessibilité :** WCAG 2.2 niveau AA, lecteur d'écran, zoom à 200 %.
- **Thèmes :** clair et sombre, selon le réglage de l'appareil.

## 9. Données

### Origine
- **Base de départ :** [Wikipédia, exigences de visa pour les Sénégalais](https://en.wikipedia.org/wiki/Visa_requirements_for_Senegalese_citizens), licence CC BY-SA 4.0, à créditer. Elle donne le régime de visa, parfois la durée. La base `passport-index-data`, prévue au départ, est écartée : sa licence MIT ne couvre pas les données.
- **Fiches complètes :** ministères, ambassades et portails de visa officiels.
- **Fond de carte :** Natural Earth, via le paquet `world-atlas`.

### Modèle d'une fiche
```ts
type Regime = "visa_free" | "visa_on_arrival" | "online_authorization"
            | "e_visa" | "embassy_visa" | "entry_refused";

type Source = {
  title: string; url: string; publisher: string;
  official: boolean;
  pageDate: string | null;       // date shown on the page
  accessedOn: string;            // YYYY-MM-DD
};

type CountrySheet = {
  code: string;                  // ISO 3166-1 alpha-2
  name: string; slug: string; region: string;
  synonyms: string[];            // "Dubaï", "Londres"
  regime: Regime;
  durationDays: number | null;
  durationText: string | null;   // "90 jours sur 180"
  cost: { amount: number; currency: string } | null;
  processingTime: string | null;
  documents: string[];
  health: string[];
  steps: { text: string; url?: string }[];
  note: string | null;           // contradiction, caveat
  toConfirm: boolean;
  sources: Source[];
  verifiedOn: string | null;     // null = unverified
};
```

### Règles
1. `null` signifie « la source ne le dit pas ». On n'invente jamais une valeur.
2. Une fiche avec `verifiedOn` contient au moins une source officielle, sinon le build échoue.
3. Le niveau et la confiance sont calculés, jamais stockés.
4. Si deux sources officielles se contredisent, la fiche passe en « À confirmer » et l'explique.
5. Toute modification passe par Git : l'historique sert de journal des changements.

### Cycle de vérification
Lire la source, mettre à jour la fiche, valider en revue, publier. Une alerte hebdomadaire liste les fiches de plus de 75 jours et les liens cassés.

## 10. Choix techniques proposés

À valider par le lead. Le détail est dans [ARCHITECTURE.md](ARCHITECTURE.md), qui fait foi pour la technique, y compris le format des fiches.

| Sujet | Proposition | Raison |
|---|---|---|
| Framework | Astro et TypeScript | Pages statiques rapides et bien indexées, peu de JavaScript |
| Interactions | Scripts isolés, avec Preact si un écran le demande | Seules la recherche, la carte et les filtres en ont besoin |
| Styles | Tailwind CSS et variables de design | Rapide à produire, cohérent |
| Données | Un fichier JSON par pays, validé par Zod | Pas de base à maintenir, revue simple dans Git |
| Carte | SVG avec `d3-geo` | Pas de clé d'API, léger, stylable |
| Tests | Vitest, Playwright, axe | Règles, parcours, accessibilité |
| Hébergement | Cloudflare Workers et fichiers statiques | Fichiers statiques gratuits, site et API déployés ensemble |
| Statistiques | Compteur du site, sans cookie ni identifiant | Aucun script d'un autre site, pas de bandeau de consentement |

**Next.js** reste possible plus tard : ARCHITECTURE.md liste les règles qui gardent cette migration abordable.

### Exigences de qualité
- Chargement principal (LCP) sous 2,5 s sur mobile en 4G
- Moins de 100 Ko de JavaScript compressé au premier affichage
- Scores Lighthouse d'au moins 95 en accessibilité et SEO
- Les fiches se lisent sans JavaScript

## 11. Référencement et confidentialité

- Une page par pays : `/pays/maroc`, avec un titre du type « Visa Maroc pour les Sénégalais : conditions et démarches ».
- Pages thématiques : `/sans-visa`, `/visa-a-l-arrivee`, `/e-visa`.
- Les fiches **non vérifiées** ne sont pas indexées par Google.
- Données structurées, plan du site et image de partage générés au build.
- Aucun compte, aucun numéro de passeport, aucune donnée personnelle obligatoire.
- Mentions légales, politique de confidentialité et avertissement : le site informe, la décision revient aux autorités du pays et à la compagnie aérienne.

## 12. Travailler avec Claude Code

| Toi, lead dev | Claude Code |
|---|---|
| Choisis la stack, le périmètre et les priorités | Propose un plan avant chaque ticket |
| Valides le design et chaque fusion | Code, teste et documente |
| Tranches les règles ambiguës | Cherche les sources et prépare les fiches |
| Publies | Signale les doutes et les contradictions |

**Déroulé d'un ticket :** objectif et critères, plan, ta validation, branche, code et tests, ta revue, fusion.

**Règles permanentes**
- Un ticket correspond à une branche et à un changement relisible.
- Aucune règle de visa sans URL lue. Un résultat de recherche ne suffit pas.
- Aucune nouvelle dépendance sans justification.
- Aucun envoi en production sans ton accord.

**Terminé veut dire :** critères remplis, tests au vert, mobile et clavier vérifiés, deux thèmes vérifiés, états vides et d'erreur présents.

## 13. Lots et tickets

| Lot | Période | Tickets | Résultat |
|---|---|---|---|
| **0. Cadrage** | Début janvier | Valider le PRD ; vérifier la marque et réserver le domaine ; maquettes | Design validé |
| **1. Socle** | Janvier | Projet, tests et déploiement ; design system ; schéma et validation ; import de la base | Tous les pays en ligne, version privée |
| **2. Expérience** | Février | Recherche ; carte ; liste et filtres ; fiche | Parcours complet, validé le 1er janvier 2027 |
| **3. Contenu** | Février-mars | 25 fiches par groupes de 5 ; signalement ; partage ; SEO ; suivi des sources ; test avec 5 personnes | **Lancement public fin mars** |
| **4. Croissance** | Avril-septembre | Nouvelles fiches selon les recherches ; bilan fin avril | Décision de poursuivre |
| **5. Option** | Après le bilan | Titre de séjour ou visa déjà obtenu | Reprise du prototype existant |

**Premier ticket conseillé :** maquettes de l'accueil et de la fiche. Le design conditionne tout le reste.

### Après le lancement : la vue vacances
Idée du lead, notée le 31 décembre 2026. Aujourd'hui, le site répond à « où puis-je aller ? ». La vue vacances répondrait aussi à « qu'est-ce que j'y fais, et combien ça coûte ? ».

| Version | Contenu |
|---|---|
| `v0.2.0` | Lot 2 : recherche, filtres et carte |
| `v1.0.0` | Lot 3 : 25 fiches, signalement et lancement public |
| `v1.1.0` | Vue vacances sur 3 à 5 pays, écrite par le lead : lieux touristiques, activités, prix indicatifs, photos |
| `v1.2.0` | Prix partagés par les voyageurs : activités et billets d'avion (départ, destination), sans photo ni compte |
| Ensuite | Photos des voyageurs, puis comptes seulement si c'est nécessaire |

**Principes**
- **Prix datés :** afficher des prix constatés, avec le trajet et le mois, plutôt qu'une moyenne sans source.
- **Photos :** seulement celles dont le droit de publication est établi, avec leur auteur.
- **Confiance :** un partage de voyageur ne ressemble jamais à une règle de visa vérifiée.
- **Modération :** rien n'est publié sans validation du lead.

**À décider avant de commencer :** la place de cette vue par rapport aux lots 4 et 5, et les 3 à 5 premiers pays.

## 14. Risques

| Risque | Impact | Réponse |
|---|---|---|
| Règle périmée ou fausse | Voyageur bloqué | Source et date visibles, alerte à 75 jours, signalement |
| Sites officiels inaccessibles | Fiche incomplète | « À confirmer » ou « Non vérifié », jamais de supposition |
| Concurrents déjà bien référencés | Peu de trafic | Viser les questions pratiques par pays |
| Charge de mise à jour | Abandon | 25 fiches maximum tant que le cycle n'est pas tenu |
| Design trop lourd | Lent sur mobile | Budget de performance contrôlé à chaque fusion |

## 15. Décisions à prendre

1. **Domaine :** `toukivisa.com` et `toukivisa.fr` n'étaient pas enregistrés le 30 décembre 2026. Vérifier la marque à l'INPI et à l'OAPI avant de réserver.
2. **Stack :** Astro et Preact, validé le 30 décembre 2026.
3. **Direction visuelle :** passeport et signalétique (proposé), ou autre.
4. **Code :** dépôt public, validé le 31 décembre 2026.
5. **Langues :** français seul pour le MVP (proposé), wolof et anglais ensuite.
