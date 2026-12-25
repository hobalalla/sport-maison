# Le mannequin 3D

- **Corps** : projet [TalktoFit 3D exercises](https://github.com/cihataykas/talktofit-3d-exercises), licence MIT, © 2026 Mustafa Cihat Aykaş.
  Le texte de la licence est dans `LICENCE-talktofit.txt` et doit rester avec le corps, aussi dans l'appli (`public/licences.txt`).
- **Squelette et poids** : notre premier mannequin (`makehuman/`), tiré de [MakeHuman](https://github.com/makehumancommunity/makehuman), **CC0**.

`construire.py` pose le corps TalktoFit sur notre squelette et écrit `src/engine3d/corps.bin` (maillage, main ouverte et poing) et
`src/engine3d/corps.json` (squelette au repos et, par os, la matrice qui amène le maillage sur notre squelette).
À relancer seulement pour changer la silhouette ou une zone musculaire (Python 3, `numpy`, `scipy`, `pillow`).

1. Cloner le dépôt TalktoFit dans un dossier de travail.
2. `python3 outils/mannequin/construire.py <dossier talktofit> src/engine3d`
3. `npm run zones` (corps cliquable des courbatures) et `npm run vignettes` (images des exercices).

Contrôle des positions : `node outils/controle.cjs [id …]` liste ce qui entre dans le corps, le sol ou le banc ;
`node outils/controle.cjs --ajuster <id …>` écarte les mains et relève le corps aux positions clés.
