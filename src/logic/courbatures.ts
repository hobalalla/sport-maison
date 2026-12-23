import type { Exercice } from '../data/types'

/**
 * - légère : on évite les exercices où ce muscle est le principal ;
 * - forte : on évite aussi ceux où il aide seulement.
 */
export type NiveauCourbature = 'legere' | 'forte'
export type Courbatures = Record<string, NiveauCourbature>

/** L'exercice laisse-t-il tranquilles les muscles courbaturés ? */
export function epargne(ex: Exercice, c: Courbatures | undefined): boolean {
  if (!c) return true
  return !ex.musclesPrincipaux.some((m) => c[m]) && !ex.musclesSecondaires.some((m) => c[m] === 'forte')
}

/** Un appui : légère, deux : forte, trois : plus rien. */
export function suivante(c: Courbatures, muscle: string): Courbatures {
  const { [muscle]: actuelle, ...reste } = c
  if (!actuelle) return { ...reste, [muscle]: 'legere' }
  if (actuelle === 'legere') return { ...reste, [muscle]: 'forte' }
  return reste
}

export function memes(a: Courbatures = {}, b: Courbatures = {}): boolean {
  const cles = Object.keys(a)
  return cles.length === Object.keys(b).length && cles.every((k) => a[k] === b[k])
}
