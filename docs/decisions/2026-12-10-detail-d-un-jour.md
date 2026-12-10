# Détail d'un jour : toute la vue bascule sur le jour choisi

**Contexte** : [#61](https://github.com/LucasLaurens/carbolate/issues/61) demande de voir le récap
d'un jour passé en cliquant sa barre du graphique « 7 derniers jours ». Deux formes étaient
possibles : un détail limité au camembert, ou la vue entière.

**Décision** :

1. **La vue entière bascule.** Le jour passé est un `DailyRecord` de la même forme qu'aujourd'hui :
   carte CO₂, bande de chiffres, tiers, cache et domaines s'affichent sans un composant de plus.
   Un détail limité au camembert aurait montré la répartition d'un jour à côté du total d'un autre.
2. **La sélection distingue « suivre aujourd'hui » d'une date épinglée**
   (`DaySelection` dans `daySelection.ts`). Un panneau resté ouvert après minuit passe au nouveau
   jour ; un jour choisi reste choisi. Une date épinglée purgée entre-temps ramène à aujourd'hui.
3. **État local à `DayView`, non persisté.** Rouvrir le panneau ou revenir de Paramètres repart
   d'aujourd'hui : la vue par défaut reste le compteur vivant.
4. **Seuls les jours mesurés sont des boutons**, pour la même raison qu'ils sont les seuls à
   dessiner une barre.

**Conséquences** :

- `WeekChart` reçoit `selectedDate` et `onSelect` ; le contour marque le jour **affiché**, le jour
  courant garde son libellé gras et ses hachures.
- `StatsGrid` reçoit sa note (`note`) de l'appelant : « compteur en cours » ou « journée terminée ».
- Avec la rétention par défaut (1 jour), le graphique et donc ce détail restent invisibles pour un
  nouvel utilisateur. Le changement du défaut est tranché dans
  [#69](https://github.com/LucasLaurens/carbolate/issues/69), pas ici.
