# sport-maison

Application web gratuite pour faire des séances de sport à la maison (haltères, banc, tapis ou sans matériel) :
catalogue d'exercices, fiches avec animation 3D, générateur de séance adapté aux courbatures du jour et séance guidée.

- Adresse publique : https://hobalalla.github.io/sport-maison/
- Cahier des charges : [docs/cahier-des-charges-v1.md](docs/cahier-des-charges-v1.md)
- Prototype 3D de référence : [docs/prototype-3d-developpe-couche.html](docs/prototype-3d-developpe-couche.html)
- Guide de test : [docs/guide-de-test.md](docs/guide-de-test.md)

## Technique

React + TypeScript + Vite, Three.js pour la 3D, PWA installable et hors ligne. Publié sur GitHub Pages par
GitHub Actions à chaque modification de `main`, après les tests automatiques.

```bash
npm install
npm run dev     # version de travail locale
npm test        # tests : données, filtres, animations, générateur, déroulé de séance
npm run build   # version de production dans dist/
npm run vignettes  # images des exercices, tirées du modèle 3D (Playwright nécessaire)
npm run zones      # corps cliquable des courbatures (Playwright nécessaire)
```

## Avancement

| Étape | État |
| --- | --- |
| 1. Mise en place | validée |
| 2. Catalogue et filtres | à tester |
| 3. Fiches exercice | à tester, consignes à relire avec le coach |
| 4. Moteur 3D et 5 pilotes | pilotes validés ; nouveau mannequin et nouveau moteur à tester |
| 5. Animations des autres exercices | revues avec le nouveau moteur, à tester et à relire avec le coach |
| 6. Générateur et séance guidée | à tester |
| 7. Installation et hors ligne | à tester |
| Ajout : 20 exercices sur banc | à tester, à relire avec le coach |
| Ajout : courbatures du jour | à tester |
| Ajout : aperçus dans la séance | à tester |
| Ajout : nombre de changements de poids des haltères | à tester, poids conseillés à relire avec le coach |
| Ajout : carte des muscles travaillés | à tester |
| Ajout : programme « Objectif pompes » et 7 exercices | à tester, paliers et textes à relire avec le coach |

Le corps du mannequin vient de MakeHuman (CC0, domaine public) : voir [outils/mannequin](outils/mannequin/README.md).
