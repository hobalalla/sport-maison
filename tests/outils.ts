import type { Technique } from '../src/data/types'
import { alternatives, remplacerPar, type Catalogue, type Section, type Seance } from '../src/logic/generateur'

/** Les choix de techniques essayés dans les tests : seuls, à deux, tous. */
export const CHOIX_TECHNIQUES: Technique[][] = [
  ['Simple'], ['À apprendre'], ['Technique'], ['Simple', 'À apprendre'], ['Simple', 'À apprendre', 'Technique'],
]

/** Prend la première proposition (ou la k-ième), s'il y en a une. */
export function remplacer(s: Seance, section: Section, i: number, cat: Catalogue, k = 0): Seance {
  const a = alternatives(s, section, i, cat)
  const liste = [...a.proches, ...a.autres]
  return liste.length ? remplacerPar(s, section, i, liste[k % liste.length].id, cat) : s
}
