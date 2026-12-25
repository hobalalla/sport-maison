import type { Exercice } from '../data/types'
import type { Bloc, Catalogue, Parametres } from './generateur'

// Deux notions séparées : la technique d'un exercice ne change pas (voir TECHNIQUES) ; l'effort, lui, est personnel.
// Chaque exercice a un « cran » par personne, qui monte ou descend selon ce qu'elle répond pendant la séance.

/** L'intensité choisie pour la séance du jour. */
export const INTENSITES = ['Tranquille', 'Normale', 'Intense'] as const
export type Intensite = (typeof INTENSITES)[number]

/** La réponse en un appui, pendant le repos. Sans réponse, rien ne change. */
export const AVIS = { facile: 'Trop facile', bien: 'Bien', dur: 'Trop dur' } as const
export type Avis = keyof typeof AVIS

export interface Suivi {
  /** 0 : la dose conseillée pour débuter ; de CRAN_MIN à CRAN_MAX */
  cran: number
  /** « bien » d'affilée */
  biens: number
  /** dernière réponse, sa séance, et l'état juste avant : changer d'avis ne compte pas deux fois */
  avis?: Avis
  seance?: string
  avant?: { cran: number; biens: number }
}
export type Efforts = Record<string, Suivi>
/** Ce dont le générateur a besoin : le cran de chaque exercice déjà noté. */
export type Crans = Record<string, number>

/** Trois « trop dur » d'affilée : on propose plutôt la version plus facile. */
export const CRAN_MIN = -3
/** Au-delà, on alourdit ou on ralentit la descente, en repartant de moins de répétitions. */
const ETAGE = 4
/** Tout en haut : prêt pour la version plus dure. */
export const CRAN_MAX = 8
/** Une version exigeante s'ouvre quand la plus facile est bien maîtrisée. */
const OUVERTURE = 4
/** Descente très lente, en secondes par répétition. */
const TEMPO_FREINE = 5

export const cransDe = (e: Efforts): Crans => Object.fromEntries(Object.entries(e).map(([id, s]) => [id, s.cran]))

/** On ne demande pas d'avis sur un échauffement ou un étirement. */
export const seNote = (ex: Exercice) => ex.categorie !== 'Mobilité'

const cinq = (x: number) => 5 * Math.round(x / 5)

/** La dose d'un exercice pour cette personne, ce jour-là. Une seule chose change à la fois d'un cran à l'autre. */
export function doser(b: Bloc, ex: Exercice, cran = 0, intensite: Intensite = 'Normale'): Bloc {
  if (!seNote(ex)) return b
  const d = { ...b }
  const c = Math.max(CRAN_MIN, Math.min(cran, CRAN_MAX - 1))
  // deuxième étage : plus lourd avec des haltères, sinon descente freinée (impossible sur une position tenue)
  const etage = c >= ETAGE && (!!ex.charge || (!!d.repetitions && !d.tempo && ex.categorie !== 'Cardio'))
  const pas = etage ? c - ETAGE : c
  if (etage) {
    if (!ex.charge) d.tempo = TEMPO_FREINE
    else if (!d.adapte) d.plusLourd = true
  }
  const [force, repos] = { Tranquille: [0.8, 15], Normale: [1, 0], Intense: [1.2, -15] }[intensite]
  if (d.repetitions) {
    const n = Math.max(Math.min(4, d.repetitions - 1), d.repetitions + pas * Math.max(1, Math.round(d.repetitions * 0.15)))
    // l'intensité change toujours quelque chose, même sur deux répétitions
    d.repetitions = force < 1 ? Math.max(1, Math.min(n - 1, Math.round(n * force))) : force > 1 ? Math.max(n + 1, Math.round(n * force)) : n
  }
  if (d.secondes) {
    // une position tenue moins de 15 s se règle seconde par seconde, les autres de 5 en 5
    const court = d.secondes < 15
    const [un, arrondi] = court ? [2, Math.round] : [Math.max(5, cinq(d.secondes * 0.15)), cinq]
    d.secondes = Math.max(court ? 4 : 10, arrondi((d.secondes + pas * un) * force))
  }
  d.repos = Math.max(Math.min(30, d.repos), d.repos + repos)
  return d
}

/** Après une réponse. `seance` : une nouvelle réponse dans la même séance remplace la précédente. */
export function apresAvis(s: Suivi | undefined, avis: Avis, intensite: Intensite, seance: string): Suivi {
  const depart = s?.seance === seance && s.avant ? s.avant : { cran: s?.cran ?? 0, biens: s?.biens ?? 0 }
  let { cran, biens } = depart
  if (avis === 'bien') biens++
  // une séance tranquille est faite pour être facile, une séance intense pour être dure
  else if (avis === 'facile' && intensite !== 'Tranquille') cran++
  else if (avis === 'dur' && intensite !== 'Intense') cran--
  // deux fois « bien » d'affilée : le corps s'est habitué, on avance un peu
  if (biens >= 2) cran++
  if (avis !== 'bien' || biens >= 2) biens = 0
  return { cran: Math.max(CRAN_MIN, Math.min(CRAN_MAX, cran)), biens, avis, seance, avant: depart }
}

