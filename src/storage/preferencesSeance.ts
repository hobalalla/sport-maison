import { NIVEAUX, type Niveau } from '../data/types'
import type { Parametres } from '../logic/generateur'

// Réglages du générateur et de la voix, gardés dans le navigateur (pas d'historique de séances)
const CLE = 'sport-maison.seance.v1'

export interface PreferencesSeance {
  parametres: Omit<Parametres, 'monMateriel' | 'courbatures'>
  voix: boolean
}

export const PREFERENCES_DEFAUT: PreferencesSeance = {
  parametres: { duree: 20, envie: 'Mixte', zone: 'Corps entier', niveaux: ['Débutant'], changements: 1 },
  voix: true,
}

export function chargerPreferences(): PreferencesSeance {
  try {
    const brut = localStorage.getItem(CLE)
    if (!brut) return PREFERENCES_DEFAUT
    const p = JSON.parse(brut) as Partial<PreferencesSeance>
    // avant, un seul niveau voulait dire « jusqu'à ce niveau »
    const { niveau, ...garde } = (p.parametres ?? {}) as Partial<Parametres> & { niveau?: Niveau }
    const ancien = niveau ? { niveaux: NIVEAUX.slice(0, NIVEAUX.indexOf(niveau) + 1) } : {}
    return { ...PREFERENCES_DEFAUT, ...p, parametres: { ...PREFERENCES_DEFAUT.parametres, ...ancien, ...garde } }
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
