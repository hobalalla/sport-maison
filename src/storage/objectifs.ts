import { estJour } from '../logic/dates'
import type { ObjectifMarches } from '../logic/marches'

// Objectifs personnels : choisis par la personne, gardés seulement sur cet appareil.
const CLE = 'sport-maison.objectifs.v1'

export interface Objectifs {
  /** séances par semaine (absent : pas de rythme fixé) */
  semaine?: number
  marches?: ObjectifMarches
}

export function chargerObjectifs(): Objectifs {
  try {
    const o = JSON.parse(localStorage.getItem(CLE) ?? '{}') as Objectifs
    const m = o?.marches
    return { ...(o?.semaine! > 0 ? { semaine: o.semaine } : {}), ...(m && m.nombre > 0 && estJour(m.fin) ? { marches: m } : {}) }
  } catch {
    return {}
  }
}
export function enregistrerObjectifs(o: Objectifs): void {
  try {
    localStorage.setItem(CLE, JSON.stringify(o))
  } catch {
    // navigation privée ou stockage plein
  }
}
