# Stockage par jour : une clé `day:AAAA-MM-JJ` par journée, migration au démarrage du background

**Contexte** : [#64](https://github.com/LucasLaurens/carbolate/issues/64). Tout l'historique vivait
sous une seule clé `sessions`. Chaque visite enregistrée relisait cet objet entier, le normalisait
entier, puis le réécrivait entier ; le badge le relisait encore. Mesuré par le banc de
[#62](https://github.com/LucasLaurens/carbolate/issues/62) : 2 lectures et 1 écriture de tout
l'historique par message, soit 15 Mo lus et 7,7 Mo écrits par visite pour un an conservé. Et
`storage.onChanged` diffusait l'ancienne et la nouvelle valeur de toute la clé à chaque contexte.

**Décision** :

1. **Une clé par jour**, `day:2026-12-10`. Enregistrer une visite lit et écrit ce seul jour ; le
   badge lit ce seul jour. Lister l'historique (panneau, export CSV, purge) lit les clés `day:`.
   La purge supprime des clés (`storage.local.remove`) au lieu de réécrire ce qui reste.
2. **Migration unique, dans la file d'écriture du store.** Au démarrage du background (chaque
   réveil, sans effet une fois faite), `migrateLegacyRecords()` est la première tâche de la file :
   aucune écriture ne peut passer avant elle. Elle copie chaque jour de `sessions` sous sa clé
   `day:` **sauf si cette clé existe déjà** (une migration interrompue après l'écriture puis
   relancée ne doit pas écraser des visites plus récentes), puis supprime `sessions`.
3. **La normalisation des anciens formats reste à la lecture, mais par jour.** Normaliser le jour
   lu coûte autant que l'upsert lui-même ; ne plus normaliser du tout aurait demandé de réécrire
   chaque jour au format courant pendant la migration, pour un gain nul sur le chemin chaud.
4. **Le panneau ne migre pas** : il ne fait que lire. Ouvert pendant les quelques millisecondes
   de la migration, il voit un historique vide, puis les écritures de la migration déclenchent
   `onChanged` et il relit.

**Conséquences** :

- Le coût d'une visite ne dépend plus de l'historique conservé : il dépend du jour.
- `DailyRecordsStorage` passe de `getSessions` / `setSessions` à `readDay`, `writeDay`,
  `readAllDays`, `removeDays`, `migrateLegacyStore`.
- `StorageKey.SESSIONS` ne sert plus qu'à la migration. Le panneau écoute les clés `day:`.
- Retour arrière vers une version antérieure : elle ne lirait que `sessions`, supprimé. Ses
  données resteraient sous les clés `day:`, intactes mais invisibles pour elle.
