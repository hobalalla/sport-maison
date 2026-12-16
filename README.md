# sport-maison

Application web gratuite pour faire des séances de sport à la maison (haltères, tapis ou sans matériel) :
catalogue d'exercices, fiches avec animation 3D, générateur de séance et séance guidée.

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
```

## Avancement

| Étape | État |
| --- | --- |
| 1. Mise en place | validée |
| 2. Catalogue et filtres | à tester |
| 3. Fiches exercice | à tester, consignes à relire avec le coach |
| 4. Moteur 3D et 5 pilotes | à tester, animations à relire avec le coach |
| 5. Animations des autres exercices | à tester : 44 animations (certaines simplifiées), à relire avec le coach |
| 6. Générateur et séance guidée | à tester |
| 7. Installation et hors ligne | à tester |
