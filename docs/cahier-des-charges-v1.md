# Cahier des charges V1 – Appli d'exercices maison

Dec 16, 2026 · @Fabien

## Contexte et objectifs

La V1 est une application web gratuite, pour un usage personnel, qui aide à faire des séances de sport à la maison avec des haltères et un tapis. Elle doit rendre les exercices clairs à exécuter et la séance simple à lancer.

- **Trouver** des exercices adaptés au matériel disponible et à l'envie du jour (muscu, cardio, gainage, mobilité).
- **Comprendre** chaque mouvement grâce à une animation 3D et à des consignes écrites.
- **Enchaîner** une séance guidée sans réfléchir : exercices, séries, repos, minuteur, voix.
- **Progresser** grâce aux variantes plus faciles ou plus dures de chaque exercice.

Contraintes : budget 0 €, aucun compte, aucune donnée personnelle stockée, utilisation sur téléphone et sur télé. L'utilisateur n'a pas de compétence en développement web : Claude Code développe, l'utilisateur teste et valide.

## Périmètre de la V1

La V1 couvre le catalogue, les fiches avec animation 3D, le générateur de séance et la séance guidée, pour les exercices faisables avec des haltères, un tapis ou sans matériel.

| Dans la V1 | Hors V1 (versions futures) |
| --- | --- |
| Catalogue filtrable (catégorie, niveau, matériel, muscles) | Favoris, journal de séances, historique |
| Fiche exercice : consignes, erreurs fréquentes, variantes | Progression automatique selon l'historique |
| Animation 3D maison avec muscles colorés selon l'effort | Mouvements issus de vraie capture (Mixamo, vidéo) |
| Générateur de séance (durée, envie, matériel) | Parcours sur plusieurs semaines (ex. 10 pompes) |
| Séance guidée : minuteur, repos, voix, mode grand écran | Correction par caméra |
| Application installable et utilisable hors ligne | Comptes, synchronisation entre appareils, partage avec des proches |
| Exercices haltères, tapis ou sans matériel | Banc, kettlebell, élastiques, step, roue, barre de traction |
|  | Séances en salle de sport |

**Aucune donnée n'est enregistrée en V1** : pas de favoris, pas d'historique. Seuls les réglages (matériel coché, filtres) sont gardés dans le navigateur de l'appareil, sans compte ni serveur : rien ne quitte l'appareil.

## Usages : téléphone et télé

L'appli se prépare au téléphone et se suit pendant l'effort, souvent à distance de l'écran.

| Écran | Usage principal | Exigences |
| --- | --- | --- |
| Téléphone (Android) | Choisir les exercices, lancer une séance, suivre la séance posé au sol | Boutons larges, utilisable d'une main, écran qui ne se met pas en veille pendant la séance |
| Télé (navigateur de la TV ou écran du téléphone casté) | Suivre la séance guidée et l'animation 3D | Mode grand écran : nom de l'exercice et minuteur lisibles à 3 m, contraste fort |
| PC | Consulter le catalogue, tester | Mise en page large, rien de spécifique |

- **La voix** annonce l'exercice suivant, le début du repos et les 10 dernières secondes, pour suivre sans regarder l'écran. Elle peut être coupée.
- **Une télécommande téléphone → télé** demande un serveur : elle est reportée à une version future.

## Fonctionnalités détaillées

La V1 compte six blocs fonctionnels, développés et validés l'un après l'autre.

### 1. Catalogue et filtres

- Liste de tous les exercices sous forme de cartes : nom, catégorie, niveau, muscles, matériel.
- Filtres combinables : catégorie (Muscu, Cardio, Gainage, Mobilité, Corps entier), niveau (Débutant, Intermédiaire, Avancé), groupe musculaire, matériel.
- **Mon matériel** : l'utilisateur coche ce qu'il a (haltères, tapis). Les exercices qui demandent autre chose sont masqués. Le mur et la chaise comptent comme toujours disponibles. La liste du matériel est extensible (banc, kettlebell, élastiques arrivent bientôt).
- Recherche par nom.

### 2. Fiche exercice

