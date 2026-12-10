# Panneau et badge : appliquer ce que le stockage annonce, ne repeindre que ce qui change

**Contexte** : [#65](https://github.com/LucasLaurens/carbolate/issues/65). Après #64, chaque écriture
déclenchait encore, panneau ouvert, une relecture de **tout** l'historique (`getAllDays`) plus
celle du jour : 6,5 ms pour 30 jours × 200 visites, 19,8 ms pour un an, à chaque écriture. Le
badge, lui, renvoyait ses trois appels `chrome.action` même quand rien n'avait bougé. Le ticket
proposait de coalescer les relectures du panneau (une toutes les ~500 ms) et de calculer le badge
depuis le jour écrit.

**Décision** :

1. **Le panneau ne relit plus après une écriture.** `storage.onChanged` porte déjà la nouvelle
   valeur de chaque clé `day:` modifiée (et aucune pour une clé supprimée) : `applyDayChanges`
   l'applique aux jours détenus. Zéro lecture, et aucun événement perdu, là où une coalescence
   aurait encore relu tout l'historique et demandé une garde contre l'événement arrivé pendant
   une lecture. L'historique n'est lu qu'une fois, à l'ouverture ; un jour annoncé pendant cette
   lecture est réappliqué sur son résultat, plus ancien que lui.
2. **Le badge ne repeint que ce qui change** (`createDedupedBadgeSurface`) : texte, couleur et
   titre sont comparés au dernier envoi. Il continue de **lire** le jour : depuis #64 c'est une
   seule clé, et le jour écrit n'est pas toujours aujourd'hui (une visite d'hier qui se prolonge
   après minuit), donc le calculer depuis l'écriture aurait demandé une seconde règle pour un
   gain de quelques kilo-octets.
3. **Chart.js importé par morceaux** : `DoughnutController`, `ArcElement`, `Legend`, `Tooltip`
   au lieu de `chart.js/auto`, qui enregistrait tous les types de graphique.

**Conséquences** :

- Panneau ouvert, une écriture coûte la normalisation d'un jour (0,03 ms) plus le rendu React.
- Le panneau dépend de la forme des événements de stockage (clés `day:`, `newValue`), tenue par
  `src/storage/dayChanges.ts` et ses tests.
- `side_panel.js` : 387 → 325 Ko (gzip 130,5 → 109,8 Ko).
