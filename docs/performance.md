# Performances : mesure de référence

Référence prise avant toute optimisation ([#62](https://github.com/LucasLaurens/carbolate/issues/62)).
Chaque ticket de performance ([#63](https://github.com/LucasLaurens/carbolate/issues/63),
[#64](https://github.com/LucasLaurens/carbolate/issues/64),
[#65](https://github.com/LucasLaurens/carbolate/issues/65)) reprend ces tableaux avec ses chiffres
« après », mesurés de la même façon.

## 1. Banc reproductible du chemin chaud

```bash
npm run bench
```

`src/background/hotPath.bench.ts` rejoue ce que le background fait pour **chaque** message
`page_metrics` (`intake.record` puis `refreshBadge`), et ce que le panneau fait après chaque
écriture (`getDailyRecord` + `getAllDays`). Le stockage est `SerializingDailyRecordsStorage`
(`test/fakes/`) : chaque lecture et chaque écriture passe par JSON, comme `chrome.storage.local`
sérialise, et le trafic est compté.

C'est un **plancher** : il mesure le travail JavaScript et le volume sérialisé, pas le coût du
navigateur par-dessus (aller-retour entre processus, LevelDB sous Chromium, IndexedDB sous Firefox,
diffusion de `storage.onChanged`).

Scénarios : historique copié sur N jours à partir d'une journée enregistrée par le vrai `intake`.

- **7 j × 30 visites** : la semaine de la capture de #60 (28 chargements par jour, rétention 7 jours).
- **30 j × 200 visites** : rétention « Tout », un mois d'usage soutenu.
- **365 j × 50 visites** : rétention « Tout », un an d'usage modéré.

### Trafic de stockage par opération (2026-12-10, `main` @ `0debb33`)

Ko = 1 024 caractères de JSON.

| Scénario   | Stockage | Flush : lectures | Flush : écritures | Flush : Ko lus | Flush : Ko écrits | Panneau : lectures | Panneau : Ko lus |
| ---------- | -------: | ---------------: | ----------------: | -------------: | ----------------: | -----------------: | ---------------: |
| 7 j × 30   |    92 Ko |                2 |                 1 |            183 |                92 |                  2 |              183 |
| 30 j × 200 | 2 564 Ko |                2 |                 1 |          5 127 |             2 564 |                  2 |            5 127 |
| 365 j × 50 | 7 883 Ko |                2 |                 1 |         15 766 |             7 883 |                  2 |           15 766 |

Chaque flush lit **deux fois tout l'historique** (l'écriture, puis le badge) et le **réécrit en
entier** ; le panneau ouvert le relit **deux fois** à chaque écriture. Le coût croît avec
l'historique, pas avec la visite qui a changé.

### Temps JavaScript par opération (Apple M3, 16 Go, Node 25.2.1, Vitest 4)

| Scénario   | Flush + badge : moyenne |     p99 | Rafraîchissement panneau : moyenne |     p99 |
| ---------- | ----------------------: | ------: | ---------------------------------: | ------: |
| 7 j × 30   |                 0,57 ms | 0,76 ms |                            0,47 ms | 0,67 ms |
| 30 j × 200 |                 15,2 ms | 18,4 ms |                            13,4 ms | 20,1 ms |
| 365 j × 50 |                 48,6 ms | 56,2 ms |                            41,5 ms | 44,3 ms |

### Ce que ça donne avec 15 onglets ouverts

`src/content/index.ts` envoie un message toutes les 5 s (`FLUSH_INTERVAL_MS`) depuis **chaque**
onglet, visible ou non, que la mesure ait changé ou non : 15 onglets = **180 flushes par minute**.

| Scénario   |     CPU background / min | CPU panneau ouvert / min | Sérialisé par le background / min | Relu par le panneau / min |
| ---------- | -----------------------: | -----------------------: | --------------------------------: | ------------------------: |
| 7 j × 30   | 0,10 s (0,2 % d'un cœur) |                   0,09 s |                             48 Mo |                     32 Mo |
| 30 j × 200 |            2,7 s (4,6 %) |            2,4 s (4,0 %) |                            1,3 Go |                    0,9 Go |
| 365 j × 50 |           8,8 s (14,6 %) |           7,5 s (12,4 %) |                            4,1 Go |                    2,7 Go |

S'y ajoutent, non mesurés ici :

- **`storage.onChanged`** porte `oldValue` **et** `newValue` de la clé modifiée : chaque écriture
  de `sessions` envoie deux copies de tout l'historique à chaque contexte qui écoute (le background,
  et le panneau ou la barre latérale quand ils sont ouverts).
- **Réveils du background** : un message toutes les 5 s par onglet garde le service worker
  Chromium (ou l'event page Firefox) éveillé en permanence.
- **Écriture disque** du stockage du navigateur, à chaque flush.

### Après #63 : envoi conditionnel

Même banc (`npm run bench`, second tableau) : quinze onglets pendant dix minutes, un visible,
dix cachés inactifs, quatre cachés qui interrogent leur serveur à chaque tick.

| Onglets            | Messages / min avant |        Messages / min après |
| ------------------ | -------------------: | --------------------------: |
| 1 visible          |                   12 |                        12,1 |
| 10 cachés inactifs |                  120 | 1 (le seul envoi au `load`) |
| 4 cachés actifs    |                   48 |                         4,4 |
| **Total**          |              **180** |            **17,5** (−90 %) |

Le coût d'un message ne change pas (#64 et #65 s'en chargent) ; leur nombre est divisé par dix.

| Scénario   | CPU background / min avant |  après | Sérialisé / min avant |  après |
| ---------- | -------------------------: | -----: | --------------------: | -----: |
| 7 j × 30   |                     0,10 s | 0,01 s |                 48 Mo | 4,7 Mo |
| 30 j × 200 |                      2,7 s | 0,27 s |                1,3 Go | 130 Mo |
| 365 j × 50 |                      8,8 s | 0,85 s |                4,1 Go | 400 Mo |

Le panneau ouvert suit la même division : il relit après chaque écriture.

### Après #64 : une clé par jour

Même banc. Une visite et le badge ne lisent et n'écrivent plus que **le jour** ; seul
`getAllDays` (panneau, export, purge) lit encore tout l'historique, ce que traite #65.

| Scénario   | Flush : Ko lus avant | après | Flush : Ko écrits avant | après | Flush + badge avant |   après |
| ---------- | -------------------: | ----: | ----------------------: | ----: | ------------------: | ------: |
| 7 j × 30   |                  183 |    26 |                      92 |    13 |             0,57 ms | 0,09 ms |
| 30 j × 200 |                5 127 |   171 |                   2 564 |    85 |             15,2 ms | 0,49 ms |
| 365 j × 50 |               15 766 |    43 |                   7 883 |    22 |             48,6 ms | 0,13 ms |

Le coût d'une visite suit la taille du **jour** (200 visites pèsent plus que 50), et non plus
celle de l'historique.

Cumulé avec #63 (17,5 messages par minute pour 15 onglets) :

| Scénario   | CPU background / min, référence | après #63 + #64 | Sérialisé / min, référence | après #63 + #64 |
| ---------- | ------------------------------: | --------------: | -------------------------: | --------------: |
| 7 j × 30   |                          0,10 s |         0,002 s |                      48 Mo |          0,7 Mo |
| 30 j × 200 |                           2,7 s |         0,009 s |                     1,3 Go |          4,4 Mo |
| 365 j × 50 |                           8,8 s |         0,002 s |                     4,1 Go |          1,1 Mo |

Panneau ouvert, par écriture : 0,26 / 6,5 / 19,8 ms (contre 0,47 / 13,4 / 41,5 ms), toujours
dominé par la relecture complète de `getAllDays`.

### Après #65 : panneau sans relecture, badge dédupliqué, Chart.js ciblé

Panneau ouvert, une écriture n'est plus suivie d'aucune lecture : le jour arrive avec
`storage.onChanged` et `applyDayChanges` l'applique (banc : « panel: apply a write »).

| Scénario   | Panneau / écriture, référence | après #64 | après #65 | Lectures / écriture |
| ---------- | ----------------------------: | --------: | --------: | ------------------- |
| 7 j × 30   |                       0,47 ms |   0,26 ms |  0,004 ms | 2 → 0               |
| 30 j × 200 |                       13,4 ms |    6,5 ms |   0,03 ms | 2 → 0               |
| 365 j × 50 |                       41,5 ms |   19,8 ms |   0,03 ms | 2 → 0               |

Hors rendu React, identique avant et après. Le badge n'appelle plus `chrome.action` quand texte,
couleur et titre n'ont pas changé.

| Bundle          |                  Avant |                  Après |
| --------------- | ---------------------: | ---------------------: |
| `side_panel.js` | 387 Ko (gzip 130,5 Ko) | 325 Ko (gzip 109,8 Ko) |

## 2. Protocole navigateur

À relever à la main : ni le banc ni la CI ne peuvent lire le CPU d'une extension installée.

Scénario fixe : extension compilée depuis le commit mesuré (`npm run build:firefox` /
`npm run build:chrome`), 15 onglets ouverts (presse, SPA, vidéo), 1 seul visible, 10 minutes,
puis la même chose barre latérale / panneau ouverts. Noter la rétention et la taille de
l'historique (`stored KB` du banc, ou `chrome.storage.local.getBytesInUse`).

| Mesure                        | Outil Firefox                           | Outil Chrome                                           |
| ----------------------------- | --------------------------------------- | ------------------------------------------------------ |
| CPU et mémoire de l'extension | `about:processes`, `about:performance`  | Gestionnaire de tâches (Maj+Échap)                     |
| Profil du background          | Profiler Firefox, thread de l'extension | DevTools du service worker, onglet Performance         |
| Écritures de stockage / min   | —                                       | DevTools du service worker, `chrome.storage.onChanged` |

### Relevés

| Date      | Navigateur | Commit    | Rétention / historique | Panneau | CPU moyen | CPU pic | Mémoire |
| --------- | ---------- | --------- | ---------------------- | ------- | --------: | ------: | ------: |
| à relever | Firefox    | `0debb33` |                        | fermé   |           |         |         |
| à relever | Firefox    | `0debb33` |                        | ouvert  |           |         |         |
| à relever | Chrome     | `0debb33` |                        | fermé   |           |         |         |
| à relever | Chrome     | `0debb33` |                        | ouvert  |           |         |         |
