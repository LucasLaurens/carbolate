# Contribuer à Carbolate

> **In English, in short.** Open an issue first, with the _Bug_ or _Proposition_ form. The
> maintainer triages every issue; only one labelled **`accepté`** is ready to be worked on. Then
> open a pull request that closes it. Every pull request is reviewed and merged by the maintainer
> alone. Run `npm ci && npm test` before pushing, keep tests next to the code they test, update the
> docs in the same pull request, and never add a network request. Issues and pull requests may be
> written in English or French.

Merci de vouloir améliorer Carbolate. Le projet a un seul mainteneur, [@LucasLaurens](https://github.com/LucasLaurens),
qui valide chaque issue et chaque pull request : ce guide dit comment proposer un changement pour
qu'il puisse être accepté.

## Le circuit

1. **Ouvrir une issue** avec le formulaire _Bug_ ou _Proposition_. Elle reçoit le label **`à trier`**.
2. **Tri par le mainteneur** : il pose le label **`accepté`**, ou ferme l'issue en expliquant pourquoi.
   Une issue sans `accepté` n'est pas encore à développer.
3. **Pull request** vers `main`, qui referme l'issue (`Closes #123`). Une PR sans issue acceptée
   risque d'être refusée, quelle que soit sa qualité.
4. **Revue et fusion par le mainteneur seul.** La CI (Prettier, ESLint, typecheck, build Chrome et
   Firefox, tests) doit être verte.

Une question, ou un doute sur le périmètre ? Pose-la dans l'issue avant d'écrire du code.

## Mise en route

Node.js 25 (celui de la CI).

```bash
npm ci                    # installe aussi les hooks Git (husky)
npm test                  # tests (Vitest)
npm run typecheck && npm run lint && npm run format:check
npm run build:chrome      # ou build:firefox → dist/
npm run bench             # banc de performance du chemin chaud (docs/performance.md)
```

Charger l'extension : `chrome://extensions` → mode développeur → _Charger l'extension non empaquetée_
→ `dist/`, ou `about:debugging` → _Charger un module complémentaire temporaire_ →
`dist/manifest.json`. La structure du projet est décrite dans [docs/architecture.md](./docs/architecture.md).

## Les règles du dépôt

Elles viennent de [CLAUDE.md](./CLAUDE.md), qui fait foi.

- **Tests** : chaque test vit dans `src/**/*.test.ts`, à côté du module testé. Les doublures sont de
  vraies implémentations dans `test/fakes/`, jamais des mocks configurés. Un test cassé bloque : il
  n'est ni ignoré ni commenté.
- **Correction de bug** : le test de régression est écrit **avant** le correctif, et vu en échec.
- **Effets de bord** (stockage, messages, API du navigateur) derrière une interface injectable.
- **Types** : pas de `null` comme sentinelle ni de paramètre optionnel qui change le comportement ;
  un résultat faillible s'écrit `{ valid: true; value } | { valid: false }`.
- **Nommage** : une fonction commence par un verbe qui dit ce qu'elle fait (`find`, `compute`,
  `format`, `save`…), jamais `handle` ou `process`.
- **Documentation dans la même PR** : nouveau module → `docs/architecture.md`, fonctionnalité visible
  → `docs/features.md`, décision non triviale → un ADR dans `docs/decisions/`. Commentaires de code
  en anglais, documentation en français.
- **Aucune sortie réseau.** L'extension n'envoie rien hors du navigateur, et sa politique de
  confidentialité le promet. `src/security/no-network-egress.test.ts` refuse toute API réseau dans
  les sources et dans le bundle compilé : ne cherche pas à le contourner.
- **Commits** : le message dit l'intention (`fix(week-chart): …`). Aucune mention d'outil d'IA ni de
  co-auteur IA : le hook `commit-msg` les retire ou refuse le commit.

## Interface

Toute modification visible est vérifiée en **français et en anglais**, à 320 px (popup) et en
panneau latéral. Joins les captures à la PR.

## Sécurité

Une faille ne se signale pas dans une issue publique : écris à l'adresse de contact de la
politique de confidentialité (onglet _Vie privée_ de l'extension).

## Licence

Carbolate est sous [GPL-3.0](./LICENSE). En contribuant, tu acceptes que ta contribution soit
publiée sous cette même licence ; tu en restes l'auteur.
