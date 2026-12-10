# Préférences par défaut : une semaine conservée, la langue du navigateur

**Contexte** : [#80](https://github.com/LucasLaurens/carbolate/issues/80), issu de l'audit
[#69](https://github.com/LucasLaurens/carbolate/issues/69). Les défauts étaient une constante,
`{ retentionDays: 1, language: "en" }`. Avec un seul jour conservé, le graphique « 7 derniers
jours » n'apparaît jamais (il attend au moins deux jours stockés), donc le détail par jour non
plus : un nouvel utilisateur ne découvre jamais l'historique. Et un navigateur en français
ouvrait le panneau en anglais.

**Décision** :

1. **Rétention par défaut : 7 jours.** C'est la fenêtre du graphique ; au-delà, « Tout » reste un
   choix explicite.
2. **Langue par défaut : celle de l'interface du navigateur**, lue par
   `chrome.i18n.getUILanguage()` (aucune permission). `fr` pour toute variante française
   (`fr`, `fr-FR`, `fr-CA`…), `en` sinon, seule autre langue livrée.
3. **Une fonction plutôt qu'une constante** : `createDefaultPreferences(uiLanguage)` reçoit la
   langue de son appelant. Le stockage (`ChromeStorage.getPreferences`, utilisé par le panneau
   et le background) et la racine de composition du panneau (`App.tsx`, pour le premier rendu)
   la lisent ; la règle elle-même reste pure et testée.

**Conséquences** :

- Les défauts ne s'appliquent que tant que l'utilisateur n'a rien enregistré : une préférence
  stockée n'est jamais écrasée.
- **Installations existantes** : `getPreferences` fusionne les défauts avec ce qui est stocké.
  Un utilisateur qui n'a jamais enregistré ses paramètres passe donc de 1 à 7 jours conservés
  (rien n'est supprimé, l'historique est gardé plus longtemps ; l'alarme suit
  `computeResetPeriodMinutes`) et voit le panneau et le tooltip du badge dans la langue de son
  navigateur. Les deux changements sont sans perte.
- Le premier rendu du panneau est déjà dans la bonne langue, au lieu d'un éclair en anglais
  avant le chargement des préférences.
