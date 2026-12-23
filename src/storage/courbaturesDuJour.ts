import type { Courbatures } from '../logic/courbatures'

// Les courbatures changent d'un jour à l'autre : gardées seulement tant que l'appli reste ouverte.
const CLE = 'sport-maison.courbatures'

export function chargerCourbatures(): Courbatures {
  try {
    return JSON.parse(sessionStorage.getItem(CLE) ?? '{}') as Courbatures
  } catch {
    return {}
  }
}

export function enregistrerCourbatures(c: Courbatures): void {
  try {
    sessionStorage.setItem(CLE, JSON.stringify(c))
  } catch {
    /* rien */
  }
}
