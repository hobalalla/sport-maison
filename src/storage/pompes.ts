import { PALIERS } from '../data/programmePompes'
import type { EtatPompes } from '../logic/programmePompes'

// Avancement du programme pompes, gardé seulement sur cet appareil.
const CLE = 'sport-maison.pompes.v1'

export function chargerPompes(): EtatPompes | null {
  try {
    const e = JSON.parse(localStorage.getItem(CLE) ?? 'null') as EtatPompes | null
    return e && PALIERS[e.palier]?.marches[e.marche] && Array.isArray(e.journal) ? e : null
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
