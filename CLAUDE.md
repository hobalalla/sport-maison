# Consignes pour Claude Code

- Le cahier des charges de référence est `docs/cahier-des-charges-v1.md`. Le développement suit ses 7 étapes,
  une étape à la fois ; on ne passe à la suivante qu'après validation de l'utilisateur sur téléphone.
- L'utilisateur n'est pas développeur : expliquer chaque test en termes simples, en français.
- Tout le texte de l'appli est en français.
- Organisation du code : `src/data`, `src/engine3d`, `src/logic`, `src/storage` (réglages), `src/ui`.
- L'appli est servie sous `/sport-maison/` (voir `base` dans `vite.config.ts`).
- Vérifier `npm run build` avant chaque envoi sur `main` : chaque envoi est mis en ligne automatiquement.
- Animations 3D : un fichier par exercice dans `src/data/animations/`, format dans `src/engine3d/types.ts` (positions clés,
  phases, effort par muscle). Repère : sol y = 0, personne tournée vers +x, côté droit vers +z.
- Règle du moteur (`squelette.ts`) : un membre libre tourne autour de ses articulations, seul un pied ou une main en appui est
  calculé à partir de sa position. Ne jamais déplacer une main libre en ligne droite : c'était la cause des bras qui « se téléportent ».
- `tests/animations.test.ts` contrôle tout le trajet (sauts, vitesse, sol, appuis). Vérifier aussi en images avant d'envoyer :
  `npx vite --port 5199` puis `node outils/planche.cjs sortie.png "squat-goblet:profil:6,planche:iso:1"`.
- Après un changement d'animation : `npm run vignettes -- <id>` (images de `public/vignettes/`). Mannequin : `outils/mannequin/README.md`.
- Visuel « Grand bleu » : couleurs en variables au début de `src/ui/styles.css`, icônes dans `Icone.tsx` (pas d'emoji), choix dans un
  panneau qui monte du bas (`Feuille.tsx`). Un seul gros bouton blanc par écran, l'orange pour attirer l'œil et pour les muscles.
- Consignes (`src/logic/consignes.ts`) : jamais de texte qui défile. Avant un nouvel exercice, texte entier sous le mannequin ralenti, la ligne du
  moment éclairée par la couleur (pas par la graisse) ; pendant l'effort, seulement `essentiel` (50 caractères au plus). Plus de 4 phases : regrouper
  avec `consignes` dans l'animation. Les gestes trop rapides affichent `execution` sans éclairage.
- Pages : `useRoute.ts` (accueil, `#/seance/plan`, `#/seance/go`, `#/semaine`, `#/pompes`, `#/exercices`, fiches). Vérifier en 360×640, 390×780 et 1280×720.
- Erreurs en 3D : liste par exercice dans `src/data/fautes.json`, modèles et conseils dans `src/data/fautes.ts`. Elles sont calculées à partir du bon geste
  (`src/engine3d/fautes.ts`), jamais enregistrées comme animations ; zone en danger dans `src/engine3d/danger.ts`. Chaque exercice en a au moins une.
- Contrôle des positions : `node outils/controle.cjs [id …]` signale les membres qui traversent le corps, le sol ou les haltères. Moins de 2 cm est normal.
- Les GIF du dépôt `exercises-dataset` (© Gym visual) ne servent qu'à vérifier : jamais dans l'appli ni dans ce dépôt public.
- Un seul moteur 3D pour toute l'appli (`moteur.ts`), préparé en arrière-plan : ne pas en créer un par page.
- Courbatures (`src/logic/courbatures.ts`) : tout choix d'exercice du générateur passe par `possible()`.
- Haltères (`src/logic/charges.ts`) : chaque exercice qui exige des haltères a une `charge` (lourd, moyen, leger). Une séance va du
  plus lourd au plus léger, avec un maximum de changements ; un exercice se fait à son poids ou un cran plus léger, jamais plus lourd.
- Banc : `dossier` (angle) sur les exercices inclinés ; `src/logic/banc.ts` en déduit le cran du banc de l'utilisateur (1 = le plus droit, 9 = à plat).
- Difficulté : `technique` (Simple, À apprendre, Technique) décrit le geste et le risque, jamais la fatigue, et ne bouge pas. `techniques` est une liste ;
  `possible()` ne laisse jamais passer plus technique que le plus haut choix. Pas de retour au calme : l'utilisateur n'en veut pas.
- Effort personnel (`src/logic/effort.ts`, `src/storage/efforts.ts`) : un « cran » par exercice, réglé par « trop facile, bien, trop dur ». Une seule chose change
  à la fois : quantité, puis poids ou descente lente, puis version plus dure. Toute dose passe par `doser()`. `exigeant` : au poids du corps, demande déjà de la
  force ; `aSaPortee()` ne le laisse proposer que si la version plus facile est acquise. Un nouvel exercice `exigeant` doit avoir une version plus facile.
- Remplacement : `alternatives()` propose, `remplacerPar()` applique ; l'utilisateur choisit toujours lui-même.
- Séance interrompue : `src/storage/seances.ts` garde la séance et l'étape ; `SeanceGuidee` propose de reprendre.
- `generer()` tire plusieurs séances et garde la mieux notée (`noter()` : muscles couverts, changements, durée, voisins).
- Muscles travaillés (`src/logic/travail.ts`) : 1 par série pour un muscle principal, une demie s'il aide.
- Objectif pompes : paliers et doses dans `src/data/programmePompes.ts`, règles de progression dans `src/logic/programmePompes.ts`,
  avancement gardé sur l'appareil (`src/storage/pompes.ts`). Ne pas changer l'ordre des paliers sans convertir l'avancement enregistré.
- Une animation ou des consignes ne passent à « validée » qu'après relecture par l'utilisateur et son ami coach.
- « Ma semaine » : une `Activite` par séance (`src/logic/journal.ts`, `src/storage/journal.ts`), du lundi au dimanche. Plusieurs types, mais une seule fois dans le
  total. Le numéro du passage sert d'identifiant, pour ne jamais compter deux fois. Toute suppression passe par `supprimerActivite()`, qui annule aussi les
  effets (pompes, doses) et renvoie de quoi tout remettre.
- Ton de « Ma semaine » : jamais de série de jours à tenir, jamais de reproche, rien sur ce qui n'a pas été fait.
- Objectif marches (`src/logic/marches.ts`) : plan calculé à partir de la date de fin et du journal, rien d'autre n'est enregistré. Objectifs, records et séances
  de l'utilisateur sont saisis sur son téléphone : ne jamais les écrire dans ce dépôt public.
- Données sur l'appareil : clés `sport-maison.*`. Toute nouvelle clé est copiée d'office par `src/storage/sauvegarde.ts`. Changer un format demande une conversion.
