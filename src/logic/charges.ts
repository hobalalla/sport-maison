import { CHARGES, type Charge, type Exercice } from '../data/types'

/** Nombre maximum de changements de poids dans la séance ; « libre » : on ne s'en occupe pas. */
export const CHANGEMENTS = [0, 1, 2, 'libre'] as const
export type Changements = (typeof CHANGEMENTS)[number]

/** Dévisser, changer les disques et revisser les deux haltères, en secondes. */
export const DUREE_REGLAGE = 120

const rang = (c: Charge) => CHARGES.indexOf(c)

/** L'exercice se fait-il avec les haltères réglés ainsi ? Au bon poids ou un cran plus léger, jamais plus lourd. */
export function jouable(e: Exercice, reglage: Charge | undefined): boolean {
  if (!e.charge || !reglage) return true
  const ecart = rang(reglage) - rang(e.charge)
  return ecart === 0 || ecart === 1
}

/** Haltères plus légers que le poids conseillé. */
export const adapte = (e: Exercice, reglage: Charge | undefined) => !!e.charge && !!reglage && e.charge !== reglage

/** Une séance courte n'a pas le temps pour beaucoup de réglages. */
export function changementsPossibles(voulu: Changements | undefined, duree: number): Changements {
  if (voulu === undefined || voulu === 'libre') return 'libre'
  return Math.min(voulu, duree <= 10 ? 0 : duree <= 20 ? 1 : 2) as Changements
}

/** Toutes les façons d'enchaîner les poids, toujours du plus lourd au plus léger. */
export function suitesDeCharges(voulu: Changements | undefined, duree: number): Charge[][] {
  const max = changementsPossibles(voulu, duree)
  if (max === 'libre') return [[]]
  const [l, m, g] = CHARGES
  return [[l], [m], [g], [l, m], [l, g], [m, g], [l, m, g]].filter((s) => s.length <= max + 1)
}

/** Le poids en place au moment de l'exercice `index` : le sien, sinon le dernier réglé, sinon le prochain. */
export function chargeEn(corps: { charge?: Charge }[], index: number): Charge | undefined {
  return corps.slice(0, index + 1).findLast((b) => b.charge)?.charge ?? corps.slice(index).find((b) => b.charge)?.charge
}
