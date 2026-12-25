import { exerciceParId } from '../data'
import type { Seance } from '../logic/generateur'
import { convertirNiveaux } from './conversion'

// La dernière séance préparée et la séance commencée, gardées sur l'appareil :
// si le téléphone ferme la page, on reprend au même endroit.
const CLE_DERNIERE = 'sport-maison.derniere-seance.v1'
export const cleEnCours = (genre: Genre) => `sport-maison.en-cours.${genre}.v1`
/** Au-delà, on ne propose plus de reprendre. */
const VALABLE = 12 * 3600 * 1000

export type Genre = 'libre' | 'pompes'

export interface EnCours<S extends Seance = Seance> {
  seance: S
  /** étape du déroulé (voir deroule.ts) */
  index: number
  /** numéros des exercices faits */
  faits: number[]
  /** secondes d'effort et de repos déjà passées */
  actif: number
  /** toutes les étapes sont faites, il reste à dire comment ça s'est passé */
  fini: boolean
  /** numéro de ce passage (absent : séance commencée avant la mise à jour) */
  passage?: string
  date: number
}

/** Vrai si tous les exercices existent encore (une mise à jour a pu en changer). */
function valide(s: Seance | undefined | null): s is Seance {
  return (
    !!s && Array.isArray(s.parametres?.techniques) && Array.isArray(s.echauffement) && Array.isArray(s.corps) &&
    [...s.echauffement, ...s.corps].every((b) => exerciceParId.has(b.exerciceId))
  )
}

/** Une séance préparée avant une mise à jour garde ses réglages. */
const actuelle = <S extends Seance>(s: S | null): S | null =>
  s?.parametres ? { ...s, parametres: convertirNiveaux(s.parametres) as S['parametres'] } : s

function lire<T>(cle: string): T | null {
  try {
    return JSON.parse(localStorage.getItem(cle) ?? 'null') as T | null
  } catch {
    return null
  }
}
function ecrire(cle: string, valeur: unknown) {
  try {
    if (valeur === null) localStorage.removeItem(cle)
    else localStorage.setItem(cle, JSON.stringify(valeur))
  } catch {
    // navigation privée ou stockage plein : la séance marche quand même
  }
}

export function chargerDerniereSeance(): Seance | null {
  const s = actuelle(lire<Seance>(CLE_DERNIERE))
  return valide(s) ? s : null
}
export const enregistrerDerniereSeance = (s: Seance | null) => ecrire(CLE_DERNIERE, s)

export function chargerEnCours<S extends Seance = Seance>(genre: Genre, maintenant = Date.now()): EnCours<S> | null {
  const e = lire<EnCours<S>>(cleEnCours(genre))
  if (e) e.seance = actuelle(e.seance)!
  return e && valide(e.seance) && Array.isArray(e.faits) && e.index >= 0 && maintenant - e.date < VALABLE ? e : null
}
/** Une séance abandonnée ou oubliée, quel que soit son âge (pour la compter si elle était assez avancée). */
export function enCoursOublie(genre: Genre): EnCours | null {
  const e = lire<EnCours>(cleEnCours(genre))
  if (e) e.seance = actuelle(e.seance)!
  return e && valide(e.seance) && Array.isArray(e.faits) && Number.isFinite(e.date) ? e : null
}
export const estPerime = (e: EnCours, maintenant = Date.now()) => maintenant - e.date >= VALABLE
export const enregistrerEnCours = (genre: Genre, e: EnCours) => ecrire(cleEnCours(genre), e)
export const effacerEnCours = (genre: Genre) => ecrire(cleEnCours(genre), null)
