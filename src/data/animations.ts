import type { Animation } from '../engine3d/types'

// Une animation = un fichier JSON dans src/data/animations/, au nom de l'exercice.
// Elles sont chargées avec le moteur 3D, pas avec la liste des exercices : l'appli s'ouvre plus vite.
const fichiers = import.meta.glob<Animation>('./animations/*.json', { eager: true, import: 'default' })

export const animations = new Map(
  Object.entries(fichiers).map(([chemin, a]) => [chemin.replace(/^.*\/(.+)\.json$/, '$1'), a]),
)
