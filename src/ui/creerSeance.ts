import { catalogue } from '../data'
import { jourDe } from '../logic/dates'
import { cransDe } from '../logic/effort'
import { generer, type Parametres, type Seance } from '../logic/generateur'
import { aMenager, fatigue } from '../logic/journal'
import { chargerEfforts } from '../storage/efforts'
import { chargerJournal } from '../storage/journal'

/** Un numéro de séance qui ne se répète pas. */
export const nouveauNumero = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`

/** Prépare une séance avec les réglages choisis, les doses personnelles et ce qui a travaillé hier. */
export const creerSeance = (p: Parametres): Seance => {
  const menager = aMenager(fatigue(chargerJournal(), jourDe()), p.zone, catalogue.muscles)
  return { id: nouveauNumero(), ...generer({ ...p, crans: cransDe(chargerEfforts()), ...(menager.length ? { menager } : {}) }, catalogue) }
}
