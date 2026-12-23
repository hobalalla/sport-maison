# Le mannequin 3D

Corps de base, squelette et poids : projet [MakeHuman](https://github.com/makehumancommunity/makehuman), publiés en
**CC0 (domaine public)**. Tête lisse, short, zones musculaires et format compact : `construire.py`.

`construire.py` produit `src/engine3d/corps.bin` (maillage) et `src/engine3d/corps.json` (squelette au repos).
À relancer seulement pour changer la silhouette ou la forme d'une zone musculaire (Python 3, `numpy`, `scipy`).

1. Télécharger dans un dossier de travail, depuis
   `https://raw.githubusercontent.com/makehumancommunity/makehuman/master/makehuman/data/` :
   - `3dobjs/base.obj`
   - `rigs/default.mhskel` et `rigs/default_weights.mhw`
   - dans `targets/macrodetails/` et ses sous-dossiers, les fichiers `.target` cités dans `corps0.py`
2. Depuis ce dossier : `python3 <dépôt>/outils/mannequin/construire.py <dépôt>/src/engine3d`
3. Dans le dépôt : `npm run zones` (corps cliquable des courbatures) et `npm run vignettes` (images des exercices).
