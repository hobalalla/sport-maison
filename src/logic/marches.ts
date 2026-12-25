import { joursEntre, lundiDe, plusJours, type Jour } from './dates'
import { marchesEntre, type Activite } from './journal'

// Objectif « x marches en 7 jours » : on monte petit à petit, avec une semaine plus légère toutes les quatre semaines,
// jusqu'à une seule grande semaine à la fin. Le plan se recale tout seul sur ce qui a vraiment été fait.

export interface ObjectifMarches {
  /** à cumuler sur 7 jours */
  nombre: number
  /** date limite */
  fin: Jour
  /** meilleure séance avant d'utiliser l'appli */
  record?: number
}

/** Part de l'objectif, semaine par semaine ; la dernière est la grande semaine. */
const PARTS = [0.2, 0.25, 0.3, 0.25, 0.36, 0.44, 0.52, 0.4, 0.6, 0.7, 0.8, 0.6, 1]
const LEGERES = [3, 7, 11]
/** Tant que le plan n'a pas commencé : une séance par semaine suffit. */
const AVANT = 0.1
/** On ne prévoit jamais plus que 30 % au-dessus de la meilleure des trois dernières semaines. */
const HAUSSE = 1.3
/** Une séance va de 1 000 à 1 500 marches. */
const SEANCE_MAX = 1500

export interface SemaineMarches {
  lundi: Jour
  cible: number
  fait: number
  legere: boolean
  finale: boolean
}
export interface PlanMarches {
  /** de la semaine en cours à la grande semaine ; vide si la date est passée */
  semaines: SemaineMarches[]
  /** marches des 7 derniers jours */
  sur7: number
  /** meilleur total sur 7 jours de suite, et son dernier jour */
  meilleur: { total: number; fin?: Jour }
  atteint: boolean
  /** faux : au rythme actuel, il faudrait décaler la date */
  tenable: boolean
  /** meilleure séance */
  record: number
}

export function meilleurs7Jours(j: Activite[]): { total: number; fin?: Jour } {
  let mieux: { total: number; fin?: Jour } = { total: 0 }
  for (const fin of new Set(j.filter((a) => a.marches).map((a) => a.jour))) {
    const total = marchesEntre(j, plusJours(fin, -6), fin)
    if (total > mieux.total || (total === mieux.total && mieux.fin && fin < mieux.fin)) mieux = { total, fin }
  }
  return mieux
}

export function planMarches(o: ObjectifMarches, j: Activite[], aujourdhui: Jour): PlanMarches {
  const lundi = lundiDe(aujourdhui)
  const finale = lundiDe(plusJours(o.fin, -6))
  const total = (l: Jour) => marchesEntre(j, l, plusJours(l, 6))
  const dernieres = [21, 14, 7].map((n) => total(plusJours(lundi, -n)))
  const semaines: SemaineMarches[] = []
  for (let l = lundi; l <= finale; l = plusJours(l, 7)) {
    const rang = PARTS.length - 1 - joursEntre(l, finale) / 7
    const prevu = (PARTS[rang] ?? AVANT) * o.nombre
    const plafond = Math.max(PARTS[0] * o.nombre, HAUSSE * Math.max(...dernieres.slice(-3)))
    // toujours arrondi à la centaine, sauf quand on vise l'objectif lui-même
    const cible = prevu <= plafond && l === finale ? o.nombre : 100 * Math.floor(Math.min(prevu, plafond) / 100 + 1e-6)
    const fait = total(l)
    semaines.push({ lundi: l, cible, fait, legere: LEGERES.includes(rang), finale: l === finale })
    dernieres.push(Math.max(cible, fait))
  }
  const meilleur = meilleurs7Jours(j)
  return {
    semaines,
    sur7: marchesEntre(j, plusJours(aujourdhui, -6), aujourdhui),
    meilleur,
    atteint: meilleur.total >= o.nombre,
    tenable: semaines.length > 0 && semaines[semaines.length - 1].cible >= o.nombre,
    record: Math.max(o.record ?? 0, ...j.map((a) => a.marches ?? 0)),
  }
}

/** Le reste de la semaine, découpé en séances raisonnables. */
export function seancesRestantes(s: SemaineMarches): { nombre: number; taille: number } | null {
  const reste = s.cible - s.fait
  if (reste <= 0) return null
  const max = Math.min(SEANCE_MAX, 800 + 0.2 * s.cible)
  const nombre = Math.ceil(reste / max)
  return { nombre, taille: 50 * Math.ceil(reste / nombre / 50) }
}