- Nom, catégorie, niveau, muscles principaux et secondaires, matériel. Les textes sont rédigés par Claude Code et portent, comme l’animation, un statut à valider ou validé, après relecture par l’utilisateur et son ami coach.
- Animation 3D (bloc 3).
- Position de départ, exécution pas à pas, respiration.
- Points d'attention et erreurs fréquentes.
- Variante plus facile et variante plus dure, cliquables quand elles sont au catalogue. Une variante absente du catalogue (squat sur chaise, fentes avec appui, planche sur genoux, marche sur place…) est une simple mention de 2 ou 3 lignes de consigne, sans animation en V1.
- Séries, répétitions ou durée, et repos conseillés pour un débutant.
- Statut de l'animation : *à valider* tant que l'utilisateur et son ami coach ne l'ont pas vérifiée, *validée* ensuite.

### 3. Visualisation 3D

- Mannequin simple (formes arrondies), matériel visible (haltères, tapis).
- Caméra libre au doigt ou à la souris, et vues prédéfinies : iso, profil, face (face à la personne, soit côté pieds pour un exercice allongé), dessus.
- Lecture en boucle, pause, vitesse réglable (0,4x à 1,6x).
- Muscles sollicités colorés du gris au rouge selon l'effort, en continu pendant le mouvement, avec des barres d'intensité par muscle.
- Légende synchronisée avec la phase du mouvement (descente, bas, poussée, haut).
- Mouvements créés par Claude, y compris les exercices complexes. Ils sont relus par un coach avant d'être marqués validés.

### 4. Générateur de séance

