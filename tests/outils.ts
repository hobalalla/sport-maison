import type { Niveau } from '../src/data/types'
import { alternatives, remplacerPar, type Catalogue, type Section, type Seance } from '../src/logic/generateur'

/** Les choix de niveaux essayés dans les tests : seuls, à deux, tous. */
export const CHOIX_NIVEAUX: Niveau[][] = [
  ['Débutant'], ['Intermédiaire'], ['Avancé'], ['Débutant', 'Intermédiaire'], ['Débutant', 'Intermédiaire', 'Avancé'],
]

/** Prend la première proposition (ou la k-ième), s'il y en a une. */
export function remplacer(s: Seance, section: Section, i: number, cat: Catalogue, k = 0): Seance {
  const a = alternatives(s, section, i, cat)
  const liste = [...a.proches, ...a.autres]
  return liste.length ? remplacerPar(s, section, i, liste[k % liste.length].id, cat) : s
}
