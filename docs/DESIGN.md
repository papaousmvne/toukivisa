# Guide de design : Toukivisa

| | |
|---|---|
| **Version** | 0.2, 30 décembre 2026 |
| **Décideur** | Le lead dev |
| **Maquettes** | [Thème clair, thème sombre, filtres et états](https://claude.ai/artifact/DMiPXypUR7jJcefpSxvgFg) (accès privé) |
| **Périmètre** | [PRD.md](PRD.md) dit ce que fait le produit. Ce guide dit à quoi il ressemble et comment il se comporte. |

**Comment le lire :** tout ce qui n'est pas marqué **[Proposé]** est déjà dessiné dans les maquettes. Un élément **[Proposé]** doit être validé en maquette avant d'être codé.

## 1. L'idée

**Un bel objet de voyage :** la page de passeport pour la confiance, la signalétique d'aéroport pour la clarté.

1. **La réponse d'abord.** Le niveau de facilité se lit avant tout le reste.
2. **La confiance se voit.** La source et la date de vérification ont une vraie place à l'écran.
3. **Un pouce suffit.** Sur mobile, les actions principales sont en bas.
4. **Des mots simples.** « Visa en ligne », pas « eVisa requis ».
5. **Léger.** Tout doit rester fluide sur un téléphone d'entrée de gamme.

## 2. Couleurs

### Base

| Variable | Clair | Sombre | Usage |
|---|---|---|---|
| `--background` | `#FFFFFF` | `#14121A` | Fond de page |
| `--surface` | `#FFFFFF` | `#211D2B` | Aperçu, menu, champ |
| `--ink` | `#14121A` | `#F4F1F8` | Texte principal |
| `--ink-muted` | `#5D5468` | `#B8AEC6` | Texte secondaire |
| `--divider` | `#DDD6E6` | `#3B3449` | Séparateur décoratif |
| `--control` | `#857A93` | `#7D728E` | Bord d'un champ ou d'une case |
| `--sea` | `#EDE8F3` | `#14121A` | Fond de carte |
| `--land` | `#FFFFFF` | `#2C2738` | Pays sans donnée |
| `--coast` | `#CFC5DB` | `#3B3449` | Contour des pays sans donnée |
| `--brand` | `#5B2A86` | `#5B2A86` | Bandeau d'accueil |
| `--focus` | `#1677A8` | `#6CB9E4` | Contour de focus |

### Niveaux de facilité

| Niveau | Forme | Clair | Contraste sur blanc | Sombre | Contraste sur `#14121A` |
|---|---|---|---|---|---|
| **Facile** | Cercle | `#5B2A86` | 9,9 | `#B99BE3` | 7,8 |
| **Simple** | Losange | `#1677A8` | 5,0 | `#6CB9E4` | 8,6 |
| **À préparer** | Triangle | `#B84F0A` | 5,1 | `#F29C58` | 8,6 |
| **Difficile** | Carré | `#B01F35` | 6,8 | `#F28594` | 7,6 |
| **Impossible** | Croix | `#5D5468` | 7,2 | `#A89FB5` | 7,3 |

### Règles
- **Jamais la couleur seule.** Simple et À préparer ont presque la même luminosité (contraste de 1,02 entre eux). Sans la forme, certaines personnes ne les distinguent pas.
- **Texte sur la mer :** encre uniquement. Le bleu et l'orange y descendent à 4,1 et 4,2, sous le minimum de 4,5.
- **Aplat de niveau :** texte et icônes en blanc dans le thème clair. Avec les teintes claires du thème sombre, ils passent en encre `#14121A`.
- **Bandeaux :** ils gardent les teintes du thème clair et leur texte blanc dans les deux thèmes.
- **Le violet a deux rôles :** la marque sur l'accueil, « Facile » ailleurs. Un bandeau de fiche prend toujours la couleur du niveau.
- **Les couleurs de niveau ne servent à rien d'autre.** Un message d'erreur ou un état de confiance utilise l'encre et une icône.

### Variables
Elles sont appliquées dans [`src/styles/global.css`](../src/styles/global.css). Le nom est `--ink` et non `--text`, que Tailwind réserve aux tailles de texte.

```css
:root {
  color-scheme: light dark;
  --background: #FFFFFF;  --surface: #FFFFFF;
  --ink: #14121A;         --ink-muted: #5D5468;
  --divider: #DDD6E6;     --control: #857A93;
  --sea: #EDE8F3;         --land: #FFFFFF;    --coast: #CFC5DB;
  --brand: #5B2A86;       --focus: #1677A8;
  --easy: #5B2A86;        --simple: #1677A8;  --needs-preparation: #B84F0A;
  --difficult: #B01F35;   --impossible: #5D5468;
  --on-level: #FFFFFF;

  /* Banners: identical in both themes */
  --banner-easy: #5B2A86;               --banner-simple: #1677A8;
  --banner-needs-preparation: #B84F0A;  --banner-difficult: #B01F35;
  --banner-impossible: #5D5468;         --on-banner: #FFFFFF;

  --radius: 12px;
  --font: "Overpass Variable", "Helvetica Neue", Arial, sans-serif;
}

@media (prefers-color-scheme: dark) {
  :root {
    --background: #14121A;  --surface: #211D2B;
    --ink: #F4F1F8;         --ink-muted: #B8AEC6;
    --divider: #3B3449;     --control: #7D728E;
    --sea: #14121A;         --land: #2C2738;    --coast: #3B3449;
    --focus: #6CB9E4;
    --easy: #B99BE3;        --simple: #6CB9E4;  --needs-preparation: #F29C58;
    --difficult: #F28594;   --impossible: #A89FB5;
    --on-level: #14121A;
  }
}
```

## 3. Typographie

**Overpass** partout, en graisses 400, 600, 700 et 800. Elle vient de la signalétique routière, d'où son lien avec le voyage. En production, héberger les fichiers sur le site plutôt que d'appeler Google Fonts : plus rapide et plus respectueux de la vie privée.

| Style | Mobile | Ordinateur | Interligne | Graisse |
|---|---|---|---|---|
| Nom du pays | 46 px | 44 à 92 px, fluide | 1 à 1,05 | 800 |
| Titre d'accueil | 24 px | 31 px | 1,1 | 800 |
| Chiffre clé | 22 px | 40 px | 1,15 | 800 |
| Titre de section | 24 px | 24 px | 1,2 | 800 |
| Phrase du bandeau | 18 px | 20 px | 1,45 | 400 |
| Tampon, niveau | 26 px | 38 px | 1,1 | 800 |
| Tampon, démarche | 14 px | 21 px | 1,1 | 700 |
| Ligne de liste | 18 px | 18 px | 1,3 | 700 |
| Texte courant | 17 px | 17 px | 1,55 | 400 |
| Texte secondaire | 16 px | 16 px | 1,45 | 400 ou 600 |
| Étiquette | 14 px | 14 px | 1,25 | 600 ou 700 |

- Coder les tailles en `rem`, pour respecter le réglage de l'utilisateur. Le titre d'accueil et le tampon sont aussi limités par la largeur de l'écran, pour ne couper aucun mot.
- 14 px est réservé aux étiquettes courtes : statut, onglet. Jamais une phrase.
- Lignes de texte : 70 caractères au maximum.
- Pas de texte tout en majuscules, pas d'italique pour insister.
- Le texte paraît haut dans Overpass : ajouter environ 2 px en haut des boutons pour le centrer à l'œil.

**Typographie française :** espace insécable avant `: ; ? !`, à l'intérieur des guillemets « », et entre un nombre et son unité (`135 £`, `1 128 £`, `6 mois`).

## 4. Espace, grille et formes

- **Unité :** 4 px. Valeurs courantes : 4, 8, 12, 16, 20, 24, 32, 40, 48, 64.
- **Marges de page :** 20 px sur mobile, 32 px sur ordinateur.
- **Entre deux sections :** 36 px sur mobile, 40 px sur ordinateur.
- **Largeur maximale d'une fiche :** 1 120 px.
- **Rayon :** 12 px pour les boutons et cartes, 22 px pour le panneau de liste, la carte du monde et la fenêtre des filtres. Le champ de recherche, les choix et le bouton « Carte » sont en pilule. 7 px pour le cadre intérieur du tampon seulement.
- **Bordures :** 1 px pour séparer, 1,5 px pour un contrôle, 2 px sous un titre de section.
- **Ombres :** aucune. Une carte posée sur la carte du monde se détache par une bordure encre de 1,5 px.

Une section se marque par son titre et son filet, pas par une boîte. Réserver les cartes à ce qui flotte vraiment.

### Largeurs d'écran
Validées le 31 décembre 2026. Le grand tampon apparaît à partir de 1 100 px, pour laisser sa place au nom du pays.

| Largeur | Accueil | Fiche |
|---|---|---|
| Moins de 768 px | Carte en plein écran, liste en panneau qui défile par-dessus | Une colonne, action fixe en bas |
| 768 à 1 099 px | Comme sur mobile, avec des pays sur deux colonnes | Une colonne centrée |
| 1 100 px et plus | Recherche et pays sur deux colonnes à gauche (46 %), carte fixe à droite | Démarches à gauche, action et sources à droite |

## 5. Les deux signatures

### Le tampon
Il porte le verdict sur la fiche pays.
- Double cadre blanc, incliné de **-6°**, posé sur le bandeau de niveau.
- Contenu : forme, nom du niveau, puis la démarche en 4 mots maximum.
- Texte réel, jamais une image.
- Avec un texte agrandi, sa taille est limitée par la largeur de l'écran et il passe à la ligne. Il n'est jamais rogné.
- **Un seul par écran**, sur les fiches uniquement. Il ne sert ni de bouton ni de décoration. Seule la page de démonstration `/design` en montre plusieurs, avec autant de `h1`.

### Les lignes de sécurité
Des courbes croisées, comme sur une page de passeport.
- Traits blancs de 1 px, opacité de 16 à 18 %, sur les bandeaux colorés uniquement.
- En SVG, masquées aux lecteurs d'écran.
- Le texte posé dessus reste court et blanc. La phrase du bandeau fait 18 px au minimum ; le lien de retour, l'état de confiance et le tampon suivent les tailles de la section 3. Jamais sous une liste ou un long paragraphe, ni sur fond blanc.

## 6. Icônes

- Trait de 2,2 px sur une grille de 24 px, extrémités rondes, couleur du texte voisin.
- Les cinq formes de niveau sont pleines, pour ne pas les confondre avec les icônes d'action.
- Une icône seule a toujours un nom accessible. Dans la navigation, elle a toujours un libellé visible.
- Pas d'émoji. Pas de drapeau comme repère de niveau.

## 7. Composants

Hauteur minimale de toute zone tactile : **44 px**.

### Boutons
| Type | Hauteur | Apparence | Usage |
|---|---|---|---|
| Principal | 48 ou 56 px | Fond `--ink`, texte `--background` | Une seule fois par zone |
| Secondaire | 48 px | Bord `--ink` de 1,5 px | Signaler une erreur |

États **[Proposé]** : survol, fond légèrement modifié ; appui, réduction à 98 % ; désactivé, à éviter, sinon expliquer pourquoi ; en cours, le libellé change (« Envoi… ») et la largeur reste stable.

### Recherche
- 54 px de haut, loupe à gauche, bouton des filtres à droite. Sous 1 100 px, il flotte sur la carte avec les niveaux.
- Texte d'exemple : « Pays ou ville ». Nom accessible : « Rechercher un pays ou une ville ».
- Résultats dès la première lettre, sans tenir compte des accents.
- Sous 1 100 px, le panneau de liste remonte sous le champ dès qu'on écrit, et redescend quand le champ est vidé.
- Le champ a un bord encre de 1,5 px, pour se détacher de la carte sans ombre.
- Quand une ville ou un autre nom a été trouvé, la ligne le montre : « Émirats arabes unis (Dubaï) ».
- Quand le champ est actif et vide, « Suggestions : » propose dessous un pays et deux villes, en liens soulignés de 44 px de haut. Ils changent à chaque ouverture de la page. Un appui lance la recherche.
- Pendant la saisie, les suggestions et l'introduction se masquent, pour garder les résultats au-dessus du clavier. Les niveaux restent en place.
- Sans JavaScript, ou si le script ne se charge pas, le champ n'apparaît pas et la liste reste complète.

### Filtre de niveau
- Forme et nom, sous la recherche. Sous 1 100 px, ils défilent sur une seule ligne. Il sert aussi de légende. Un niveau sans aucun pays n'y figure pas.
- Au repos : fond de la page et bord de la couleur du niveau. Actif : aplat plein, case cochée pour les lecteurs d'écran.
- Un second appui le retire. Plusieurs niveaux s'additionnent. Sur la carte, les autres niveaux passent à 15 % d'opacité.

### Ligne de pays
- Silhouette du pays, nom, règle en une ligne, puis niveau (forme et nom) et état de confiance. 76 px de silhouette en ligne, 148 px de haut en carte à partir de 768 px.
- La silhouette est dans la couleur du niveau, sur la même couleur à 14 %. Elle réutilise le tracé de la carte, sans l'envoyer deux fois. Un pays trop petit pour la carte montre la forme de son niveau.
- Toute la ligne est cliquable.
- L'état y est une étiquette courte : « Vérifié », sans la date, qui figure sur la fiche. Une durée inconnue n'y est pas écrite.

### Panneau de liste
- Sous 1 100 px, il laisse voir la carte et montre le titre et le nombre de pays. C'est le défilement normal de la page : rien à apprendre, rien à bloquer.
- Un lien vers une recherche ouvre le panneau sur ses résultats. Un niveau choisi plus bas dans la liste ramène à son début.
- Quand il couvre la carte, un bouton « Carte » en bas de l'écran y ramène.
- Sans JavaScript, la carte est en haut et la liste complète dessous.

### Aperçu sur la carte
- Nom, niveau, état de confiance, une phrase, et le lien « Voir les conditions » vers la fiche.
- En bas à gauche de la carte sur ordinateur. Sur mobile, il prend la place du panneau de liste.
- Un bouton visible le ferme. Toucher de nouveau le pays, toucher la mer ou la touche Échap aussi.
- Choisir un filtre ou écrire une recherche le ferme.

### Chiffres clés
- Trois, dans cet ordre : séjour, coût, réponse. Une fiche non vérifiée ne montre que le séjour. Une entrée refusée n'en montre aucun.
- Des valeurs courtes partagent une ligne. Une phrase, comme « En général sous 3 semaines », prend la sienne. Aucun mot n'est coupé.
- Une valeur absente s'affiche « Non précisé », en `--ink-muted`. Jamais un tiret ou un zéro.

### Lien dans un texte
- Encre et souligné, sans couleur : le violet, le bleu et l'orange désignent un niveau.
- Un lien qui quitte le site s'ouvre dans un nouvel onglet, montre une flèche et l'annonce aux lecteurs d'écran : « (nouvel onglet) ». Un lien interne reste dans le même onglet.

### Liste à cocher
- Démarches et documents, sur les fiches complètes. Les démarches gardent leur numéro.
- Case de 26 px, en encre : le violet désigne un niveau. Toute la ligne coche la case, sauf son lien.
- Titre court, puis une phrase d'explication.
- Avancement au format « 3 sur 9 prêts », à droite de « Les démarches ». Il compte aussi les documents.
- Sous la liste : « Cochez aussi ce qui ne vous concerne pas. Vos cases restent sur cet appareil. » et « Tout décocher ».
- Sans JavaScript, ou si le navigateur refuse de mémoriser, il n'y a pas de case : une case qui oublie tout serait trompeuse.

### État de confiance

| État | Icône | Texte |
|---|---|---|
| **Vérifié** | Coche | « Vérifié le 30 décembre 2026 » |
| **À confirmer** | Point d'exclamation | La raison, en une phrase, en haut de la fiche |
| **Non vérifié** | Point d'interrogation | « Nous n'avons pas encore vérifié cette information. » en haut de la fiche |

Toujours en encre ou en gris, jamais dans une couleur de niveau. L'état figure aussi dans le bandeau de la fiche, à côté du tampon, pour être lu sans défiler.

### Autres filtres
- Région, durée minimale, fiches vérifiées uniquement, dans une fenêtre ouverte par le bouton du champ. En bas de l'écran sur mobile, au centre au-delà. Échap ou un appui à côté la ferme.
- Le bouton indique le nombre de choix actifs, sans les niveaux, toujours visibles : « (2) ». « Tout effacer » efface aussi la recherche.
- En bas de la fenêtre, un bouton annonce le résultat : « Voir 4 pays ». Il ferme la fenêtre et amène à la liste. « Tout effacer » reste à côté.
- Un pays sans durée connue est masqué dès qu'une durée est choisie, et l'écran le dit.

### Message d'information
- Fond `--sea` en clair, `--surface` en sombre. Icône à gauche, texte en encre.
- Dit ce qui se passe, puis ce que l'on peut faire. Un seul bouton au maximum.

### Partage
- « Partager », en haut à droite du bandeau d'une fiche, en face de « Retour à la liste ». Absent sans JavaScript.
- Sur téléphone, le menu du système. Sur ordinateur, le lien est copié et le libellé devient « Lien copié » pendant 3 secondes. Si la copie échoue, le lien s'affiche, déjà sélectionné.
- Aperçu dans une messagerie : 1 200 × 630 px, couleur du niveau, nom du pays, symbole et niveau, règle et durée.
- L'aperçu dit « Non vérifié » ou « À confirmer », jamais « Vérifié » : une messagerie le garde longtemps, et la fiche peut expirer entre-temps.

### Signalement
- Un seul champ : ce qui est faux. Libellé et aide toujours visibles au-dessus du champ. Les maquettes montrent encore un e-mail facultatif, abandonné le 1er janvier 2027.
- Champ : bord `--control` de 1,5 px, 54 px de haut au minimum.
- Un bouton secondaire « Signaler une erreur », sous les sources de chaque fiche, mène à une page par pays.
- L'aide demande de n'écrire ni nom ni numéro de passeport.
- Pendant l'envoi, le bouton dit « Envoi… ». En cas d'échec, il devient « Réessayer », un message explique pourquoi au-dessus du champ, et le texte reste.
- Le contrôle anti-robot n'apparaît que s'il a un doute, juste au-dessus du bouton.

### Sources
- Nom de l'organisme, sujet de la page, domaine du site, puis sa date, ou « page sans date ».
- Le lien décrit sa destination. Jamais « cliquez ici ».

## 8. Carte

- Pays colorés par niveau, contour de la couleur de la mer. La couleur est à 52 % sur `--land`, pour laisser ressortir les symboles et les noms. Le Sénégal est en encre, avec son nom.
- Pays sélectionné : contour encre de 3 px et nom affiché, encre sur fond inversé. Pays survolé : contour de 2 px et nom. La liste et la carte montrent le même pays, à la souris comme au clavier.
- **Les symboles gardent la même taille à l'écran** quel que soit le zoom : 12 px au minimum. Sans la place nécessaire, on les masque et la liste prend le relais.
- Petits pays : la forme du niveau dans sa couleur, entourée de blanc (d'encre en thème sombre), avec une zone tactile de 44 px.
- **Cadrage :** l'Afrique au centre, assez grande pour lire les pays. La carte se déplace au doigt ou à la souris, se zoome à deux doigts, à la molette ou avec les boutons « + » et « − ». Un troisième bouton montre le monde entier.
- **Filtres et recherche :** les autres pays passent à 15 % d'opacité et la carte cadre les résultats. Quand ils sont répartis dans le monde entier, elle garde la vue de départ si la moitié au moins y figure : plus petite, elle serait illisible.
- Les boutons de la carte font 44 px, même avec un texte agrandi. Ils se masquent si l'aperçu les couvre.
- Choisir un pays ne dézoome jamais. Toucher la carte arrête tout mouvement automatique.
- Un nom apparaît quand il tient dans la largeur du pays, ou dès que la carte est assez grande pour une île ou un très petit pays. Il ne recouvre ni un autre nom, ni un symbole, et ne bouge pas quand la carte se déplace.
- **Retour d'une fiche :** la carte, le pays choisi et la place dans la liste sont comme on les a laissés, avec le bouton du navigateur ou « Retour à la liste ». Une nouvelle visite repart de la vue de départ.
- Sans JavaScript, la carte reste fixe, avec ses symboles et sans ses boutons. Au clavier, la liste donne accès à tous les pays.
- La carte n'est jamais le seul accès à une information. Si elle ne charge pas, la liste s'affiche.
- **Frontières :** le fond représente à part des territoires dont le statut est contesté, comme le Sahara occidental et le Kosovo. Le Sahara occidental reste neutre, avec la mention « Statut contesté ». Le Kosovo s'affiche comme les autres pays. Voir [ARCHITECTURE.md](ARCHITECTURE.md), section 6.

## 9. États

| État | Ce que l'on montre |
|---|---|
| **Chargement de la carte** | « Chargement de la carte… La recherche fonctionne déjà. » Seulement si l'attente dépasse 300 ms |
| **Aucun résultat** | « Aucun pays ne correspond à cette recherche. », le filtre à retirer (« Retirer « 90 jours » : 12 pays ») et « Tout effacer » |
| **Carte indisponible** | « La carte n'a pas pu s'afficher. Voici la liste des pays. » et « Réessayer » |
| **Hors ligne** | Les fiches déjà ouvertes, avec la date de leur version |
| **Envoi échoué** | « Votre message n'est pas parti. » Le texte saisi est conservé, le bouton devient « Réessayer » |
| **Envoi réussi** | « Merci. Nous vérifions cette information. » et « Revenir à la fiche » |

## 10. Mouvement **[Proposé]**

- Durée de 150 à 250 ms, avec un ralentissement en fin de course. 650 ms quand la carte va d'un endroit à un autre.
- **Le tampon** se pose une fois à l'ouverture d'une fiche : échelle de 1,12 à 1, en 220 ms.
- Filtre : changement d'opacité des pays en 200 ms.
- Rien ne tourne en boucle, rien ne se déclenche au défilement.
- Avec `prefers-reduced-motion: reduce`, tout apparaît directement dans son état final.

## 11. Accessibilité

Objectif : **WCAG 2.2, niveau AA**.

- Contraste de 4,5 pour le texte, 3 pour les grands titres, icônes et bords de contrôle.
- **Focus visible :** contour de 3 px, décalé de 2 px. Couleur `--focus` sur la page, **blanc sur les bandeaux**, où le bleu ne contraste pas assez.
- Ordre de lecture : verdict, chiffres, démarches, documents, sources.
- Vrais éléments HTML : `button`, `a`, `input` avec `label`. Un seul `h1` par page.
- Le nombre de résultats est annoncé aux lecteurs d'écran.
- Aucun contenu perdu avec un zoom à 200 %.
- L'action fixe en bas ne masque jamais l'élément qui a le focus.

## 12. Écrire l'interface

Vouvoiement, phrases courtes, verbes d'action. On informe, on ne promet pas l'entrée dans un pays.

| Écrire | Éviter |
|---|---|
| Visa en ligne | eVisa, eTA |
| Visa avant le départ | Visa consulaire requis |
| En général sous 3 semaines | Garanti en 3 semaines |
| Non précisé par la source | N/A, inconnu |
| Votre passeport doit être valable 6 mois | Validité passeport : 6 mois min. |
| Aucun pays ne correspond à cette recherche. | Oups ! Rien ici |

- Dates : « 30 décembre 2026 ». Montants : dans la devise officielle, avec une conversion indiquée comme approximative si on l'ajoute.
- Un bouton dit ce qui va se passer : « Ouvrir le site officiel ».

## 13. À éviter

- Photos de plage, avions, valises, passeports 3D, drapeaux partout
- Dégradés, ombres floues, effets de verre
- Cartes dans des cartes, ou tout le contenu dans des boîtes
- Plusieurs boutons principaux côte à côte
- Fenêtre qui s'ouvre toute seule, faux compte à rebours, message d'urgence
- Couleur de niveau utilisée comme décoration

## 14. Contrôle avant fusion

- [ ] Le niveau se comprend sans la couleur
- [ ] Couleurs, tailles et espaces viennent des variables
- [ ] Vérifié à 360, 390, 768 et 1 440 px, sans défilement horizontal
- [ ] Vérifié en thèmes clair et sombre
- [ ] Parcours complet au clavier, focus toujours visible
- [ ] Zones tactiles de 44 px au minimum
- [ ] États vide, chargement et erreur présents
- [ ] Source et date visibles sur toute règle affichée. Exception : la liste, qui renvoie à la fiche
- [ ] Vocabulaire conforme à la section 12

**Pour Claude Code :** lire ce guide avant tout ticket d'interface. Si un besoin n'est pas couvert, proposer une règle au lead au lieu d'inventer une valeur.

## 15. Écarts connus et décisions

### Reste à dessiner
1. Le survol, l'appui et l'envoi en cours des boutons.

### Particularité des maquettes
Les symboles de la carte y suivent la taille de l'écran. Dans le code, appliquer la règle de la section 8 : taille fixe, 12 px au minimum.

### À trancher par le lead
1. **Nom du 4e niveau :** « Difficile » (actuel) ou « Dossier à déposer », moins décourageant.
2. **Territoires contestés :** tranché le 31 décembre 2026, voir la section 8.
3. **Logo :** à dessiner. En attendant, « Toukivisa » en Overpass 800, d'un seul mot avec une majuscule. Il doit rester lisible en blanc sur violet.
4. **Mention sous le logo [Proposé] :** « Site d'information indépendant », pour ne pas être pris pour un service officiel.
