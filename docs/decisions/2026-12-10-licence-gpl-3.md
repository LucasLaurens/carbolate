# Licence du dépôt : GPL-3.0, et un seul validateur pour les contributions

**Contexte** : le dépôt est public sur GitHub, mais son `LICENSE` disait « tous droits réservés »
(voir [l'ADR du 21 août](2026-08-21-licence-du-depot.md)) : lisible, pas réutilisable, donc pas open
source. L'ouverture y était souhaitée « à terme », la licence restant à choisir au moment de
l'ouvrir, avec un argument déjà posé : un fork qui change les constantes du modèle carbone et
republie d'autres chiffres sans le dire est le dommage crédible d'une ouverture. Les dépendances
(React, chart.js, Tailwind, Vite) sont MIT ou permissives : rien n'empêche un copyleft.

**Décision** :

1. **GPL-3.0**, texte canonique dans `LICENSE`. Une licence permissive (MIT, Apache-2.0) laisserait
   un fork distribuer une extension aux chiffres modifiés sans en publier les sources ; la GPL
   l'oblige à les publier, donc à rester auditable. MPL-2.0 ne couvrirait que les fichiers modifiés,
   et l'AGPL n'apporte rien à une extension qui ne tourne pas comme service réseau.
2. **Un seul validateur.** `.github/CODEOWNERS` désigne @LucasLaurens pour tout le dépôt ; toute
   proposition passe par une issue triée (`à trier` → `accepté`) avant une PR, revue et fusionnée par
   lui seul. Le circuit est décrit dans `CONTRIBUTING.md`.
3. **Hooks Git ouverts aux contributeurs.** Ils refusaient toute identité autre que celle du
   mainteneur. Ils refusent désormais une identité professionnelle (Heyteam) ou d'IA, exigent le nom
   `LucasLaurens` sur l'adresse du mainteneur, et ne retirent que les co-auteurs IA
   (`scripts/check-commit-identity.sh`, `scripts/check-commit-message.sh`, testés par
   `src/security/commit-hooks.test.ts`).

**Conséquences** :

- La licence vaut pour tout ce qui est publié à partir de ce commit ; les versions déjà distribuées
  restent sous leurs termes.
- Toujours pas de champ `"license"` dans `package.json` : le paquet n'est pas publié sur npm,
  `LICENSE` reste le seul domicile du fait.
- Au prochain envoi sur AMO, le champ licence du formulaire passe de _All Rights Reserved_ à
  _GNU General Public License v3.0_.
- Un contributeur conserve ses droits d'auteur et accorde la même licence (GPL-3.0) sur sa
  contribution.
