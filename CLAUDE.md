# Consignes pour Claude Code

- Le cahier des charges de référence est `docs/cahier-des-charges-v1.md`. Le développement suit ses 7 étapes,
  une étape à la fois ; on ne passe à la suivante qu'après validation de l'utilisateur sur téléphone.
- L'utilisateur n'est pas développeur : expliquer chaque test en termes simples, en français.
- Tout le texte de l'appli est en français.
- Organisation du code : `src/data`, `src/engine3d`, `src/logic`, `src/storage` (vide en V1), `src/ui`.
- L'appli est servie sous `/sport-maison/` (voir `base` dans `vite.config.ts`).
- Vérifier `npm run build` avant chaque envoi sur `main` : chaque envoi est mis en ligne automatiquement.
