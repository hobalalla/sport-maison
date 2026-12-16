# Consignes pour Claude Code

- Le cahier des charges de référence est `docs/cahier-des-charges-v1.md`. Le développement suit ses 7 étapes,
  une étape à la fois ; on ne passe à la suivante qu'après validation de l'utilisateur sur téléphone.
- L'utilisateur n'est pas développeur : expliquer chaque test en termes simples, en français.
- Tout le texte de l'appli est en français.
- Organisation du code : `src/data`, `src/engine3d`, `src/logic`, `src/storage` (vide en V1), `src/ui`.
- L'appli est servie sous `/sport-maison/` (voir `base` dans `vite.config.ts`).
- Vérifier `npm run build` avant chaque envoi sur `main` : chaque envoi est mis en ligne automatiquement.
- Animations 3D : format dans `src/engine3d/types.ts` (positions clés + phases + effort par muscle), stocké dans le
  champ `animation` du fichier JSON de l'exercice. Repère : sol y = 0, personne tournée vers +x, côté droit vers +z.
  `tests/animations.test.ts` vérifie la longueur des os et le sol. Vérifier aussi en images (Playwright) avant d'envoyer.
- Une animation ou des consignes ne passent à « validée » qu'après relecture par l'utilisateur et son ami coach.
