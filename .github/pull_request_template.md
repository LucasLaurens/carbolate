<!-- Une PR répond à une issue marquée « accepté ». / A PR answers an issue labelled « accepté ». -->

Closes #

## Ce qui change et pourquoi

## Vérification

- [ ] `npm run typecheck`, `npm run lint`, `npm run format:check` et `npm test` passent
- [ ] Un test couvre le changement ; pour un bug, il a été écrit et vu échouer avant le correctif
- [ ] La documentation concernée (`docs/`, ADR) est à jour dans cette PR
- [ ] Interface modifiée : captures en français **et** en anglais ci-dessous
- [ ] Aucune requête réseau ajoutée (le test anti-egress passe après `npm run build`)
