import type { Niveau } from '../data/types'
import { FILTRES_VIDES, type Filtres } from '../logic/filtres'

// Seuls les réglages (matériel coché, filtres) sont gardés, dans le navigateur de l'appareil.
const CLE = 'sport-maison.reglages.v1'

export function chargerReglages(): Filtres {
  try {
    const brut = localStorage.getItem(CLE)
    if (!brut) return FILTRES_VIDES
    // avant le choix de plusieurs niveaux, il n'y en avait qu'un seul : « niveau »
    const { niveau, ...garde } = JSON.parse(brut) as Partial<Filtres> & { niveau?: Niveau | null }
    return { ...FILTRES_VIDES, ...(niveau ? { niveaux: [niveau] } : {}), ...garde, recherche: '' }
  } catch {
    return FILTRES_VIDES
  }
}

/** Met à jour seulement le matériel coché (utilisé par le générateur de séance). */
export function enregistrerMateriel(monMateriel: string[]): void {
  enregistrerReglages({ ...chargerReglages(), monMateriel })
}

export function enregistrerReglages(f: Filtres): void {
  try {
    const { recherche: _recherche, ...aGarder } = f
    localStorage.setItem(CLE, JSON.stringify(aGarder))
  } catch {
    // navigation privée ou stockage plein : l'appli marche quand même
  }
}
