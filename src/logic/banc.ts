import type { Exercice } from '../data/types'

/**
 * Le banc de l'utilisateur a 9 crans : 1 = dossier le plus droit, 9 = à plat.
 * Angle du dossier par rapport au sol, en degrés : crans 2, 4, 6 et 8 mesurés sur ses photos (à 3° près),
 * les autres déduits de ceux-là (cran 9 à plat : confirmé).
 */
export const ANGLES_CRANS = [82, 70, 58, 47, 38, 30, 20, 12, 2]

const demandeUnBanc = (ex: Exercice) => ex.materiel.some((m) => m === 'banc' || m === 'banc-inclinable')

/** Cran du dossier pour cet exercice, ou null s'il se fait sans banc. */
export function cranBanc(ex: Exercice): number | null {
  if (!demandeUnBanc(ex)) return null
  const ecarts = ANGLES_CRANS.map((a) => Math.abs(a - (ex.dossier ?? 0)))
  return ecarts.indexOf(Math.min(...ecarts)) + 1
}
