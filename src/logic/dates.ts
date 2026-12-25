/** Un jour du calendrier de la personne : « 2026-12-28 ». Les calculs se font sans heure, donc sans piège au changement d'heure. */
export type Jour = string

const JOUR = 24 * 3600 * 1000
const enMs = (j: Jour) => Date.parse(`${j}T00:00:00Z`)

export function jourDe(t: number = Date.now()): Jour {
  const d = new Date(t)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
export const estJour = (j: unknown): j is Jour => typeof j === 'string' && /^\d{4}-\d\d-\d\d$/.test(j) && !Number.isNaN(enMs(j))
export const plusJours = (j: Jour, n: number): Jour => new Date(enMs(j) + n * JOUR).toISOString().slice(0, 10)
/** Nombre de jours de a à b. */
export const joursEntre = (a: Jour, b: Jour) => Math.round((enMs(b) - enMs(a)) / JOUR)
/** La semaine va du lundi au dimanche. */
export const lundiDe = (j: Jour): Jour => plusJours(j, -((new Date(enMs(j)).getUTCDay() + 6) % 7))
/** Dernier jour du mois, n mois plus tard. */
export const finDeMois = (j: Jour, n: number): Jour => {
  const d = new Date(enMs(j))
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + n + 1, 0)).toISOString().slice(0, 10)
}
export const jourTexte = (j: Jour, options: Intl.DateTimeFormatOptions = { weekday: 'long', day: 'numeric', month: 'long' }) =>
  new Date(enMs(j)).toLocaleDateString('fr-FR', { ...options, timeZone: 'UTC' })
