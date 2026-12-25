import { catalogue } from '../data'
import { generer, type Parametres, type Seance } from '../logic/generateur'
import { cransDe } from '../logic/effort'
import { chargerEfforts } from '../storage/efforts'

/** Un numéro de séance qui ne se répète pas. */
export const nouveauNumero = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`

/** Prépare une séance avec les réglages choisis et les doses personnelles. */
export const creerSeance = (p: Parametres): Seance => ({ id: nouveauNumero(), ...generer({ ...p, crans: cransDe(chargerEfforts()) }, catalogue) })