const lies = new WeakMap<Exercice[], { plusFacile: Map<string, string[]>; plusDur: Map<string, string[]> }>()
/** Les versions plus faciles et plus dures de chaque exercice, dans les deux sens des liens. */
function versions(cat: Catalogue) {
  let v = lies.get(cat.exercices)
  if (!v) {
    v = { plusFacile: new Map(), plusDur: new Map() }
    const ajouter = (m: Map<string, string[]>, de: string, a: string) => {
      const l = m.get(de) ?? []
      if (!l.includes(a)) m.set(de, [...l, a])
    }
    for (const e of cat.exercices) {
      if (e.plusFacile && 'id' in e.plusFacile) { ajouter(v.plusFacile, e.id, e.plusFacile.id); ajouter(v.plusDur, e.plusFacile.id, e.id) }
      if (e.plusDur && 'id' in e.plusDur) { ajouter(v.plusDur, e.id, e.plusDur.id); ajouter(v.plusFacile, e.plusDur.id, e.id) }
    }
    lies.set(cat.exercices, v)
  }
  return v
}

/**
 * L'appli peut-elle proposer cet exercice d'elle-même ? Un exercice qui demande déjà de la force attend que la version
 * plus facile soit maîtrisée (ou que la personne dise qu'elle sait le faire). On peut toujours le choisir soi-même.
 */
export function aSaPortee(e: Exercice, p: Pick<Parametres, 'intensite' | 'crans'>, cat: Catalogue): boolean {
  const c = p.crans?.[e.id]
  if (c !== undefined && c > CRAN_MIN) return true
  if (c === undefined && !e.exigeant) return true
  const seuil = p.intensite === 'Intense' ? OUVERTURE / 2 : OUVERTURE
  return (versions(cat).plusFacile.get(e.id) ?? []).some((id) => (p.crans?.[id] ?? 0) >= seuil)
}

/** Envie de proposer cet exercice : on avance vers la version plus dure quand la plus facile est acquise. */
export function elan(e: Exercice, p: Pick<Parametres, 'crans'>, cat: Catalogue): number {
  if (!p.crans) return 1
  const v = versions(cat)
  const acquis = (id: string) => (p.crans?.[id] ?? 0) >= CRAN_MAX
  if ((v.plusFacile.get(e.id) ?? []).some(acquis)) return 2.5
  if (acquis(e.id) && v.plusDur.has(e.id)) return 0.3
  return 1
}

/** Ce qui changera la prochaine fois, en quelques mots. */
export function annonce(ex: Exercice, avant: number, apres: number, nomDe: (id: string) => string | undefined): string {
  if (avant === apres) return 'On garde la même dose.'
  if (apres <= CRAN_MIN) {
    const f = ex.plusFacile && 'id' in ex.plusFacile ? nomDe(ex.plusFacile.id) : undefined
    return f ? `La prochaine fois, plus facile : ${f.toLowerCase()}.` : 'La dose est au plus bas : on le proposera moins.'
  }
  if (apres >= CRAN_MAX) {
    const d = ex.plusDur && 'id' in ex.plusDur ? nomDe(ex.plusDur.id) : undefined
    return d ? `Bravo, place à la version plus dure : ${d.toLowerCase()}.` : 'Bravo, tu es tout en haut pour cet exercice.'
  }
  const base = blocDe(ex)
  const [a, b] = [doser(base, ex, avant), doser(base, ex, apres)]
  if (b.plusLourd && !a.plusLourd) return 'La prochaine fois : un peu plus lourd, avec moins de répétitions.'
  if (a.plusLourd && !b.plusLourd) return 'La prochaine fois : un peu plus léger.'
  if (b.tempo && !a.tempo) return `La prochaine fois : descente en ${TEMPO_FREINE - 1} secondes, avec moins de répétitions.`
  if (a.tempo && !b.tempo) return 'La prochaine fois : descente à vitesse normale.'
  const ecart = b.secondes ? b.secondes - a.secondes! : b.repetitions! - a.repetitions!
  const unite = b.secondes ? 'secondes' : Math.abs(ecart) > 1 ? 'répétitions' : 'répétition'
  return ecart === 0 ? 'On garde la même dose.' : `La prochaine fois : ${Math.abs(ecart)} ${unite} de ${ecart > 0 ? 'plus' : 'moins'}.`
}

/** La dose conseillée pour débuter, telle quelle. */
export function blocDe(ex: Exercice): Bloc {
  const d = ex.dosageDebutant
  return {
    exerciceId: ex.id, series: d.series, repetitions: d.repetitions, secondes: d.secondes, repos: d.repos, parCote: !!d.parCote,
    ...(d.tempo ? { tempo: d.tempo } : {}),
  }
}
