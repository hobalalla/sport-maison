import { FILTRES_VIDES, type Filtres } from '../logic/filtres'
import { convertirNiveaux } from './conversion'

// Seuls les réglages (matériel coché, filtres) sont gardés, dans le navigateur de l'appareil.
const CLE = 'sport-maison.reglages.v1'

export function chargerReglages(): Filtres {
  try {
    const brut = localStorage.getItem(CLE)
    if (!brut) return FILTRES_VIDES
    return { ...FILTRES_VIDES, ...convertirNiveaux(JSON.parse(brut) as Partial<Filtres>), recherche: '' }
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
