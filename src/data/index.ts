import type { Exercice, Materiel, Muscle } from './types'
import materielJson from './materiel.json'
import musclesJson from './muscles.json'

// Un exercice = un fichier JSON dans src/data/exercices/
const fichiers = import.meta.glob<Exercice>('./exercices/*.json', { eager: true, import: 'default' })

export const exercices: Exercice[] = Object.values(fichiers).sort((a, b) => a.nom.localeCompare(b.nom, 'fr'))
export const materiels = materielJson as Materiel[]
export const muscles = musclesJson as Muscle[]

export const materielParId = new Map(materiels.map((m) => [m.id, m]))
export const muscleParId = new Map(muscles.map((m) => [m.id, m]))
export const exerciceParId = new Map(exercices.map((e) => [e.id, e]))

export const catalogue = { exercices, materiels, muscles }