- Paramètres : durée (10, 20, 30, 45 min), envie (muscu, cardio, mixte, mobilité), zone (haut du corps, bas du corps, corps entier), un ou plusieurs niveaux, matériel coché.
- Structure générée : échauffement (3 à 5 min), puis corps de séance. Pas de retour au calme (retiré à la demande de l'utilisateur) : les étirements restent dans le catalogue et les séances de mobilité.
- Règles d'équilibre : alterner les groupes musculaires, pousser et tirer, pas deux exercices d'impact à la suite, cardio sans saut proposé en premier.
- Bouton pour remplacer un exercice : l'utilisateur choisit dans une liste d'exercices qui travaillent les mêmes muscles, avec le mouvement animé. Possible aussi pendant la séance. Bouton pour régénérer la séance.
- La séance préparée et la place dans la séance commencée sont gardées sur l'appareil : si la page se ferme, on reprend au même endroit.

### 5. Séance guidée

- Enchaînement automatique : exercice, série, repos, exercice suivant.
- Compte à rebours pour les exercices en durée et les repos, compteur de séries pour les exercices en répétitions (validation d'un appui).
- Aperçu de l'exercice suivant pendant le repos.
- Voix de synthèse en français, désactivable.
- Pause, retour, passer l'exercice.
- Mode grand écran pour la télé, et écran maintenu allumé.
- Fin de séance : récapitulatif simple (durée, exercices faits), non enregistré.

### 6. Application installable

- Installation sur l'écran d'accueil du téléphone (PWA).
- Fonctionnement complet hors ligne une fois installée.
- Mises à jour automatiques à chaque nouvelle version déployée.

## Modèle de données

Chaque exercice est un fichier de données dans le code de l'appli : ajouter un exercice revient à ajouter un fichier, sans toucher au reste.

| Champ | Contenu | Exemple |
| --- | --- | --- |
| id | identifiant unique | `pompes-genoux` |
| nom | nom affiché | Pompes sur genoux |
| categorie | Muscu, Cardio, Gainage, Mobilité, Corps entier | Muscu |
| niveau | Débutant, Intermédiaire, Avancé | Débutant |
| musclesPrincipaux, musclesSecondaires | listes de muscles | pectoraux, triceps / épaules, gainage |
| materiel | liste, vide si aucun | tapis |
| depart, execution, respiration | textes de consigne | … |
| erreurs | liste des erreurs fréquentes | bassin qui s'affaisse |
| plusFacile, plusDur | id d’un exercice du catalogue, ou variante décrite en 2-3 lignes | `pompes-mur`, `pompes-classiques` |
| mode | répétitions ou durée | répétitions |
| dosageDebutant | séries, répétitions ou secondes, repos | 3 × 10, repos 60 s |
| impact | oui / non (sauts) | non |
| animation | positions clés du mannequin et rythme | voir ci-dessous |
| profilEffort | intensité de chaque muscle selon la phase | pectoraux 0,2 → 1,0 en bas |
| statutAnimation | à valider, validée | à valider |

**Animation** : une suite de positions clés (angles des articulations, position des mains et des pieds, appuis au sol), avec la durée de chaque phase. Le moteur 3D anime le passage de l'une à l'autre. Le format est indépendant de la source, pour remplacer plus tard une animation par une vraie capture sans changer le reste.

**Matériel** : une liste de référence (haltères, tapis, puis banc, kettlebell, élastiques, step, roue abdominale, barre de traction, rouleau, corde), pour que les futurs équipements s'ajoutent sans modifier l'appli.

**Muscles** : une liste unique sert aux filtres et aux zones colorées du mannequin : pectoraux, avant des épaules, arrière des épaules, triceps, biceps, avant-bras, dorsaux, haut du dos (trapèzes, rhomboïdes), lombaires, abdos, obliques, fessiers, quadriceps, ischios, mollets, fléchisseurs de hanche. Les filtres les regroupent aussi en haut du corps, bas du corps et tronc.

## Liste des exercices V1

La V1 contient 49 exercices faisables avec des haltères, un tapis ou sans matériel. Quatre exercices du catalogue complet sont adaptés au sol en attendant le banc (marqués « adapté »). Depuis, le catalogue est passé à 130 exercices : 20 avec banc, 7 pour l'objectif pompes, puis 54 pour varier les séances.

| Exercice | Catégorie | Muscles | Matériel | Niveau | Plus facile |
| --- | --- | --- | --- | --- | --- |
| Squat au poids du corps | Muscu | Cuisses, fessiers | Aucun | Débutant | Squat sur chaise |
| Squat goblet | Muscu | Cuisses, fessiers | Haltère | Débutant | Squat au poids du corps |
| Fentes arrière | Muscu | Cuisses, fessiers | Aucun ou haltères | Débutant | Fentes avec appui |
| Fentes avant | Muscu | Cuisses, fessiers | Aucun ou haltères | Intermédiaire | Fentes arrière |
| Soulevé de terre roumain | Muscu | Ischios, fessiers, lombaires | Haltères | Intermédiaire | Charnière de hanche sans charge |
| Pont fessier | Muscu | Fessiers, ischios | Tapis | Débutant | — |
| Mollets debout | Muscu | Mollets | Aucun ou haltères | Débutant | Avec appui au mur |
| Chaise contre le mur | Muscu | Cuisses | Aucun (mur) | Débutant | Moins descendu |
| Pompes au mur | Muscu | Pectoraux, triceps | Aucun (mur) | Débutant | — |
| Pompes sur genoux | Muscu | Pectoraux, triceps | Tapis | Débutant | Pompes au mur |
| Pompes classiques | Muscu | Pectoraux, triceps, gainage | Tapis | Intermédiaire | Pompes sur genoux |
| Développé au sol haltères (adapté) | Muscu | Pectoraux, triceps | Tapis, haltères | Débutant | — |
| Écarté au sol haltères (adapté) | Muscu | Pectoraux | Tapis, haltères | Intermédiaire | — |
| Développé épaules debout (adapté) | Muscu | Épaules, triceps | Haltères | Débutant | — |
| Élévations latérales | Muscu | Épaules | Haltères | Débutant | — |
| Élévations frontales | Muscu | Avant des épaules | Haltères | Débutant | — |
| Oiseau (buste penché) | Muscu | Arrière des épaules, haut du dos | Haltères | Débutant | — |
| Extension triceps au-dessus de la tête | Muscu | Triceps | Haltère | Débutant | — |
| Kickback triceps (adapté, main sur le genou) | Muscu | Triceps | Haltère | Débutant | — |
| Curl biceps | Muscu | Biceps | Haltères | Débutant | — |
| Curl marteau | Muscu | Biceps, avant-bras | Haltères | Débutant | — |
| Rowing buste penché | Muscu | Dos, biceps | Haltères | Intermédiaire | Charge plus légère |
| Superman | Muscu | Lombaires, fessiers | Tapis | Débutant | Un bras et une jambe |
| Thruster haltères | Corps entier | Jambes, épaules | Haltères | Intermédiaire | Squat puis développé séparés |
| Farmer walk | Corps entier | Avant-bras, gainage | Haltères | Débutant | — |
| Planche | Gainage | Abdos, gainage | Tapis | Débutant | Planche sur genoux |
| Planche latérale | Gainage | Obliques | Tapis | Débutant | Sur le genou |
| Dead bug | Gainage | Abdos profonds | Tapis | Débutant | — |
| Bird dog | Gainage | Lombaires, gainage | Tapis | Débutant | — |
| Crunch | Gainage | Abdos | Tapis | Débutant | — |
| Relevés de jambes allongé | Gainage | Bas des abdos | Tapis | Intermédiaire | Genoux fléchis |
| Russian twist | Gainage | Obliques | Tapis, haltère | Intermédiaire | Sans charge |
| Hollow hold | Gainage | Abdos | Tapis | Avancé | Dead bug |
| Montées de genoux | Cardio | Cardio, jambes | Aucun | Débutant | Marche sur place |
| Step jacks | Cardio | Cardio | Aucun | Débutant | — |
| Jumping jacks | Cardio | Cardio | Aucun | Intermédiaire | Step jacks |
| Talons-fesses | Cardio | Cardio, ischios | Aucun | Débutant | — |
| Mountain climbers | Cardio | Cardio, gainage | Tapis | Intermédiaire | Rythme lent |
| Shadow boxing | Cardio | Cardio, épaules | Aucun ou haltères légers | Débutant | — |
| Patineur | Cardio | Cardio, fessiers | Aucun | Intermédiaire | Sans saut |
| Burpees sans saut | Cardio | Corps entier | Tapis | Intermédiaire | — |
| Burpees | Cardio | Corps entier | Tapis | Avancé | Burpees sans saut |
| Étirement ischios debout | Mobilité | Ischios | Aucun | Débutant | Assis au sol |
| Balancements de jambe | Mobilité | Ischios, hanches | Aucun | Débutant | — |
| Fente basse étirée | Mobilité | Fléchisseurs de hanche | Tapis | Débutant | — |
| Chat-vache | Mobilité | Colonne | Tapis | Débutant | — |
| Rotation thoracique au sol | Mobilité | Haut du dos | Tapis | Débutant | — |
| Posture du pigeon | Mobilité | Fessiers, hanches | Tapis | Intermédiaire | Pigeon allongé sur le dos |
| Squat profond tenu | Mobilité | Hanches, chevilles | Aucun | Intermédiaire | Avec appui |

Les exercices au banc, au kettlebell, aux élastiques et les autres équipements entrent dans la V1.1, dès que le matériel est là. La liste complète vit dans le tableau « Exercices maison ». La variante « plus dur » de chaque exercice est proposée par Claude Code, puis validée par l’utilisateur.

## Architecture technique

L'appli est une PWA statique : tout tourne dans le navigateur, sans serveur, ce qui la rend gratuite à héberger et utilisable hors ligne.

| Brique | Choix | Pourquoi |
| --- | --- | --- |
| Langage | TypeScript | Erreurs détectées avant l'exécution, code plus sûr à faire évoluer |
| Interface | React + Vite | Standard, rapide, bien maîtrisé par Claude Code |
| 3D | Three.js (via React Three Fiber) | Base du prototype validé, rendu léger sur téléphone |
| Données | Fichiers JSON dans le dépôt | Pas de base de données, un exercice = un fichier |
| Voix | Synthèse vocale du navigateur (Web Speech) | Gratuite, hors ligne, en français |
| Écran allumé | Wake Lock du navigateur | Évite la mise en veille pendant la séance |
| Hors ligne | Service worker (PWA) | Appli installable, fonctionne sans réseau |
| Code source | Dépôt GitHub | Historique, retour arrière possible |
| Déploiement | GitHub Actions vers GitHub Pages | Gratuit, mise en ligne automatique à chaque modification |

**Organisation du code** : séparer les données (exercices, matériel), le moteur 3D, la logique (filtres, générateur, séance) et l'interface. La couche de stockage reste vide en V1, mais elle a sa place prévue : favoris, journal ou comptes s'y brancheront sans réécrire l'interface.

**Tests** : tests automatiques sur le générateur de séance (règles d'équilibre, durées) et sur la validité des fichiers d'exercices. L'interface et les animations sont validées à la main par l'utilisateur.

## Étapes de développement et critères de validation

Le développement avance en sept étapes. Chaque étape est mise en ligne et validée sur téléphone avant de passer à la suivante.

1. **Mise en place**
   - Dépôt GitHub, projet React + TypeScript, déploiement automatique sur GitHub Pages.
   - Validé quand : une page d'accueil s'ouvre à l'adresse publique sur le téléphone et sur la télé.
2. **Catalogue et filtres**
   - Les 49 exercices en données, cartes, filtres, « Mon matériel », recherche.
   - Validé quand : cocher uniquement « tapis » masque tous les exercices aux haltères, et les filtres se combinent correctement.
3. **Fiche exercice**
   - Consignes, erreurs fréquentes, dosage, variantes cliquables, statut de l'animation.
   - Validé quand : chaque fiche est complète et la navigation vers les variantes fonctionne.
4. **Moteur 3D et exercices pilotes**
   - Mannequin, vues, vitesse, muscles colorés, sur 5 pilotes : squat goblet, pompes sur genoux, développé au sol, rowing buste penché, planche.
   - Validé quand : les 5 animations tournent de façon fluide sur le téléphone, et l'utilisateur, avec son ami coach, les juge lisibles.
5. **Animations des autres exercices**
   - Par lots de 8 à 10, y compris les mouvements complexes (thruster, burpees, soulevé de terre roumain).
   - Validé quand : chaque lot est relu, les corrections sont faites et les statuts passent à « validée ».
6. **Générateur et séance guidée**
   - Paramètres, règles d'équilibre, remplacement d'un exercice, minuteur, repos, voix, mode grand écran, écran maintenu allumé.
   - Validé quand : une séance de 20 minutes se fait de bout en bout, téléphone au sol ou sur la télé, sans toucher l'écran sauf pour valider les séries.
7. **Installation et hors ligne**
   - Manifeste, icône, service worker.
   - Validé quand : l'appli s'installe sur l'écran d'accueil et une séance se lance en mode avion.

Les étapes 5 et 6 peuvent avancer en parallèle : une séance guidée fonctionne déjà avec les fiches dont l'animation n'est pas encore faite.

## Évolutions futures

Les versions suivantes s'appuient sur la même base, sans refonte.

| Version | Contenu | Coût |
| --- | --- | --- |
| V1.1 | Exercices au banc, kettlebell, élastiques, step, roue abdominale, rouleau | 0 € |
| V2 | Favoris et journal (reps, charges, ressenti, douleur), stockés sur l'appareil | 0 € |
| V2 | Tableau de bord des performances, rempli au fil des séances, avec le poids utilisé pour chaque exercice et les disques à mettre | 0 € |
| V2 | Progression automatique : variante plus dure proposée après 3 séances réussies sans douleur | 0 € |
| V2 | Parcours sur plusieurs semaines : 10 pompes (fait : « Objectif pompes »), reprise douce après un arrêt | 0 € |
| V3 | Mouvements issus de vraie capture (Mixamo, extraction depuis vidéo) | 0 €, compte Adobe gratuit |
| V3 | Correction des mouvements par caméra, analysée sur l'appareil | 0 € |
| V3 | Séances en salle de sport | 0 € |
| V4 | Comptes, synchronisation entre appareils, partage avec quelques proches, télécommande téléphone → télé | Petit hébergement serveur possible |

## Démarrer avec Claude Code

Le projet démarre par un compte GitHub et une première session Claude Code qui reçoit ce cahier des charges.

- [x] Créer un compte GitHub gratuit.
- [ ] Ouvrir Claude Code depuis claude.ai et connecter GitHub (rien à installer sur le PC).
- [ ] Exporter ce document en Markdown et le joindre à la première session.
- [ ] Lancer l'étape 1 avec la consigne : « Voici le cahier des charges. Réalise uniquement l'étape 1, puis explique-moi comment tester. »
- [ ] Tester sur le téléphone et sur la télé, puis valider ou décrire ce qui ne va pas.
- [ ] Passer à l'étape suivante seulement après validation.

**Règles de travail avec Claude Code**

- Une étape par session, ou une session reprise avec le contexte du dépôt.
- Claude Code explique chaque test à faire en termes simples, sans prérequis en développement web.
- Toute modification passe par le dépôt GitHub : un retour arrière reste toujours possible.
- Les animations sont relues avec l'ami coach avant d'être marquées validées ; ses remarques sont transmises telles quelles à Claude Code.

Le prototype 3D du développé couché (mannequin, vues, muscles colorés) sert uniquement de référence visuelle pour l'étape 4 : il montre la version sur banc, alors que la V1 utilise le développé au sol.
