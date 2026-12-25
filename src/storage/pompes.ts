import { PALIERS } from '../data/programmePompes'
import type { EtatPompes } from '../logic/programmePompes'

// Avancement du programme pompes, gardé seulement sur cet appareil.
export const CLE = 'sport-maison.pompes.v2'
/** v1 : avant l'ajout du palier « mains sur le banc » (numéro 2 en partant de 0) */
const CLE_V1 = 'sport-maison.pompes.v1'

export function convertirV1(e: EtatPompes): EtatPompes {
  const decaler = (palier: number) => (palier >= 2 ? palier + 1 : palier)
  return { ...e, palier: decaler(e.palier), journal: e.journal.map((j) => ({ ...j, palier: decaler(j.palier) })) }
}

const lire = (cle: string): EtatPompes | null => {
  const e = JSON.parse(localStorage.getItem(cle) ?? 'null') as EtatPompes | null
  return e && Array.isArray(e.journal) ? e : null
}

export function chargerPompes(): EtatPompes | null {
  try {
    let e = lire(CLE)
    if (!e) {
      const ancien = lire(CLE_V1)
      e = ancien && convertirV1(ancien)
    }
    return e && PALIERS[e.palier]?.marches[e.marche] ? e : null
  } catch {
    return null
  }
}

/** Renvoie faux si l'appareil refuse d'enregistrer (navigation privée, stockage plein). */
export function enregistrerPompes(e: EtatPompes): boolean {
  try {
    localStorage.setItem(CLE, JSON.stringify(e))
    return true
  } catch {
    return false
  }
}
