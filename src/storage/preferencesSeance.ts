import type { Parametres } from '../logic/generateur'
import { convertirNiveaux } from './conversion'

// Réglages du générateur et de la voix, gardés dans le navigateur (pas d'historique de séances)
const CLE = 'sport-maison.seance.v1'

export interface PreferencesSeance {
  parametres: Omit<Parametres, 'monMateriel' | 'courbatures' | 'crans' | 'menager'>
  voix: boolean
}

export const PREFERENCES_DEFAUT: PreferencesSeance = {
  parametres: { duree: 20, envie: 'Mixte', zone: 'Corps entier', techniques: ['Simple'], intensite: 'Normale', changements: 1 },
  voix: true,
}

export function chargerPreferences(): PreferencesSeance {
  try {
    const brut = localStorage.getItem(CLE)
    if (!brut) return PREFERENCES_DEFAUT
    const p = JSON.parse(brut) as Partial<PreferencesSeance>
    return { ...PREFERENCES_DEFAUT, ...p, parametres: { ...PREFERENCES_DEFAUT.parametres, ...convertirNiveaux(p.parametres ?? {}) } }
  } catch {
    return PREFERENCES_DEFAUT
  }
}

export function enregistrerPreferences(p: PreferencesSeance) {
  try {
    localStorage.setItem(CLE, JSON.stringify(p))
  } catch {
    /* rien */
  }
}
